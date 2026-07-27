# Vurano Agent

Digitale Mitarbeiter für die Vurano-Plattform: Agenten, die per Knopfdruck einen
Schwerpunkt (z. B. Vertrieb, Support, Content) mit einem definierten Workflow
ausführen — gespeist aus einem mandantenfähigen **Brain**, kontrolliert durch
eine **Freigabe-Schleife**, verbessert durch eine **Feedback-Schleife**.

## Grundprinzipien

1. **Strikte Kontext-Trennung.** Ein Agent kennt ausschließlich das Brain seines
   Mandanten. Es gibt keinen geteilten Kontext zwischen Mandanten — und keinen
   zu anderen Projekten. Mandantenfähigkeit ist Kern-Design, kein Nachrüstsatz.
2. **Adapter statt Direktzugriff.** Agenten sprechen nie direkt mit einem CRM
   oder ERP, sondern mit der Schnittstelle in `src/adapter/`. Welches System
   dahinter liegt (VURANO-APP, Mock-Daten, CSV), ist austauschbar.
3. **Nichts geht ungeprüft raus.** Jeder Agenten-Lauf endet als Entwurf in der
   Freigabe-Queue. Ein Mensch gibt frei — erst dann wird versendet/ausgeführt.
4. **Lernen durch Korrektur.** Jede Änderung an einem Entwurf wird gespeichert
   und fließt als Regel/Beispiel in künftige Läufe desselben Mandanten ein.

## Struktur

```
agents/              Agenten-Definitionen (Schwerpunkt, Workflow, Leitplanken)
docs/                Architektur und Konzepte
src/adapter/         CRM/ERP-Adapter-Schnittstelle + Mock-Implementierung
src/brain/           Kontext-Aufbau: Brain-Daten → Agenten-Prompt
supabase/migrations/ Datenbank-Schema (Brain, Rollen, Läufe, Feedback)
```

## Betrieb

TypeScript, Node ≥ 20. Ausführungs-Engine, Brain-Anbindung (Supabase) und
Freigabe-Queue (`agent_runs`) sind implementiert; die Mail-Anbindung ist ein
Mock. Alles läuft ohne Netz und ohne API-Key mit austauschbaren
In-Memory-/Heuristik-Implementierungen.

```
npm install
npm run e2e        # Support-Vorsortierung Ende-zu-Ende, mit Invarianten-Checks
npm run agent run  # Einmaliger Lauf; legt Läufe als pending_approval an
npm run typecheck
```

Konfiguration über `.env` (siehe `.env.example`):

- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` gesetzt → echtes Brain und
  persistente Läufe in `agent_runs`; sonst In-Memory (seed: Demo-Mandant).
- `ANTHROPIC_API_KEY` gesetzt → echtes Modell; sonst deterministische Heuristik.

Brain-Seed für den Demo-Mandanten: `supabase/migrations/0002_seed_demo.sql`.

## Status

Welle 1 lauffähig: Support-Vorsortierung. Nächste Schritte: echten Mail-Adapter
statt Mock, RLS-Policies mit Auth-Konzept, Feedback-Schleife
(`feedback_entries` → `knowledge_entries`).
