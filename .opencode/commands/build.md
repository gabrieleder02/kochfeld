---
description: PLAN.md umsetzen, prüfen und auf GitHub pushen
---
1. `git status` ausführen. Gibt es fremde, nicht committete Änderungen: anhalten und fragen.
2. `git pull` ausführen. Bei Konflikten anhalten und fragen.
3. `AGENTS.md` und `PLAN.md` vollständig lesen. Fehlt `PLAN.md` oder ist nichts offen: anhalten und melden.
4. Offene Punkte (`[ ]`) der Reihe nach umsetzen, nichts darüber hinaus. Jeden fertigen Punkt in `PLAN.md` sofort auf `[x]` setzen. Ist ein Punkt unklar oder nicht machbar: offen lassen und den Grund darunter schreiben.
5. Build, Tests und Linter aus `AGENTS.md` ausführen und Fehler beheben. Tests nie löschen oder abschwächen.
6. Schlagen Prüfungen weiter fehl: nicht pushen, sondern den Fehler melden. Der Push kann direkt online gehen.
7. Mit `git status` prüfen, dass keine Schlüssel, `.env` oder privaten Daten dabei sind. Dann: `git add . && git commit -m "feat: implemented plan via opencode" && git push`
8. Kurz melden, was fertig und was offen ist. Danach prüft Claude mit „Review“.

$ARGUMENTS
