/**
 * CLI für die Vurano-Agenten.
 *
 *   npm run agent run                  Support-Vorsortierung ausführen
 *   npm run agent queue                Offene Läufe (pending_approval) listen
 *   npm run agent approve <runId>      Lauf freigeben
 *   npm run agent reject  <runId>      Lauf ablehnen
 *
 * Ohne Supabase-Konfiguration läuft alles In-Memory — dann sind `queue`,
 * `approve` und `reject` nur innerhalb desselben Prozesses sinnvoll (die
 * In-Memory-Läufe überleben keinen zweiten Aufruf). Mit gesetzten
 * SUPABASE_*-Variablen persistieren die Läufe in `agent_runs`.
 */
import { loadConfig } from './config';
import { buildDeps } from './engine/deps';
import { runSupportVorsortierung } from './engine/engine';
import { ApprovalQueue } from './queue/queue';

async function main() {
  const [command, arg] = process.argv.slice(2);
  const cfg = loadConfig();
  const built = buildDeps(cfg);
  const { deps } = built;
  const tenantId = cfg.tenantId;

  const mode = `${built.live ? 'Supabase' : 'In-Memory'} / ${built.usingClaude ? 'Claude' : 'Heuristik'}`;

  switch (command) {
    case 'run': {
      console.log(`▶ Support-Vorsortierung (${mode}), Mandant ${tenantId}`);
      const results = await runSupportVorsortierung(deps, tenantId);
      for (const r of results) {
        console.log(
          `  ${r.run.id.slice(0, 8)}  [${r.triage.urgency}] ${r.triage.category}  ` +
            `${r.draftId ? `Entwurf ${r.draftId}` : 'kein Entwurf'}`,
        );
      }
      console.log(`${results.length} Läufe als pending_approval angelegt.`);
      if (!built.live) console.log('Hinweis: In-Memory — für persistente Queue SUPABASE_* setzen.');
      break;
    }
    case 'queue': {
      const queue = new ApprovalQueue(deps.runs);
      const pending = await queue.listPending(tenantId);
      console.log(`Offene Läufe: ${pending.length}`);
      for (const run of pending) {
        const out = run.output as { category?: string; summary?: string };
        console.log(`  ${run.id}  ${out.category ?? ''}  ${out.summary ?? ''}`);
      }
      break;
    }
    case 'approve':
    case 'reject': {
      if (!arg) throw new Error(`Bitte Lauf-ID angeben: npm run agent ${command} <runId>`);
      const queue = new ApprovalQueue(deps.runs);
      const run = command === 'approve'
        ? await queue.approve(arg, 'cli')
        : await queue.reject(arg, 'cli');
      console.log(`Lauf ${run.id} → ${run.status}`);
      break;
    }
    default:
      console.log('Befehle: run | queue | approve <runId> | reject <runId>');
      process.exit(command ? 1 : 0);
  }
}

main().catch((err) => {
  console.error('Fehler:', err instanceof Error ? err.message : err);
  process.exit(1);
});
