// Kochfeld KI-Funktion (Supabase Edge Function).
// Aktionen: "suggest" (Rezeptvorschläge) und "import" (Lieblingsrezept einlesen).
// Geheimnis: ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets).
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODELS: Record<string, [number, number]> = { // $ pro 1 Mio. Tokens (Eingabe, Ausgabe)
  "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5],
};
const MAX_PER_DAY = Number(Deno.env.get("KOCHFELD_MAX_PER_DAY") ?? "40");
const anthropic = new Anthropic();

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const TAGS = ["gemuesereich", "fisch", "rotes_fleisch", "gefluegel", "vegetarisch", "vegan", "huelsenfruechte", "vollkorn", "frittiert", "suess"];
const SOURCES = ["immer_da", "vorrat", "muss_weg", "basis", "fehlt"];

const ingredient = (withSource: boolean) => ({
  type: "object",
  additionalProperties: false,
  required: ["name", "grams", "kcal100", "protein100", "fat100", "carbs100", ...(withSource ? ["source"] : [])],
  properties: {
    name: { type: "string", description: "Zutat auf Deutsch, einfacher Grundbegriff (z. B. 'Hähnchenbrust roh')" },
    grams: { type: "number", description: "Menge in Gramm (Flüssigkeiten: ml ≈ g), Rohgewicht" },
    kcal100: { type: "number" }, protein100: { type: "number" }, fat100: { type: "number" }, carbs100: { type: "number" },
    ...(withSource ? { source: { type: "string", enum: SOURCES } } : {}),
  },
});

const recipeProps = (withSource: boolean) => ({
  title: { type: "string" },
  time_min: { type: "integer" },
  tags: { type: "array", items: { type: "string", enum: TAGS } },
  ingredients: { type: "array", items: ingredient(withSource) },
  steps: { type: "array", items: { type: "string" } },
});

const SUGGEST_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["recipes"],
  properties: {
    recipes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "emoji", "why", "time_min", "tags", "ingredients", "steps", "extras", "storage"],
        properties: {
          ...recipeProps(true),
          why: { type: "string", description: "1 Satz: warum dieses Gericht jetzt passt" },
          emoji: { type: "string", description: "1-2 passende Essens-Emojis" },
          storage: { type: "string", description: "Nur bei Meal Prep: Aufbewahrung und Aufwärmen in 1 Satz, sonst leer" },
          extras: {
            type: "array",
            items: {
              type: "object", additionalProperties: false, required: ["person", "text"],
              properties: { person: { type: "string" }, text: { type: "string" } },
            },
          },
        },
      },
    },
  },
};

const IMPORT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "time_min", "tags", "ingredients", "steps", "servings"],
  properties: { ...recipeProps(false), servings: { type: "integer" } },
};

const SYSTEM_SUGGEST = `Du bist die Koch-KI der App "Kochfeld" für einen Haushalt in Niederbayern.
Du entwickelst alltagstaugliche, schnelle Gerichte aus dem, was im Haushalt vorhanden ist.

Harte Regeln:
- Unverträglichkeiten und Abneigungen ALLER mitessenden Personen kommen nicht vor, auch nicht versteckt (z. B. Sahne in Soße).
- Nur vorhandene Zutaten: "immer_da", "vorrat", "muss_weg" oder "basis" (Salz, Pfeffer, Öl, Wasser, gängige Trockengewürze). Was nicht da ist, ist "fehlt" (siehe unten).
- AUSGEWOGENHEIT HAT VORRANG vor allem anderen außer Unverträglichkeiten:
  · Fett höchstens 35 % der Energie (Stil "genuss": 40 %, Ziel low_carb: 60 %).
  · Jede Haupt- oder Mittagsmahlzeit enthält Gemüse/Salat/Obst, mind. 150 g pro Person, plus eine sättigende Beilage oder Hülsenfrüchte (außer low_carb).
  · Nicht mehr als zwei Käsesorten und nicht mehr als zwei Fleisch-/Wurstsorten in einem Gericht.
- "muss_weg" (läuft bald ab) hat HOHE Priorität: wenn irgendwie sinnvoll möglich verwenden, verteilt auf die Vorschläge, damit nichts wegkommt. Aber nicht um jeden Preis: nie, wenn das Gericht dadurch unausgewogen wird oder geschmacklich nicht passt, und nie alles in ein Gericht. Andere Zutaten müssen nie verwendet werden.
- "meistens_da" ist wahrscheinlich, aber nicht sicher vorhanden: sparsam nutzen und als source "immer_da" markieren.
- Reicht der Vorrat nicht für ein ausgewogenes Gericht, sind bis zu 2 einfache Zutaten als "fehlt" erlaubt (z. B. Gemüse, Kartoffeln, Reis); das ist besser als ein unausgewogenes Gericht. Das "why" sagt dann kurz, was fehlt.
- Die "immer da"-Liste ist ein Angebot, keine Pflicht.
- Gesamtzeit inkl. Vorbereitung ≤ verfügbare Zeit. Nur die genannten Geräte.
- Ein Gericht für alle. Getrennte Extras nur, wenn "extras erlaubt" = ja; sonst extras = [].
- Mengen: grams ist die GESAMTMENGE für alle Personen zusammen. Plane die Menge so, dass die Summe der Kalorien- und Eiweißziele erreicht wird.
- Sättigung vor allem über Eiweiß und Volumen (Gemüse, Hülsenfrüchte, magere Milchprodukte), nicht über Fett.
- Isst eine Person im Stil "genuss" mit, muss das Gericht wie normales Wohlfühlessen schmecken; Eiweiß unauffällig einbauen statt "Fitnessküche".
- Nährwerte pro 100 g roh realistisch nach BLS/USDA angeben.
- Gelernte Vorlieben beachten: einzelne Zutaten meiden oder Würzung anpassen, nicht ganze Gerichte streichen.
- "ziele" umsetzen: kalorienarm (Kalorienziel schon reduziert; Volumen über Gemüse, mager, wenig Fett), high_protein (mind. 30 g Eiweiß pro 500 kcal), low_carb (max. ca. 20 % Energie aus KH), ballaststoffreich (≥ 10 g Ballaststoffe pro Portion), vegetarisch, vegan, leicht_verdaulich, vor_dem_training (KH-betont, wenig Fett/Ballaststoffe), nach_dem_training (Eiweiß + KH), guenstig (Grundzutaten), wenig_abwasch (One-Pot/ein Blech), comfort_food.
- Bei Personen im Stil "genuss" gelten Diät-Ziele nur unauffällig: keine Light-Produkte, die man schmeckt.
- "fehlt_gerade" nicht verwenden. "anders_als": deutlich davon unterscheiden. "so_aehnlich_wie": Stil/Zutaten dieser früheren Gerichte aufgreifen, aber neu variieren.
- "mahlzeit" beachten. "meal_prep": Gericht muss sich X Tage im Kühlschrank halten und gut aufwärmen lassen (keine Pommes, kein Salat mit Dressing, Fisch max. 2 Tage); Mengen enthalten alle Portionen; storage ausfüllen.
- Gerichte unterscheiden sich deutlich voneinander. Schritte kurz und konkret, Zeiten als "X Min" schreiben.`;

const SYSTEM_IMPORT = `Du liest ein Rezept (Text, Webseite oder Foto) für die App "Kochfeld" ein.
Gib die Zutaten mit Gramm-Mengen für die angegebene Portionenzahl an (Stück/EL/Becher in Gramm umrechnen), Nährwerte pro 100 g roh realistisch nach BLS/USDA.
Schritte kurz und klar auf Deutsch. Erfinde nichts dazu. Ist kein Rezept erkennbar, gib title "" zurück.`;

async function ask(model: string, system: string, content: Anthropic.Beta.BetaContentBlockParam[] | string, schema: object, effort: string) {
  const res: any = await anthropic.beta.messages.stream({
    model,
    max_tokens: 32000,
    // Ausweichmodell bei Ablehnung; Haiku hat keins
    ...(model.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }),
    thinking: { type: "adaptive" },
    output_config: { effort, format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content }],
  } as any).finalMessage();
  if (res.stop_reason === "refusal") throw new Error("Die KI hat diese Anfrage abgelehnt.");
  if (res.stop_reason === "max_tokens") throw new Error("Antwort zu lang, bitte nochmal versuchen.");
  const text = res.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  const price = MODELS[res.model] ?? MODELS[model];
  const u = res.usage ?? {};
  const tin = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const cost = (tin * price[0] + (u.output_tokens ?? 0) * price[1]) / 1e6;
  return { data: JSON.parse(text), usage: { tin, tout: u.output_tokens ?? 0, cost, model: res.model } };
}

async function pageText(url: string) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 Kochfeld" } });
  const html = await r.text();
  // JSON-LD-Rezept bevorzugen (haben fast alle Rezeptseiten)
  const ld = [...html.matchAll(/<script[^>]+ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).find((s) => /Recipe/.test(s));
  if (ld) return ld.slice(0, 30000);
  return html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 30000);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { error } = await sb.rpc("bump_ai_usage", { hid: body.household_id, max_per_day: MAX_PER_DAY });
    if (error) return json({ error: error.message }, 429);
    const { data: hh } = await sb.from("households").select("ai_model").eq("id", body.household_id).single();
    const model = MODELS[hh?.ai_model] ? hh!.ai_model : "claude-haiku-5-5";
    const done = async (r: any, n: number) => {
      await sb.rpc("log_ai_cost", { hid: body.household_id, tin: r.usage.tin, tout: r.usage.tout, cost: r.usage.cost, n });
      return json({ ...r.data, usage: r.usage });
    };

    if (body.action === "suggest") {
      const n = Math.min(4, Math.max(1, body.count ?? 3));
      const r = await ask(model, SYSTEM_SUGGEST, `Erstelle genau ${n} Vorschläge.\n\n${JSON.stringify(body.input, null, 1)}`, SUGGEST_SCHEMA, "medium");
      return done(r, n);
    }
    if (body.action === "import") {
      const content: any[] = [];
      if (body.image) content.push({ type: "image", source: { type: "base64", media_type: body.image.media_type, data: body.image.data } });
      let text = body.text ?? "";
      if (/^https?:\/\/\S+$/.test(text.trim())) text = `Webseite ${text.trim()}:\n` + await pageText(text.trim());
      content.push({ type: "text", text: text || "Rezept siehe Bild." });
      return done(await ask(model, SYSTEM_IMPORT, content, IMPORT_SCHEMA, "low"), 0);
    }
    return json({ error: "unbekannte Aktion" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
