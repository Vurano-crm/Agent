import 'dotenv/config';

/** Zentrale Konfiguration aus Umgebungsvariablen. */
export interface Config {
  supabaseUrl?: string;
  supabaseServiceKey?: string;
  anthropicApiKey?: string;
  model: string;
  tenantId: string;
}

export const DEMO_TENANT_ID = '00000000-0000-0000-0000-000000000001';

export function loadConfig(): Config {
  return {
    supabaseUrl: process.env.SUPABASE_URL,
    supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.AGENT_MODEL ?? 'claude-sonnet-4-6',
    tenantId: process.env.TENANT_ID ?? DEMO_TENANT_ID,
  };
}

export function hasSupabase(cfg: Config): boolean {
  return Boolean(cfg.supabaseUrl && cfg.supabaseServiceKey);
}

export function hasClaude(cfg: Config): boolean {
  return Boolean(cfg.anthropicApiKey);
}
