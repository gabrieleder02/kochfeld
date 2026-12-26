---
description: Code von OpenCode prüfen, kritische Fehler beheben und pushen
model: sonnet
---
1. `git pull` ausführen.
2. `git diff HEAD~1` prüfen. Gibt es seit dem letzten Commit „chore(sync): architectural plan for opencode“ mehrere Commits (`git log --oneline -10`), ab diesem Commit vergleichen, sonst bleibt Code ungeprüft.
3. Gegen `PLAN.md` und `AGENTS.md` prüfen: Sicherheitslücken, Randfälle, Architektur, committete Schlüssel oder private Daten, fälschlich abgehakte Punkte.
4. Nur kritische Fehler direkt beheben. Alles andere als neuen Punkt `- [ ]` in `PLAN.md` für OpenCode eintragen.
5. Prüfbefehle aus `AGENTS.md` ausführen. Schlagen sie fehl, nicht als fertig melden.
6. `PLAN.md` bereinigen: geprüfte Punkte entfernen, offene behalten.
7. Geänderte Dateien committen (`chore(sync): review`) und `git push`.
8. Kurz melden: gefunden, behoben, offen.
