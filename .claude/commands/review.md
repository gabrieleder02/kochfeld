---
description: Änderungen von OpenCode prüfen, korrigieren und pushen
---
1. `git pull` ausführen.
2. `git diff HEAD~1` prüfen. Mit `git log --oneline -10` nachsehen, ob es seit dem Commit „docs: plan for opencode“ mehrere Commits gibt. Dann ab diesem Commit vergleichen.
3. Gegen `PLAN.md` und `AGENTS.md` prüfen: Bugs, Sicherheit, versehentlich committete Schlüssel oder private Daten, fehlende oder fälschlich abgehakte Punkte.
4. Fehler direkt korrigieren, dann die Prüfbefehle aus `AGENTS.md` ausführen.
5. Nur wenn etwas korrigiert wurde: die geänderten Dateien committen (`fix: review corrections`) und `git push`.
6. Kurz melden: was gefunden, was korrigiert, was offen ist.
