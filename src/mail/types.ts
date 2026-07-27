/**
 * Mail-Adapter-Schnittstelle.
 *
 * Wie beim CRM-Adapter kennt der Agent nur dieses Interface. Ob dahinter ein
 * echtes Postfach (IMAP/Graph/Gmail) oder der Mock liegt, entscheidet die
 * Konfiguration. Wichtig: `createDraft` legt IMMER nur einen Entwurf an —
 * es gibt bewusst keine `send`-Funktion im Interface.
 */

export interface Email {
  id: string;
  from: string;
  fromName?: string;
  subject: string;
  body: string;
  receivedAt: string; // ISO-Datum
}

export interface DraftInput {
  /** ID der Nachricht, auf die geantwortet wird. */
  inReplyTo: string;
  to: string;
  subject: string;
  body: string;
}

export interface MailAdapter {
  /** Neue, ungelesene Nachrichten des Mandanten (älteste zuerst). */
  listUnread(tenantId: string): Promise<Email[]>;

  /** Antwort-Entwurf anlegen. Versendet NICHT. Gibt die Entwurfs-ID zurück. */
  createDraft(tenantId: string, draft: DraftInput): Promise<{ id: string }>;
}
