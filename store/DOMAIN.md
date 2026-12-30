# Eigene Domain
1. **Domain kaufen** bei Cloudflare: Dashboard → Domain Registration → Register Domains. Gibt es die Endung dort nicht, woanders kaufen und die Domain im Cloudflare-Konto hinzufügen (Nameserver umstellen).
   Vorher prüfen, ob der Name als Marke geschützt ist: DPMAregister.
2. **Umstellen:** `node tools/domain.mjs meine-domain.de && npm run build`, testen, pushen. Cloudflare verbindet die Domain dabei selbst.
3. **Supabase:** neue Adresse als Site URL und bei den erlaubten Weiterleitungen eintragen.
4. **Alte Adresse** nicht abschalten: Sie leitet jede Seite dauerhaft auf die neue um.

**Vor dem Öffnen für alle erledigen:** Angaben, die nur auf dem Gerät liegen, und Gastkonten ziehen nicht mit um. Die Adresse steckt fest in der iPhone-App. Wer die Web-App nutzt, muss sich auf der neuen Adresse einmal neu anmelden. Gäste ohne Konto müssen es vorher sichern.
