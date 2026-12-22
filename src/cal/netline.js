// ===========================================================================
//  netline.js – Eurowings-Dienstplan („Individual duty plan", NetLine/Crew)
//  als PDF lesen. Das PDF wird nur im Browser ausgewertet, nichts verlässt
//  das Gerät. Ergebnis: ein Eintrag je Diensttag (Off/Abwesenheit entfallen)
//  plus Gültigkeiten (Recurrent Training / Checks) für die Fristen.
// ===========================================================================
import { toISODate, parseISODate, addDays, pad2 } from "./data.js";

const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
// „02Jan27" -> "2027-01-02"
function nlDate(s) {
  const m = /^(\d{2})([A-Z][a-z]{2})(\d{2})$/.exec(s || "");
  if (!m || MON[m[2]] == null) return null;
  return toISODate(new Date(2000 + Number(m[3]), MON[m[2]], Number(m[1])));
}
const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(2, 4));
// Dienstpläne sind immer in UTC (steht nicht im PDF). Planzeit = Minuten ab
// 00:00 UTC des Plantags -> { date, time } in Wiener Zeit (inkl. Sommerzeit).
const HOME_TZ = "Europe/Vienna";
const homeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: HOME_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});
function planTime(dateISO, min) {
  const [y, m, d] = dateISO.split("-").map(Number);
  const p = {};
  for (const x of homeFmt.formatToParts(new Date(Date.UTC(y, m - 1, d, 0, min)))) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

// ---------------------------------------------------------------------
//  PDF -> Textbausteine mit Position (Anzeige-Koordinaten, y nach unten)
// ---------------------------------------------------------------------
export async function readPdfPages(arrayBuffer) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const workerUrl = (await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(arrayBuffer), isEvalSupported: false }).promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = pdfjs.Util.transform(vp.transform, it.transform);
      items.push({ x: m[4], y: m[5], s: it.str });
    }
    pages.push(items);
  }
  await doc.destroy();
  return pages;
}

// ---------------------------------------------------------------------
//  Textbausteine -> Dienstplan
// ---------------------------------------------------------------------
const DAY_RE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)(\d{2})\b\s*/;
const ACT_RE = /^(\S+)(?:\s+(\d{1,4}[A-Z]?))?(?:\s+R)?\s+([A-Z]{3})(?:\s+(\d{4})(?:\s?\+\d)?(?!\S))?(?:\s+(\d{4})(?:\s?\+\d)?(?!\S))?(?:\s+([A-Z]{3})\b)?(?:\s+(.*))?$/;
const BRACKETS = /\[(?:DT|BT|DP|FDP)\s+[\d:]+\]/g;

function bandLines(items, bandXs, headerY) {
  const bands = bandXs.map(() => []);
  for (const it of items) {
    if (it.y <= headerY + 2) continue;
    let b = 0;
    for (let i = 0; i < bandXs.length; i++) if (it.x >= bandXs[i] - 8) b = i;
    bands[b].push(it);
  }
  return bands.map((list, b) => {
    list.sort((p, q) => p.y - q.y || p.x - q.x);
    const lines = [];
    for (const it of list) {
      const last = lines[lines.length - 1];
      if (last && Math.abs(it.y - last.y) <= 1.5) last.items.push(it);
      else lines.push({ y: it.y, items: [it] });
    }
    return lines.map((l) => {
      l.items.sort((p, q) => p.x - q.x);
      return { x: l.items[0].x - bandXs[b], text: l.items.map((i) => i.s.trim()).join(" ").replace(/\s+/g, " ").trim() };
    });
  });
}

export function parseDutyPlan(pages) {
  const all = (pages[0] || []).map((i) => i.s).join(" ");
  if (!/duty plan/i.test(all)) throw new Error("kein NetLine-Dienstplan");
  const pm = /Period:\s*(\d{2}[A-Z][a-z]{2}\d{2})\s*-\s*(\d{2}[A-Z][a-z]{2}\d{2})/.exec(all);
  const from = pm && nlDate(pm[1]), to = pm && nlDate(pm[2]);
  if (!from || !to) throw new Error("Zeitraum nicht gefunden");

  const days = [], hotels = {}, legend = {}, checks = [];
  let state = "details", day = null, act = null, remarkMode = false;
  let lastISO = toISODate(addDays(parseISODate(from), -1));

  const dateFor = (wd, dd) => {
    // nächstes Datum nach dem letzten mit passendem Tag (und Wochentag)
    let d = addDays(parseISODate(lastISO), 1);
    for (let i = 0; i < 40; i++, d = addDays(d, 1)) {
      if (d.getDate() === dd && d.getDay() === WD[wd]) return toISODate(d);
    }
    return null;
  };
  const addAct = (text) => {
    const m = ACT_RE.exec(text);
    if (!m) return false;
    act = { code: m[1], num: m[2] || "", dep: m[3], t1: m[4] || "", t2: m[5] || "", arr: m[6] || "", rest: m[7] || "", details: [] };
    day.acts.push(act);
    remarkMode = false;
    return true;
  };

  for (const items of pages) {
    const heads = items.filter((i) => i.s.trim() === "date").sort((a, b) => a.x - b.x);
    if (!heads.length) continue;
    const headerY = heads[0].y;
    const bandXs = heads.map((h) => h.x);
    for (const lines of bandLines(items, bandXs, headerY)) {
      for (const ln of lines) {
        const text = ln.text.replace(BRACKETS, " ").replace(/\s+/g, " ").trim();
        if (!text) continue;
        if (/^Hotels\b/.test(text)) { state = "hotels"; continue; }
        if (/^Crew Information/.test(text)) { state = "other"; continue; }
        if (/^Recurrent Training/.test(text)) { state = "checks"; continue; }
        if (/^Absence\/Ground Activity Legend/.test(text)) { state = "legend"; continue; }
        if (/^(Flight time|Messages|Additional Summary|Duty time)/.test(text)) { state = "other"; continue; }

        if (state === "details") {
          const dm = ln.x < 20 && DAY_RE.exec(text);
          if (dm) {
            const iso = dateFor(dm[1], Number(dm[2]));
            if (!iso) continue;
            lastISO = iso;
            day = { date: iso, acts: [], remarks: [], hotelRef: "", hotelStation: "" };
            days.push(day); act = null; remarkMode = false;
            const rest = text.slice(dm[0].length);
            if (rest) addAct(rest);
            continue;
          }
          if (!day) continue;
          const hm = ln.x < 35 && /^H(\d+|\?)\s+([A-Z]{3})\b/.exec(text);
          if (hm) { day.hotelRef = hm[1] === "?" ? "" : "H" + hm[1]; day.hotelStation = hm[2]; remarkMode = false; continue; }
          const rm = /^To c\/m:\s*(.*)$/.exec(text);
          if (rm) { remarkMode = true; if (rm[1] && rm[1] !== ".") day.remarks.push(rm[1]); continue; }
          if (remarkMode && ln.x >= 140) { if (text !== ".") day.remarks.push(text); continue; }
          if (ln.x < 90 && addAct(text)) continue;
          if (act && ln.x < 160) act.details.push(text);
          continue;
        }
        if (state === "hotels") {
          const m = /^(H\d+)\s+(.+?)(?:\s+(\+[\d ]+))?$/.exec(text);
          if (m) hotels[m[1]] = { name: m[2].trim(), phone: (m[3] || "").replace(/\s+/g, "") };
          continue;
        }
        if (state === "checks") {
          const m = /^(\d{2}[A-Z][a-z]{2}\d{2})\s+(\S+)\s+(.+)$/.exec(text);
          if (m && nlDate(m[1])) checks.push({ date: nlDate(m[1]), code: m[2], name: m[3].trim() });
          continue;
        }
        if (state === "legend") {
          const m = /^(\S+)(?:\s+(.+))?$/.exec(text);
          if (m && m[1] !== "code") legend[m[1]] = (m[2] || "").trim();
        }
      }
    }
  }
  return { from, to, days, hotels, legend, checks };
}

// ---------------------------------------------------------------------
//  Dienstplan -> Kalender-Einträge (einer je Diensttag)
// ---------------------------------------------------------------------
const TRANSPORT = /^(TAXI|BUS|TRAIN|ZUG|LIMO|CAR|S\/U|C\/I|C\/O|TSP)$/i;
const GENERIC = /^(CBT|DT|DT_MEET|MEET\w*|SEMINAR|OFFICE)$/i;
const SHORT = { CBT: "CBT", DT: "Office", DT_MEET: "Meeting", SEMINAR: "Seminar", CBT_GREF: "GREF-Test", TAXI: "Taxi", "S/U": "Check-in", "C/I": "Check-in", "C/O": "Check-out" };
// Häufige Stationen -> Stadtname (sonst bleibt der IATA-Code stehen)
const CITY = {
  VIE: "Wien", SZG: "Salzburg", GRZ: "Graz", INN: "Innsbruck", LNZ: "Linz", KLU: "Klagenfurt",
  DUS: "Düsseldorf", CGN: "Köln/Bonn", HAM: "Hamburg", STR: "Stuttgart", BER: "Berlin", MUC: "München",
  FRA: "Frankfurt", HAJ: "Hannover", NUE: "Nürnberg", DTM: "Dortmund", LEJ: "Leipzig", DRS: "Dresden",
  BRU: "Brüssel", AMS: "Amsterdam", ZRH: "Zürich", BSL: "Basel", GVA: "Genf", PRG: "Prag",
  BCN: "Barcelona", PMI: "Palma", MAD: "Madrid", AGP: "Málaga", LIS: "Lissabon", FAO: "Faro",
  LHR: "London", LGW: "London", STN: "London", MAN: "Manchester", DUB: "Dublin", CPH: "Kopenhagen",
  ARN: "Stockholm", OSL: "Oslo", HEL: "Helsinki", WAW: "Warschau", KRK: "Krakau", BUD: "Budapest",
  FCO: "Rom", MXP: "Mailand", VCE: "Venedig", NAP: "Neapel", ATH: "Athen", SKG: "Thessaloniki",
  IST: "Istanbul", SAW: "Istanbul", AYT: "Antalya", PRN: "Pristina", SJJ: "Sarajevo", BEG: "Belgrad",
  ZAG: "Zagreb", SPU: "Split", DBV: "Dubrovnik", OTP: "Bukarest", SOF: "Sofia", TLV: "Tel Aviv",
};
export const stationName = (code) => (CITY[code] ? `${CITY[code]} (${code})` : code);

const isLeg = (a) => !!(a.arr && a.t1 && a.t2 && !TRANSPORT.test(a.code) && (a.num || /^DH\//i.test(a.code)));
const legName = (a) => `${a.code.replace(/^DH\//i, "DH ")}${a.num ? " " + a.num : ""}`.replace(/\s+/g, " ");
const dur = (a) => (a.t1 && a.t2 ? ((toMin(a.t2) - toMin(a.t1) + 1440) % 1440) : 0);

function activityIcon(code) {
  if (/SIM|FFS|OPC|LPC|LOFT|FSTD/i.test(code)) return "🛫";
  if (/SEMINAR|MEET/i.test(code)) return "👥";
  if (/CBT|WBT/i.test(code)) return "💻";
  if (/COC|REC|CRM|SEP|COURSE|KURS|TRAIN/i.test(code)) return "🎓";
  if (/^DT$|OFFICE/i.test(code)) return "💼";
  return "🛩️";
}

export function dutyPlanEntries(plan) {
  const label = (code) => SHORT[code] || plan.legend[code] || code;
  const homeCount = {};
  for (const d of plan.days) for (const a of d.acts) homeCount[a.dep] = (homeCount[a.dep] || 0) + 1;
  const home = Object.entries(homeCount).sort((a, b) => b[1] - a[1])[0]?.[0] || "";

  const out = [];
  for (const d of plan.days) {
    const timed = d.acts.filter((a) => a.t1);
    if (!timed.length) continue; // Off / Abwesenheit (z. B. Winterfreizeit): kein Eintrag
    // Beginn/Ende des Diensttags (über Mitternacht -> Folgetag)
    let s = Infinity, e = -Infinity, prev = null, offset = 0;
    const abs = new Map(); // Aktivität -> [Beginn, Ende] in Minuten ab Plantag
    for (const a of timed) {
      let t1 = toMin(a.t1) + offset;
      if (prev != null && t1 < prev - 360) { offset += 1440; t1 += 1440; }
      let t2 = a.t2 ? toMin(a.t2) + offset : t1;
      if (t2 < t1) { t2 += 1440; offset += 1440; }
      s = Math.min(s, t1); e = Math.max(e, t2); prev = t2;
      abs.set(a, [t1, t2]);
    }
    const clock = (min) => planTime(d.date, min).time;
    const legs = timed.filter(isLeg);
    const mains = timed.filter((a) => !isLeg(a) && !TRANSPORT.test(a.code));
    const main = mains.slice().sort((a, b) => dur(b) - dur(a))[0] || null;
    const remark = d.remarks.join(" ").replace(/\s+/g, " ").trim();
    const detail = main ? main.details.join(" ").replace(/\s+/g, " ").trim() : "";

    let head = "";
    if (main && GENERIC.test(main.code)) {
      head = detail ? (/SEMINAR/i.test(main.code) ? `Seminar: ${detail}` : detail) : remark || label(main.code);
    } else if (mains.length) {
      head = [...new Set(mains.map((a) => label(a.code)))].join(" · ");
    }
    const legTxt = legs.map((a) => `${legName(a)} ${a.dep}–${a.arr}`).join(" · ");
    const title = [head, legTxt].filter(Boolean).join(" · ") || label(timed[0].code);

    const hotel = d.hotelRef && plan.hotels[d.hotelRef];
    const away = d.hotelStation || timed.map((a) => a.arr || a.dep).find((st) => st && st !== home) || "";
    const location = hotel ? hotel.name : away ? stationName(away) : "";

    const lines = timed.map((a) => {
      const [t1, t2] = abs.get(a);
      const when = a.t2 ? `${clock(t1)}–${clock(t2)}` : clock(t1);
      if (isLeg(a)) return `${when}  ${legName(a)} ${a.dep} → ${a.arr}`;
      if (/^(S\/U|C\/[IO])$/i.test(a.code)) return `${when}  ${SHORT[a.code.toUpperCase()]} ${a.dep}`;
      if (/^TAXI$/i.test(a.code)) return `${when}  Taxi ${a.dep}${a.arr && a.arr !== a.dep ? " → " + a.arr : ""}`;
      const name = label(a.code);
      return `${when}  ${name}${name !== a.code ? ` (${a.code})` : ""}${a.details.length ? ` – ${a.details.join(" ")}` : ""}`;
    });
    if (remark && !(main && GENERIC.test(main.code) && !detail)) lines.push(`Info: ${remark}`);
    if (hotel) lines.push(`Hotel: ${hotel.name}${hotel.phone ? ` · ${hotel.phone}` : ""}`);
    else if (d.hotelStation) lines.push(`Übernachtung: ${stationName(d.hotelStation)}`);
    const dt = e - s;
    lines.push(`Dienstzeit ${Math.floor(dt / 60)}:${pad2(dt % 60)} · Eurowings-Dienstplan`);

    const from = planTime(d.date, s), to = planTime(d.date, e);
    out.push({
      uid: `netline:${d.date}`, title, date: from.date, endDate: to.date, start: from.time, end: to.time, allDay: false,
      location, description: lines.join("\n"), dutyMin: dt, icon: main ? activityIcon(main.code) : legs.length ? "✈️" : "🛩️",
      cancelled: false, recurring: false,
    });
  }
  return out;
}

// Gültigkeiten (Recurrent Training / Checks) – Platzhalter (z. B. 2035) entfallen
export function dutyPlanChecks(plan, today) {
  const max = toISODate(new Date(Number(today.slice(0, 4)) + 8, 0, 1));
  return plan.checks.filter((c) => c.date < max).map((c) => ({
    key: `netline:chk:${c.code}`, code: c.code, name: c.name, date: c.date,
  }));
}

export async function readDutyPlanPdf(arrayBuffer) {
  const pages = await readPdfPages(arrayBuffer);
  return parseDutyPlan(pages);
}
