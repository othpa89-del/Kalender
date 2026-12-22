// ===========================================================================
//  data.js – Konstanten, Standarddaten, Datums- und Wiederholungs-Logik
//  Reine Hilfsfunktionen (kein JSX). Persistenz läuft über window.storage.
// ===========================================================================

// --- IDs ---------------------------------------------------------------
let idSeq = 0;
export function uid(prefix = "id") {
  idSeq += 1;
  const rnd = Math.floor(performance.now() * 1000) % 100000;
  return `${prefix}_${Date.now().toString(36)}_${idSeq}_${rnd.toString(36)}`;
}

// --- Standard-Benutzer -------------------------------------------------
export const DEFAULT_USERS = [
  { id: "u_patrick", name: "Patrick", role: "admin", color: "#2E9E5B", avatar: "" },
  { id: "u_nadja", name: "Nadja", role: "user", color: "#EC6FA4", avatar: "" },
];

// --- Standard-Bereiche / Firmen ---------------------------------------
export const DEFAULT_AREAS = [
  { id: "a_firma_a", name: "Firma A", color: "#1E88E5", active: true },
  { id: "a_firma_b", name: "Firma B", color: "#43A047", active: true },
  { id: "a_firma_c", name: "Firma C", color: "#FB8C00", active: true },
  { id: "a_privat", name: "Privat", color: "#78909C", active: true },
];

// --- Prioritäten -------------------------------------------------------
export const PRIORITIES = [
  { id: "kritisch", name: "Kritisch", color: "#E53935", dot: "🔴" },
  { id: "hoch", name: "Hoch", color: "#FB8C00", dot: "🟠" },
  { id: "normal", name: "Normal", color: "#FDD835", dot: "🟡" },
  { id: "niedrig", name: "Niedrig", color: "#43A047", dot: "🟢" },
];
export function priorityById(id) {
  return PRIORITIES.find((p) => p.id === id) || PRIORITIES[2];
}

// --- Terminarten (Standard + Aviation) ---------------------------------
export const DEFAULT_EVENT_TYPES = [
  // Standard
  { id: "t_flight", name: "Flight", icon: "✈️", active: true, aviation: true },
  { id: "t_simulator", name: "Simulator", icon: "🛫", active: true, aviation: true },
  { id: "t_arzt", name: "Arzt", icon: "🏥", active: true, aviation: false },
  { id: "t_urlaub", name: "Urlaub", icon: "🌴", active: true, aviation: false },
  { id: "t_auto", name: "Auto", icon: "🚗", active: true, aviation: false },
  { id: "t_kinder", name: "Kinder", icon: "👦", active: true, aviation: false },
  { id: "t_schule", name: "Schule", icon: "🎓", active: true, aviation: false },
  { id: "t_arbeit", name: "Arbeit", icon: "💼", active: true, aviation: false },
  { id: "t_meeting", name: "Meeting", icon: "👥", active: true, aviation: true },
  { id: "t_familie", name: "Familie", icon: "👨‍👩‍👧", active: true, aviation: false },
  { id: "t_geburtstag", name: "Geburtstag", icon: "🎂", active: true, aviation: false },
  { id: "t_sport", name: "Sport", icon: "⚽", active: true, aviation: false },
  { id: "t_restaurant", name: "Restaurant", icon: "🍽️", active: true, aviation: false },
  { id: "t_einkaufen", name: "Einkaufen", icon: "🛒", active: true, aviation: false },
  { id: "t_hotel", name: "Hotel", icon: "🏨", active: true, aviation: false },
  { id: "t_reise", name: "Reise", icon: "🌍", active: true, aviation: false },
  { id: "t_behoerde", name: "Behörde", icon: "🏛️", active: true, aviation: false },
  // Aviation-Spezial
  { id: "t_examiner", name: "Examiner", icon: "📝", active: true, aviation: true },
  { id: "t_instructor", name: "Instructor", icon: "👨‍🏫", active: true, aviation: true },
  { id: "t_line_training", name: "Line Training", icon: "🎯", active: true, aviation: true },
  { id: "t_check_flight", name: "Check Flight", icon: "✔️", active: true, aviation: true },
  { id: "t_recurrent", name: "Recurrent Training", icon: "🔄", active: true, aviation: true },
  { id: "t_medical", name: "Medical", icon: "🩺", active: true, aviation: true },
  { id: "t_layover", name: "Layover", icon: "🛏️", active: true, aviation: true },
  { id: "t_sonstiges", name: "Sonstiges", icon: "📌", active: true, aviation: false },
];

// Auswahl an Emojis für eigene Terminarten
export const ICON_CHOICES = [
  "✈️","🛫","📝","👨‍🏫","🎯","✔️","🔄","🩺","🛏️","🏥","🌴","🚗","👦","🎓","💼",
  "👥","👨‍👩‍👧","🎂","⚽","🍽️","🛒","🏨","🌍","🏛️","📌","📞","💻","🎵","🎬","📚",
  "🏃","🚴","🏖️","🎉","💊","🦷","🐶","🌟","⏰","📅","🔧","🧾","💰","🎤","🛬",
];

// --- Wiederholungs-Frequenzen -----------------------------------------
export const RECUR_FREQS = [
  { id: "none", name: "Keine Wiederholung" },
  { id: "daily", name: "Täglich" },
  { id: "weekly", name: "Wöchentlich" },
  { id: "monthly", name: "Monatlich" },
  { id: "yearly", name: "Jährlich" },
  { id: "custom", name: "Benutzerdefiniert" },
];

// --- Erinnerungs-Optionen ---------------------------------------------
export const REMINDER_OPTIONS = [
  { id: "none", name: "Keine", minutes: null },
  { id: "m15", name: "15 Minuten vorher", minutes: 15 },
  { id: "h1", name: "1 Stunde vorher", minutes: 60 },
  { id: "d1", name: "1 Tag vorher", minutes: 1440 },
];

// --- Häufige Einkaufs-Artikel (Standard; in der App frei änderbar) ------
export const DEFAULT_SHOP_FAVS = [
  "Milch", "Brot", "Eier", "Butter", "Käse", "Joghurt",
  "Bananen", "Äpfel", "Tomaten", "Kaffee", "Nudeln", "Klopapier",
];

// --- Geschäfte (Standard; in der App frei änderbar) --------------------
export const DEFAULT_SHOP_STORES = ["Allgemein", "Billa", "Hofer", "Spar", "Lidl", "DM"];

// --- Schnellanlage-Vorlagen -------------------------------------------
// Eine Kachel setzt beim Antippen Titel UND Icon des Termins. Priorität,
// Bereich, Terminart wählt man bewusst selbst. Alphabetisch sortiert.
export const QUICK_TEMPLATES = [
  { id: "q_aaa", label: "AAA", icon: "🏢" },
  { id: "q_arzt", label: "Arzt", icon: "🏥" },
  { id: "q_auto", label: "Auto", icon: "🚗" },
  { id: "q_diverses", label: "Diverses", icon: "🗂️" },
  { id: "q_eurowings", label: "Eurowings", icon: "🛩️" },
  { id: "q_feier", label: "Feier", icon: "🎉" },
  { id: "q_flug", label: "Flug", icon: "✈️" },
  { id: "q_haus", label: "Haus", icon: "🏠" },
  { id: "q_maximilian", label: "Maximilian", icon: "👦" },
  { id: "q_meeting", label: "Meeting", icon: "👥" },
  { id: "q_oma", label: "Oma", icon: "👵" },
  { id: "q_opa", label: "Opa", icon: "👴" },
  { id: "q_simulator", label: "Simulator", icon: "🛫" },
  { id: "q_ternitz", label: "Ternitz", icon: "📍" },
  { id: "q_theo", label: "Theo", icon: "👦" },
  { id: "q_urlaub", label: "Urlaub", icon: "🌴" },
];

// Arbeits-Kategorien für den Tab „Arbeit". Zuordnung primär über das in der
// Schnellanlage gesetzte Emoji, sonst über ein ganzes Wort im Titel
// (so zählen z. B. „Ausflug" oder „Flughafen" NICHT als Flug).
export const WORK_CATEGORIES = [
  { id: "aaa", label: "AAA", icon: "🏢", re: /\bAAA\b/ },
  { id: "eurowings", label: "Eurowings", icon: "🛩️", re: /\beurowings\b/i },
  { id: "flug", label: "Flug", icon: "✈️", re: /\bflug\b/i },
  { id: "meeting", label: "Meeting", icon: "👥", re: /\bmeeting\b/i },
  { id: "simulator", label: "Simulator", icon: "🛫", re: /\b(simulator|sim)\b(?![-\s]?(karte|card))/i },
];
const noVS = (s) => String(s || "").replace(/\uFE0F/g, "");
export function workCategoryOf(ev) {
  if (!ev) return null;
  // Fest zugeordnet (z. B. Dienstplan-Import): Kategorie unabhängig vom Icon
  if (ev.workCat) {
    const fixed = WORK_CATEGORIES.find((c) => c.id === ev.workCat);
    if (fixed) return fixed;
  }
  const icon = noVS(ev.icon);
  if (icon) {
    const byIcon = WORK_CATEGORIES.find((c) => noVS(c.icon) === icon);
    if (byIcon) return byIcon;
  }
  const title = String(ev.title || "");
  return WORK_CATEGORIES.find((c) => c.re.test(title)) || null;
}

// =====================================================================
//  Datums-Hilfsfunktionen  (lokale Zeit, Strings "YYYY-MM-DD" / "HH:MM")
// =====================================================================
export function pad2(n) { return String(n).padStart(2, "0"); }

export function toISODate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
export function parseISODate(s) {
  const [y, m, d] = (s || "").split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export function todayISO() { return toISODate(new Date()); }

export function addDays(d, n) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}
export function startOfWeek(d) {
  // Woche beginnt Montag
  const r = new Date(d);
  const day = (r.getDay() + 6) % 7; // Mo=0 … So=6
  r.setDate(r.getDate() - day);
  r.setHours(0, 0, 0, 0);
  return r;
}
export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
// ISO-8601-Kalenderwoche (Woche mit dem ersten Donnerstag des Jahres = KW 1).
export function isoWeek(dOrISO) {
  const src = typeof dOrISO === "string" ? parseISODate(dOrISO) : new Date(dOrISO);
  const d = new Date(src.getFullYear(), src.getMonth(), src.getDate());
  const day = (d.getDay() + 6) % 7;           // Mo=0 … So=6
  d.setDate(d.getDate() - day + 3);           // Donnerstag dieser Woche
  const firstThu = new Date(d.getFullYear(), 0, 4);
  const fday = (firstThu.getDay() + 6) % 7;
  firstThu.setDate(firstThu.getDate() - fday + 3);
  return 1 + Math.round((d - firstThu) / (7 * 86400000));
}
export function isToday(s) { return s === todayISO(); }

export const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export const WEEKDAYS_LONG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
export const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

export function fmtDateLong(s) {
  const d = parseISODate(s);
  return `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function fmtDateShort(s) {
  const d = parseISODate(s);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}
// Kompakter Wochen-Titel, passt am iPhone neben ‹ Heute › in eine Zeile:
// "21.–27.09.2026 · KW 39", über Monatsgrenzen "29.09.–05.10.2026 · KW 40",
// über den Jahreswechsel "29.12.2025–04.01.2026 · KW 1".
export function fmtWeekTitle(wsISO) {
  const we = toISODate(addDays(parseISODate(wsISO), 6));
  const d = (s) => s.slice(8, 10) + ".", m = (s) => s.slice(5, 7) + ".", y = (s) => s.slice(0, 4);
  let range;
  if (y(wsISO) !== y(we)) range = `${d(wsISO)}${m(wsISO)}${y(wsISO)}–${d(we)}${m(we)}${y(we)}`;
  else if (m(wsISO) !== m(we)) range = `${d(wsISO)}${m(wsISO)}–${d(we)}${m(we)}${y(we)}`;
  else range = `${d(wsISO)}–${d(we)}${m(we)}${y(we)}`;
  return `${range} · KW ${isoWeek(wsISO)}`;
}

// Minuten seit Mitternacht aus "HH:MM"
export function timeToMin(t) {
  if (!t) return 0;
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}
export function minToTime(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

// 6x7-Raster für die Monatsansicht (immer ganze Wochen, Montag-Start)
// Nur die Wochen, die der Monat wirklich berührt (4–6), statt fest 6 –
// sonst steht oft eine komplette Woche des Folgemonats im Raster.
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const start = startOfWeek(first);
  const end = addDays(startOfWeek(last), 6);
  const days = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

// =====================================================================
//  Wiederholungen – erzeugt konkrete Vorkommen in einem Zeitraum
// =====================================================================
// recurrence = { freq:'none'|'daily'|'weekly'|'monthly'|'yearly'|'custom',
//                interval:Number, until:'YYYY-MM-DD'|'', count:Number|null,
//                weekdays:[0..6] (nur custom/weekly optional) }
//
// Liefert Array von ISO-Datums-Strings (Startdatum jedes Vorkommens),
// die in [rangeStart, rangeEnd] (inkl.) liegen.
export function expandOccurrences(ev, rangeStartISO, rangeEndISO) {
  const baseISO = ev.date;
  if (!baseISO) return [];
  const rec = ev.recurrence;
  const rs = parseISODate(rangeStartISO);
  const re = parseISODate(rangeEndISO);

  if (!rec || rec.freq === "none" || !rec.freq) {
    const d = parseISODate(baseISO);
    return d >= rs && d <= re ? [baseISO] : [];
  }

  const interval = Math.max(1, Number(rec.interval) || 1);
  const untilD = rec.until ? parseISODate(rec.until) : null;
  const maxCount = rec.count ? Number(rec.count) : null;
  const base = parseISODate(baseISO);

  const out = [];
  let produced = 0;
  // Obergrenze, damit nichts ausufert
  const HARD_LIMIT = 1000;

  function within(d) {
    if (d < rs || d > re) return false;
    if (untilD && d > untilD) return false;
    return true;
  }
  function past(d) {
    return d > re || (untilD && d > untilD) || (maxCount && produced >= maxCount);
  }

  if (rec.freq === "weekly" || (rec.freq === "custom" && rec.unit === "week")) {
    const wds = (rec.weekdays && rec.weekdays.length) ? rec.weekdays.slice().sort() : [(base.getDay() + 6) % 7];
    // Anker: Wochenstart der Basiswoche
    let weekStart = startOfWeek(base);
    // Vorspulen bis kurz vor den Zeitraum (sonst läuft die Schleife bei alten
    // Startdaten in die Obergrenze und der Termin verschwindet).
    if (!maxCount) {
      const weeksDiff = Math.floor((startOfWeek(rs) - weekStart) / (7 * 86400000));
      if (weeksDiff > 0) weekStart = addDays(weekStart, 7 * interval * Math.floor(weeksDiff / interval));
    }
    let safety = 0;
    while (safety++ < HARD_LIMIT) {
      for (const wd of wds) {
        const d = addDays(weekStart, wd);
        if (d < base) continue;
        produced += 1;
        if (maxCount && produced > maxCount) return out;
        if (within(d)) out.push(toISODate(d));
      }
      weekStart = addDays(weekStart, 7 * interval);
      if (weekStart > re || (untilD && weekStart > untilD)) break;
    }
    return out;
  }

  // daily / monthly / yearly / custom(day/month/year)
  // Frequenz-Strings auf Einheiten normalisieren
  const FREQ_UNIT = { daily: "day", weekly: "week", monthly: "month", yearly: "year" };
  let unit = rec.freq === "custom" ? (rec.unit || "day") : (FREQ_UNIT[rec.freq] || "day");

  // Monate/Jahre immer vom Startdatum aus rechnen und am Monatsende kappen
  // (31.1. -> 28.2. -> 31.3.). Schrittweises Weiterzählen würde in den
  // Folgemonat rutschen und dort bleiben (31.1. -> 3.3. -> 3.4. …).
  const byMonth = unit === "month" || unit === "year";
  const monthStep = (unit === "year" ? 12 : 1) * interval;
  const monthDate = (k) => {
    const y = base.getFullYear(), m = base.getMonth() + k * monthStep;
    return new Date(y, m, Math.min(base.getDate(), new Date(y, m + 1, 0).getDate()));
  };
  let k = 0;
  let d = new Date(base);
  // Vorspulen bis kurz vor den Zeitraum: sonst zählt die Schleife bei lange
  // zurückliegenden Startdaten Tag für Tag hoch und bricht an der Obergrenze ab
  // (der Termin würde ab ca. 2,7 Jahren nach Start unsichtbar). Bei count-
  // begrenzten Wiederholungen wird nicht gesprungen, damit produced stimmt.
  if (!maxCount && d < rs) {
    let steps = 0;
    if (unit === "day") steps = Math.floor((rs - d) / 86400000 / interval);
    else if (unit === "week") steps = Math.floor((rs - d) / (7 * 86400000) / interval);
    else if (byMonth) {
      const months = (rs.getFullYear() - d.getFullYear()) * 12 + (rs.getMonth() - d.getMonth());
      steps = Math.floor(months / monthStep);
    }
    if (steps > 0) {
      if (unit === "day") d = addDays(d, steps * interval);
      else if (unit === "week") d = addDays(d, steps * 7 * interval);
      else if (byMonth) { k = steps; d = monthDate(k); }
    }
  }
  let safety = 0;
  while (safety++ < HARD_LIMIT) {
    produced += 1;
    if (maxCount && produced > maxCount) break;
    if (within(d)) out.push(toISODate(d));
    if (unit === "day") d = addDays(d, interval);
    else if (unit === "week") d = addDays(d, 7 * interval);
    else if (byMonth) d = monthDate(++k);
    else d = addDays(d, interval);
    if (past(d)) break;
  }
  return out;
}

// Anzahl Tage, über die ein Termin läuft (1 = eintägig). endDate ist optional.
export function eventSpanDays(ev) {
  if (!ev || !ev.endDate || ev.endDate <= ev.date) return 1;
  const d1 = parseISODate(ev.date), d2 = parseISODate(ev.endDate);
  return Math.max(1, Math.round((d2 - d1) / 86400000) + 1);
}

// Zeitbeschriftung eines (ggf. mehrtägigen) Vorkommens.
export function occTimeLabel(ev) {
  if (ev.allDay) return "Ganztägig";
  if (ev._span && ev._span > 1) {
    if (ev._spanStart) return `ab ${ev.start}`;
    if (ev._spanEnd) return `bis ${ev.end}`;
    return "ganztägig";
  }
  return `${ev.start || ""}${ev.end ? `–${ev.end}` : ""}`;
}

// Alle Termin-Vorkommen in einem Zeitraum (flach, sortiert nach Datum+Start).
// Mehrtägige Termine erscheinen an JEDEM Tag ihrer Laufzeit innerhalb des Zeitraums.
export function occurrencesInRange(events, rangeStartISO, rangeEndISO) {
  const out = [];
  const rs = parseISODate(rangeStartISO), re = parseISODate(rangeEndISO);
  for (const ev of events) {
    const span = eventSpanDays(ev);
    // Startdaten auch dann finden, wenn ein mehrtägiger Termin VOR dem Zeitraum
    // beginnt, aber hineinreicht -> Suchstart um (span-1) Tage nach hinten.
    const searchStartISO = span > 1 ? toISODate(addDays(rs, -(span - 1))) : rangeStartISO;
    const starts = expandOccurrences(ev, searchStartISO, rangeEndISO);
    for (const startISO of starts) {
      const sd = parseISODate(startISO);
      for (let i = 0; i < span; i++) {
        const d = addDays(sd, i);
        if (d < rs || d > re) continue;
        out.push({
          ...ev, date: toISODate(d), _occ: true, _baseDate: ev.date,
          // Startdatum DIESES Vorkommens: unterscheidet die einzelnen
          // Wiederholungen desselben Termins (sonst verschmelzen sie).
          _occStart: startISO,
          _span: span, _spanStart: i === 0, _spanEnd: i === span - 1,
        });
      }
    }
  }
  out.sort((a, b) => (a.date === b.date ? timeToMin(a.start) - timeToMin(b.start) : a.date < b.date ? -1 : 1));
  return out;
}

// =====================================================================
//  Konflikterkennung – Überschneidungen am selben Tag
// =====================================================================
// Ganztägige Termine belegen keinen konkreten Zeitraum – sie dürfen daher nie
// als Überschneidung gelten (sonst kollidiert z. B. „Urlaub" mit allem).
function blocksTime(ev) {
  return !!ev && !ev.allDay;
}

// Belegte Zeiten eines Vorkommens als [von, bis] in Minuten ab Tag 0.
// Über Mitternacht (Ende vor Beginn) läuft durch; mehrtägig mit Tageszeiten
// (z. B. Kurs 30.–31. 08:00–16:00) belegt jeden Tag nur diese Stunden.
function busyBlocks(ev, day0) {
  const span = eventSpanDays(ev), s = timeToMin(ev.start), e = timeToMin(ev.end), off = day0 * 1440;
  if (span > 1 && e > s) return Array.from({ length: span }, (_, i) => [off + i * 1440 + s, off + i * 1440 + e]);
  const end = (span - 1) * 1440 + e;
  return end > s ? [[off + s, off + end]] : [];
}

export function findConflicts(candidate, events) {
  if (!blocksTime(candidate) || !candidate.date) return [];
  const mine = busyBlocks(candidate, 0);
  if (!mine.length) return [];
  const day0 = parseISODate(candidate.date);
  const lastISO = toISODate(addDays(day0, eventSpanDays(candidate) - 1));
  return events.filter((ev) => {
    if (ev.id === candidate.id || !blocksTime(ev)) return false;
    // auch Termine finden, die vorher begonnen haben und noch laufen
    const fromISO = toISODate(addDays(day0, 1 - eventSpanDays(ev)));
    return expandOccurrences(ev, fromISO, lastISO).some((iso) =>
      busyBlocks(ev, Math.round((parseISODate(iso) - day0) / 86400000))
        .some(([es, ee]) => mine.some(([cs, ce]) => cs < ee && es < ce)));
  });
}

// =====================================================================
//  Karten-Links
// =====================================================================
export function googleMapsLink(addr) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
}
export function appleMapsLink(addr) {
  return `https://maps.apple.com/?q=${encodeURIComponent(addr)}`;
}
export function googleCalendarLink(ev) {
  const startD = ev.date.replace(/-/g, "");
  // Enddatum berücksichtigen (mehrtägige Termine), sonst Starttag.
  const lastDayISO = (ev.endDate && ev.endDate > ev.date) ? ev.endDate : ev.date;
  const endD = lastDayISO.replace(/-/g, "");
  let dates;
  if (ev.allDay) {
    // Ganztägig: reines Datumsformat, Ende ist EXKLUSIV -> +1 Tag.
    const endExcl = toISODate(addDays(parseISODate(lastDayISO), 1)).replace(/-/g, "");
    dates = `${startD}/${endExcl}`;
  } else {
    const s = (ev.start || "00:00").replace(":", "") + "00";
    // Ohne Endzeit eine Stunde annehmen (Google lehnt Null-Dauer ab).
    const endMin = ev.end ? timeToMin(ev.end) : timeToMin(ev.start || "00:00") + 60;
    const eh = String(Math.floor(Math.min(endMin, 23 * 60 + 59) / 60)).padStart(2, "0");
    const em = String(Math.min(endMin, 23 * 60 + 59) % 60).padStart(2, "0");
    dates = `${startD}T${s}/${endD}T${eh}${em}00`;
  }
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title || "Termin",
    dates,
    details: ev.description || "",
    location: ev.address || ev.location || "",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// =====================================================================
//  ICS-Export (Outlook / Google / Apple kompatibel)
// =====================================================================
function icsDate(dateISO, time) {
  const d = dateISO.replace(/-/g, "");
  const t = (time || "00:00").replace(":", "") + "00";
  return `${d}T${t}`;
}
function icsEscape(s) {
  return String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
// Reines Datum (für ganztägige Termine: DTSTART;VALUE=DATE)
function icsDay(dateISO) { return dateISO.replace(/-/g, ""); }
// RFC 5545: Zeilen dürfen max. 75 Oktette lang sein – längere werden gefaltet
// (Folgezeilen beginnen mit einem Leerzeichen). Umlaute zählen als 2 Oktette.
function icsFold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = "", curLen = 0, limit = 75;
  for (const ch of line) {
    const chLen = enc.encode(ch).length;
    if (curLen + chLen > limit) { out.push(cur); cur = " " + ch; curLen = 1 + chLen; limit = 75; }
    else { cur += ch; curLen += chLen; }
  }
  if (cur) out.push(cur);
  return out.join("\r\n");
}
function rrule(rec, dateISO) {
  if (!rec || rec.freq === "none" || !rec.freq) return null;
  const map = { daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" };
  let freq = map[rec.freq];
  if (rec.freq === "custom") freq = { day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" }[rec.unit || "day"];
  if (!freq) return null;
  let r = `FREQ=${freq};INTERVAL=${Math.max(1, Number(rec.interval) || 1)}`;
  // 29.–31.: andere Kalender ließen kurze Monate sonst aus -> letzter möglicher Tag
  const day = dateISO ? Number(dateISO.slice(8, 10)) : 0, mon = dateISO ? Number(dateISO.slice(5, 7)) : 0;
  if ((freq === "MONTHLY" && day > 28) || (freq === "YEARLY" && mon === 2 && day === 29)) {
    if (freq === "YEARLY") r += ";BYMONTH=2";
    r += `;BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1`;
  }
  if (freq === "WEEKLY" && rec.weekdays && rec.weekdays.length) {
    r += `;BYDAY=${rec.weekdays.slice().sort().map((w) => ["MO", "TU", "WE", "TH", "FR", "SA", "SU"][w]).join(",")}`;
  }
  if (rec.count) r += `;COUNT=${Number(rec.count)}`;
  else if (rec.until) r += `;UNTIL=${rec.until.replace(/-/g, "")}T235959`;
  return r;
}
export function buildICS(events, typeName, areaName, userName) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kalender App//DE",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Kalender – Familie & Business",
    "X-WR-CALDESC:Copyright by Patrick Thorn",
  ];
  // DTSTAMP ist Pflicht (strenge Parser wie Outlook lehnen VEVENTs ohne ab).
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.id}@kalender-app`);
    lines.push(`DTSTAMP:${stamp}`);
    // Letzter Tag des Termins (mehrtägig via endDate).
    const lastDayISO = (ev.endDate && ev.endDate > ev.date) ? ev.endDate : ev.date;
    if (ev.allDay) {
      // Ganztägig: Datumswerte, DTEND ist exklusiv -> letzter Tag + 1.
      const endExcl = toISODate(addDays(parseISODate(lastDayISO), 1));
      lines.push(`DTSTART;VALUE=DATE:${icsDay(ev.date)}`);
      lines.push(`DTEND;VALUE=DATE:${icsDay(endExcl)}`);
    } else {
      lines.push(`DTSTART:${icsDate(ev.date, ev.start)}`);
      lines.push(`DTEND:${icsDate(lastDayISO, ev.end || ev.start)}`);
    }
    const r = rrule(ev.recurrence, ev.date);
    if (r) lines.push(`RRULE:${r}`);
    lines.push(`SUMMARY:${icsEscape(ev.title)}`);
    const descParts = [];
    if (ev.description) descParts.push(ev.description);
    if (typeName) descParts.push(`Art: ${typeName(ev.typeId)}`);
    if (areaName) descParts.push(`Bereich: ${areaName(ev.areaId)}`);
    if (userName) descParts.push(`Ersteller: ${userName(ev.creatorId)}`);
    if (descParts.length) lines.push(`DESCRIPTION:${icsEscape(descParts.join("\n"))}`);
    if (ev.address || ev.location) lines.push(`LOCATION:${icsEscape(ev.address || ev.location)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n");
}

export function downloadFile(filename, content, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// =====================================================================
//  Theme-Token – „Glass"-Look (angelehnt an Apples Liquid Glass)
//  Flächen sind halbtransparent über einem dezenten Farbverlauf (aurora).
//  surfaceSolid = deckende Variante für Farbmischungen (mixHex) und Menüs.
// =====================================================================
export function theme(mode) {
  const dark = mode !== "light";
  const NAVY = "#16233F";
  const NAVY_DEEP = "#0E1A33";
  const ACCENT = "#3D6BFF";
  if (dark) {
    return {
      mode: "dark",
      navy: NAVY, navyDeep: NAVY_DEEP, accent: ACCENT,
      bg: "#060B18", surfaceSolid: "#121B30",
      aurora: "radial-gradient(ellipse 80% 45% at 8% -5%, rgba(46,91,255,.50), transparent 70%)," +
        "radial-gradient(ellipse 65% 40% at 105% 30%, rgba(214,31,105,.26), transparent 70%)," +
        "radial-gradient(ellipse 75% 40% at 15% 105%, rgba(20,170,150,.24), transparent 70%), #060B18",
      surface: "rgba(255,255,255,.065)", surface2: "rgba(255,255,255,.10)",
      header: NAVY, text: "#F3F6FC", muted: "rgba(232,238,250,.66)", faint: "rgba(232,238,250,.48)",
      border: "rgba(255,255,255,.12)", borderSoft: "rgba(255,255,255,.07)",
      input: "rgba(255,255,255,.07)", chip: "rgba(255,255,255,.09)", shadow: "0 18px 50px rgba(0,0,0,.55)",
      todayBg: "rgba(61,107,255,.10)",
      accentText: "#8EAAFF",
      cardBorder: "rgba(255,255,255,.10)", cardShadow: "inset 0 1px 0 rgba(255,255,255,.06)",
      // Glas für schwebende Elemente (Tab-Leiste, Knöpfe, Sheets)
      glass: "linear-gradient(180deg, rgba(255,255,255,.13), rgba(255,255,255,.06))",
      glassSheet: "rgba(20,28,48,.80)",
      glassBorder: "rgba(255,255,255,.15)", glassHi: "rgba(255,255,255,.26)",
      glassShadow: "0 10px 34px rgba(0,0,0,.45)",
      segOn: "rgba(255,255,255,.17)",
      // Kategorie-Farben (Farbe = Bereich): Eurowings/Flug · AAA · Meeting · Privat
      cEw: "#F0508A", cAaa: "#5B8CFF", cMeet: "#A78BFA", cPri: "#3FCF9E",
      danger: "#FF5A5F", weekend: "#FF7A9C",
    };
  }
  return {
    mode: "light",
    navy: NAVY, navyDeep: NAVY_DEEP, accent: ACCENT,
    bg: "#EEF2F8", surfaceSolid: "#FFFFFF",
    aurora: "radial-gradient(ellipse 80% 45% at 8% -5%, rgba(61,107,255,.26), transparent 70%)," +
      "radial-gradient(ellipse 65% 40% at 105% 30%, rgba(240,80,138,.16), transparent 70%)," +
      "radial-gradient(ellipse 75% 40% at 15% 105%, rgba(63,207,158,.20), transparent 70%), #EEF2F8",
    surface: "rgba(255,255,255,.66)", surface2: "rgba(255,255,255,.85)",
    header: NAVY, text: "#0F1B30", muted: "rgba(15,27,48,.64)", faint: "rgba(15,27,48,.50)",
    border: "rgba(15,27,48,.12)", borderSoft: "rgba(15,27,48,.07)",
    input: "rgba(255,255,255,.80)", chip: "rgba(255,255,255,.72)", shadow: "0 18px 50px rgba(20,40,90,.18)",
    todayBg: "rgba(61,107,255,.08)",
    accentText: "#2F5BEF",
    cardBorder: "rgba(255,255,255,.85)", cardShadow: "0 1px 2px rgba(16,30,60,.05), 0 4px 16px rgba(16,30,60,.06)",
    glass: "linear-gradient(180deg, rgba(255,255,255,.78), rgba(255,255,255,.55))",
    glassSheet: "rgba(246,248,252,.88)",
    glassBorder: "rgba(255,255,255,.9)", glassHi: "rgba(255,255,255,1)",
    glassShadow: "0 8px 28px rgba(20,40,90,.14)",
    segOn: "rgba(255,255,255,.98)",
    cEw: "#D6336C", cAaa: "#3D6BFF", cMeet: "#7C5CE0", cPri: "#12A37A",
    danger: "#E5484D", weekend: "#D6336C",
  };
}

// Farbe eines Termins = Bereich/Kategorie (nicht mehr „ganztägig = grün").
// Eurowings, Flug, Simulator -> Magenta · AAA -> Blau · Meeting -> Violett ·
// alles Private -> Grün.
export function eventColor(ev, t) {
  const c = workCategoryOf(ev);
  if (!c) return t.cPri;
  if (c.id === "aaa") return t.cAaa;
  if (c.id === "meeting") return t.cMeet;
  return t.cEw;
}
export const COLOR_LEGEND = [
  { key: "cEw", label: "Eurowings/Flug" },
  { key: "cAaa", label: "AAA" },
  { key: "cMeet", label: "Meeting" },
  { key: "cPri", label: "Privat" },
];

// Gerätebezogene Einstellungen (NICHT synchronisiert): wer bin ich auf diesem
// Gerät, Erscheinungsbild, zuletzt genutzte Unteransichten.
export const local = {
  get(k, d = null) { try { const v = window.localStorage.getItem("kal_" + k); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { window.localStorage.setItem("kal_" + k, v); } catch {} },
};

// Dauer in Minuten -> "1 h 30", "45 min", "5 h"
export function fmtDuration(min) {
  if (!min || min < 0) return "";
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${pad2(m)}` : `${h} h`;
}

// =====================================================================
//  Termin in einem Satz: „Zahnarzt Di 9:30", „Flug morgen 12:10-13:55",
//  „Elternabend 22.12. 19 Uhr". Liefert erkannte Felder + Resttitel oder null.
// =====================================================================
const WD_WORDS = [
  ["montag", "mo"], ["dienstag", "di"], ["mittwoch", "mi"], ["donnerstag", "do"],
  ["freitag", "fr"], ["samstag", "sa"], ["sonntag", "so"],
];
export function parseQuickEvent(text, baseISO = todayISO()) {
  let s = " " + String(text || "") + " ";
  const base = parseISODate(baseISO);
  let date = null, start = null, end = null;
  const cut = (re) => { s = s.replace(re, " "); };

  // Relativ: heute / morgen / übermorgen
  let m = s.match(/\s(heute|übermorgen|uebermorgen|morgen)(?=[\s,.;]|$)/i);
  if (m) {
    const w = m[1].toLowerCase();
    date = toISODate(addDays(base, w === "heute" ? 0 : w === "morgen" ? 1 : 2));
    cut(new RegExp("\\s(am\\s)?" + m[1] + "(?=[\\s,.;]|$)", "i"));
  }
  // Datum 22.12. / 22.12.2026 / 22.12.26
  if (!date) {
    m = s.match(/\s(?:am\s)?(\d{1,2})\.(\d{1,2})\.(\d{2,4})?(?=[\s,;]|$)/);
    if (m) {
      const d = Number(m[1]), mo = Number(m[2]);
      let y = m[3] ? Number(m[3]) : base.getFullYear();
      if (y < 100) y += 2000;
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
        let cand = new Date(y, mo - 1, d);
        if (!m[3] && cand < base) cand = new Date(y + 1, mo - 1, d); // ohne Jahr: nächstes Vorkommen
        if (cand.getMonth() === mo - 1) { // „31.4." gibt es nicht -> nicht raten
          date = toISODate(cand);
          s = s.replace(m[0], " ");
        }
      }
    }
  }
  // Wochentag (Mo, Di., Dienstag) -> nächstes Vorkommen (heute zählt)
  if (!date) {
    for (let i = 0; i < 7 && !date; i++) {
      const [long, short] = WD_WORDS[i];
      const re = new RegExp("\\s(?:am\\s|nächsten\\s|naechsten\\s)?(" + long + "|" + short + ")\\.?(?=[\\s,;]|$)", "i");
      const mm = s.match(re);
      if (mm) {
        const cur = (base.getDay() + 6) % 7;
        const diff = (i - cur + 7) % 7;
        date = toISODate(addDays(base, diff));
        s = s.replace(mm[0], " ");
      }
    }
  }
  // Uhrzeit: 9:30, 09:30, 9 Uhr, 14h, „um 9", optional Bereich 9:30-11 / 9–11:30 / von 9 bis 11
  const T = "(\\d{1,2})(?::(\\d{2}))?";
  const toT = (h, mi) => (Number(h) <= 23 && Number(mi || 0) <= 59 ? `${pad2(Number(h))}:${pad2(Number(mi || 0))}` : null);
  m = s.match(new RegExp("\\s(?:von\\s|um\\s)?" + T + "\\s?(?:uhr|h)?\\s?(?:-|–|bis)\\s?" + T + "\\s?(?:uhr|h)?(?=[\\s,;]|$)", "i"));
  // Nackter Bereich („Fr 6-10") zählt nur zusammen mit einem Datum/Wochentag.
  if (m && (m[2] || m[4] || /uhr|h|bis|von|um/i.test(m[0]) || (date && Number(m[1]) >= 5 && Number(m[3]) > Number(m[1])))) {
    start = toT(m[1], m[2]); end = toT(m[3], m[4]);
    if (start && end) s = s.replace(m[0], " "); else { start = end = null; }
  }
  if (!start) {
    m = s.match(new RegExp("\\s(?:um\\s)?" + T + "\\s?(uhr|h)?(?=[\\s,;]|$)", "i"));
    // Eine nackte Zahl („2 Tickets") ist keine Uhrzeit – nur mit :mm, „Uhr", „h" oder „um".
    if (m && (m[2] || m[3] || /\sum\s/i.test(m[0]))) {
      start = toT(m[1], m[2]);
      if (start) s = s.replace(m[0], " ");
    }
  }
  if (!date && !start) return null;
  if (start && !end) end = minToTime(Math.min(timeToMin(start) + 60, 23 * 60 + 59));
  const title = s.replace(/\s+(am|um|von|ab)\s*$/i, " ").replace(/\s{2,}/g, " ").replace(/\s+([,;])/g, "$1").trim().replace(/[,;]$/, "").trim();
  return { title, date, start, end };
}

// =====================================================================
//  Organisation: wiederkehrende Aufgaben · Fristen · Geburtstage
// =====================================================================
// Perioden-Codes: Zahl + Einheit (d Tag · w Woche · m Monat · y Jahr)
function parsePeriod(code) {
  const m = /^(\d+)([dwmy])$/.exec(code || "");
  return m ? { n: Number(m[1]), u: m[2] } : null;
}
function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
// Datum + Periode. Monate/Jahre: Tag am Monatsende kappen (31.1. -> 28.2.),
// anchorDay hält den ursprünglichen Tag (28.2. -> 31.3.).
export function addPeriod(iso, code, times = 1, anchorDay) {
  const p = parsePeriod(code);
  if (!p || !iso) return iso;
  const d = parseISODate(iso);
  if (p.u === "d" || p.u === "w") return toISODate(addDays(d, p.n * times * (p.u === "w" ? 7 : 1)));
  const months = p.n * times * (p.u === "y" ? 12 : 1);
  const total = d.getFullYear() * 12 + d.getMonth() + months;
  const y = Math.floor(total / 12), m = total % 12;
  return toISODate(new Date(y, m, Math.min(anchorDay || d.getDate(), daysInMonth(y, m))));
}
export function daysBetween(fromISO, toISO) {
  return Math.round((parseISODate(toISO) - parseISODate(fromISO)) / 86400000);
}

// ---- wiederkehrende Aufgaben ----
export const TASK_REPEATS = [
  { id: "", label: "Einmalig" },
  { id: "1d", label: "Täglich" },
  { id: "1w", label: "Wöchentlich" },
  { id: "2w", label: "Alle 2 Wochen" },
  { id: "1m", label: "Monatlich" },
  { id: "3m", label: "Alle 3 Monate" },
  { id: "6m", label: "Halbjährlich" },
  { id: "1y", label: "Jährlich" },
];
export const repeatLabel = (id) => (TASK_REPEATS.find((r) => r.id === id) || {}).label || "";
// Nächste Fälligkeit nach dem Erledigen: vom bisherigen Termin aus weiter,
// bis sie nach heute liegt (überfällige Monatsaufgabe springt nicht 3× nach).
export function nextTaskDue(task, today = todayISO()) {
  const base = task.due || today;
  const anchor = task.repeatDay || parseISODate(base).getDate();
  let k = 1, d = addPeriod(base, task.repeat, 1, anchor);
  while (d <= today && k < 2000) d = addPeriod(base, task.repeat, ++k, anchor);
  return d;
}
// Erledigen/Öffnen einer Aufgabe. Wiederkehrend: bleibt offen, Fälligkeit
// rückt weiter, „zuletzt erledigt" wird vermerkt.
export function toggleTaskState(task, userId, today = todayISO()) {
  if (task.repeat && !task.done) {
    return {
      ...task, due: nextTaskDue(task, today),
      repeatDay: task.repeatDay || parseISODate(task.due || today).getDate(),
      lastDoneAt: Date.now(), lastDoneBy: userId || "",
    };
  }
  return { ...task, done: !task.done, doneAt: !task.done ? Date.now() : null };
}

// ---- relative Zeitangaben ----
export function relDays(days) {
  const a = Math.abs(days);
  if (days === 0) return "heute";
  if (days === 1) return "morgen";
  if (days === -1) return "gestern";
  let txt;
  if (a < 14) txt = `${a} Tagen`;
  else if (a < 60) txt = `${Math.round(a / 7)} Wochen`;
  else if (a < 730) txt = `${Math.round(a / 30.44)} Monaten`;
  else txt = `${Math.floor(a / 365.25)} Jahren`;
  return days > 0 ? `in ${txt}` : `vor ${txt}`;
}
export function fmtDateDE(iso, withYear = true) {
  if (!iso) return "";
  const d = parseISODate(iso);
  return `${d.getDate()}.${d.getMonth() + 1}.${withYear ? d.getFullYear() : ""}`;
}

// ---- Fristen (Ablaufdaten) ----
export const DEADLINE_CATS = [
  { id: "id", icon: "🪪", name: "Ausweis & Pass" },
  { id: "car", icon: "🚗", name: "Fahrzeug" },
  { id: "ins", icon: "🛡️", name: "Versicherung" },
  { id: "lic", icon: "✈️", name: "Lizenz & Medical" },
  { id: "contract", icon: "📄", name: "Vertrag & Abo" },
  { id: "home", icon: "🏠", name: "Haushalt" },
  { id: "other", icon: "📌", name: "Sonstiges" },
];
export const deadlineCat = (id) => DEADLINE_CATS.find((c) => c.id === id) || DEADLINE_CATS[DEADLINE_CATS.length - 1];
export const DEADLINE_LEADS = [
  { id: "2w", label: "2 Wochen vorher" },
  { id: "1m", label: "1 Monat vorher" },
  { id: "2m", label: "2 Monate vorher" },
  { id: "3m", label: "3 Monate vorher" },
  { id: "6m", label: "6 Monate vorher" },
];
export const DEADLINE_CYCLES = [
  { id: "", label: "keine feste Dauer" },
  { id: "1y", label: "1 Jahr" },
  { id: "2y", label: "2 Jahre" },
  { id: "3y", label: "3 Jahre" },
  { id: "5y", label: "5 Jahre" },
  { id: "10y", label: "10 Jahre" },
  { id: "15y", label: "15 Jahre" },
];
// Vorlagen – Dauer/Vorlauf sind Vorschläge und im Formular änderbar.
export const DEADLINE_TEMPLATES = [
  { title: "Reisepass", cat: "id", cycle: "10y", lead: "6m" },
  { title: "Personalausweis", cat: "id", cycle: "10y", lead: "3m" },
  { title: "Führerschein", cat: "id", cycle: "15y", lead: "3m" },
  { title: "Pickerl (§57a)", cat: "car", cycle: "1y", lead: "1m" },
  { title: "Vignette", cat: "car", cycle: "1y", lead: "2w" },
  { title: "Kfz-Versicherung", cat: "ins", cycle: "1y", lead: "2m" },
  { title: "Medical", cat: "lic", cycle: "1y", lead: "2m" },
  { title: "Thermenwartung", cat: "home", cycle: "1y", lead: "1m" },
  { title: "Handyvertrag", cat: "contract", cycle: "", lead: "2m" },
];
// Status: expired | soon (≤ 30 Tage) | lead (im Vorlauf) | ok
export function deadlineStatus(x, today = todayISO()) {
  if (!x || !x.date) return { level: "ok", days: null };
  const days = daysBetween(today, x.date);
  if (days < 0) return { level: "expired", days };
  if (days <= 30) return { level: "soon", days };
  if (today >= addPeriod(x.date, x.lead || "3m", -1)) return { level: "lead", days };
  return { level: "ok", days };
}

// ---- Geburtstage & Jahrestage ----
export const BDAY_KINDS = [
  { id: "bday", icon: "🎂", name: "Geburtstag" },
  { id: "wedding", icon: "💍", name: "Hochzeitstag" },
  { id: "anniv", icon: "❤️", name: "Jahrestag" },
  { id: "nameday", icon: "😇", name: "Namenstag" },
  { id: "memorial", icon: "🕯️", name: "Gedenktag" },
  { id: "other", icon: "🎉", name: "Sonstiges" },
];
export const bdayKind = (id) => BDAY_KINDS.find((k) => k.id === id) || BDAY_KINDS[0];
export const BDAY_LEADS = [
  { id: 0, label: "Am Tag selbst" },
  { id: 1, label: "1 Tag vorher" },
  { id: 3, label: "3 Tage vorher" },
  { id: 7, label: "1 Woche vorher" },
  { id: 14, label: "2 Wochen vorher" },
  { id: 30, label: "1 Monat vorher" },
];
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
// Datum des Jahrestags in einem bestimmten Jahr (29.2. -> 28.2. in Nicht-Schaltjahren)
export function bdayDateIn(b, year) {
  const [m, d] = String(b.date || "01-01").split("-").map(Number);
  const day = m === 2 && d === 29 && !isLeap(year) ? 28 : d;
  return `${year}-${pad2(m)}-${pad2(day)}`;
}
// nächstes Vorkommen ab heute (heute zählt), mit Jahrzahl/Alter
export function bdayNext(b, today = todayISO()) {
  const y = Number(today.slice(0, 4));
  let date = bdayDateIn(b, y), year = y;
  if (date < today) { year = y + 1; date = bdayDateIn(b, year); }
  const n = b.year ? year - Number(b.year) : null;
  return { date, year, days: daysBetween(today, date), n: n != null && n >= 0 ? n : null };
}
// Beschriftung der Zahl: „wird 42" · „10. Hochzeitstag" · „10 Jahre"
export function bdayNumLabel(b, n, future = true) {
  if (n == null) return "";
  if (b.kind === "bday" || !b.kind) return future ? `wird ${n}` : `${n} Jahre`;
  if (b.kind === "wedding") return `${n}. Hochzeitstag`;
  if (b.kind === "nameday") return "";
  return `${n} ${n === 1 ? "Jahr" : "Jahre"}`;
}
// Geburtstage als virtuelle Ganztags-Termine (nur Anzeige im Kalender)
export function birthdayEvents(bdays, fromISO, toISO) {
  const out = [];
  if (!bdays || !bdays.length) return out;
  const y0 = Number(fromISO.slice(0, 4)), y1 = Number(toISO.slice(0, 4));
  for (const b of bdays) {
    const k = bdayKind(b.kind);
    for (let y = y0; y <= y1; y++) {
      const date = bdayDateIn(b, y);
      if (date < fromISO || date > toISO) continue;
      const n = b.year ? y - Number(b.year) : null;
      out.push({
        id: `bday_${b.id}_${y}`, _bday: b.id, title: `${b.name}${n != null && n >= 0 && b.kind !== "nameday" ? ` (${n})` : ""}`,
        icon: k.icon, allDay: true, date, endDate: date, start: "00:00", end: "23:59",
        areaId: "a_privat", creatorId: b.addedBy || "", typeId: "", priority: "", participants: [],
        recurrence: { freq: "none", interval: 1 }, locked: false,
      });
    }
  }
  return out;
}
