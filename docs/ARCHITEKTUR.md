# Architektur

## Überblick

```
 Nutzer klickt Button ──► wählt Schwerpunkt ──► wählt/startet Workflow
                                   │
                                   ▼
                        ┌─────────────────────┐
                        │  Ausführungs-Engine │  (Claude Agent SDK)
                        └─────────┬───────────┘
              baut Kontext        │        ruft Werkzeuge
        ┌─────────────────────────┼──────────────────────────┐
        ▼                         ▼                          ▼
 ┌────────────┐          ┌────────────────┐          ┌──────────────┐
 │   BRAIN    │          │ CRM/ERP-Adapter│          │ Externe Tools│
 │ (Supabase) │          │  (src/adapter) │          │ Mail, Kalender│
 └────────────┘          └────────────────┘          └──────────────┘
        │
        ▼
 Ergebnis = ENTWURF ──► Freigabe-Queue ──► Mensch prüft ──► Versand/Ausführung
                                   │
                                   ▼
                        Korrekturen → Feedback-Speicher → nächster Lauf
```

## Brain (Datenbasis pro Mandant)

Das Brain ist ein Supabase-Projekt mit strikter Mandanten-Trennung (RLS auf
`tenant_id` in jeder Tabelle). Es enthält pro Mandant:

- **Profil**: Firma, Zielgruppe, Tonalität, Sprache, No-Gos
- **Wissen**: Prozessbeschreibungen, Regeln, Beispiele (aus Feedback gewachsen)
- **Rollen**: welche Agenten aktiv sind und was sie dürfen
- **Läufe**: jede Ausführung mit Eingabe, Ergebnis, Status, Freigabe-Historie

Wichtig: Das Modell selbst lernt nicht. „Lernen" = der Feedback-Speicher wächst,
und jeder neue Lauf bekommt die relevanten Regeln/Beispiele in den Kontext.

## Agenten & Workflows

Ein Agent = YAML-Definition in `agents/`:

- `schwerpunkt`: Anzeige-Kategorie für die Button-Auswahl im UI
- `rolle`: Systemprompt-Baustein (wer bin ich, was ist mein Auftrag)
- `workflow`: geordnete Schritte mit klaren Ein-/Ausgaben
- `werkzeuge`: Whitelist der erlaubten Adapter-/Tool-Funktionen
- `leitplanken`: harte Regeln (z. B. „niemals Preise nennen ohne Freigabe")

Die Engine baut daraus + Brain-Profil + relevantem Wissen den Prompt und führt
den Workflow aus. Ergebnis landet immer als `agent_runs`-Eintrag mit Status
`pending_approval`.

## Adapter-Schicht

`src/adapter/types.ts` definiert die Schnittstelle (offene Angebote lesen,
Kundenhistorie lesen, Aufgabe anlegen …). Implementierungen:

- `mock.ts` — Testdaten, läuft heute
- später: `vurano-app.ts` — gegen die API der VURANO-APP, sobald verfügbar

Agenten importieren nur die Schnittstelle. Der Wechsel der Datenquelle ändert
keine einzige Agenten-Definition.

## Offene Entscheidungen

- **Zielgruppe der ersten Agenten**: Treuhand/Kanzlei (lt. vurano.de) vs.
  Handwerk (lt. VURANO-APP-Roadmap) — bestimmt Wording und Beispiel-Workflows.
- Hosting der Engine: zunächst lokal/Serverless, später eigene Server.
