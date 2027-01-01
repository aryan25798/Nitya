/**
 * Real HTTP Concurrency Load Tester for NityaDham
 * Run against a live `npm run start` server:
 *   npx tsx scripts/load-test.ts
 */

const BASE_URL = process.env.LOAD_TEST_URL || 'http://127.0.0.1:3000';

interface LoadResult {
  endpoint: string;
  concurrency: number;
  totalRequests: number;
  okCount: number;
  errorCount: number;
  totalMs: number;
  rps: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx]!.toFixed(1));
}

async function runBatch(endpoint: string, concurrency: number): Promise<LoadResult> {
  const latencies: number[] = [];
  let okCount = 0;
  let errorCount = 0;
  let sampleError: string | undefined;
  const startedAt = performance.now();

  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE_URL}${endpoint}`, {
          signal: AbortSignal.timeout(15000),
        });
        const body = await res.text();
        if (res.ok) okCount++;
        else {
          errorCount++;
          if (!sampleError) sampleError = `HTTP ${res.status}: ${body.slice(0, 120)}`;
        }
      } catch (err) {
        errorCount++;
        if (!sampleError) sampleError = err instanceof Error ? err.message : String(err);
      } finally {
        latencies.push(performance.now() - t0);
      }
    })
  );

  if (sampleError) {
    console.warn(`[load-test] sample error on ${endpoint} @ ${concurrency}c: ${sampleError}`);
  }

  const totalMs = performance.now() - startedAt;
  latencies.sort((a, b) => a - b);

  return {
    endpoint,
    concurrency,
    totalRequests: concurrency,
    okCount,
    errorCount,
    totalMs: Number(totalMs.toFixed(1)),
    rps: Number(((concurrency / totalMs) * 1000).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
  };
}

async function main() {
  const results: LoadResult[] = [];
  for (const endpoint of ['/api/health', '/api/panchang?date=2027-01-14&city=New%20Delhi', '/api/scriptures']) {
    for (const c of [100, 500]) {
      const r = await runBatch(endpoint, c);
      results.push(r);
      console.log(JSON.stringify(r));
    }
  }
  const r1000 = await runBatch('/api/health', 1000);
  results.push(r1000);
  console.log(JSON.stringify(r1000));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
