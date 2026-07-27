-- Seed: Demo-Mandant „Vurano Treuhand" für erste Läufe der Support-Vorsortierung.
-- Fester UUID, damit TENANT_ID in .env stabil darauf zeigt.
-- Idempotent: mehrfaches Einspielen ändert nichts.

insert into tenants (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Vurano Treuhand')
on conflict (id) do nothing;

insert into brain_profiles (tenant_id, company, tone, no_gos)
values (
  '00000000-0000-0000-0000-000000000001',
  jsonb_build_object(
    'name', 'Vurano Treuhand',
    'branche', 'Treuhand & Kanzlei',
    'zielgruppe', 'KMU und Privatpersonen in der Schweiz',
    'markt', 'Schweiz'
  ),
  jsonb_build_object(
    'sprache', 'Deutsch (Schweiz)',
    'anrede', 'Sie',
    'stil', 'freundlich, klar, professionell, nicht anbiedernd',
    'signatur', E'Freundliche Grüsse\nIhr Vurano-Team'
  ),
  array[
    'Keine Preise, Fristen oder rechtlichen Zusagen ohne Freigabe nennen',
    'Keine Kundendaten an Dritte weitergeben'
  ]
)
on conflict (tenant_id) do update
  set company = excluded.company,
      tone = excluded.tone,
      no_gos = excluded.no_gos,
      updated_at = now();

insert into agent_roles (tenant_id, agent_key, enabled)
values ('00000000-0000-0000-0000-000000000001', 'support-vorsortierung', true)
on conflict (tenant_id, agent_key) do update set enabled = excluded.enabled;

insert into knowledge_entries (tenant_id, kind, agent_key, title, content, source)
values
  (
    '00000000-0000-0000-0000-000000000001', 'process', 'support-vorsortierung',
    'Prozess Reklamation',
    'Reklamationen immer als dringend behandeln, sachlich entschuldigen, Klärung zusagen, aber keine Schuld/Erstattung ohne interne Prüfung bestätigen.',
    'manual'
  ),
  (
    '00000000-0000-0000-0000-000000000001', 'example', null,
    'Beispiel Begrüssung',
    'Kunden mit „Guten Tag [Name]" ansprechen, Sie-Form, Schweizer Rechtschreibung (ss statt ß).',
    'manual'
  )
on conflict do nothing;
