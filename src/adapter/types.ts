/**
 * CRM/ERP-Adapter-Schnittstelle.
 *
 * Agenten kennen ausschließlich dieses Interface. Welche Datenquelle dahinter
 * liegt (Mock, CSV, später die VURANO-APP-API), entscheidet die Konfiguration —
 * kein Agent muss dafür angefasst werden.
 */

export interface Quote {
  id: string;
  customerId: string;
  customerName: string;
  title: string;
  totalNet: number;
  currency: string;
  sentAt: string; // ISO-Datum
  followedUpAt: string | null;
}

export interface HistoryEvent {
  at: string; // ISO-Datum
  kind: 'quote' | 'invoice' | 'email' | 'call' | 'note' | 'complaint';
  summary: string;
}

export interface TaskInput {
  title: string;
  note?: string;
  dueAt?: string;
}

export interface CrmAdapter {
  /** Offene Angebote, die älter als `olderThanDays` sind und keinen Nachfass hatten. */
  getOpenQuotes(tenantId: string, olderThanDays: number): Promise<Quote[]>;

  /** Chronologische Historie eines Kunden (neueste zuerst). */
  getCustomerHistory(tenantId: string, customerId: string): Promise<HistoryEvent[]>;

  /** Aufgabe im Zielsystem anlegen (z. B. „Kunde X anrufen"). */
  createTask(tenantId: string, task: TaskInput): Promise<{ id: string }>;
}
