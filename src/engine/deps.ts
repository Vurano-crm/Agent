import { type Config, hasClaude, hasSupabase } from '../config';
import { InMemoryBrainStore, SupabaseBrainStore } from '../brain/store';
import { MockMailAdapter } from '../mail/mock';
import { ClaudeLlmClient } from '../llm/claude';
import { HeuristicLlmClient } from '../llm/heuristic';
import { InMemoryRunRepository } from '../runs/memory';
import { SupabaseRunRepository } from '../runs/supabase';
import type { EngineDeps } from './engine';

/** Seed-Daten für den Demo-Mandanten (In-Memory-Brain). */
export function demoBrainSeed() {
  return {
    company: {
      name: 'Vurano Treuhand',
      branche: 'Treuhand & Kanzlei',
      zielgruppe: 'KMU und Privatpersonen in der Schweiz',
      markt: 'Schweiz',
    },
    tone: {
      sprache: 'Deutsch (Schweiz)',
      anrede: 'Sie',
      stil: 'freundlich, klar, professionell, nicht anbiedernd',
      signatur: 'Freundliche Grüsse\nIhr Vurano-Team',
    },
    noGos: [
      'Keine Preise, Fristen oder rechtlichen Zusagen ohne Freigabe nennen',
      'Keine Kundendaten an Dritte weitergeben',
    ],
    knowledge: [
      {
        agentKey: 'support-vorsortierung',
        title: 'Prozess Reklamation',
        content:
          'Reklamationen immer als dringend behandeln, sachlich entschuldigen, Klärung ' +
          'zusagen, aber keine Schuld/Erstattung ohne interne Prüfung bestätigen.',
      },
      {
        agentKey: null,
        title: 'Beispiel Begrüssung',
        content: 'Kunden mit „Guten Tag [Name]" ansprechen, Sie-Form, Schweizer Rechtschreibung (ss statt ß).',
      },
    ],
  };
}

export interface BuiltDeps {
  deps: EngineDeps;
  /** true, wenn gegen das echte Brain/echte Läufe gearbeitet wird. */
  live: boolean;
  usingClaude: boolean;
}

/**
 * Baut die Abhängigkeiten je nach Konfiguration:
 *  - Supabase, wenn URL + Service-Key gesetzt sind; sonst In-Memory (seeded).
 *  - Claude, wenn API-Key gesetzt ist; sonst deterministische Heuristik.
 * Mail bleibt immer der Mock (echtes Postfach folgt später).
 */
export function buildDeps(cfg: Config, opts: { forceMemory?: boolean } = {}): BuiltDeps {
  const useSupabase = !opts.forceMemory && hasSupabase(cfg);
  const useClaude = hasClaude(cfg);

  const brain = useSupabase
    ? new SupabaseBrainStore(cfg.supabaseUrl!, cfg.supabaseServiceKey!)
    : seededBrain(cfg.tenantId);

  const runs = useSupabase
    ? new SupabaseRunRepository(cfg.supabaseUrl!, cfg.supabaseServiceKey!)
    : new InMemoryRunRepository();

  const llm = useClaude
    ? new ClaudeLlmClient(cfg.anthropicApiKey!, cfg.model)
    : new HeuristicLlmClient();

  return {
    deps: { brain, mail: new MockMailAdapter(), llm, runs },
    live: useSupabase,
    usingClaude: useClaude,
  };
}

function seededBrain(tenantId: string): InMemoryBrainStore {
  const brain = new InMemoryBrainStore();
  brain.seed(tenantId, demoBrainSeed());
  return brain;
}
