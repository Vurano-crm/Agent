import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BrainStore } from './context';

/**
 * Zwei austauschbare Brain-Implementierungen hinter einem Interface:
 *  - SupabaseBrainStore: liest das echte Brain (Tabellen aus 0001_init.sql).
 *  - InMemoryBrainStore: seed-basiert, für Offline-/E2E-Tests ohne Netz.
 *
 * Beide bekommen immer genau eine tenant_id herein — es gibt keinen Codepfad,
 * der Wissen mehrerer Mandanten mischt (Kern der Kontext-Trennung).
 */

export interface BrainSeed {
  company: Record<string, unknown>;
  tone: Record<string, unknown>;
  noGos: string[];
  knowledge: Array<{ agentKey: string | null; title: string; content: string }>;
}

export class InMemoryBrainStore implements BrainStore {
  private seeds = new Map<string, BrainSeed>();

  seed(tenantId: string, seed: BrainSeed): void {
    this.seeds.set(tenantId, seed);
  }

  async getProfile(tenantId: string) {
    const s = this.require(tenantId);
    return { company: s.company, tone: s.tone, noGos: s.noGos };
  }

  async searchKnowledge(tenantId: string, agentKey: string, _query: string): Promise<string[]> {
    const s = this.require(tenantId);
    return s.knowledge
      .filter((k) => k.agentKey === null || k.agentKey === agentKey)
      .map((k) => `${k.title}: ${k.content}`);
  }

  private require(tenantId: string): BrainSeed {
    const s = this.seeds.get(tenantId);
    if (!s) throw new Error(`Kein Brain-Profil für Mandant ${tenantId} hinterlegt.`);
    return s;
  }
}

export class SupabaseBrainStore implements BrainStore {
  private db: SupabaseClient;

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  async getProfile(tenantId: string) {
    const { data, error } = await this.db
      .from('brain_profiles')
      .select('company, tone, no_gos')
      .eq('tenant_id', tenantId)
      .single();
    if (error) throw new Error(`Brain-Profil laden fehlgeschlagen: ${error.message}`);
    return {
      company: (data.company ?? {}) as object,
      tone: (data.tone ?? {}) as object,
      noGos: (data.no_gos ?? []) as string[],
    };
  }

  async searchKnowledge(tenantId: string, agentKey: string, _query: string): Promise<string[]> {
    const { data, error } = await this.db
      .from('knowledge_entries')
      .select('title, content, agent_key')
      .eq('tenant_id', tenantId)
      .or(`agent_key.is.null,agent_key.eq.${agentKey}`);
    if (error) throw new Error(`Wissen laden fehlgeschlagen: ${error.message}`);
    return (data ?? []).map((k) => `${k.title}: ${k.content}`);
  }
}
