---
description: Umsetzungsplan für OpenCode in PLAN.md schreiben und pushen
model: opus
---
Aufgabe: $ARGUMENTS

1. `git pull` ausführen, `AGENTS.md` beachten, Aufgabe analysieren. Nur nötige Dateien lesen, keinen Code ändern.
2. Hat `PLAN.md` noch offene Punkte (`[ ]`), zuerst fragen, ob sie ersetzt werden dürfen.
3. `PLAN.md` neu schreiben, lückenlos und so genau, dass ein schwächeres Modell ohne Rückfragen arbeiten kann:
   - Ziel in ein bis zwei Sätzen
   - Atomare Schritte als `- [ ]` in Reihenfolge, je mit exaktem Dateipfad und genauer Änderung
   - Schnittstellen: Funktionsnamen, Parameter, Rückgaben, Datenformate
   - Testkriterien je Schritt, dazu die Prüfbefehle aus `AGENTS.md` und das erwartete Ergebnis
   - Randfälle und was nicht verändert werden darf
4. Sofort hochladen: `git add PLAN.md AGENTS.md CLAUDE.md && git commit -m "chore(sync): architectural plan for opencode" && git push`
5. Kurz Bescheid geben: Branch nennen und dass in OpenCode `/build` dran ist.
