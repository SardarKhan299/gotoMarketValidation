import test from "node:test";
import assert from "node:assert/strict";
import { createFetchSession, runWithFetchSession, getActiveFetchSession } from "@/lib/harvester/workersFetch";

test("FetchSession enforces concurrency limit, maxRequests budget, and summarizes failures", async () => {
  const originalFetch = globalThis.fetch;
  let inFlight = 0;
  let maxObservedInFlight = 0;
  let callIndex = 0;

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    inFlight++;
    if (inFlight > maxObservedInFlight) maxObservedInFlight = inFlight;
    callIndex++;
    const idx = callIndex;
    await new Promise((r) => setTimeout(r, 15));
    inFlight--;
    const url = String(input);
    if (url.includes("fail-http")) {
      return new Response("Forbidden", { status: 403 });
    }
    return new Response(JSON.stringify({ ok: true, idx }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;

  try {
    const session = createFetchSession({ maxRequests: 4, maxConcurrent: 2 });
    const results = await runWithFetchSession(session, async () => {
      assert.equal(getActiveFetchSession(), session);
      return Promise.all([
        session.fetchJson<{ ok: boolean }>("https://a.example.com/1"),
        session.fetchJson<{ ok: boolean }>("https://b.example.com/2"),
        session.fetchText("https://fail-http.example.com/3"),
        session.fetchJson<{ ok: boolean }>("https://c.example.com/4"),
        session.fetchJson<{ ok: boolean }>("https://over-budget.example.com/5"),
      ]);
    });

    assert.equal(results[0]?.ok, true);
    assert.equal(results[1]?.ok, true);
    assert.equal(results[2], null);
    assert.equal(results[3]?.ok, true);
    assert.equal(results[4], null);
    assert.ok(maxObservedInFlight <= 2, `Expected <=2 concurrent fetches, got ${maxObservedInFlight}`);

    const stats = session.getStats();
    assert.equal(stats.attempted, 4);
    assert.equal(stats.succeeded, 3);
    assert.equal(stats.failed, 1);
    assert.equal(stats.skippedBudget, 1);
    assert.match(session.summarizeFailures(), /fail-http\.example\.com \(HTTP 403\)/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
