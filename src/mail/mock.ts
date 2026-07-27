import type { DraftInput, Email, MailAdapter } from './types';

/**
 * Mock-Postfach: ein realistischer, gemischter Posteingang, damit die
 * Support-Vorsortierung heute schon Ende-zu-Ende läuft. Angelegte Entwürfe
 * werden gesammelt (nie versendet) und lassen sich für Tests auslesen.
 */
export class MockMailAdapter implements MailAdapter {
  readonly drafts: Array<DraftInput & { id: string }> = [];
  private inbox: Email[];

  constructor(inbox?: Email[]) {
    this.inbox = inbox ?? MockMailAdapter.sampleInbox();
  }

  async listUnread(_tenantId: string): Promise<Email[]> {
    return [...this.inbox];
  }

  async createDraft(_tenantId: string, draft: DraftInput): Promise<{ id: string }> {
    const id = `draft-${this.drafts.length + 1}`;
    this.drafts.push({ ...draft, id });
    return { id };
  }

  static sampleInbox(): Email[] {
    const now = Date.now();
    const iso = (minAgo: number) => new Date(now - minAgo * 60_000).toISOString();
    return [
      {
        id: 'm-1',
        from: 'anna.keller@example.ch',
        fromName: 'Anna Keller',
        subject: 'Frage zur Jahresrechnung',
        body:
          'Guten Tag\n\nkönnen Sie mir sagen, bis wann ich die Unterlagen für die ' +
          'Jahresrechnung 2026 einreichen muss? Danke und freundliche Grüsse\nAnna Keller',
        receivedAt: iso(180),
      },
      {
        id: 'm-2',
        from: 'r.brunner@example.ch',
        fromName: 'Robert Brunner',
        subject: 'Reklamation – falsche Rechnung!!!',
        body:
          'Sehr geehrte Damen und Herren,\n\ndas ist inakzeptabel. Auf meiner letzten ' +
          'Rechnung wurde eine Position doppelt verrechnet. Ich erwarte umgehend eine ' +
          'Korrektur, sonst storniere ich das Mandat. Das ist wirklich ärgerlich.\n\nR. Brunner',
        receivedAt: iso(95),
      },
      {
        id: 'm-3',
        from: 'sophie.meier@example.ch',
        fromName: 'Sophie Meier',
        subject: 'Terminanfrage Beratungsgespräch',
        body:
          'Hallo\n\nich würde gerne einen Termin für ein Beratungsgespräch vereinbaren. ' +
          'Nächste Woche wäre es mir am liebsten. Wann hätten Sie Zeit?\n\nBeste Grüsse, Sophie Meier',
        receivedAt: iso(60),
      },
      {
        id: 'm-4',
        from: 'newsletter@branchenverband.ch',
        fromName: 'Branchenverband',
        subject: 'Ihr monatlicher Branchen-Newsletter',
        body: 'Die neusten Nachrichten aus der Treuhand-Branche. Jetzt online lesen.',
        receivedAt: iso(30),
      },
    ];
  }
}
