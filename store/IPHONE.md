# Tellerpaar vom Mac in den App Store

## 1. Vorbereiten (einmal)
1. **Apple Developer Program:** App „Apple Developer“ aufs iPhone laden → Account → registrieren, als **Einzelperson**, 99 $ im Jahr. Die Freigabe dauert oft ein bis zwei Tage. Wichtig: Dein Name steht dann als Anbieter im Store.
2. **Xcode** im Mac App Store laden (groß, dauert). Nötig ist Version 26 oder neuer.

## 2. Auf den Mac holen
Das Repo ist privat, deshalb einmal die kostenlose App **GitHub Desktop** (desktop.github.com) laden und anmelden.
1. File → Clone Repository → `kochfeld` → Clone
2. Repository → Show in Finder → Ordner `tools` → Rechtsklick auf `mac.command` → Öffnen

Das richtet alles ein und öffnet Xcode. Für jede neue Version: in GitHub Desktop **Pull origin**, dann wieder `mac.command` öffnen.

## 3. In Xcode anmelden (einmal)
1. Menü **Xcode → Settings → Accounts → +** → Apple-ID anmelden
2. Links oben auf das blaue **App**, dann **Signing & Capabilities**
3. Haken bei „Automatically manage signing“, bei **Team** deinen Namen wählen

Meldet Xcode, dass `de.tellerpaar.app` vergeben ist: nichts selbst ändern, Bescheid geben.

## 4. Auf deinem iPhone testen
Das geht auch **ohne** bezahltes Entwicklerkonto: Als Team dann „(Personal Team)“ wählen. Die App läuft so 7 Tage, danach neu starten.

1. iPhone per Kabel anstecken, „Vertrauen“ tippen
2. iPhone: Einstellungen → Datenschutz & Sicherheit → **Entwicklermodus** an
3. In Xcode oben dein iPhone wählen, **▶** drücken
4. Meldet das iPhone „Nicht vertrauenswürdiger Entwickler“: Einstellungen → Allgemein → VPN und Geräteverwaltung → deine Apple-ID → Vertrauen

Prüfen:
- [ ] Start ohne Konto, Profil anlegen, Vorrat eintragen
- [ ] Gericht öffnen und kochen, Timer starten, iPhone sperren: Kommt die Mitteilung?
- [ ] Rezept per Kamera einlesen
- [ ] Rezept teilen, Freund hinzufügen
- [ ] Tastatur verdeckt kein Eingabefeld, nichts klebt unter der Kamera-Insel
- [ ] Flugmodus an: verständliche Meldung statt leerem Bild
- [ ] Testkonto löschen (nicht dein echtes!)

## 5. App bei Apple anlegen
[appstoreconnect.apple.com](https://appstoreconnect.apple.com) → Apps → **+** → Neue App. Alle Texte und Antworten stehen in `eintrag.md`.

Unter **Business** fragt Apple nach dem Händlerstatus (EU-Gesetz DSA). Als Händler werden Adresse, Telefon und E-Mail im Store gezeigt.

## 6. Hochladen
1. Xcode oben: statt iPhone **Any iOS Device (arm64)** wählen
2. Menü **Product → Archive**
3. Im neuen Fenster: **Distribute App → App Store Connect → Distribute**
4. Nach etwa 15 bis 60 Minuten liegt die Version in App Store Connect

## 7. TestFlight, dann einreichen
1. TestFlight → interne Gruppe → dich selbst einladen, danach Freunde als externe Tester
2. Zwei bis vier Wochen testen
3. Im Eintrag die Version auswählen → **Zur Prüfung einreichen**
