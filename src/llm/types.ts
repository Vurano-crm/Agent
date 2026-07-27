import type { Email } from '../mail/types';

/** Ergebnis der Vorsortierung einer einzelnen Anfrage. */
export interface TriageResult {
  category: 'frage' | 'reklamation' | 'termin' | 'sonstiges' | 'unklar';
  urgency: 'hoch' | 'normal' | 'niedrig';
  summary: string;
  /** true = Fall an einen Menschen eskalieren, nicht automatisch entwerfen. */
  needsHuman: boolean;
  /** Offene Punkte, die NICHT erfunden werden dürfen (fehlende Infos). */
  openPoints: string[];
  draftSubject: string;
  draftBody: string;
}

export interface TriageContext {
  /** Systemprompt-Baustein aus Rolle + Brain-Profil + Leitplanken. */
  system: string;
  /** Relevantes Wissen aus dem Brain des Mandanten. */
  knowledge: string[];
  /** Anrede/Signatur aus der Tonalität, für Fallbacks. */
  tone: Record<string, unknown>;
}

/**
 * Ein Sprachmodell-Client. Zwei Implementierungen:
 *  - ClaudeLlmClient: echtes Modell (Anthropic SDK).
 *  - HeuristicLlmClient: deterministisch, ohne Netz — hält die Engine
 *    Ende-zu-Ende testbar und dient als Fallback ohne API-Key.
 */
export interface LlmClient {
  triage(ctx: TriageContext, email: Email): Promise<TriageResult>;
}
