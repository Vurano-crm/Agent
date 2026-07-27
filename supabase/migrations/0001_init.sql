-- Vurano Brain — Grundschema
-- Jede Tabelle trägt tenant_id; RLS erzwingt die Mandanten-Trennung.

create extension if not exists "pgcrypto";

-- Mandanten (später: Kunden von Vurano; heute: Vurano selbst als erster Mandant)
create table tenants (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);

-- Profil: wer ist der Mandant, wie klingt er, was ist tabu
create table brain_profiles (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  company     jsonb not null default '{}',   -- Firma, Branche, Zielgruppe, Märkte
  tone        jsonb not null default '{}',   -- Tonalität, Sprache, Anrede, Beispiele
  no_gos      text[] not null default '{}',  -- harte Verbote für alle Agenten
  updated_at  timestamptz not null default now(),
  unique (tenant_id)
);

-- Wissen: Prozesse, Regeln, Beispiele — wächst durch Feedback
create table knowledge_entries (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  kind        text not null check (kind in ('process', 'rule', 'example')),
  agent_key   text,                          -- null = gilt für alle Agenten
  title       text not null,
  content     text not null,
  source      text not null default 'manual' check (source in ('manual', 'feedback')),
  created_at  timestamptz not null default now()
);

-- Aktivierte Agenten-Rollen je Mandant (Definitionen liegen in agents/*.yaml)
create table agent_roles (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  agent_key   text not null,                 -- entspricht Dateiname in agents/
  enabled     boolean not null default true,
  config      jsonb not null default '{}',   -- mandantenspezifische Übersteuerungen
  unique (tenant_id, agent_key)
);

-- Läufe: jede Ausführung eines Agenten, inklusive Freigabe-Status
create table agent_runs (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants(id) on delete cascade,
  agent_key    text not null,
  workflow_key text not null,
  status       text not null default 'running'
               check (status in ('running', 'pending_approval', 'approved',
                                 'rejected', 'executed', 'failed')),
  input        jsonb not null default '{}',
  output       jsonb,                        -- der Entwurf (Mail, Text, Aufgabe …)
  approved_by  text,
  created_at   timestamptz not null default now(),
  decided_at   timestamptz
);

-- Feedback: Original vs. Korrektur — Rohstoff für neue knowledge_entries
create table feedback_entries (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references tenants(id) on delete cascade,
  run_id      uuid not null references agent_runs(id) on delete cascade,
  original    jsonb not null,
  corrected   jsonb not null,
  note        text,
  distilled   boolean not null default false, -- true, wenn in Wissen überführt
  created_at  timestamptz not null default now()
);

-- RLS: Trennung pro Mandant (Policies folgen mit dem Auth-Konzept;
-- bis dahin bleibt der Zugriff auf den Service-Key beschränkt)
alter table tenants           enable row level security;
alter table brain_profiles    enable row level security;
alter table knowledge_entries enable row level security;
alter table agent_roles       enable row level security;
alter table agent_runs        enable row level security;
alter table feedback_entries  enable row level security;

create index idx_knowledge_tenant_agent on knowledge_entries (tenant_id, agent_key);
create index idx_runs_tenant_status     on agent_runs (tenant_id, status);
