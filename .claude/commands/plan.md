---
description: Plan für OpenCode in PLAN.md schreiben und pushen
---
Aufgabe: $ARGUMENTS

1. `git pull` ausführen, `AGENTS.md` beachten und nur die nötigen Dateien lesen. Keinen Code ändern.
2. Hat `PLAN.md` noch offene Punkte (`[ ]`), zuerst fragen, ob sie ersetzt werden dürfen.
3. `PLAN.md` neu schreiben, so genau, dass ein schwächeres Modell ohne Rückfragen arbeiten kann:
   - Ziel in ein bis zwei Sätzen
   - Schritte als `- [ ]`, klein und in Reihenfolge, je mit Dateipfad, Funktion und genauer Änderung
   - Was nicht verändert werden darf
   - Prüfbefehle aus `AGENTS.md` und erwartetes Ergebnis
4. Hochladen: `git add PLAN.md && git commit -m "docs: plan for opencode" && git push`
5. Kurz Bescheid geben: Branch nennen und dass lokal in OpenCode `/build` dran ist.
