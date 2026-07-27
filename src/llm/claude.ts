import Anthropic from '@anthropic-ai/sdk';
import type { Email } from '../mail/types';
import type { LlmClient, TriageContext, TriageResult } from './types';

/**
 * Echtes Sprachmodell über das Anthropic SDK. Der Aufruf ist bewusst eng
 * geführt: strukturierte JSON-Ausgabe, kein freies Handeln. Die Leitplanken
 * stehen im Systemprompt (aus dem Brain gebaut) und werden zusätzlich nach der
 * Antwort geprüft (nichts wird versendet — das erledigt ohnehin nur der
 * Mail-Adapter über createDraft).
 */
export class ClaudeLlmClient implements LlmClient {
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model: string) {
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async triage(ctx: TriageContext, email: Email): Promise<TriageResult> {
    const system = [
      ctx.system,
      '',
      '## Relevantes Wissen',
      ...(ctx.knowledge.length ? ctx.knowledge.map((k) => `- ${k}`) : ['- (kein spezifisches Wissen)']),
      '',
      'Antworte AUSSCHLIESSLICH mit einem JSON-Objekt in genau diesem Schema:',
      '{',
      '  "category": "frage|reklamation|termin|sonstiges|unklar",',
      '  "urgency": "hoch|normal|niedrig",',
      '  "summary": "1-2 Sätze",',
      '  "needsHuman": true|false,',
      '  "openPoints": ["fehlende Infos, die NICHT erfunden werden dürfen"],',
      '  "draftSubject": "Betreff des Antwortentwurfs",',
      '  "draftBody": "Antwortentwurf im Ton des Mandanten"',
      '}',
      'Erfinde keine Preise, Fristen oder Zusagen. Verärgerte Absender: needsHuman=true, urgency=hoch.',
    ].join('\n');

    const user = [
      `Von: ${email.fromName ?? ''} <${email.from}>`,
      `Betreff: ${email.subject}`,
      '',
      email.body,
    ].join('\n');

    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system,
      messages: [{ role: 'user', content: user }],
    });

    const text = res.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('');

    return parseTriage(text);
  }
}

function parseTriage(text: string): TriageResult {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`Modellantwort enthielt kein JSON: ${text.slice(0, 200)}`);
  }
  const parsed = JSON.parse(text.slice(start, end + 1)) as Partial<TriageResult>;
  return {
    category: (parsed.category ?? 'unklar') as TriageResult['category'],
    urgency: (parsed.urgency ?? 'normal') as TriageResult['urgency'],
    summary: parsed.summary ?? '',
    needsHuman: parsed.needsHuman ?? true,
    openPoints: parsed.openPoints ?? [],
    draftSubject: parsed.draftSubject ?? 'Re:',
    draftBody: parsed.draftBody ?? '',
  };
}
