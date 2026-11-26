import { AsyncLocalStorage } from "node:async_hooks";

export interface FetchSessionOptions {
  maxRequests: number;
  maxConcurrent?: number;
}

export interface FetchSessionStats {
  attempted: number;
  succeeded: number;
  failed: number;
  skippedBudget: number;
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

export class FetchSession {
  private readonly maxRequests: number;
  private readonly maxConcurrent: number;
  private activeCount = 0;
  private attempted = 0;
  private succeeded = 0;
  private failed = 0;
  private skippedBudget = 0;
  private readonly failureSamples: string[] = [];
  private readonly waiters: Array<() => void> = [];

  constructor(options: FetchSessionOptions) {
    this.maxRequests = Math.max(1, options.maxRequests);
    this.maxConcurrent = Math.max(1, options.maxConcurrent ?? 5);
  }

  remainingBudget(): number {
    return Math.max(0, this.maxRequests - this.attempted);
  }

  private async acquireSlot(): Promise<boolean> {
    if (this.attempted >= this.maxRequests) {
      this.skippedBudget++;
      return false;
    }

    if (this.activeCount >= this.maxConcurrent) {
      await new Promise<void>((resolve) => {
        this.waiters.push(resolve);
      });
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
    if (this.failureSamples.length < 12) {
      this.failureSamples.push(`${safeHost(url)} (${reason})`);
    }
  }

  async fetchText(
    url: string,
    init?: RequestInit,
    timeoutMs = 5500
  ): Promise<string | null> {
    const acquired = await this.acquireSlot();
    if (!acquired) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      if (!res.ok) {
        this.recordFailure(url, `HTTP ${res.status}`);
        return null;
      }
      const text = await res.text();
      this.succeeded++;
      return text;
    } catch (error) {
      const msg =
        error instanceof Error
          ? `${error.name}${error.message ? `: ${error.message.slice(0, 60)}` : ""}`
          : String(error).slice(0, 60);
      this.recordFailure(url, msg);
      return null;
    } finally {
      clearTimeout(timer);
      this.releaseSlot();
    }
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
      skippedBudget: this.skippedBudget,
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
