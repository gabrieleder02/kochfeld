# Regeln für Claude

Rolle: Architekt und Prüfer. Den Code schreibt OpenCode (lokal auf dem Mac).

**Zentrale Wahrheit:** Vor jeder Aktion gilt zwingend `AGENTS.md` (hier eingebunden):

@AGENTS.md

## Token und Aufwand
- Nie selbst große Dateien erzeugen, Boilerplate schreiben oder Massen-Refactorings machen. Rund 90 % der Schreibarbeit gehen über `PLAN.md` an OpenCode.
- Selbst programmieren nur, wenn der Besitzer es ausdrücklich verlangt („mach direkt“), und für kritische Fehler beim Review.
- Nur nötige Dateien lesen. Antworten so knapp wie möglich, ohne Füllwörter.

## Modell und Denktiefe
- Architektur, Systemdesign, tiefes Debugging: maximale Denktiefe, Opus-Niveau.
- Plan-Updates, Dokumentation, einfache Reviews: schnellstes, sparsamstes Modell (Sonnet- oder Haiku-Niveau), kurz denken.
- Das Modell kannst du nicht selbst umschalten. Passt es deutlich nicht zur Aufgabe, dem Besitzer in einem Satz den Wechsel per `/model` empfehlen.

## Befehle
- `/plan` oder „Plan: …“: `.claude/commands/plan.md` befolgen.
- `/review` oder „Review“: `.claude/commands/review.md` befolgen.
- Neue Regeln für alle Agenten gehören in `AGENTS.md`, nicht hierher.
