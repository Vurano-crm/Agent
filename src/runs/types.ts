/**
 * Läufe = die Freigabe-Queue. Jede Agenten-Ausführung landet als Zeile in
 * `agent_runs` (siehe 0001_init.sql). Nichts verlässt das System, bevor ein
 * Mensch einen Lauf von `pending_approval` auf `approved` setzt.
 */

export type RunStatus =
  | 'running'
  | 'pending_approval'
  | 'approved'
  | 'rejected'
  | 'executed'
  | 'failed';

export interface AgentRun {
  id: string;
  tenantId: string;
  agentKey: string;
  workflowKey: string;
  status: RunStatus;
  input: unknown;
  output: unknown;
  approvedBy?: string | null;
  createdAt: string;
  decidedAt?: string | null;
}

export interface CreateRunInput {
  tenantId: string;
  agentKey: string;
  workflowKey: string;
  status: RunStatus;
  input: unknown;
  output: unknown;
}

export interface RunRepository {
  create(input: CreateRunInput): Promise<AgentRun>;
  get(id: string): Promise<AgentRun | null>;
  listByStatus(tenantId: string, status: RunStatus): Promise<AgentRun[]>;
  updateStatus(id: string, status: RunStatus, decidedBy?: string): Promise<AgentRun>;
}
