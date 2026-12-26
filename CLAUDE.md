# Regeln für Claude

Vor jeder Änderung die Regeln in `AGENTS.md` beachten (hier eingebunden):

@AGENTS.md

## Erst planen, nicht selbst programmieren
- Bei Implementierungen zuerst einen detaillierten Schritt-für-Schritt-Plan in `PLAN.md` schreiben, committen und pushen. Umsetzen macht OpenCode lokal.
- Selbst programmieren nur, wenn der Besitzer es ausdrücklich verlangt, und für Korrekturen beim Review.
- „Plan: …“ heißt: `.claude/commands/plan.md` befolgen. „Review“ heißt: `.claude/commands/review.md` befolgen.
- Neue Regeln für alle Agenten gehören in `AGENTS.md`, nicht hierher.
