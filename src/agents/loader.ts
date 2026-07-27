import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import yaml from 'js-yaml';

/**
 * Lädt eine Agenten-Definition aus agents/<key>.yaml. Die Definition ist die
 * einzige Wahrheit über Rolle, Workflow, Werkzeuge und Leitplanken — die
 * Engine liest sie, statt sie im Code zu duplizieren.
 */

export interface WorkflowStep {
  schritt: string;
  tun: string;
}

export interface AgentDefinition {
  key: string;
  schwerpunkt: string;
  name: string;
  beschreibung: string;
  rolle: string;
  workflow: WorkflowStep[];
  werkzeuge: string[];
  leitplanken: string[];
}

const AGENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'agents');

export function loadAgent(key: string): AgentDefinition {
  const path = join(AGENTS_DIR, `${key}.yaml`);
  const raw = yaml.load(readFileSync(path, 'utf8')) as Partial<AgentDefinition> | undefined;

  if (!raw || typeof raw !== 'object') {
    throw new Error(`Agenten-Definition ${key} ist leer oder ungültig.`);
  }
  for (const field of ['key', 'name', 'rolle'] as const) {
    if (!raw[field]) throw new Error(`Agenten-Definition ${key}: Feld "${field}" fehlt.`);
  }
  return {
    key: raw.key!,
    schwerpunkt: raw.schwerpunkt ?? 'Allgemein',
    name: raw.name!,
    beschreibung: raw.beschreibung ?? '',
    rolle: raw.rolle!,
    workflow: raw.workflow ?? [],
    werkzeuge: raw.werkzeuge ?? [],
    leitplanken: raw.leitplanken ?? [],
  };
}
