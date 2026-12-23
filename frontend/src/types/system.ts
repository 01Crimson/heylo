export interface Readiness {
  ready: boolean;
  version: string;
  database: { status: 'up' | 'down' | 'needs_migration'; latency_ms: number | null };
  redis: { status: 'up' | 'down'; latency_ms: number | null };
}
