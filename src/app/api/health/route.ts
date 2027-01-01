import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/client';
import { getSupabaseConfig } from '@/lib/supabase/config';
import { getRuntimeTelemetry, reportError } from '@/lib/observability/monitor';

export async function GET() {
  const startedAt = Date.now();
  const supabase = getSupabaseConfig();
  const telemetry = getRuntimeTelemetry();
  try {
    const db = getDb();
    await db.query('SELECT 1 AS ok');
    return NextResponse.json({
      status: 'healthy',
      database: db.driver,
      supabaseConnected: supabase.configured,
      latencyMs: Date.now() - startedAt,
      ...telemetry,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    await reportError(err, { route: '/api/health' });
    return NextResponse.json(
      {
        status: 'degraded',
        error: 'Database check failed',
        latencyMs: Date.now() - startedAt,
        ...telemetry,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
