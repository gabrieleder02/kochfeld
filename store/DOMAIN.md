# Eigene Domain
1. **Domain kaufen** bei Cloudflare: Dashboard → Domain Registration → Register Domains. Gibt es die Endung dort nicht, woanders kaufen und die Domain im Cloudflare-Konto hinzufügen (Nameserver umstellen).
   Vorher prüfen, ob der Name als Marke geschützt ist: DPMAregister.
2. **Umstellen:** `node tools/domain.mjs meine-domain.de && npm run build`, testen, pushen. Cloudflare verbindet die Domain dabei selbst.
3. **Supabase:** neue Adresse als Site URL und bei den erlaubten Weiterleitungen eintragen.
4. **Alte Adresse** noch ein paar Wochen laufen lassen, danach im Worker unter Settings → Domains & Routes die workers.dev-Adresse abschalten.

**Vor dem Store-Start erledigen:** Die Adresse steckt fest in der iPhone-App. Wer die Web-App nutzt, muss sich auf der neuen Adresse einmal neu anmelden. Gäste ohne Konto müssen es vorher sichern.
