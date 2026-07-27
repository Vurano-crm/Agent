/**
 * Kontext-Aufbau: macht aus Brain-Daten den Prompt eines Agenten-Laufs.
 *
 * Kern der Kontext-Trennung: hier — und NUR hier — wird entschieden, was ein
 * Agent zu sehen bekommt. Eingabe ist immer genau ein tenantId; es gibt keinen
 * Codepfad, der Wissen mehrerer Mandanten mischt.
 */

export interface AgentContext {
  system: string;
  knowledge: string[];
}

export interface BrainStore {
  getProfile(tenantId: string): Promise<{ company: object; tone: object; noGos: string[] }>;
  searchKnowledge(tenantId: string, agentKey: string, query: string): Promise<string[]>;
}

export async function buildContext(
  store: BrainStore,
  tenantId: string,
  agentKey: string,
  roleDescription: string,
  guardrails: string[],
): Promise<AgentContext> {
  const profile = await store.getProfile(tenantId);
  const knowledge = await store.searchKnowledge(tenantId, agentKey, roleDescription);

  const system = [
    roleDescription.trim(),
    '',
    '## Mandant',
    JSON.stringify(profile.company),
    '',
    '## Tonalität',
    JSON.stringify(profile.tone),
    '',
    '## Harte Regeln (nicht verhandelbar)',
    ...profile.noGos.map((r) => `- ${r}`),
    ...guardrails.map((r) => `- ${r}`),
  ].join('\n');

  return { system, knowledge };
}
