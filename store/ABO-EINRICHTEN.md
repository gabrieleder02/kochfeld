# Plus in der iPhone-App
Der Kauf im Browser geht unabhängig davon (`START.md`). Kaufen, wiederherstellen und kündigen sind in der App fertig gebaut und warten auf den Schlüssel.

1. App Store Connect: Vertrag für kostenpflichtige Apps, Steuer und Bankdaten ausfüllen, Small Business Program beantragen (15 % statt 30 %).
2. App `de.tellerpaar.app` anlegen, Abo-Gruppe „Tellerpaar Plus“ mit zwei Abos:
   - `plus_jahr`: 1 Jahr, 29,99 €, Einführungsangebot 2 Wochen gratis (die App zeigt die Probezeit von selbst an, wenn Apple sie dem Konto gibt)
   - `plus_monat`: 1 Monat, 3,99 €
3. RevenueCat: Konto, iOS-App verbinden, Berechtigung mit der Kennung `plus`, beide Abos zuordnen, Standard-Angebot mit den Paketen „Annual“ und „Monthly“.
4. Öffentlichen Schlüssel (`appl_…`) an Claude geben. `node tools/abo.mjs appl_…` nimmt das Kauf-Modul auf und ergänzt Datenschutz, Hilfe, Nutzungsbedingungen und Store-Texte.
5. Supabase → Edge Functions → Secrets, vom Betreiber selbst einzutragen, nie im Chat:
   - `REVENUECAT_SECRET_KEY`: geheimer Schlüssel aus RevenueCat
   - `REVENUECAT_WEBHOOK_SECRET`: selbst erfundenes Geheimwort, mindestens 20 Zeichen
6. RevenueCat-Webhook: `https://epmdydkjmxpyollbzpjz.supabase.co/functions/v1/kochfeld-abo`, Authorization-Feld: `Bearer <Geheimwort>`.
7. Xcode: In-App Purchase als Fähigkeit einschalten. Testkauf in TestFlight: kaufen, wiederherstellen, ablaufen lassen.
8. Mehr ist nicht einzuschalten: Mit dem Schlüssel aus Schritt 4 zeigt die App den Kauf von selbst.

Im App-Store-Text müssen Links zu Datenschutz und Nutzungsbedingungen (`/datenschutz`, `/nutzung`) stehen.

Vorher: Supabase auf Pro stellen (tägliche Sicherungen, keine Pause).

**Grenzen:** Plus: 10 KI-Anfragen am Tag und höchstens 0,80 $ KI-Kosten je Küche im Monat.
