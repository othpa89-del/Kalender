// ===========================================================================
//  shopcat.js – Einkauf: Kategorien, Wörterbuch (österreichisch), Erkennung
//  von Menge/Einheit, Einordnung zusammengesetzter Wörter und Vorschläge.
// ===========================================================================

// Reihenfolge = typischer Laufweg im Supermarkt (pro Liste änderbar).
// IDs bleiben wie bisher, damit gespeicherte Artikel ihre Rubrik behalten.
export const SHOP_CATS = [
  { id: "obst", name: "Obst & Gemüse", icon: "🥦" },
  { id: "backwaren", name: "Backwaren", icon: "🥖" },
  { id: "wurstkaese", name: "Wurst & Käse", icon: "🧀" },
  { id: "fleisch", name: "Fleisch & Fisch", icon: "🥩" },
  { id: "molkerei", name: "Kühlregal & Molkerei", icon: "🥛" },
  { id: "tiefkühl", name: "Tiefkühl", icon: "🧊" },
  { id: "vorrat", name: "Vorrat & Trocken", icon: "🥫" },
  { id: "suess", name: "Süßes & Snacks", icon: "🍫" },
  { id: "getränke", name: "Getränke", icon: "🥤" },
  { id: "alkohol", name: "Alkohol", icon: "🍷" },
  { id: "drogerie", name: "Drogerie & Haushalt", icon: "🧼" },
  { id: "tier", name: "Tier", icon: "🐾" },
  { id: "newspaper", name: "Newspaper", icon: "📰" },
  { id: "sonstiges", name: "Sonstiges", icon: "🛒" },
];
export const DEFAULT_CAT_ORDER = SHOP_CATS.map((c) => c.id);
export const catById = (id) => SHOP_CATS.find((c) => c.id === id) || SHOP_CATS[SHOP_CATS.length - 1];

// Wörterbuch: angezeigte Wörter (auch für Vorschläge) je Rubrik.
const WORDS = {
  obst: "Äpfel Apfel Bananen Birnen Orangen Mandarinen Clementinen Zitronen Limetten Grapefruit Kiwi Mango Ananas Melone Wassermelone Trauben Weintrauben Erdbeeren Himbeeren Heidelbeeren Brombeeren Johannisbeeren Kirschen Marillen Pfirsiche Nektarinen Zwetschken Pflaumen Feigen Datteln Granatapfel Avocado Paradeiser Tomaten Cocktailtomaten Gurken Paprika Zucchini Melanzani Auberginen Karotten Karfiol Brokkoli Kohlrabi Kraut Rotkraut Weißkraut Chinakohl Kohl Sellerie Stangensellerie Lauch Porree Zwiebeln Jungzwiebeln Knoblauch Ingwer Erdäpfel Kartoffeln Süßkartoffeln Kürbis Rote_Rüben Radieschen Rettich Spargel Fisolen Erbsen Mais Spinat Mangold Rucola Vogerlsalat Eisbergsalat Häuptelsalat Salat Kresse Petersilie Schnittlauch Basilikum Dill Minze Koriander Champignons Pilze Eierschwammerl Kren Sprossen Fenchel Artischocken Oliven Obst Gemüse",
  backwaren: "Brot Schwarzbrot Vollkornbrot Toastbrot Toast Semmeln Kaisersemmeln Weckerl Kornspitz Salzstangerl Baguette Ciabatta Croissants Kipferl Brioche Striezel Krapfen Kuchen Torte Knäckebrot Zwieback Tortillas Wraps Fladenbrot Burger_Buns Brösel Semmelbrösel Laugenstangerl Brezel",
  wurstkaese: "Käse Bergkäse Emmentaler Gouda Edamer Mozzarella Burrata Feta Schafkäse Parmesan Grana Camembert Brie Hüttenkäse Frischkäse Streichkäse Raclettekäse Schinken Beinschinken Prosciutto Salami Extrawurst Leberkäse Wurst Frankfurter Würstel Debreziner Käsekrainer Bratwurst Speck Aufschnitt Putenschinken Mortadella Kabanossi Pastete Aufstrich Liptauer",
  fleisch: "Fleisch Faschiertes Hackfleisch Rindfleisch Schweinefleisch Schnitzel Steak Rindsteak Hendl Hühnerfleisch Hühnerbrust Hendlbrust Putenbrust Pute Hühnerkeulen Chicken_Nuggets Kotelett Schopf Karree Tafelspitz Gulaschfleisch Lamm Leber Fisch Lachs Forelle Saibling Thunfisch Garnelen Shrimps Kabeljau Dorsch Zander Calamari",
  molkerei: "Milch Vollmilch Haltbarmilch Hafermilch Sojamilch Butter Margarine Joghurt Naturjoghurt Fruchtjoghurt Skyr Topfen Quark Sauerrahm Rahm Schlagobers Obers Sahne Creme_fraiche Mascarpone Ricotta Kefir Buttermilch Eier Pudding Germ Hefe Blätterteig Pizzateig Strudelteig Mürbteig Gnocchi Tortellini Hummus Ayran Eiskaffee",
  tiefkühl: "Eis Speiseeis Tiefkühlpizza Pizza Pommes Fischstäbchen Tiefkühlgemüse Erbsen_tiefgekühlt Spinat_tiefgekühlt Germknödel Kroketten Rösti Eiswürfel",
  vorrat: "Nudeln Spaghetti Penne Fusilli Lasagneblätter Reis Risottoreis Couscous Bulgur Quinoa Linsen Kichererbsen Bohnen Mehl Grieß Zucker Staubzucker Vanillezucker Backpulver Natron Salz Pfeffer Paprikapulver Curry Zimt Muskat Oregano Gewürze Suppenwürfel Suppe Rindsuppe Öl Olivenöl Sonnenblumenöl Rapsöl Essig Balsamico Senf Ketchup Mayonnaise Tomatenmark Passata Passierte_Tomaten Dosentomaten Thunfisch_Dose Mais_Dose Kokosmilch Sojasauce Pesto Honig Marmelade Nutella Erdnussbutter Müsli Haferflocken Cornflakes Knödelbrot Semmelknödel Kartoffelpüree Trockenhefe Gelatine Schokostreusel Sugo Konserven Essiggurken",
  suess: "Schokolade Bitterschokolade Kekse Butterkekse Manner Schnitten Waffeln Chips Erdnüsse Nüsse Walnüsse Haselnüsse Mandeln Cashews Pistazien Studentenfutter Salzstangen Popcorn Gummibärchen Zuckerl Bonbons Kaugummi Müsliriegel Riegel Mozartkugeln Pralinen Milchschnitte Kinderschokolade Lebkuchen Kakao",
  getränke: "Wasser Mineralwasser Sodawasser Leitungswasser Saft Apfelsaft Orangensaft Multivitaminsaft Smoothie Cola Cola_Zero Fanta Sprite Almdudler Eistee Limonade Spezi Red_Bull Energydrink Kaffee Kaffeebohnen Kaffeekapseln Espresso Tee Teebeutel Früchtetee Kräutertee Sirup Holundersirup Tonic",
  alkohol: "Bier Zipfer Gösser Ottakringer Stiegl Radler Wein Rotwein Weißwein Rosé Sekt Prosecco Champagner Aperol Spritzer Schnaps Obstler Vodka Wodka Gin Rum Whisky Likör Eierlikör Jägermeister Martini",
  drogerie: "Klopapier Toilettenpapier Küchenrolle Taschentücher Servietten Zahnpasta Zahnbürste Zahnseide Mundspülung Shampoo Spülung Duschgel Seife Flüssigseife Deo Rasierer Rasierschaum Bodylotion Creme Handcreme Sonnencreme Lippenpflege Wattepads Wattestäbchen Tampons Binden Windeln Feuchttücher Waschmittel Weichspüler Spülmittel Geschirrspültabs Spülmaschinentabs Klarspüler Regeneriersalz Putzmittel Allzweckreiniger Glasreiniger WC-Reiniger Entkalker Schwämme Müllsäcke Müllbeutel Alufolie Frischhaltefolie Backpapier Gefrierbeutel Batterien Glühbirne Kerzen Teelichter Zündhölzer Feuerzeug Pflaster Kopfwehtabletten Vitamine",
  tier: "Katzenfutter Hundefutter Katzenstreu Leckerli Trockenfutter Nassfutter Vogelfutter Fischfutter",
  newspaper: "Zeitung Newspaper Krone Kurier Standard Presse Kleine_Zeitung Zeitschrift Magazin",
};
// Zusätzliche Wortstämme (nur zum Einordnen, keine Vorschläge)
const STEMS = {
  obst: ["apfel", "äpfel", "beere", "beeren", "traube", "trauben", "tomate", "salat", "kraut", "rübe", "rüben", "zwiebel", "pilz", "schwammerl", "kirsche", "orange", "zitrone", "gemüse", "obst", "kohl", "kartoffel", "erdapfel", "erdäpfel", "paprika", "gurke", "bohnen grün"],
  backwaren: ["brot", "semmel", "weckerl", "gebäck", "kuchen", "torte", "kipferl", "stangerl", "brötchen", "toast", "brösel"],
  wurstkaese: ["käse", "wurst", "würstel", "schinken", "salami", "speck", "aufstrich", "leberkäse"],
  fleisch: ["fleisch", "brust", "keule", "steak", "schnitzel", "faschiert", "hendl", "huhn", "hühn", "pute", "rind", "schwein", "lachs", "fisch", "filet", "garnele"],
  molkerei: ["milch", "joghurt", "jogurt", "topfen", "rahm", "obers", "sahne", "butter", "eier", "teig", "germ", "dessert", "pudding", "margarine", "frischkäse"],
  tiefkühl: ["tiefkühl", "tk ", "eis", "pommes", "stäbchen", "fischstäbchen", "tiefgekühlt"],
  vorrat: ["nudel", "nudeln", "reis", "mehl", "zucker", "salz", "gewürz", "öl", "essig", "sauce", "soße", "sugo", "konserve", "dose", "dosen", "linsen", "bohnen", "kichererbsen", "tomatenmark", "passiert", "passierte tomaten", "kokosmilch", "erdnussbutter", "marmelade", "honig", "müsli", "flocken", "püree", "brühe", "suppe", "würfel", "senf", "ketchup", "mayo", "knödel", "pulver"],
  suess: ["schoko", "schokolade", "keks", "kekse", "waffel", "waffeln", "chips", "nüsse", "nuss", "riegel", "zuckerl", "gummi", "bonbon", "praline", "lebkuchen", "milchschnitte", "snack", "kakao", "studentenfutter"],
  getränke: ["wasser", "saft", "cola", "limo", "limonade", "tee", "kaffee", "kapsel", "kapseln", "sirup", "getränk", "drink", "teebeutel", "eistee"],
  alkohol: ["bier", "wein", "sekt", "schnaps", "likör", "spritzer", "prosecco", "radler", "weinbrand"],
  drogerie: ["papier", "rolle", "tücher", "tuch", "pasta", "bürste", "shampoo", "gel", "seife", "deo", "creme", "lotion", "tabs", "tabletten", "mittel", "reiniger", "folie", "beutel", "säcke", "sack", "batterie", "batterien", "kerze", "kerzen", "licht", "lichter", "pflaster", "windel", "windeln", "schwamm", "spray", "teelicht", "zahnpasta", "backpapier"],
  tier: ["futter", "streu", "leckerli", "katze", "hund"],
  newspaper: ["zeitung", "magazin", "zeitschrift"],
};

// ---- Normalisieren ----------------------------------------------------
export function norm(s) {
  return String(s || "").toLowerCase().replace(/[„“"'().!?]/g, " ").replace(/\s+/g, " ").trim();
}

// Schlüssel -> Rubrik (längere Schlüssel haben Vorrang)
const KEYS = [];
const DICT = []; // { text, key, cat } für Vorschläge
(() => {
  const seen = new Set();
  for (const [cat, line] of Object.entries(WORDS)) {
    // Mehrwort-Einträge sind mit „_" verbunden („Rote_Rüben").
    const entries = line.split(" ").map((w) => w.replace(/_/g, " "));
    for (const e of entries) {
      const key = norm(e);
      if (!seen.has(key)) { seen.add(key); DICT.push({ text: e, key, cat }); }
      KEYS.push([key, cat]);
    }
  }
  for (const [cat, list] of Object.entries(STEMS)) for (const k of list) KEYS.push([norm(k), cat]);
  KEYS.sort((a, b) => b[0].length - a[0].length);
})();

function stemCandidates(w) {
  const out = [w];
  if (w.length > 4 && w.endsWith("en")) out.push(w.slice(0, -2), w.slice(0, -1));
  else if (w.length > 3 && /[nse]$/.test(w)) out.push(w.slice(0, -1));
  if (w.length > 5 && w.endsWith("nen")) out.push(w.slice(0, -3));
  return out;
}

// Rubrik zu einem Artikelnamen. learned: Map(norm(text) -> cat)
export function categorize(name, learned) {
  const n = norm(name);
  if (!n) return "sonstiges";
  if (learned && learned.get(n)) return learned.get(n);
  if (/^(tiefkühl|tk[\s-])/.test(n)) return "tiefkühl";
  // 1) ganzer Ausdruck exakt oder als Phrase enthalten (längste zuerst)
  for (const [k, c] of KEYS) {
    if (k.includes(" ") ? n.includes(k) : n === k) return c;
  }
  // 2) Kopfwort (Endung): „Weintrauben" -> …trauben, „Katzenfutter" -> …futter.
  //    Vom letzten Wort nach vorne, jeweils der längste passende Schlüssel.
  const words = n.split(" ").filter((w) => !/^(bio|frisch|frische|frischer|klein|kleine|große|groß|grosse|light|zero|vegan|vegane)$/.test(w));
  for (let i = words.length - 1; i >= 0; i--) {
    for (const cand of stemCandidates(words[i])) {
      for (const [k, c] of KEYS) {
        if (k.includes(" ")) continue;
        if (cand === k) return c;
        if (cand.endsWith(k) && (k.length >= 3 || cand.length - k.length >= 3)) return c;
      }
    }
  }
  // 3) Bestimmungswort vorne: „Hendlbrust" -> hendl…
  for (let i = words.length - 1; i >= 0; i--) {
    for (const [k, c] of KEYS) {
      if (k.length >= 4 && !k.includes(" ") && words[i].startsWith(k)) return c;
    }
  }
  return "sonstiges";
}

// ---- Menge & Einheit --------------------------------------------------
const UNIT_MAP = {
  stk: "", stück: "", stueck: "", st: "",  // Stück = keine Einheit
  g: "g", gr: "g", gramm: "g", dag: "dag", dkg: "dag", kg: "kg", kilo: "kg",
  l: "l", liter: "l", ml: "ml", cl: "cl",
  pkg: "Pkg", pck: "Pkg", pkt: "Pkg", pack: "Pkg", packung: "Pkg", packungen: "Pkg", packerl: "Pkg",
  dose: "Dose", dosen: "Dose", fl: "Fl", flasche: "Fl", flaschen: "Fl", bund: "Bund", becher: "Becher",
  glas: "Glas", gläser: "Glas", netz: "Netz", tafel: "Tafel", tafeln: "Tafel", kiste: "Kiste", tray: "Tray", rolle: "Rolle", rollen: "Rolle",
};
export const UNITS = ["", "g", "kg", "l", "Pkg", "Fl", "Dose", "Bund"];
const UNIT_RE = Object.keys(UNIT_MAP).sort((a, b) => b.length - a.length).join("|");
const num = (s) => Number(String(s).replace(",", "."));

export function parseQty(text) {
  let s = String(text || "").trim().replace(/\s+/g, " ");
  let qty = null, unit = "";
  let m;
  // vorne: „2 Milch", „2x Milch", „2 x Milch", „500 g Mehl", „500g Mehl", „1,5 kg Äpfel"
  m = s.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(?:(x|×)\\s*|(${UNIT_RE})\\.?\\s+|(?=\\s))`, "i"));
  if (m && s.length > m[0].length) {
    qty = num(m[1]);
    if (m[3]) unit = UNIT_MAP[m[3].toLowerCase()] || "";
    s = s.slice(m[0].length).trim();
  } else {
    // hinten: „Milch x2", „Milch 2x", „Milch 2 Stk", „Mehl 500g", „Milch 2 l"
    m = s.match(new RegExp(`\\s(?:(?:x|×)\\s?(\\d+(?:[.,]\\d+)?)|(\\d+(?:[.,]\\d+)?)\\s?(?:(x|×)|(${UNIT_RE})\\.?))$`, "i"));
    if (m && m.index > 0) {
      qty = num(m[1] || m[2]);
      if (m[4]) unit = UNIT_MAP[m[4].toLowerCase()] || "";
      s = s.slice(0, m.index).trim();
    }
  }
  if (qty != null && (!isFinite(qty) || qty <= 0)) { qty = null; unit = ""; }
  // erster Buchstabe groß (Einkaufslisten-Stil), Rest unverändert
  const name = s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  return { name, qty, unit };
}

export function fmtQty(qty, unit) {
  if (qty == null && !unit) return "";
  const q = qty == null ? "" : String(Math.round(qty * 100) / 100).replace(".", ",");
  if (!unit) return qty != null && qty !== 1 ? `${q}×` : "";
  return `${q || 1} ${unit}`;
}

// Mehrere Artikel in einer Zeile: „Milch, Brot und 2 Butter"
export function splitItems(text) {
  return String(text || "")
    .split(/\s*[,;\n]\s*|\s+und\s+|\s+&\s+|\s+\+\s+/i)
    .map((x) => x.trim()).filter(Boolean);
}

// ---- Vorschläge --------------------------------------------------------
// sources: [{ text, cat?, weight }] – gelernte Wörter, Favoriten, Verlauf.
export function suggest(query, sources, learned, limit = 6) {
  const q = norm(parseQty(query).name);
  if (!q) return [];
  const best = new Map(); // key -> { text, cat, score }
  const consider = (text, weight, cat) => {
    const k = norm(text);
    if (!k) return;
    let score = 0;
    if (k === q) score = 1000;
    else if (k.startsWith(q)) score = 600 - (k.length - q.length);
    else if (k.split(" ").some((w) => w.startsWith(q))) score = 400 - k.length;
    else if (q.length >= 3 && k.includes(q)) score = 200 - k.length;
    else return;
    score += Math.min(300, (weight || 0) * 25);
    const prev = best.get(k);
    if (!prev || prev.score < score) best.set(k, { text, cat: cat || categorize(text, learned), score });
  };
  for (const s of sources) consider(s.text, s.weight || 1, s.cat);
  for (const d of DICT) consider(d.text, 0, null);
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
