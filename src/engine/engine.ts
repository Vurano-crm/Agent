import { buildContext, type BrainStore } from '../brain/context';
import type { MailAdapter } from '../mail/types';
import type { LlmClient, TriageResult } from '../llm/types';
import type { AgentRun, RunRepository } from '../runs/types';
import { loadAgent, type AgentDefinition } from '../agents/loader';

export interface EngineDeps {
  brain: BrainStore;
  mail: MailAdapter;
  llm: LlmClient;
  runs: RunRepository;
}

export interface TriageRunSummary {
  run: AgentRun;
  emailId: string;
  triage: TriageResult;
  draftId: string | null;
}

/**
 * Ausführungs-Engine für den Agenten „Support-Vorsortierung".
 *
 * Setzt den Workflow aus der YAML-Definition um:
 *  1. eingang-lesen   → Mail-Adapter: ungelesene Anfragen
 *  2. einordnen       → LLM: Kategorie, Dringlichkeit, offene Punkte
 *  3. entwurf-schreiben → Antwortentwurf; nur als Draft (nie Versand)
 *  4. vorlegen        → Lauf mit Status pending_approval in die Freigabe-Queue
 *
 * Die Engine baut den Kontext strikt pro Mandant (buildContext) und erzwingt
 * die Leitplanke „nichts geht ungeprüft raus": jeder Lauf endet als
 * pending_approval, es gibt hier keinen Versand-Pfad.
 */
export async function runSupportVorsortierung(
  deps: EngineDeps,
  tenantId: string,
): Promise<TriageRunSummary[]> {
  const agent: AgentDefinition = loadAgent('support-vorsortierung');
  const ctx = await buildContext(deps.brain, tenantId, agent.key, agent.rolle, agent.leitplanken);
  const profile = await deps.brain.getProfile(tenantId);

  const emails = await deps.mail.listUnread(tenantId);
  const results: TriageRunSummary[] = [];

  for (const email of emails) {
    const triageCtx = {
      system: ctx.system,
      knowledge: ctx.knowledge,
      tone: profile.tone as Record<string, unknown>,
    };

    let triage: TriageResult;
    try {
      triage = await deps.llm.triage(triageCtx, email);
    } catch (err) {
      // Ein fehlgeschlagener Einzelfall darf den Lauf nicht abbrechen: als
      // fehlerhaften, menschlich zu sichtenden Lauf ablegen.
      const run = await deps.runs.create({
        tenantId,
        agentKey: agent.key,
        workflowKey: 'vorlegen',
        status: 'failed',
        input: email,
        output: { error: String(err instanceof Error ? err.message : err) },
      });
      results.push({ run, emailId: email.id, triage: fallbackTriage(email.subject), draftId: null });
      continue;
    }

    // entwurf-schreiben: Entwurf nur anlegen, wenn kein reiner Mensch-Fall.
    // Leitplanke: unklare Fälle unsortiert lassen, kein automatischer Entwurf.
    let draftId: string | null = null;
    if (triage.category !== 'unklar') {
      const draft = await deps.mail.createDraft(tenantId, {
        inReplyTo: email.id,
        to: email.from,
        subject: triage.draftSubject,
        body: triage.draftBody,
      });
      draftId = draft.id;
    }

    // vorlegen: Lauf in die Freigabe-Queue. IMMER pending_approval.
    const run = await deps.runs.create({
      tenantId,
      agentKey: agent.key,
      workflowKey: 'vorlegen',
      status: 'pending_approval',
      input: {
        emailId: email.id,
        from: email.from,
        subject: email.subject,
      },
      output: {
        category: triage.category,
        urgency: triage.urgency,
        summary: triage.summary,
        needsHuman: triage.needsHuman,
        openPoints: triage.openPoints,
        draftId,
        draft: draftId ? { subject: triage.draftSubject, body: triage.draftBody } : null,
      },
    });

    results.push({ run, emailId: email.id, triage, draftId });
  }

  return results;
}

function fallbackTriage(subject: string): TriageResult {
  return {
    category: 'unklar',
    urgency: 'normal',
    summary: `Vorsortierung fehlgeschlagen für „${subject}".`,
    needsHuman: true,
    openPoints: ['Fehlerhaften Lauf manuell sichten'],
    draftSubject: `Re: ${subject}`,
    draftBody: '',
  };
}
