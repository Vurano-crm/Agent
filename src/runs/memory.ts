import { randomUUID } from 'node:crypto';
import type { AgentRun, CreateRunInput, RunRepository, RunStatus } from './types';

/** In-Memory-Läufe für Offline-/E2E-Tests. */
export class InMemoryRunRepository implements RunRepository {
  private runs = new Map<string, AgentRun>();

  async create(input: CreateRunInput): Promise<AgentRun> {
    const run: AgentRun = {
      id: randomUUID(),
      ...input,
      approvedBy: null,
      createdAt: new Date().toISOString(),
      decidedAt: null,
    };
    this.runs.set(run.id, run);
    return run;
  }

  async get(id: string): Promise<AgentRun | null> {
    return this.runs.get(id) ?? null;
  }

  async listByStatus(tenantId: string, status: RunStatus): Promise<AgentRun[]> {
    return [...this.runs.values()]
      .filter((r) => r.tenantId === tenantId && r.status === status)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async updateStatus(id: string, status: RunStatus, decidedBy?: string): Promise<AgentRun> {
    const run = this.runs.get(id);
    if (!run) throw new Error(`Lauf ${id} nicht gefunden.`);
    const decided: RunStatus[] = ['approved', 'rejected', 'executed'];
    const updated: AgentRun = {
      ...run,
      status,
      approvedBy: decidedBy ?? run.approvedBy ?? null,
      decidedAt: decided.includes(status) ? new Date().toISOString() : run.decidedAt ?? null,
    };
    this.runs.set(id, updated);
    return updated;
  }
}
