import type { Email } from '../mail/types';
import type { LlmClient, TriageContext, TriageResult } from './types';

/**
 * Deterministische Vorsortierung ohne Sprachmodell. Bewusst einfach:
 * Schlüsselwörter statt Verständnis. Sie ersetzt kein echtes Modell, macht
 * die Engine aber ohne API-Key und ohne Netz Ende-zu-Ende testbar — und setzt
 * dieselben Leitplanken um (verärgerte Absender eskalieren, nichts erfinden).
 */
export class HeuristicLlmClient implements LlmClient {
  async triage(ctx: TriageContext, email: Email): Promise<TriageResult> {
    const text = `${email.subject}\n${email.body}`.toLowerCase();
    const has = (words: string[]) => words.some((w) => text.includes(w));

    const angry = has([
      'inakzeptabel', 'ärgerlich', 'unverschämt', 'umgehend', 'sofort',
      'katastrophe', 'storniere', 'kündige', '!!!', 'enttäuscht', 'frech',
    ]);
    const reklamation = has([
      'reklamation', 'beschwerde', 'falsch', 'fehler', 'doppelt', 'defekt',
      'mangel', 'rückerstattung', 'funktioniert nicht', 'stornier',
    ]);
    const termin = has([
      'termin', 'meeting', 'besprechung', 'beratungsgespräch', 'rückruf',
      'vereinbaren', 'wann hätten sie', 'kalender', 'verfügbar',
    ]);
    const newsletter = has(['newsletter', 'abmelden', 'jetzt online lesen']);
    const isQuestion = email.body.includes('?');

    let category: TriageResult['category'];
    if (reklamation) category = 'reklamation';
    else if (termin) category = 'termin';
    else if (newsletter) category = 'sonstiges';
    else if (isQuestion) category = 'frage';
    else category = 'unklar';

    let urgency: TriageResult['urgency'] = 'normal';
    if (angry || category === 'reklamation') urgency = 'hoch';
    else if (category === 'sonstiges') urgency = 'niedrig';

    // Leitplanke: verärgerte Absender + unklare Fälle brauchen einen Menschen.
    const needsHuman = angry || category === 'unklar';

    const openPoints: string[] = [];
    if (category === 'reklamation') {
      openPoints.push('Auftrags-/Rechnungsnummer und betroffene Position mit Mensch prüfen');
    }
    if (category === 'termin') {
      openPoints.push('Konkreten Terminvorschlag (Datum/Uhrzeit) mit Kalender abgleichen');
    }
    if (category === 'frage' && (text.includes('frist') || text.includes('bis wann'))) {
      openPoints.push('Konkrete Frist erst nach Freigabe nennen — nicht erfinden');
    }

    const anrede = pickString(ctx.tone.anrede) ?? 'Sie';
    const signatur = pickString(ctx.tone.signatur) ?? 'Freundliche Grüsse';
    const name = email.fromName ?? '';

    return {
      category,
      urgency,
      summary: summarize(category, email),
      needsHuman,
      openPoints,
      draftSubject: `Re: ${email.subject}`,
      draftBody: draftBody({ category, needsHuman, openPoints, anrede, signatur, name }),
    };
  }
}

function summarize(category: TriageResult['category'], email: Email): string {
  const map: Record<TriageResult['category'], string> = {
    frage: 'Kundenfrage, benötigt inhaltliche Antwort.',
    reklamation: 'Reklamation — Absender verärgert, dringende Klärung nötig.',
    termin: 'Terminwunsch, Vorschlag mit Kalender abzustimmen.',
    sonstiges: 'Nachricht ohne konkretes Anliegen (z. B. Newsletter).',
    unklar: 'Anliegen nicht eindeutig — sollte ein Mensch sichten.',
  };
  return `${map[category]} Betreff: „${email.subject}".`;
}

function draftBody(p: {
  category: TriageResult['category'];
  needsHuman: boolean;
  openPoints: string[];
  anrede: string;
  signatur: string;
  name: string;
}): string {
  const greeting = p.name ? `Guten Tag ${p.name}` : 'Guten Tag';
  const lines: string[] = [greeting, ''];

  switch (p.category) {
    case 'frage':
      lines.push(
        'vielen Dank für Ihre Anfrage. Wir haben Ihr Anliegen aufgenommen und melden uns',
        'mit den Details zeitnah bei Ihnen.',
      );
      break;
    case 'reklamation':
      lines.push(
        'vielen Dank für Ihre Rückmeldung und entschuldigen Sie die Unannehmlichkeiten.',
        'Wir prüfen den geschilderten Sachverhalt umgehend und melden uns mit einer',
        'verbindlichen Klärung bei Ihnen.',
      );
      break;
    case 'termin':
      lines.push(
        'gerne vereinbaren wir einen Termin mit Ihnen. Wir prüfen die Verfügbarkeit und',
        'schlagen Ihnen zeitnah passende Zeitfenster vor.',
      );
      break;
    default:
      lines.push('vielen Dank für Ihre Nachricht. Wir melden uns bei Ihnen.');
  }

  if (p.openPoints.length > 0) {
    lines.push('', 'Offene Punkte (vor Versand durch Mensch zu klären):');
    for (const pt of p.openPoints) lines.push(`- ${pt}`);
  }
  if (p.needsHuman) {
    lines.push('', '[Hinweis an Team: Fall vor Versand persönlich sichten.]');
  }

  lines.push('', p.signatur);
  return lines.join('\n');
}

function pickString(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}
