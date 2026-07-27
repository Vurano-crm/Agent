import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AgentRun, CreateRunInput, RunRepository, RunStatus } from './types';

/** Läufe in der echten `agent_runs`-Tabelle. */
export class SupabaseRunRepository implements RunRepository {
  private db: SupabaseClient;

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  async create(input: CreateRunInput): Promise<AgentRun> {
    const { data, error } = await this.db
      .from('agent_runs')
      .insert({
        tenant_id: input.tenantId,
        agent_key: input.agentKey,
        workflow_key: input.workflowKey,
        status: input.status,
        input: input.input,
        output: input.output,
      })
      .select()
      .single();
    if (error) throw new Error(`Lauf anlegen fehlgeschlagen: ${error.message}`);
    return mapRow(data);
  }

  async get(id: string): Promise<AgentRun | null> {
    const { data, error } = await this.db.from('agent_runs').select().eq('id', id).maybeSingle();
    if (error) throw new Error(`Lauf lesen fehlgeschlagen: ${error.message}`);
    return data ? mapRow(data) : null;
  }

  async listByStatus(tenantId: string, status: RunStatus): Promise<AgentRun[]> {
    const { data, error } = await this.db
      .from('agent_runs')
      .select()
      .eq('tenant_id', tenantId)
      .eq('status', status)
      .order('created_at', { ascending: true });
    if (error) throw new Error(`Läufe lesen fehlgeschlagen: ${error.message}`);
    return (data ?? []).map(mapRow);
  }

  async updateStatus(id: string, status: RunStatus, decidedBy?: string): Promise<AgentRun> {
    const decided: RunStatus[] = ['approved', 'rejected', 'executed'];
    const patch: Record<string, unknown> = { status };
    if (decidedBy !== undefined) patch.approved_by = decidedBy;
    if (decided.includes(status)) patch.decided_at = new Date().toISOString();

    const { data, error } = await this.db
      .from('agent_runs')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) throw new Error(`Lauf-Status setzen fehlgeschlagen: ${error.message}`);
    return mapRow(data);
  }
}

function mapRow(row: Record<string, unknown>): AgentRun {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    agentKey: row.agent_key as string,
    workflowKey: row.workflow_key as string,
    status: row.status as RunStatus,
    input: row.input,
    output: row.output,
    approvedBy: (row.approved_by as string | null) ?? null,
    createdAt: row.created_at as string,
    decidedAt: (row.decided_at as string | null) ?? null,
  };
}
