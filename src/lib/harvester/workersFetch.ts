import { AsyncLocalStorage } from "node:async_hooks";

export interface FetchSessionOptions {
  maxRequests: number;
  maxConcurrent?: number;
  maxRetries?: number;
  circuitBreakerThreshold?: number;
  isCancelled?: () => boolean;
}

export interface FetchSessionStats {
  attempted: number;
  succeeded: number;
  failed: number;
  retried: number;
  skippedBudget: number;
  circuitBroken: number;
  failureSamples: string[];
}

export function isCloudflareWorkersRuntime(): boolean {
  if (typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers") {
    return true;
  }
  return typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined";
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "unknown";
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function parseRetryAfterMs(headerVal: string | null, maxDelayMs: number): number | null {
  if (!headerVal) return null;
  const seconds = Number(headerVal.trim());
  if (!Number.isNaN(seconds) && seconds >= 0) {
    return Math.min(maxDelayMs, Math.round(seconds * 1000));
  }
  const dateMs = Date.parse(headerVal);
  if (!Number.isNaN(dateMs)) {
    return Math.min(maxDelayMs, Math.max(0, dateMs - Date.now()));
  }
  return null;
}

export class FetchSession {
  private readonly maxRequests: number;
  private readonly maxConcurrent: number;
  private readonly maxRetries: number;
  private readonly circuitBreakerThreshold: number;
  private readonly isCancelled?: () => boolean;
  private activeCount = 0;
  private attempted = 0;
  private succeeded = 0;
  private failed = 0;
  private retried = 0;
  private skippedBudget = 0;
  private circuitBroken = 0;
  private readonly hostConsecutiveFailures = new Map<string, number>();
  private readonly failureSamples: string[] = [];
  private readonly waiters: Array<() => void> = [];

  constructor(options: FetchSessionOptions) {
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxConcurrent = Math.max(1, options.maxConcurrent ?? 5);
    this.maxRetries = Math.max(0, options.maxRetries ?? 1);
    this.circuitBreakerThreshold = Math.max(2, options.circuitBreakerThreshold ?? 3);
    this.isCancelled = options.isCancelled;
  }

  remainingBudget(): number {
    return Math.max(0, this.maxRequests - this.attempted);
  }

  private async acquireSlot(): Promise<boolean> {
    if (this.isCancelled?.()) return false;
    if (this.attempted >= this.maxRequests) {
      this.skippedBudget++;
      return false;
    }

    if (this.activeCount >= this.maxConcurrent) {
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
      });
    }

    if (this.isCancelled?.()) {
      const next = this.waiters.shift();
      if (next) next();
      return false;
    }

    if (this.attempted >= this.maxRequests) {
      this.skippedBudget++;
      const next = this.waiters.shift();
      if (next) next();
      return false;
    }

    this.activeCount++;
    this.attempted++;
    return true;
  }

  private releaseSlot(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const next = this.waiters.shift();
    if (next) next();
  }

  private recordFailure(url: string, reason: string): void {
    this.failed++;
    const host = safeHost(url);
    this.hostConsecutiveFailures.set(host, (this.hostConsecutiveFailures.get(host) ?? 0) + 1);
    if (this.failureSamples.length < 12) {
      this.failureSamples.push(`${host} (${reason})`);
    }
  }

  private recordSuccess(url: string): void {
    this.succeeded++;
    this.hostConsecutiveFailures.set(safeHost(url), 0);
  }

  async fetchText(
    url: string,
    init?: RequestInit,
    timeoutMs = 5500
  ): Promise<string | null> {
    const host = safeHost(url);
    if ((this.hostConsecutiveFailures.get(host) ?? 0) >= this.circuitBreakerThreshold) {
      this.circuitBroken++;
      return null;
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const acquired = await this.acquireSlot();
      if (!acquired) return null;

      // Re-check circuit breaker after waiting in the semaphore queue so queued
      // requests to a timing-out or blocked host short-circuit immediately.
      if ((this.hostConsecutiveFailures.get(host) ?? 0) >= this.circuitBreakerThreshold) {
        this.circuitBroken++;
        this.releaseSlot();
        return null;
      }

      if (attempt > 0) {
        this.retried++;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let retryDelayMs: number | null = null;

      try {
        const res = await fetch(url, {
          ...init,
          signal: controller.signal,
        });
        if (!res.ok) {
          // Never retry permanent 4xx errors (except 429 rate limit if budget permits)
          if (
            attempt < this.maxRetries &&
            isRetryableStatus(res.status) &&
            this.remainingBudget() > 2
          ) {
            const maxWait = isCloudflareWorkersRuntime() ? 900 : 1500;
            const headerDelay = parseRetryAfterMs(res.headers.get("retry-after"), maxWait);
            const jitter = Math.floor(Math.random() * 120);
            retryDelayMs = headerDelay ?? Math.min(maxWait, 200 * Math.pow(2, attempt) + jitter);
          } else {
            this.recordFailure(url, `HTTP ${res.status}`);
            return null;
          }
        } else {
          const text = await res.text();
          this.recordSuccess(url);
          return text;
        }
      } catch (error) {
        const msg =
          error instanceof Error
            ? `${error.name}${error.message ? `: ${error.message.slice(0, 60)}` : ""}`
            : String(error).slice(0, 60);
        const isAbort = error instanceof Error && error.name === "AbortError";
        if (!isAbort && attempt < this.maxRetries && this.remainingBudget() > 2) {
          retryDelayMs = 180 * Math.pow(2, attempt) + Math.floor(Math.random() * 90);
        } else {
          this.recordFailure(url, msg);
          return null;
        }
      } finally {
        clearTimeout(timer);
        this.releaseSlot();
      }

      if (retryDelayMs !== null && retryDelayMs > 0) {
        await new Promise((r) => setTimeout(r, retryDelayMs));
      }
    }

    return null;
  }

  async fetchJson<T>(
    url: string,
    init?: RequestInit,
    timeoutMs = 5500
  ): Promise<T | null> {
    const text = await this.fetchText(url, init, timeoutMs);
    if (!text) return null;
    try {
      return JSON.parse(text) as T;
    } catch {
      this.recordFailure(url, "InvalidJSON");
      return null;
    }
  }

  getStats(): FetchSessionStats {
    return {
      attempted: this.attempted,
      succeeded: this.succeeded,
      failed: this.failed,
      retried: this.retried,
      skippedBudget: this.skippedBudget,
      circuitBroken: this.circuitBroken,
      failureSamples: [...this.failureSamples],
    };
  }

  summarizeFailures(): string {
    if (this.failureSamples.length === 0) {
      return this.skippedBudget > 0
        ? `budget capped (${this.attempted}/${this.maxRequests}, skipped=${this.skippedBudget})`
        : "none";
    }
    return this.failureSamples.slice(0, 6).join("; ");
  }
}

const sessionStorage = new AsyncLocalStorage<FetchSession>();

export function createFetchSession(options?: Partial<FetchSessionOptions>): FetchSession {
  const onWorkers = isCloudflareWorkersRuntime();
  return new FetchSession({
    maxRequests: options?.maxRequests ?? (onWorkers ? 34 : 80),
    maxConcurrent: options?.maxConcurrent ?? (onWorkers ? 5 : 6),
    maxRetries: options?.maxRetries ?? (onWorkers ? 0 : 1),
    circuitBreakerThreshold: options?.circuitBreakerThreshold ?? 3,
    isCancelled: options?.isCancelled,
  });
}

export function getActiveFetchSession(): FetchSession | undefined {
  return sessionStorage.getStore();
}

export async function runWithFetchSession<T>(
  session: FetchSession,
  fn: () => Promise<T>
): Promise<T> {
  return sessionStorage.run(session, fn);
}
