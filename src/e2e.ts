/**
 * Ende-zu-Ende-Durchlauf der Support-Vorsortierung — in einem Prozess, ohne
 * Netz. Zeigt die ganze Kette: Postfach lesen → einordnen → Entwurf →
 * Freigabe-Queue → Mensch entscheidet. Am Ende harte Zusicherungen (Invarianten
 * der Architektur). Exit-Code != 0, wenn eine Invariante verletzt ist.
 *
 *   npm run e2e
 */
import { loadConfig } from './config';
import { buildDeps } from './engine/deps';
import { runSupportVorsortierung } from './engine/engine';
import { ApprovalQueue } from './queue/queue';
import type { MockMailAdapter } from './mail/mock';

const checks: Array<{ name: string; ok: boolean }> = [];
function expect(name: string, ok: boolean) {
  checks.push({ name, ok });
  console.log(`  ${ok ? '✓' : '✗'} ${name}`);
}

async function main() {
  const cfg = loadConfig();
  const built = buildDeps(cfg, { forceMemory: true }); // E2E immer offline & deterministisch
  const { deps } = built;
  const tenantId = cfg.tenantId;

  console.log('== Support-Vorsortierung: Ende-zu-Ende ==');
  console.log(`Mandant: ${tenantId}`);
  console.log(`LLM: ${built.usingClaude ? 'Claude' : 'Heuristik (offline)'}\n`);

  // 1) Lauf
  console.log('1) Posteingang sichten & Entwürfe vorlegen');
  const results = await runSupportVorsortierung(deps, tenantId);
  for (const r of results) {
    const draft = r.draftId ? `→ ${r.draftId}` : '→ (kein Entwurf: braucht Mensch)';
    console.log(
      `   [${r.triage.urgency.toUpperCase().padEnd(7)}] ${r.triage.category.padEnd(11)} ` +
        `${r.emailId}  ${draft}`,
    );
    if (r.triage.openPoints.length) {
      for (const p of r.triage.openPoints) console.log(`        offen: ${p}`);
    }
  }

  // 2) Freigabe-Queue
  console.log('\n2) Freigabe-Queue (pending_approval)');
  const queue = new ApprovalQueue(deps.runs);
  const pending = await queue.listPending(tenantId);
  for (const run of pending) {
    const out = run.output as { category: string; summary: string };
    console.log(`   ${run.id.slice(0, 8)}  ${out.category.padEnd(11)} ${out.summary}`);
  }

  // 3) Mensch entscheidet: ersten freigeben, Reklamation ablehnen (Korrektur nötig)
  console.log('\n3) Mensch entscheidet');
  const first = pending[0];
  const reklamation = pending.find((r) => (r.output as { category: string }).category === 'reklamation');
  let approved, rejected, executed;
  if (first) {
    approved = await queue.approve(first.id, 'ralph@vurano.de');
    console.log(`   freigegeben: ${approved.id.slice(0, 8)} (durch ${approved.approvedBy})`);
    executed = await queue.markExecuted(first.id);
    console.log(`   ausgeführt:  ${executed.id.slice(0, 8)} → Status ${executed.status}`);
  }
  if (reklamation && reklamation.id !== first?.id) {
    rejected = await queue.reject(reklamation.id, 'ralph@vurano.de');
    console.log(`   abgelehnt:   ${rejected.id.slice(0, 8)} (Reklamation braucht persönliche Antwort)`);
  }

  // 4) Invarianten
  console.log('\n4) Invarianten der Architektur');
  const mail = deps.mail as MockMailAdapter;

  expect('Für jede Anfrage entstand ein Lauf', results.length === 4);
  expect(
    'Jeder Lauf startete als pending_approval oder failed',
    results.every((r) => ['pending_approval', 'failed'].includes(r.run.status)),
  );
  expect(
    'Kein Entwurf für den unklaren/Newsletter-Fall automatisch beantwortet? (unklar ohne Draft)',
    results.filter((r) => r.triage.category === 'unklar').every((r) => r.draftId === null),
  );
  expect(
    'Verärgerte Reklamation als hoch + needsHuman markiert',
    results.some((r) => r.triage.category === 'reklamation' && r.triage.urgency === 'hoch' && r.triage.needsHuman),
  );
  expect(
    'Mail-Adapter hat NUR Entwürfe angelegt (nichts versendet)',
    mail.drafts.length === results.filter((r) => r.draftId !== null).length && mail.drafts.length > 0,
  );
  expect('Freigabe hob Status auf approved→executed', executed?.status === 'executed');
  expect('Ablehnung setzte Status auf rejected', rejected?.status === 'rejected');
  expect(
    'Nach Entscheidungen ist die Queue kürzer',
    (await queue.listPending(tenantId)).length === pending.length - (rejected ? 2 : 1),
  );

  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${failed.length === 0 ? 'PASS' : 'FAIL'} — ${checks.length - failed.length}/${checks.length} Invarianten erfüllt`);
  if (failed.length > 0) process.exit(1);
}

main().catch((err) => {
  console.error('E2E-Fehler:', err);
  process.exit(1);
});
