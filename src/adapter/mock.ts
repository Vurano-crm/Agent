import type { CrmAdapter, HistoryEvent, Quote, TaskInput } from './types';

/**
 * Mock-Adapter: liefert Testdaten, bis die VURANO-APP-Anbindung existiert.
 * Damit sind Agenten-Workflows heute schon Ende-zu-Ende testbar.
 */
export class MockCrmAdapter implements CrmAdapter {
  async getOpenQuotes(_tenantId: string, olderThanDays: number): Promise<Quote[]> {
    const sentAt = new Date();
    sentAt.setDate(sentAt.getDate() - olderThanDays - 3);
    return [
      {
        id: 'q-1001',
        customerId: 'c-42',
        customerName: 'Muster Treuhand AG',
        title: 'Jahresabschluss & Steuererklärung 2026',
        totalNet: 4800,
        currency: 'CHF',
        sentAt: sentAt.toISOString(),
        followedUpAt: null,
      },
    ];
  }

  async getCustomerHistory(_tenantId: string, customerId: string): Promise<HistoryEvent[]> {
    return [
      { at: new Date().toISOString(), kind: 'email', summary: `Angebot an ${customerId} versendet` },
      { at: new Date().toISOString(), kind: 'call', summary: 'Erstgespräch, Interesse an Mandatsübernahme' },
    ];
  }

  async createTask(_tenantId: string, task: TaskInput): Promise<{ id: string }> {
    console.log('[mock] Aufgabe angelegt:', task.title);
    return { id: `t-${Date.now()}` };
  }
}
