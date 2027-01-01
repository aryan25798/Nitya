import { getDb } from '@/lib/db/client';
import type { McpDomain } from './types';

export interface McpServerConfigRow {
  domain: McpDomain;
  display_name: string;
  description: string;
  is_enabled: boolean;
  timeout_ms: number;
  rate_limit_per_min: number;
  disabled_tools: string[];
  health_status: string;
}

export async function getMcpServerConfig(domain: McpDomain): Promise<McpServerConfigRow> {
  const db = getDb();
  const res = await db.query<McpServerConfigRow>(
    `SELECT domain, display_name, description, is_enabled, timeout_ms, rate_limit_per_min, disabled_tools, health_status
     FROM mcp_server_registry WHERE domain = $1 LIMIT 1`,
    [domain]
  );
  if (res.rows[0]) {
    return {
      ...res.rows[0],
      disabled_tools: Array.isArray(res.rows[0].disabled_tools) ? res.rows[0].disabled_tools : [],
    };
  }
  return {
    domain,
    display_name: domain,
    description: '',
    is_enabled: true,
    timeout_ms: 10000,
    rate_limit_per_min: 60,
    disabled_tools: [],
    health_status: 'healthy',
  };
}
