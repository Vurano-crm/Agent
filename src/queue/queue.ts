import type { AgentRun, RunRepository } from '../runs/types';

/**
 * Freigabe-Queue: die menschliche Kontrollschleife über den Läufen.
 * „Nichts geht ungeprüft raus" — ein Lauf wird erst nach approve() zum
 * Versand freigegeben, execute() markiert die tatsächliche Ausführung.
 */
export class ApprovalQueue {
  constructor(private repo: RunRepository) {}

  listPending(tenantId: string): Promise<AgentRun[]> {
    return this.repo.listByStatus(tenantId, 'pending_approval');
  }

  async approve(runId: string, by: string): Promise<AgentRun> {
    const run = await this.requirePending(runId);
    return this.repo.updateStatus(run.id, 'approved', by);
  }

  async reject(runId: string, by: string): Promise<AgentRun> {
    const run = await this.requirePending(runId);
    return this.repo.updateStatus(run.id, 'rejected', by);
  }

  /** Nach der Freigabe: den Entwurf tatsächlich ausführen/versenden lassen. */
  async markExecuted(runId: string): Promise<AgentRun> {
    const run = await this.repo.get(runId);
    if (!run) throw new Error(`Lauf ${runId} nicht gefunden.`);
    if (run.status !== 'approved') {
      throw new Error(`Lauf ${runId} ist nicht freigegeben (Status: ${run.status}).`);
    }
    return this.repo.updateStatus(run.id, 'executed');
  }

  private async requirePending(runId: string): Promise<AgentRun> {
    const run = await this.repo.get(runId);
    if (!run) throw new Error(`Lauf ${runId} nicht gefunden.`);
    if (run.status !== 'pending_approval') {
      throw new Error(`Lauf ${runId} wartet nicht auf Freigabe (Status: ${run.status}).`);
    }
    return run;
  }
}
