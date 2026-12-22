// ===========================================================================
//  App.jsx – Familien- & Business-Kalender
//  Daten liegen pro Konto in window.storage (Supabase, Echtzeit-Sync).
//  Oberfläche: Tabs (Heute · Kalender · [Arbeit] · Einkauf · Listen) im hellen
//  Glass-Look, am iPhone mit schwebender Tab-Leiste unten, am iPad oben.
//  Listen: Aufgaben (auch wiederkehrend) · Fristen · Geburtstage · Notizen · Gossip.
// ===========================================================================
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  DEFAULT_USERS, DEFAULT_AREAS, DEFAULT_EVENT_TYPES, QUICK_TEMPLATES, DEFAULT_SHOP_FAVS, DEFAULT_SHOP_STORES, REMINDER_OPTIONS,
  PRIORITIES, theme, uid, local, WEEKDAYS, WEEKDAYS_LONG,
  todayISO, toISODate, parseISODate, addDays, startOfWeek, monthGrid, isoWeek,
  MONTHS, occurrencesInRange, expandOccurrences, buildICS, downloadFile, timeToMin, minToTime,
  toggleTaskState, birthdayEvents, workCategoryOf, deadlineStatus, deadlineCat, bdayNext, bdayKind, fmtDateDE,
} from "./cal/data.js";
import {
  Toast, Btn, useScrollLock, Icon, AppLogo, CircleBtn, accentFill, LargeTitle, Segmented, NavGroup, Modal,
  Group, Row, SelectRow, UserAvatar, Pill, SwipeArea, GroupLabel, Toggle,
} from "./cal/components.jsx";
import { TimeGrid, MonthView, TodayView, WorkView } from "./cal/views.jsx";
import { EventEditor } from "./cal/EventEditor.jsx";
import { Admin } from "./cal/Admin.jsx";
import { Tasks } from "./cal/Tasks.jsx";
import { Shopping } from "./cal/Shopping.jsx";
import { NiceToKnow } from "./cal/NiceToKnow.jsx";
import { Gossip } from "./cal/Gossip.jsx";
import { RosterImport } from "./cal/RosterImport.jsx";
import { updateAndReload } from "./swUpdate.js";
import { Deadlines } from "./cal/Deadlines.jsx";
import { Birthdays, BirthdaySheet } from "./cal/Birthdays.jsx";

// ---- persistente Schlüssel ----------------------------------------------
// Konfiguration als einzelne Blobs (selten/parallel kaum bearbeitet):
const K_USERS = "cal_users", K_AREAS = "cal_areas", K_TYPES = "cal_types",
  K_SETTINGS = "cal_settings";
// Termine, Aufgaben … als EINZELNE Zeilen je Element (Präfix) -> robuste
// Mehrgeräte-Sync: gleichzeitige Änderungen an verschiedenen Einträgen
// überschreiben sich NICHT gegenseitig (kein Last-Write-Wins auf der Gesamtliste).
const P_EVENT = "cal_event:", P_TASK = "cal_task:", P_SHOP = "cal_shop:", P_NOTE = "cal_note:", P_GOSSIP = "cal_gossip:",
  P_SHOPFAV = "cal_shopfav:", P_SHOPSTORE = "cal_shopstore:", P_SHOPWORD = "cal_shopword:",
  P_DEADLINE = "cal_deadline:", P_BDAY = "cal_bday:";
// Legacy-Blobs (frühere Versionen) – werden einmalig migriert:
const K_EVENTS_LEGACY = "cal_events", K_TASKS_LEGACY = "cal_tasks";

async function loadJSON(key, fallback) {
  try { const r = await window.storage.get(key, true); return r && r.value ? JSON.parse(r.value) : fallback; }
  catch { return fallback; }
}
// Meldet Schreibfehler an die App (wird unten gesetzt). Ohne das würde ein
// fehlgeschlagener Cloud-Schreibvorgang stumm verschluckt.
let writeErrorHandler = null;
async function saveJSON(key, val) {
  try { await window.storage.set(key, JSON.stringify(val), true); }
  catch (e) { if (writeErrorHandler) writeErrorHandler(e); }
}

// Sammlung aus den Einzelzeilen laden. Bei einem Fehler (Netz/Server) wird
// NULL geliefert – das unterscheidet „konnte nicht laden" von „ist leer".
async function loadCollection(prefix) {
  try {
    const r = await window.storage.getAll(prefix);
    const out = [];
    for (const it of r.items || []) {
      try { const o = JSON.parse(it.value); if (o && o.id) out.push(o); } catch {}
    }
    return out;
  } catch { return null; }
}

// Diff-Persistenz: nur geänderte/neue Elemente schreiben, entfernte löschen.
function persistDiff(prefix, prev, next) {
  const prevById = new Map((prev || []).map((x) => [x.id, x]));
  for (const x of next) {
    if (x.id == null) continue;
    const p = prevById.get(x.id);
    if (!p || JSON.stringify(p) !== JSON.stringify(x)) saveJSON(prefix + x.id, x);
    prevById.delete(x.id);
  }
  for (const id of prevById.keys()) { try { window.storage.delete(prefix + id); } catch {} }
}

// Eine Sammeländerung (prev -> next) zurücknehmen, ohne anderes anzutasten, das
// seither dazugekommen ist (z. B. gerade vom zweiten Gerät synchronisiert).
function revertChanges(prev, next, current) {
  const before = new Map(prev.map((x) => [x.id, x])), after = new Map(next.map((x) => [x.id, x]));
  const kept = current.filter((x) => before.has(x.id) || !after.has(x.id))
    .map((x) => (before.has(x.id) && after.has(x.id) && before.get(x.id) !== after.get(x.id) ? before.get(x.id) : x));
  const have = new Set(kept.map((x) => x.id));
  return [...kept, ...prev.filter((x) => !after.has(x.id) && !have.has(x.id))];
}

function blankEvent(ctx) {
  return {
    id: null, title: "", icon: "", allDay: false, date: todayISO(), endDate: todayISO(), start: "09:00", end: "10:00",
    creatorId: ctx.activeUserId || "", areaId: "a_privat",
    priority: "", typeId: "", participants: [], description: "", location: "",
    address: "", notes: "", link: "", attachments: [], reminder: "none",
    locked: false, recurrence: { freq: "none", interval: 1 },
  };
}

function useMedia(query) {
  const get = () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false);
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const h = () => setM(mq.matches);
    h();
    if (mq.addEventListener) mq.addEventListener("change", h); else mq.addListener(h);
    return () => { if (mq.removeEventListener) mq.removeEventListener("change", h); else mq.removeListener(h); };
  }, [query]);
  return m;
}

// iPhone: 4 Tabs (Arbeit erreichbar über den Kalender), iPad: alle 5
const TABS = [
  { id: "heute", label: "Heute", icon: "sun" },
  { id: "kalender", label: "Kalender", icon: "calendar" },
  { id: "arbeit", label: "Arbeit", icon: "briefcase", wideOnly: true },
  { id: "einkauf", label: "Einkauf", icon: "cart" },
  { id: "listen", label: "Listen", icon: "list" },
];
const LIST_MODES = ["tasks", "deadlines", "birthdays", "notes", "gossip"];
const CAL_MODES = [
  { id: "day", label: "Tag" }, { id: "3day", label: "3 Tage" }, { id: "week", label: "Woche" }, { id: "month", label: "Monat" },
];
const dm = (iso) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`;

export default function App({ onSignOut }) {
  const [users, setUsers] = useState(DEFAULT_USERS);
  const [areas, setAreas] = useState(DEFAULT_AREAS);
  const [types, setTypes] = useState(DEFAULT_EVENT_TYPES);
  const [events, setEvents] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [shopping, setShopping] = useState([]);
  const [notes, setNotes] = useState([]);
  const [gossip, setGossip] = useState([]);
  const [shopFav, setShopFav] = useState([]);
  const [shopStore, setShopStore] = useState([]);
  const [shopWord, setShopWord] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [bdays, setBdays] = useState([]);
  const [settings, setSettings] = useState({ activeUserId: "u_patrick" });
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  // ---- gerätebezogen (nicht synchronisiert) ----
  const wide = useMedia("(min-width: 768px) and (min-height: 600px)");
  const roomy = useMedia("(min-width: 1040px)"); // iPad quer: Platz für den Schriftzug
  const [localUser, setLocalUser] = useState(() => local.get("user"));
  const [tab, setTab] = useState("heute");
  // Kalender startet immer in der Monatsansicht (Wechsel gilt bis zum nächsten Start)
  const [calMode, setCalMode] = useState("month");
  const [listMode, setListModeRaw] = useState(() => { const m = local.get("listMode"); return LIST_MODES.includes(m) ? m : "tasks"; });
  const [workMode, setWorkModeRaw] = useState(() => local.get("workMode") || (wide ? "week" : "list"));
  const [cursor, setCursor] = useState(todayISO());

  const [fUser, setFUser] = useState("all");
  const [fArea, setFArea] = useState("all");
  const [fPrio, setFPrio] = useState("all");
  const [fType, setFType] = useState("all");
  const [fPart, setFPart] = useState("all"); // Teilnehmer: all | userId | "both"

  const [editor, setEditor] = useState(null); // {draft, isNew}
  const [sheet, setSheet] = useState(null);   // search | settings | filter | who
  const [adminOpen, setAdminOpen] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [highlightId, setHighlightId] = useState(null);
  const [bdayOpen, setBdayOpen] = useState(null); // Geburtstag aus dem Kalender geöffnet
  const [confirmDel, setConfirmDel] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  const undoFnRef = useRef(null);
  const [kbd, setKbd] = useState(false);       // Bildschirmtastatur offen -> Tab-Leiste weg
  // Offline-Status aus dem Gerätespeicher (main.jsx / offline.js)
  const [sync, setSync] = useState(() => (window.kalSync ? window.kalSync.status() : { offline: false, pending: 0, lastSync: 0 }));
  // letzter persistierter Stand (für Diff-Persistenz pro Element)
  const eventsRef = useRef([]);
  const tasksRef = useRef([]);
  const shoppingRef = useRef([]);
  const notesRef = useRef([]);
  const gossipRef = useRef([]);
  const shopFavRef = useRef([]);
  const shopStoreRef = useRef([]);
  const shopWordRef = useRef([]);
  const deadlinesRef = useRef([]);
  const bdaysRef = useRef([]);
  const notifyReadyRef = useRef(false);
  const activeUserIdRef = useRef(null);
  const usersRef = useRef([]);
  const fileInputRef = useRef(null);

  const mode = "light"; // immer hell (Wunsch: kein automatischer Dunkelmodus)
  const t = theme(mode);
  // Wer bin ich? Pro Gerät gespeichert – sonst schaltet ein Wechsel auf einem
  // Gerät alle anderen mit um (früher in den synchronisierten Einstellungen).
  const activeUserId = (localUser && users.some((u) => u.id === localUser)) ? localUser
    : (settings.activeUserId && users.some((u) => u.id === settings.activeUserId)) ? settings.activeUserId
      : users[0]?.id;
  activeUserIdRef.current = activeUserId;
  usersRef.current = users;

  const setListMode = (v) => { local.set("listMode", v); setListModeRaw(v); };
  const setWorkMode = (v) => { local.set("workMode", v); setWorkModeRaw(v); };
  const chooseUser = (id) => { local.set("user", id); setLocalUser(id); };

  useEffect(() => {
    document.body.style.background = t.bg;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t.bg);
    document.documentElement.style.colorScheme = mode;
  }, [t.bg, mode]);

  const flash = useCallback((msg, kind = "info") => {
    setToast({ msg, kind });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    let wasOffline = false;
    const h = (e) => {
      const d = e.detail || {};
      setSync(d);
      // zurück online und alles gesendet -> kurze Bestätigung
      if (wasOffline && !d.offline && !d.pending) flash("Wieder online – alles synchronisiert");
      wasOffline = !!d.offline;
    };
    window.addEventListener("ctc:sync", h);
    return () => window.removeEventListener("ctc:sync", h);
  }, [flash]);

  // Neue App-Version: automatisch laden bzw. Hinweis zeigen
  const [updateReady, setUpdateReady] = useState(() => !!window.__ctcUpdateReady);
  useEffect(() => {
    const h = () => setUpdateReady(true);
    window.addEventListener("ctc:update-ready", h);
    return () => window.removeEventListener("ctc:update-ready", h);
  }, []);

  const showUndo = useCallback((msg, fn) => {
    undoFnRef.current = fn;
    setUndo({ msg });
    clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => { undoFnRef.current = null; setUndo(null); }, 5000);
  }, []);
  // Wiederherstellung NICHT im State-Updater aufrufen (StrictMode ruft doppelt).
  const doUndo = useCallback(() => {
    clearTimeout(undoTimer.current);
    const fn = undoFnRef.current;
    undoFnRef.current = null;
    setUndo(null);
    if (fn) fn();
  }, []);

  const writeErrTimer = useRef(null);
  useEffect(() => {
    writeErrorHandler = () => {
      clearTimeout(writeErrTimer.current);
      writeErrTimer.current = setTimeout(() => {
        flash("Nicht gespeichert – keine Verbindung. Bitte neu laden.", "error");
      }, 200);
    };
    return () => { writeErrorHandler = null; };
  }, [flash]);

  // ---------- Benachrichtigung bei neuen Einträgen anderer (App offen) ----------
  const notifyNew = useCallback((oldArr, newArr, label, getCreator) => {
    if (!notifyReadyRef.current) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const oldIds = new Set((oldArr || []).map((x) => x.id));
    const fresh = (newArr || []).filter(
      (x) => x && x.id && !oldIds.has(x.id) && getCreator(x) !== activeUserIdRef.current
    );
    if (!fresh.length) return;
    try {
      if (fresh.length > 2) {
        new Notification(`${label.icon} ${fresh.length} neue ${label.pl}`, { tag: `new-${label.sg}-batch` });
      } else {
        for (const x of fresh) {
          const u = usersRef.current.find((y) => y.id === getCreator(x));
          new Notification(`${label.icon} Neuer Eintrag: ${label.sg}`, {
            body: `${x.title || "(ohne Titel)"}${u ? " · von " + u.name : ""}`,
            tag: `new-${label.sg}-${x.id}`,
          });
        }
      }
    } catch {}
  }, []);

  // ---------- Laden ----------
  useEffect(() => {
    let on = true;
    (async () => {
      const [u, a, ty, st] = await Promise.all([
        loadJSON(K_USERS, null), loadJSON(K_AREAS, null), loadJSON(K_TYPES, null), loadJSON(K_SETTINGS, null),
      ]);
      let ev = await loadCollection(P_EVENT);
      let tk = await loadCollection(P_TASK);
      const sh = await loadCollection(P_SHOP);
      const nt = await loadCollection(P_NOTE);
      const go = await loadCollection(P_GOSSIP);
      let fv = await loadCollection(P_SHOPFAV);
      let stores = await loadCollection(P_SHOPSTORE);
      const words = await loadCollection(P_SHOPWORD);
      const dls = await loadCollection(P_DEADLINE);
      const bds = await loadCollection(P_BDAY);
      if ([ev, tk, sh, nt, go, fv, stores, words, dls, bds].some((x) => x === null)) {
        if (!on) return;
        setLoadError(true);
        return;
      }
      if (ev.length === 0) {
        const legacy = await loadJSON(K_EVENTS_LEGACY, []);
        if (Array.isArray(legacy) && legacy.length) {
          ev = legacy; for (const x of legacy) if (x.id) saveJSON(P_EVENT + x.id, x);
          try { window.storage.delete(K_EVENTS_LEGACY); } catch {}
        }
      }
      if (tk.length === 0) {
        const legacy = await loadJSON(K_TASKS_LEGACY, []);
        if (Array.isArray(legacy) && legacy.length) {
          tk = legacy; for (const x of legacy) if (x.id) saveJSON(P_TASK + x.id, x);
          try { window.storage.delete(K_TASKS_LEGACY); } catch {}
        }
      }
      if (!on) return;
      if (u && u.length) setUsers(u); else saveJSON(K_USERS, DEFAULT_USERS);
      if (a && a.length) setAreas(a); else saveJSON(K_AREAS, DEFAULT_AREAS);
      let stEff = st || {};
      if (ty && ty.length) {
        let typesNext = ty;
        if (!stEff.mergedDefaultTypesV1) {
          const have = new Set(ty.map((x) => x.id));
          const missing = DEFAULT_EVENT_TYPES.filter((d) => !have.has(d.id));
          if (missing.length) { typesNext = [...ty, ...missing]; saveJSON(K_TYPES, typesNext); }
          stEff = { ...stEff, mergedDefaultTypesV1: true };
          saveJSON(K_SETTINGS, stEff);
        }
        setTypes(typesNext);
      } else {
        setTypes(DEFAULT_EVENT_TYPES); saveJSON(K_TYPES, DEFAULT_EVENT_TYPES);
      }
      if (!stEff.seededShopFavV1 && fv.length === 0) {
        fv = DEFAULT_SHOP_FAVS.map((text, i) => ({ id: `fav_${i}_${text}`, text }));
        for (const x of fv) saveJSON(P_SHOPFAV + x.id, x);
        stEff = { ...stEff, seededShopFavV1: true };
        saveJSON(K_SETTINGS, stEff);
      }
      if (!stEff.seededShopStoreV1 && stores.length === 0) {
        stores = DEFAULT_SHOP_STORES.map((name, i) => ({ id: `store_${i}_${name}`, name }));
        for (const x of stores) saveJSON(P_SHOPSTORE + x.id, x);
        stEff = { ...stEff, seededShopStoreV1: true };
        saveJSON(K_SETTINGS, stEff);
      }
      if (!stEff.addedAllgemeinListV1) {
        if (!stores.some((s) => (s.name || "").trim().toLowerCase() === "allgemein")) {
          const allg = { id: `store_allgemein`, name: "Allgemein" };
          saveJSON(P_SHOPSTORE + allg.id, allg);
          stores = [allg, ...stores];
        }
        stEff = { ...stEff, addedAllgemeinListV1: true };
        saveJSON(K_SETTINGS, stEff);
      }
      eventsRef.current = ev; setEvents(ev);
      tasksRef.current = tk; setTasks(tk);
      shoppingRef.current = sh; setShopping(sh);
      notesRef.current = nt; setNotes(nt);
      gossipRef.current = go; setGossip(go);
      shopFavRef.current = fv; setShopFav(fv);
      shopStoreRef.current = stores; setShopStore(stores);
      shopWordRef.current = words; setShopWord(words);
      deadlinesRef.current = dls; setDeadlines(dls);
      bdaysRef.current = bds; setBdays(bds);
      if (Object.keys(stEff).length) setSettings((s) => ({ ...s, ...stEff }));
      setLoaded(true);
      notifyReadyRef.current = true;
      // Erststart auf diesem Gerät: fragen, wer das Gerät benutzt.
      if (!local.get("user")) setSheet("who");
    })();
    return () => { on = false; };
  }, []);

  // ---------- Realtime: bei Remote-Änderung neu laden ----------
  useEffect(() => {
    const h = async (e) => {
      const silent = !!(e && e.detail && e.detail.silent); // Abgleich nach Offline/Start: keine Hinweise
      const [u, a, ty, st] = await Promise.all([
        loadJSON(K_USERS, null), loadJSON(K_AREAS, null), loadJSON(K_TYPES, null), loadJSON(K_SETTINGS, null),
      ]);
      const ev = await loadCollection(P_EVENT);
      const tk = await loadCollection(P_TASK);
      const sh = await loadCollection(P_SHOP);
      const nt = await loadCollection(P_NOTE);
      const go = await loadCollection(P_GOSSIP);
      const fv = await loadCollection(P_SHOPFAV);
      const stores = await loadCollection(P_SHOPSTORE);
      const words = await loadCollection(P_SHOPWORD);
      const dls = await loadCollection(P_DEADLINE);
      const bds = await loadCollection(P_BDAY);
      if ([ev, tk, sh, nt, go, fv, stores, words, dls, bds].some((x) => x === null)) return;
      if (u && u.length) setUsers(u);
      if (a && a.length) setAreas(a);
      if (ty && ty.length) setTypes(ty);
      if (!silent) {
        notifyNew(eventsRef.current, ev, { sg: "Termin", pl: "Termine", icon: "📅" }, (x) => x.creatorId);
        notifyNew(tasksRef.current, tk, { sg: "Aufgabe", pl: "Aufgaben", icon: "✅" }, (x) => x.addedBy);
        notifyNew(gossipRef.current, go, { sg: "Gossip", pl: "Gossip-Einträge", icon: "🍵" }, (x) => x.addedBy);
      }
      eventsRef.current = ev; setEvents(ev);
      tasksRef.current = tk; setTasks(tk);
      shoppingRef.current = sh; setShopping(sh);
      notesRef.current = nt; setNotes(nt);
      gossipRef.current = go; setGossip(go);
      shopFavRef.current = fv; setShopFav(fv);
      shopStoreRef.current = stores; setShopStore(stores);
      shopWordRef.current = words; setShopWord(words);
      deadlinesRef.current = dls; setDeadlines(dls);
      bdaysRef.current = bds; setBdays(bds);
      if (st) setSettings((s) => ({ ...s, ...st }));
    };
    window.addEventListener("ctc:remote", h);
    return () => window.removeEventListener("ctc:remote", h);
  }, []);

  // ---------- Persistenz-Wrapper ----------
  const persist = {
    users: (next) => { setUsers(next); saveJSON(K_USERS, next); },
    areas: (next) => { setAreas(next); saveJSON(K_AREAS, next); },
    types: (next) => { setTypes(next); saveJSON(K_TYPES, next); },
    events: (next) => { persistDiff(P_EVENT, eventsRef.current, next); eventsRef.current = next; setEvents(next); },
    tasks: (next) => { persistDiff(P_TASK, tasksRef.current, next); tasksRef.current = next; setTasks(next); },
    shopping: (next) => { persistDiff(P_SHOP, shoppingRef.current, next); shoppingRef.current = next; setShopping(next); },
    notes: (next) => { persistDiff(P_NOTE, notesRef.current, next); notesRef.current = next; setNotes(next); },
    gossip: (next) => { persistDiff(P_GOSSIP, gossipRef.current, next); gossipRef.current = next; setGossip(next); },
    shopFav: (next) => { persistDiff(P_SHOPFAV, shopFavRef.current, next); shopFavRef.current = next; setShopFav(next); },
    shopStore: (next) => { persistDiff(P_SHOPSTORE, shopStoreRef.current, next); shopStoreRef.current = next; setShopStore(next); },
    shopWord: (next) => { persistDiff(P_SHOPWORD, shopWordRef.current, next); shopWordRef.current = next; setShopWord(next); },
    deadlines: (next) => { persistDiff(P_DEADLINE, deadlinesRef.current, next); deadlinesRef.current = next; setDeadlines(next); },
    bdays: (next) => { persistDiff(P_BDAY, bdaysRef.current, next); bdaysRef.current = next; setBdays(next); },
    settings: (next) => { setSettings(next); saveJSON(K_SETTINGS, next); },
  };
  // Einkauf: Funktions-Updater auf dem jeweils neuesten Stand (mehrere Artikel
  // in einem Rutsch, ohne dass sich die Aufrufe gegenseitig überschreiben).
  const shopItemsFn = (fn) => persist.shopping(fn(shoppingRef.current));
  const shopWordsFn = (fn) => persist.shopWord(fn(shopWordRef.current));

  // ---------- Löschen mit „Rückgängig" ----------
  const DEL_KINDS = {
    event:    [eventsRef, persist.events, "Termin"],
    task:     [tasksRef, persist.tasks, "Aufgabe"],
    note:     [notesRef, persist.notes, "Notiz"],
    gossip:   [gossipRef, persist.gossip, "Gossip-Eintrag"],
    shopping: [shoppingRef, persist.shopping, "Artikel"],
    deadline: [deadlinesRef, persist.deadlines, "Frist"],
    bday:     [bdaysRef, persist.bdays, "Eintrag"],
  };
  function deleteManyWithUndo(kind, itemsToRemove, msg) {
    const entry = DEL_KINDS[kind]; if (!entry || !itemsToRemove.length) return;
    const [ref, setter] = entry;
    const ids = new Set(itemsToRemove.map((x) => x.id));
    setter(ref.current.filter((x) => !ids.has(x.id)));
    showUndo(msg, () => {
      const have = new Set(ref.current.map((x) => x.id));
      const back = itemsToRemove.filter((x) => !have.has(x.id));
      if (back.length) setter([...ref.current, ...back]);
    });
  }
  function deleteWithUndo(kind, item) {
    const entry = DEL_KINDS[kind]; if (!entry || !item) return;
    const [ref, setter, name] = entry;
    setter(ref.current.filter((x) => x.id !== item.id));
    showUndo(`${name} gelöscht`, () => { if (!ref.current.some((x) => x.id === item.id)) setter([...ref.current, item]); });
  }

  // ---------- Lookups ----------
  const typeById = useCallback((id) => types.find((x) => x.id === id), [types]);
  const areaById = useCallback((id) => areas.find((x) => x.id === id), [areas]);
  const userById = useCallback((id) => users.find((x) => x.id === id), [users]);
  const activeUser = userById(activeUserId) || users[0];
  const isAdmin = activeUser?.role === "admin";

  function canEditEvent(ev) {
    if (!ev || ev.id == null) return true;
    if (!ev.locked) return true;
    return isAdmin || ev.creatorId === activeUserId;
  }

  // Aufgabe erledigen/öffnen (Liste und Heute). Wiederkehrend: rückt weiter,
  // mit „Rückgängig".
  function toggleTask(id) {
    const cur = tasksRef.current.find((x) => x.id === id); if (!cur) return;
    const next = toggleTaskState(cur, activeUserId);
    persist.tasks(tasksRef.current.map((x) => (x.id === id ? next : x)));
    if (cur.repeat && !cur.done) {
      const d = parseISODate(next.due);
      showUndo(`Erledigt · wieder ${WEEKDAYS[(d.getDay() + 6) % 7]} ${dm(next.due)}`,
        () => persist.tasks(tasksRef.current.map((x) => (x.id === id ? cur : x))));
    }
  }

  const ctx = {
    users, areas, types, events, wide, toggleTask,
    activeUserId,
    quickTemplates: QUICK_TEMPLATES,
    typeById, areaById, userById, flash, deleteWithUndo, deleteManyWithUndo, showUndo, highlightId,
    clearHighlight: () => setHighlightId(null),
    setActiveUserId: chooseUser,
    setUsers: persist.users, setAreas: persist.areas, setTypes: persist.types,
  };

  // ---------- Filter (nur Kalender-Tab) ----------
  // Arbeitstermine stehen im Arbeit-Kalender; im normalen Kalender nur auf Wunsch (pro Gerät)
  const [calWork, setCalWorkRaw] = useState(() => { try { return localStorage.getItem("kal_calWork") === "1"; } catch { return false; } });
  const setCalWork = (v) => { setCalWorkRaw(v); try { localStorage.setItem("kal_calWork", v ? "1" : "0"); } catch {} };
  const activeFilterCount = [fUser, fArea, fPrio, fType, fPart].filter((x) => x !== "all").length;
  const filteredEvents = useMemo(() => events.filter((ev) => {
    if (!calWork && workCategoryOf(ev)) return false;
    if (fUser !== "all" && ev.creatorId !== fUser) return false;
    if (fArea !== "all" && ev.areaId !== fArea) return false;
    if (fPrio !== "all" && ev.priority !== fPrio) return false;
    if (fType !== "all" && ev.typeId !== fType) return false;
    if (fPart === "both") {
      if (!users.every((u) => (ev.participants || []).includes(u.id))) return false;
    } else if (fPart !== "all" && !(ev.participants || []).includes(fPart)) return false;
    return true;
  }), [events, fUser, fArea, fPrio, fType, fPart, users, calWork]);
  function resetFilters() { setFUser("all"); setFArea("all"); setFPrio("all"); setFType("all"); setFPart("all"); }

  // ---------- sichtbarer Zeitraum ----------
  const calDays = useMemo(() => {
    const c = parseISODate(cursor);
    if (calMode === "day") return [cursor];
    if (calMode === "3day") return [0, 1, 2].map((i) => toISODate(addDays(c, i)));
    if (calMode === "week") { const ws = startOfWeek(c); return Array.from({ length: 7 }, (_, i) => toISODate(addDays(ws, i))); }
    return null;
  }, [calMode, cursor]);
  const range = useMemo(() => {
    const c = parseISODate(cursor);
    if (calMode === "month") { const g = monthGrid(c.getFullYear(), c.getMonth()); return [toISODate(g[0]), toISODate(g[g.length - 1])]; }
    if (calMode === "day") { const ws = startOfWeek(c); return [toISODate(ws), toISODate(addDays(ws, 6))]; } // Wochenleiste zeigt Punkte
    return [calDays[0], calDays[calDays.length - 1]];
  }, [calMode, cursor, calDays]);
  // Geburtstage als Ganztags-Einträge (nur Anzeige, ohne aktive Filter)
  const occ = useMemo(() => occurrencesInRange(
    activeFilterCount ? filteredEvents : [...filteredEvents, ...birthdayEvents(bdays, range[0], range[1])], range[0], range[1],
  ), [filteredEvents, range, bdays, activeFilterCount]);

  // ---------- Erinnerungen (solange App geöffnet) ----------
  const notified = useRef(new Set());
  useEffect(() => {
    if (!("Notification" in window)) return;
    const tick = () => {
      if (Notification.permission !== "granted") return;
      const now = new Date();
      const todays = occurrencesInRange(events, todayISO(), toISODate(addDays(now, 1)));
      for (const ev of todays) {
        const opt = REMINDER_OPTIONS.find((r) => r.id === ev.reminder);
        if (!opt || !opt.minutes) continue;
        const evTime = new Date(`${ev.date}T${ev.start || "00:00"}:00`);
        const fireAt = evTime.getTime() - opt.minutes * 60000;
        const key = `${ev.id}|${ev.date}|${ev.reminder}`;
        if (now.getTime() >= fireAt && now.getTime() < evTime.getTime() && !notified.current.has(key)) {
          notified.current.add(key);
          const ty = typeById(ev.typeId);
          try { new Notification(`${ty ? ty.icon : "📅"} ${ev.title}`, { body: `${ev.start} – ${opt.name}`, tag: key }); } catch {}
        }
      }
    };
    const iv = setInterval(tick, 30000);
    tick();
    return () => clearInterval(iv);
  }, [events, typeById]);

  // ---------- Geburtstage & Fristen: Hinweis (einmal je Gerät und Stufe) ----------
  useEffect(() => {
    if (!loaded || !("Notification" in window)) return;
    const check = () => {
      if (Notification.permission !== "granted") return;
      const today = todayISO();
      const once = (key, title, body) => {
        if (local.get("ntf_" + key)) return;
        local.set("ntf_" + key, "1");
        try { new Notification(title, { body, tag: key }); } catch {}
      };
      for (const b of bdaysRef.current) {
        const nx = bdayNext(b, today), k = bdayKind(b.kind);
        if (nx.days === 0) once(`b_${b.id}_${nx.date}_0`, `${k.icon} Heute: ${b.name}`, k.name);
        else if (nx.days <= (b.lead ?? 7)) {
          once(`b_${b.id}_${nx.date}_l`, `${k.icon} ${b.name} ${nx.days === 1 ? "morgen" : `in ${nx.days} Tagen`}`,
            b.ideas ? `Geschenkidee: ${b.ideas.split("\n")[0]}` : k.name);
        }
      }
      for (const x of deadlinesRef.current) {
        const st = deadlineStatus(x, today);
        if (st.level === "ok") continue;
        once(`d_${x.id}_${x.date}_${st.level}`, `${deadlineCat(x.cat).icon} ${x.title}`,
          st.level === "expired" ? `abgelaufen seit ${fmtDateDE(x.date)}` : `läuft ab am ${fmtDateDE(x.date)}`);
      }
    };
    check();
    const iv = setInterval(check, 30 * 60000);
    return () => clearInterval(iv);
  }, [loaded, bdays, deadlines]);

  // ---------- Tastatur erkennen: Tab-Leiste ausblenden ----------
  useEffect(() => {
    const NO_KBD = ["checkbox", "radio", "button", "submit", "file", "range", "color", "date", "time", "datetime-local", "month", "week"];
    const isText = (el) => !!el && ((el.tagName === "INPUT" && !NO_KBD.includes(el.type)) || el.tagName === "TEXTAREA" || el.isContentEditable);
    const onIn = (e) => { if (isText(e.target)) setKbd(true); };
    const onOut = () => setTimeout(() => setKbd(isText(document.activeElement)), 60);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => { document.removeEventListener("focusin", onIn); document.removeEventListener("focusout", onOut); };
  }, []);

  // Beim Tab-/Ansichtswechsel oben beginnen (sonst „erbt" die Woche die
  // Scrollposition der Tagesansicht und die Tagesköpfe sind weg).
  useEffect(() => { window.scrollTo(0, 0); }, [tab, calMode, listMode]);

  // ---------- Aktionen ----------
  function openNew(prefill = {}) {
    const base = blankEvent({ activeUserId });
    setEditor({ draft: { ...base, ...prefill }, isNew: true });
  }
  function openNewAt(iso, time) {
    const s = time || "09:00";
    openNew({ date: iso, endDate: iso, start: s, end: minToTime(Math.min(timeToMin(s) + 60, 23 * 60 + 59)) });
  }
  function openNewFromView() {
    // Neuer Termin am gerade gezeigten Tag (Kalender), sonst heute
    const today = todayISO();
    const target = tab === "kalender" && cursor !== today ? (calMode === "week" && calDays ? (calDays.includes(today) ? today : calDays[0]) : cursor) : today;
    if (target !== today) return openNewAt(target, "09:00");
    // heute: nächste volle Stunde (spät abends: morgen 09:00)
    const h = new Date().getHours() + 1;
    if (h <= 22) openNewAt(today, `${String(Math.max(h, 7)).padStart(2, "0")}:00`);
    else openNewAt(toISODate(addDays(parseISODate(today), 1)), "09:00");
  }
  function openEvent(ev) {
    if (ev && ev._bday) { const b = bdays.find((x) => x.id === ev._bday); if (b) setBdayOpen(b); return; }
    const base = events.find((x) => x.id === ev.id) || ev;
    setEditor({ draft: { ...base }, isNew: false, occDate: ev.date });
  }
  function saveEvent(draft) {
    let next;
    const isWork = !!workCategoryOf(draft);
    const where = tab === "kalender" && isWork && !calWork ? " – steht im Arbeit-Kalender."
      : tab === "arbeit" && !isWork ? " – ohne Arbeits-Icon im normalen Kalender." : ".";
    if (draft.id == null) {
      next = [...eventsRef.current, { ...draft, id: uid("ev"), createdAt: Date.now(), updatedAt: Date.now() }];
      flash("Termin erstellt" + where);
    } else {
      const saved = { ...draft, updatedAt: Date.now() };
      // Inzwischen am anderen Gerät gelöscht? Dann wieder anlegen statt still verwerfen.
      next = eventsRef.current.some((x) => x.id === draft.id)
        ? eventsRef.current.map((x) => (x.id === draft.id ? saved : x)) : [...eventsRef.current, saved];
      flash("Termin gespeichert" + where);
    }
    persist.events(next);
    setEditor(null);
  }
  function deleteEvent(ev) { setConfirmDel(ev); }
  function reallyDelete() {
    deleteWithUndo("event", confirmDel);
    setConfirmDel(null); setEditor(null);
  }
  useScrollLock(!!confirmDel);

  function openDay(iso) { setCursor(iso); setCalMode("day"); setTab("kalender"); }
  function openList(m, id) {
    if (m === "shopping") { setTab("einkauf"); return; }
    setListMode(m); setTab("listen");
    if (id) setHighlightId(id);
  }

  function navStep(dir) {
    const c = parseISODate(cursor);
    if (calMode === "day") setCursor(toISODate(addDays(c, dir)));
    else if (calMode === "3day") setCursor(toISODate(addDays(c, dir * 3)));
    else if (calMode === "week") setCursor(toISODate(addDays(c, dir * 7)));
    else {
      const y = c.getFullYear(), m = c.getMonth() + dir;
      const last = new Date(y, m + 1, 0).getDate();
      setCursor(toISODate(new Date(y, m, Math.min(c.getDate(), last))));
    }
  }
  function goToday() { setCursor(todayISO()); }

  function reloadApp() {
    flash("Wird aktualisiert …");
    updateAndReload();
  }
  async function requestNotifications() {
    if (!("Notification" in window)) { flash("Benachrichtigungen werden hier nicht unterstützt.", "warn"); return; }
    const p = await Notification.requestPermission();
    flash(p === "granted" ? "Benachrichtigungen aktiviert." : "Benachrichtigungen nicht erlaubt.", p === "granted" ? "info" : "warn");
  }
  function exportICS() {
    if (events.length === 0) { flash("Keine Termine zum Export.", "warn"); return; }
    const ics = buildICS(events,
      (id) => (typeById(id)?.name || ""), (id) => (areaById(id)?.name || ""), (id) => (userById(id)?.name || ""));
    downloadFile("kalender.ics", ics, "text/calendar");
    flash("ICS-Datei exportiert (Outlook / Google / Apple).");
  }
  function exportJSON() {
    downloadFile("kalender-backup.json", JSON.stringify({ _copyright: "Copyright by Patrick Thorn", users, areas, types, events, tasks, shopping, notes, gossip, shopFav, shopStore, shopWord, deadlines, bdays, settings }, null, 2), "application/json");
    flash("JSON-Backup exportiert.");
  }
  function importJSON(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let d;
      try { d = JSON.parse(reader.result); }
      catch { flash("Backup konnte nicht gelesen werden (kein gültiges JSON).", "error"); return; }
      if (!d || typeof d !== "object") { flash("Ungültige Backup-Datei.", "error"); return; }
      if (!window.confirm("Aktuelle Daten werden durch das Backup ersetzt. Fortfahren?")) return;
      if (Array.isArray(d.users) && d.users.length) persist.users(d.users);
      if (Array.isArray(d.areas) && d.areas.length) persist.areas(d.areas);
      if (Array.isArray(d.types) && d.types.length) persist.types(d.types);
      if (Array.isArray(d.events)) persist.events(d.events);
      if (Array.isArray(d.tasks)) persist.tasks(d.tasks);
      if (Array.isArray(d.shopping)) persist.shopping(d.shopping);
      if (Array.isArray(d.notes)) persist.notes(d.notes);
      if (Array.isArray(d.gossip)) persist.gossip(d.gossip);
      if (Array.isArray(d.shopFav)) persist.shopFav(d.shopFav);
      if (Array.isArray(d.shopStore)) persist.shopStore(d.shopStore);
      if (Array.isArray(d.shopWord)) persist.shopWord(d.shopWord);
      if (Array.isArray(d.deadlines)) persist.deadlines(d.deadlines);
      if (Array.isArray(d.bdays)) persist.bdays(d.bdays);
      if (d.settings && typeof d.settings === "object") persist.settings({ ...settings, ...d.settings });
      flash("Backup wiederhergestellt.");
      setSheet(null);
    };
    reader.onerror = () => flash("Backup konnte nicht gelesen werden.", "error");
    reader.readAsText(file);
  }

  const cssVars = {
    "--glass": t.glass, "--glass-border": t.glassBorder, "--glass-hi": t.glassHi, "--glass-shadow": t.glassShadow,
    "--card": t.surface, "--card-border": t.cardBorder, "--card-shadow": t.cardShadow,
  };

  if (loadError || !loaded) {
    return (
      <div className="app-root" style={{ ...cssVars, minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center", color: t.text, fontFamily: FONT }}>
        <div className="aurora" style={{ background: t.aurora }} />
        <div className="app-layer" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          {loadError ? (
            <>
              <div style={{ fontSize: 34 }}>⚠️</div>
              <div style={{ fontWeight: 750, fontSize: 19 }}>Daten konnten nicht geladen werden</div>
              <div style={{ fontSize: 15, color: t.muted, maxWidth: 320 }}>Bitte Internetverbindung prüfen. Beim ersten Start auf diesem Gerät wird einmal Internet benötigt – danach funktioniert die App auch offline. Deine Daten sind sicher in der Cloud.</div>
              <Btn t={t} kind="primary" onClick={() => window.location.reload()}>Erneut versuchen</Btn>
            </>
          ) : (
            <><AppLogo size={56} accent={t.accent} /><div style={{ color: t.muted, fontSize: 15 }}>Kalender lädt …</div></>
          )}
        </div>
      </div>
    );
  }

  // ---------- Kopfbereich je Tab ----------
  const c = parseISODate(cursor);
  const searchBtn = <CircleBtn t={t} label="Suche" onClick={() => setSheet("search")}><Icon name="search" size={20} /></CircleBtn>;
  const avatarBtn = (
    <button onClick={() => setSheet("settings")} aria-label={`Einstellungen (${activeUser?.name || ""})`} className="glass press" style={{
      width: 42, height: 42, borderRadius: "50%", padding: 0, display: "grid", placeItems: "center", cursor: "pointer", flex: "none",
    }}><UserAvatar user={activeUser} size={32} title={`Ich: ${activeUser?.name || ""}`} /></button>
  );
  const globalBtns = wide ? null : <>{searchBtn}{avatarBtn}</>;
  const filterBtn = (
    <CircleBtn t={t} label={activeFilterCount ? `Filter (${activeFilterCount} aktiv)` : "Filter"} onClick={() => setSheet("filter")} badge={activeFilterCount || null}>
      <Icon name="sliders" size={19} />
    </CircleBtn>
  );

  let calSub = "";
  if (calMode === "day") calSub = `${WEEKDAYS_LONG[(c.getDay() + 6) % 7]}, ${c.getDate()}. ${MONTHS[c.getMonth()]} · KW ${isoWeek(cursor)}`;
  else if (calMode === "month") calSub = `KW ${isoWeek(range[0])}–${isoWeek(range[1])}`;
  else calSub = `${dm(calDays[0])}–${dm(calDays[calDays.length - 1])} · KW ${isoWeek(calDays[0])}${isoWeek(calDays[0]) !== isoWeek(calDays[calDays.length - 1]) ? "/" + isoWeek(calDays[calDays.length - 1]) : ""}`;
  const calRef = calMode === "month" ? c : parseISODate(calDays[calMode === "day" ? 0 : Math.floor(calDays.length / 2)]);
  const calTitle = `${MONTHS[calRef.getMonth()]}${calRef.getFullYear() !== new Date().getFullYear() || wide ? " " + calRef.getFullYear() : ""}`;

  const bottomPad = wide ? 24 : "calc(100px + env(safe-area-inset-bottom))";
  const fill = (tab === "kalender" && calMode !== "month") || (tab === "arbeit" && workMode === "week");
  const shopOpen = shopping.filter((x) => !x.done).length;
  const tasksOpen = tasks.filter((x) => !x.done).length;
  const todayIso = todayISO();
  const dlAttention = deadlines.filter((x) => deadlineStatus(x, todayIso).level !== "ok").length;
  const bdaySoon = bdays.filter((b) => bdayNext(b, todayIso).days <= (b.lead ?? 7)).length;
  const showFab = tab !== "listen" && tab !== "einkauf";
  const tabs = TABS.filter((tb) => wide || !tb.wideOnly);
  // am iPhone gehört „Arbeit" zum Kalender-Tab
  const tabOn = (id) => tab === id || (!wide && id === "kalender" && tab === "arbeit");

  const todayTitle = (() => { const d = new Date(); return `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} · KW ${isoWeek(todayISO())}`; })();

  return (
    <div className="app-root" style={{ ...cssVars, minHeight: "100vh", color: t.text, fontFamily: FONT }}>
      <div className="aurora" style={{ background: t.aurora }} />
      {/* Statusleiste (iOS zeigt weiße Schrift) lesbar halten */}
      <div className="scrim-top" style={{ background: mode === "light" ? "rgba(18,30,58,.94)" : "linear-gradient(rgba(6,11,24,.92), rgba(6,11,24,.6))" }} />

      <div className="app-layer">
        {/* ===== iPad: Tab-Leiste oben ===== */}
        {wide && (
          <div style={{ position: "sticky", top: 0, zIndex: 100, padding: "calc(env(safe-area-inset-top) + 10px) 24px 8px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 0", minWidth: 0 }}>
              <AppLogo size={34} accent={t.accent} />
              {roomy && <span style={{ fontWeight: 750, fontSize: 18, letterSpacing: "-.01em" }}>Kalender</span>}
            </div>
            <nav className="glass" aria-label="Bereiche" style={{ display: "flex", padding: 4, borderRadius: 999, gap: 2 }}>
              {tabs.map((tb) => {
                const on = tabOn(tb.id);
                return (
                  <button key={tb.id} onClick={() => setTab(tb.id)} aria-current={on ? "page" : undefined} style={{
                    display: "inline-flex", alignItems: "center", gap: 7, minHeight: 40, padding: "0 14px", borderRadius: 999, border: "none",
                    cursor: "pointer", fontFamily: "inherit", fontSize: 15, fontWeight: on ? 700 : 600,
                    background: on ? t.segOn : "transparent", color: on ? t.accentText : t.muted,
                    boxShadow: on ? `inset 0 1px 0 ${t.glassHi}, 0 2px 8px rgba(0,0,0,.15)` : "none",
                  }}><Icon name={tb.icon} size={18} />{tb.label}</button>
                );
              })}
            </nav>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 0", justifyContent: "flex-end" }}>
              {searchBtn}
              {showFab && <CircleBtn t={t} accent label="Neuer Termin" onClick={openNewFromView}><Icon name="plus" size={22} stroke={2.4} /></CircleBtn>}
              {avatarBtn}
            </div>
          </div>
        )}

        <main style={{
          maxWidth: wide ? 1180 : 760, margin: "0 auto",
          padding: wide
            ? `8px max(24px, env(safe-area-inset-right)) ${fill ? 0 : 40}px max(24px, env(safe-area-inset-left))`
            : `calc(env(safe-area-inset-top) + 14px) max(16px, env(safe-area-inset-right)) ${fill ? "0px" : "calc(110px + env(safe-area-inset-bottom))"} max(16px, env(safe-area-inset-left))`,
        }}>
          {/* Offline-Hinweis */}
          {sync.offline && (
            <div role="status" className="glass fade-up" style={{
              display: "flex", alignItems: "center", gap: 10, borderRadius: 18, padding: "8px 8px 8px 14px", marginBottom: 12,
              fontSize: 14, color: t.text, maxWidth: wide ? 560 : undefined,
            }}>
              <span style={{ color: t.muted, display: "grid", flex: "none" }}><Icon name="cloudOff" size={19} /></span>
              <span style={{ flex: 1, minWidth: 0, lineHeight: 1.3 }}>
                <b>Offline</b>
                <span style={{ color: t.muted }}> · {sync.pending ? `${sync.pending} ${sync.pending === 1 ? "Änderung wartet" : "Änderungen warten"}` : "Änderungen werden später gesendet"}</span>
              </span>
              <button onClick={() => window.kalSync && window.kalSync.now()} style={{
                flex: "none", minHeight: 36, padding: "0 12px", borderRadius: 999, border: "none", background: "transparent",
                color: t.accentText, fontWeight: 650, fontSize: 14, fontFamily: "inherit", cursor: "pointer",
              }}>Erneut</button>
            </div>
          )}

          {/* ================= HEUTE ================= */}
          {tab === "heute" && (
            <>
              <LargeTitle t={t} title="Heute" sub={todayTitle} right={globalBtns} />
              <TodayView t={t} ctx={ctx} events={events} tasks={tasks} setTasks={persist.tasks} gossip={gossip} shoppingOpen={shopOpen}
                deadlines={deadlines} bdays={bdays}
                onSelect={openEvent} onOpenList={openList} onPickDay={openDay} wide={wide} />
            </>
          )}

          {/* ================= KALENDER ================= */}
          {tab === "kalender" && (
            <>
              <LargeTitle t={t} title={calTitle} size={wide ? 34 : 30} right={<>{filterBtn}{globalBtns}</>} />
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12, flexWrap: wide ? "nowrap" : "wrap" }}>
                <Segmented t={t} value={calMode} onChange={(v) => setCalMode(v)} options={CAL_MODES} style={{ flex: wide ? "0 1 420px" : "1 1 100%" }} />
                <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 auto", minWidth: 0, justifyContent: wide ? "flex-end" : "flex-start" }}>
                  <NavGroup t={t} onPrev={() => navStep(-1)} onNext={() => navStep(1)} onToday={goToday}
                    prevLabel={{ day: "Voriger Tag", "3day": "Vorige 3 Tage", week: "Vorige Woche", month: "Voriger Monat" }[calMode]}
                    nextLabel={{ day: "Nächster Tag", "3day": "Nächste 3 Tage", week: "Nächste Woche", month: "Nächster Monat" }[calMode]} />
                  <span aria-live="polite" style={{ fontSize: 14.5, color: t.muted, fontWeight: 600, minWidth: 0, flex: wide ? "0 1 auto" : "1 1 auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", order: wide ? -1 : 0 }}>{calSub}</span>
                  {!wide && (
                    <Pill t={t} onClick={() => setTab("arbeit")} style={{ minHeight: 40, flex: "none" }}>
                      <Icon name="briefcase" size={16} />Arbeit
                    </Pill>
                  )}
                </div>
              </div>
              {activeFilterCount > 0 && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontSize: 14, color: t.muted }}>
                  <Icon name="sliders" size={15} />{activeFilterCount} Filter aktiv – nicht alle Termine sichtbar
                  <button onClick={resetFilters} style={{ background: "none", border: "none", color: t.accentText, fontWeight: 650, fontSize: 14, cursor: "pointer", fontFamily: "inherit", padding: "8px 4px" }}>Zurücksetzen</button>
                </div>
              )}
              <SwipeArea onPrev={() => navStep(-1)} onNext={() => navStep(1)} animKey={calMode + cursor} style={{ marginTop: 12 }}>
                {calMode === "month"
                  ? <MonthView t={t} ctx={ctx} dateISO={cursor} occ={occ} wide={wide} legend={calWork} onSelect={openEvent}
                      onPickDay={(iso) => { setCursor(iso); setCalMode("day"); }} onSelectDay={setCursor} onCreateAt={openNewAt} />
                  : <TimeGrid t={t} ctx={ctx} days={calDays} occ={occ} wide={wide} onSelect={openEvent} bottomPad={bottomPad}
                      onPickDay={(iso) => { setCursor(iso); setCalMode("day"); }} onPickDate={setCursor} onCreateAt={openNewAt} />}
              </SwipeArea>
            </>
          )}

          {/* ================= ARBEIT ================= */}
          {tab === "arbeit" && (
            <>
              {!wide && (
                <button onClick={() => setTab("kalender")} style={{
                  display: "inline-flex", alignItems: "center", gap: 2, background: "none", border: "none", color: t.accentText,
                  fontSize: 16, fontWeight: 600, fontFamily: "inherit", cursor: "pointer", padding: "4px 4px 6px 0", marginLeft: -4, minHeight: 36,
                }}><Icon name="chevronLeft" size={20} />Kalender</button>
              )}
              <LargeTitle t={t} title="Arbeit" sub={wide ? "AAA · Eurowings · Flug · Meeting · Simulator" : null}
                right={<><CircleBtn t={t} label="Dienstplan importieren (PDF/ICS)" onClick={() => setRosterOpen(true)}><Icon name="download" size={19} /></CircleBtn>{globalBtns}</>} />
              <div style={{ marginTop: 14 }}>
                <WorkView t={t} ctx={ctx} events={events} mode={workMode} setMode={setWorkMode} wide={wide} bottomPad={bottomPad}
                  onSelect={openEvent} onCreateAt={openNewAt} />
              </div>
            </>
          )}

          {/* ================= EINKAUF ================= */}
          {tab === "einkauf" && (
            <>
              <LargeTitle t={t} title="Einkauf" right={globalBtns} style={{ marginBottom: 14 }} />
              <Shopping t={t} ctx={ctx} items={shopping} setItems={persist.shopping} setItemsFn={shopItemsFn}
                favs={shopFav} setFavs={persist.shopFav} lists={shopStore} setLists={persist.shopStore}
                words={shopWord} setWords={persist.shopWord} setWordsFn={shopWordsFn} wide={wide} />
            </>
          )}

          {/* ================= LISTEN ================= */}
          {tab === "listen" && (
            <>
              <LargeTitle t={t} title="Listen" right={globalBtns} />
              <div className="hscroll" role="tablist" style={{ display: "flex", gap: 8, margin: "12px -16px 14px", padding: "2px 16px 6px" }}>
                {[
                  { id: "tasks", label: "Aufgaben", n: tasksOpen },
                  { id: "deadlines", label: "Fristen", n: dlAttention, warn: true },
                  { id: "birthdays", label: "Geburtstage", n: bdaySoon, warn: true },
                  { id: "notes", label: "Notizen" },
                  { id: "gossip", label: "Gossip" },
                ].map((m) => (
                  <Pill key={m.id} t={t} active={listMode === m.id} onClick={() => setListMode(m.id)} style={{ minHeight: 38 }}>
                    {m.label}{m.n ? <span style={{ color: m.warn ? "#E8730C" : t.muted, fontWeight: 800 }}>{m.n}</span> : null}
                  </Pill>
                ))}
              </div>
              {listMode === "tasks" && <Tasks t={t} ctx={ctx} tasks={tasks} setTasks={persist.tasks} />}
              {listMode === "deadlines" && <Deadlines t={t} ctx={ctx} items={deadlines} setItems={persist.deadlines} />}
              {listMode === "birthdays" && <Birthdays t={t} ctx={ctx} items={bdays} setItems={persist.bdays} />}
              {listMode === "notes" && <NiceToKnow t={t} ctx={ctx} items={notes} setItems={persist.notes} />}
              {listMode === "gossip" && <Gossip t={t} ctx={ctx} items={gossip} setItems={persist.gossip} />}
            </>
          )}

          {!fill && (
            <div className="app-copyright" style={{ marginTop: 28, textAlign: "center", fontSize: 11, color: t.faint, fontWeight: 600, letterSpacing: ".02em" }}>
              © Copyright by Patrick Thorn · v{__APP_VERSION__}
            </div>
          )}
        </main>
      </div>

      <input ref={fileInputRef} type="file" accept="application/json,.json" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files && e.target.files[0]; if (f) importJSON(f); e.target.value = ""; }} />

      {/* ===== iPhone: schwebende Tab-Leiste + Neuer-Termin-Knopf ===== */}
      {!wide && (
        <div className={"tabbar-wrap" + (kbd ? " is-hidden" : "")} style={{
          position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 100, pointerEvents: "none",
          padding: "0 max(14px, env(safe-area-inset-right)) max(10px, calc(env(safe-area-inset-bottom) - 12px)) max(14px, env(safe-area-inset-left))",
          display: "flex", alignItems: "center", gap: 10,
        }}>
          <nav className="glass" aria-label="Bereiche" style={{ flex: 1, display: "flex", padding: 5, borderRadius: 999, pointerEvents: "auto", minWidth: 0 }}>
            {tabs.map((tb) => {
              const on = tabOn(tb.id);
              return (
                <button key={tb.id} onClick={() => setTab(tb.id)} aria-current={on ? "page" : undefined} style={{
                  flex: "1 1 0", minWidth: 0, height: 54, borderRadius: 999, border: "none", cursor: "pointer", fontFamily: "inherit",
                  display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
                  background: on ? t.segOn : "transparent", color: on ? t.accentText : t.muted,
                  boxShadow: on ? `inset 0 1px 0 ${t.glassHi}, 0 2px 8px rgba(0,0,0,.15)` : "none",
                  fontSize: 11, fontWeight: on ? 700 : 600,
                }}>
                  <Icon name={tb.icon} size={23} stroke={on ? 2.3 : 2} />
                  {tb.label}
                </button>
              );
            })}
          </nav>
          {showFab && (
            <button onClick={openNewFromView} aria-label="Neuer Termin" className="press" style={{
              width: 64, height: 64, borderRadius: "50%", flex: "none", cursor: "pointer", pointerEvents: "auto",
              display: "grid", placeItems: "center", color: "#fff", padding: 0, ...accentFill,
            }}><Icon name="plus" size={30} stroke={2.4} /></button>
          )}
        </div>
      )}

      {/* ===== Sheets ===== */}
      {sheet === "search" && (
        <SearchSheet t={t} ctx={ctx} data={{ events, tasks, shopping, notes, gossip, deadlines, bdays }} onClose={() => setSheet(null)}
          onOpen={(r) => {
            setSheet(null);
            if (r.kind === "event") { openEvent(r.item); return; }
            if (r.kind === "shopping") setTab("einkauf"); else { setListMode(r.kind); setTab("listen"); }
            setHighlightId(r.item.id);
          }} />
      )}
      {sheet === "filter" && (
        <Modal t={t} title="Filter" onClose={() => setSheet(null)} onConfirm={() => setSheet(null)} confirmLabel="Fertig">
          <Group t={t}>
            <SelectRow t={t} label="Erstellt von" value={fUser} onChange={setFUser} options={[["all", "Alle"], ...users.map((u) => [u.id, u.name])]} />
            <SelectRow t={t} label="Bereich" value={fArea} onChange={setFArea} options={[["all", "Alle"], ...areas.map((a) => [a.id, a.name])]} />
            <SelectRow t={t} label="Priorität" value={fPrio} onChange={setFPrio} options={[["all", "Alle"], ...PRIORITIES.map((p) => [p.id, p.name])]} />
            <SelectRow t={t} label="Terminart" value={fType} onChange={setFType} options={[["all", "Alle"], ...types.filter((x) => x.active !== false).map((x) => [x.id, `${x.icon} ${x.name}`])]} />
            <SelectRow t={t} label="Dabei" value={fPart} onChange={setFPart} last options={[["all", "Alle"], ["both", "Alle gemeinsam"], ...users.map((u) => [u.id, `${u.name} dabei`])]} />
          </Group>
          <Group t={t}>
            <Row t={t} label="Arbeit im Kalender zeigen" last>
              <Toggle t={t} checked={calWork} onChange={setCalWork} label="Arbeit im Kalender zeigen" />
            </Row>
          </Group>
          <div style={{ fontSize: 13, color: t.faint, margin: "-4px 4px 12px", lineHeight: 1.4 }}>
            Arbeitstermine (AAA, Eurowings, Flug, Meeting, Simulator) stehen im Arbeit-Kalender. „Heute“ zeigt sie immer.
          </div>
          {activeFilterCount > 0 && <Btn t={t} kind="ghost" onClick={resetFilters} style={{ width: "100%" }}>Alle Filter zurücksetzen</Btn>}
          <div style={{ fontSize: 13, color: t.faint, marginTop: 10, textAlign: "center" }}>Filter wirken im Kalender-Tab.</div>
        </Modal>
      )}
      {(sheet === "settings" || sheet === "who") && (
        <Modal t={t} title={sheet === "who" ? "Wer bist du?" : "Einstellungen"} onClose={() => setSheet(null)}>
          {sheet === "who" && <div style={{ fontSize: 15, color: t.muted, margin: "0 4px 12px" }}>Neue Einträge werden mit deinem Namen gespeichert. Die Auswahl gilt nur für dieses Gerät.</div>}
          <GroupLabel t={t}>Ich bin (auf diesem Gerät)</GroupLabel>
          <Group t={t}>
            {users.map((u, i) => (
              <Row key={u.id} t={t} onClick={() => { chooseUser(u.id); if (sheet === "who") setSheet(null); }} last={i === users.length - 1}>
                <UserAvatar user={u} size={30} title={u.name} />
                <span style={{ flex: 1, fontWeight: 550 }}>{u.name}{u.role === "admin" ? <span style={{ color: t.faint, fontWeight: 500 }}> · Admin</span> : null}</span>
                {u.id === activeUserId && <Icon name="check" size={20} style={{ color: t.accentText }} stroke={2.6} />}
              </Row>
            ))}
          </Group>
          {sheet === "settings" && (
            <>
              <GroupLabel t={t}>Termine & Daten</GroupLabel>
              <Group t={t}>
                <Row t={t} icon={<Icon name="download" size={17} />} iconBg="#2FB57F" label="Dienstplan importieren (PDF/ICS)" onClick={() => { setSheet(null); setRosterOpen(true); }} />
                <Row t={t} icon={<Icon name="upload" size={17} />} iconBg="#3D6BFF" label="Kalender exportieren (ICS)" onClick={exportICS} />
                <Row t={t} icon={<Icon name="save" size={17} />} iconBg="#8E8E93" label="Backup speichern (JSON)" onClick={exportJSON} />
                <Row t={t} icon={<Icon name="refresh" size={17} />} iconBg="#FF9F0A" label="Backup wiederherstellen" last onClick={() => fileInputRef.current?.click()} />
              </Group>
              <GroupLabel t={t}>App</GroupLabel>
              <Group t={t}>
                <Row t={t} icon={<Icon name="bell" size={17} />} iconBg="#FF3B30" label="Benachrichtigungen aktivieren" onClick={requestNotifications} />
                <Row t={t} icon={<Icon name="refresh" size={17} />} iconBg="#5E5CE6" label="App neu laden" onClick={reloadApp} last={!isAdmin} />
                {isAdmin && <Row t={t} icon={<Icon name="settings" size={17} />} iconBg="#636366" label="Verwaltung" last onClick={() => { setSheet(null); setAdminOpen(true); }} />}
              </Group>
              {onSignOut && (
                <Group t={t}>
                  <Row t={t} danger label="Abmelden" last onClick={() => { if (window.confirm("Wirklich abmelden?")) onSignOut(); }} style={{ justifyContent: "center", textAlign: "center" }} />
                </Group>
              )}
              <div style={{ textAlign: "center", fontSize: 12, color: t.faint, marginTop: 8, lineHeight: 1.5 }}>
                {sync.offline ? "Offline" : "Offline nutzbar"}
                {sync.lastSync ? ` · zuletzt abgeglichen ${new Date(sync.lastSync).toLocaleString("de-AT", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}` : ""}
                {sync.pending ? ` · ${sync.pending} warten` : ""}
                <br />© Copyright by Patrick Thorn · v{__APP_VERSION__}
              </div>
            </>
          )}
        </Modal>
      )}

      {editor && (
        <EventEditor t={t} ctx={ctx} draft={editor.draft} isNew={editor.isNew}
          canEdit={canEditEvent(editor.draft)} onSave={saveEvent} onDelete={deleteEvent} onClose={() => setEditor(null)} />
      )}
      {bdayOpen && (
        <BirthdaySheet t={t} ctx={ctx} draft={bdayOpen} isNew={false} onClose={() => setBdayOpen(null)}
          onDelete={(b) => { deleteWithUndo("bday", b); setBdayOpen(null); }}
          onSave={(d) => {
            const clean = { ...d, name: d.name.trim(), year: d.year ? Number(d.year) : "", lead: Number(d.lead), updatedAt: Date.now() };
            persist.bdays(bdaysRef.current.map((x) => (x.id === d.id ? { ...x, ...clean } : x)));
            flash("Gespeichert."); setBdayOpen(null);
          }} />
      )}
      {adminOpen && <Admin t={t} ctx={ctx} onClose={() => setAdminOpen(false)} />}
      {rosterOpen && (
        <RosterImport t={t} events={events} areas={areas} deadlines={deadlines} activeUserId={activeUserId}
          onClose={() => setRosterOpen(false)}
          blank={() => blankEvent({ activeUserId })}
          onApply={(next, n, nextDl, nChecks) => {
            const prev = eventsRef.current, prevDl = deadlinesRef.current;
            persist.events(next);
            if (nextDl) persist.deadlines(nextDl);
            setRosterOpen(false);
            const parts = [n.neu && `${n.neu} neu`, n.geaendert && `${n.geaendert} aktualisiert`, n.entfaellt && `${n.entfaellt} entfernt`,
              nChecks && `${nChecks} ${nChecks === 1 ? "Frist" : "Fristen"}`].filter(Boolean);
            showUndo(`Dienstplan: ${parts.join(", ") || "keine Änderungen"}`, () => {
              persist.events(revertChanges(prev, next, eventsRef.current));
              if (nextDl) persist.deadlines(revertChanges(prevDl, nextDl, deadlinesRef.current));
            });
          }} />
      )}
      {confirmDel && (
        <div className="modal-ovl" onClick={() => setConfirmDel(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div className="modal-dlg" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()} style={{
            background: t.glassSheet, WebkitBackdropFilter: "blur(30px) saturate(180%)", backdropFilter: "blur(30px) saturate(180%)",
            color: t.text, borderRadius: 26, border: `1px solid ${t.glassBorder}`, padding: "22px 18px 16px", maxWidth: 340, width: "100%", boxShadow: t.shadow, textAlign: "center",
          }}>
            <div style={{ fontWeight: 750, fontSize: 18, marginBottom: 6 }}>Termin löschen?</div>
            <div style={{ fontSize: 15, color: t.muted, marginBottom: 18 }}>„{confirmDel.title || "(ohne Titel)"}"{confirmDel.recurrence && confirmDel.recurrence.freq !== "none" ? " und alle Wiederholungen" : ""} wird gelöscht.</div>
            <div style={{ display: "flex", gap: 10 }}>
              <Btn t={t} kind="ghost" onClick={() => setConfirmDel(null)} style={{ flex: 1 }}>Abbrechen</Btn>
              <Btn t={t} kind="danger" onClick={reallyDelete} style={{ flex: 1 }}>Löschen</Btn>
            </div>
          </div>
        </div>
      )}

      <Toast t={t} toast={toast} bottom={wide ? 24 : kbd ? 16 : 96} />
      {undo && (
        <div role="status" className="glass fade-up" style={{
          position: "fixed", left: 0, right: 0, margin: "0 auto", width: "max-content",
          bottom: `calc(${(wide ? 24 : kbd ? 16 : 96) + (toast ? 58 : 0)}px + env(safe-area-inset-bottom))`, zIndex: 440,
          background: t.glassSheet, color: t.text, borderRadius: 20, padding: "6px 6px 6px 18px",
          display: "flex", alignItems: "center", gap: 14, maxWidth: "calc(100vw - 32px)",
        }}>
          <span style={{ fontSize: 15, fontWeight: 650, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{undo.msg}</span>
          <button onClick={doUndo} style={{
            ...accentFill, color: "#fff", borderRadius: 14, padding: "0 16px", minHeight: 42, fontSize: 14.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flex: "none",
          }}>Rückgängig</button>
        </div>
      )}
      {updateReady && !undo && (
        <div role="status" className="glass fade-up" style={{
          position: "fixed", left: 0, right: 0, margin: "0 auto", width: "max-content",
          bottom: `calc(${(wide ? 24 : kbd ? 16 : 96) + (toast ? 58 : 0)}px + env(safe-area-inset-bottom))`, zIndex: 440,
          background: t.glassSheet, color: t.text, borderRadius: 20, padding: "6px 6px 6px 18px",
          display: "flex", alignItems: "center", gap: 14, maxWidth: "calc(100vw - 32px)",
        }}>
          <span style={{ fontSize: 15, fontWeight: 650, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Neue Version verfügbar</span>
          <button onClick={() => window.location.reload()} style={{
            ...accentFill, color: "#fff", borderRadius: 14, padding: "0 16px", minHeight: 42, fontSize: 14.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flex: "none",
          }}>Neu laden</button>
        </div>
      )}
    </div>
  );
}

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", Roboto, system-ui, sans-serif';

// =====================================================================
//  Suche über alles (Termine, Aufgaben, Einkauf, Notizen, Gossip)
// =====================================================================
function SearchSheet({ t, ctx, data, onClose, onOpen }) {
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const hay = (...parts) => parts.filter(Boolean).join(" ").toLowerCase();
  const today = todayISO(), yearOn = toISODate(addDays(parseISODate(today), 366));
  const results = !s ? [] : [
    ...data.events.filter((x) => hay(x.title, x.description, x.location, x.address, x.notes).includes(s))
      .map((x) => {
        // Serien: nächstes Vorkommen, sonst stünde ein laufender Termin unter „Vergangene"
        const iso = (x.date && x.recurrence && x.recurrence.freq !== "none" && expandOccurrences(x, today, yearOn)[0]) || x.date;
        const d = iso ? parseISODate(iso) : null;
        return {
          kind: "event", item: x, ts: iso ? new Date(`${iso}T${x.start || "00:00"}`).getTime() : 0, title: x.title, who: x.creatorId,
          icon: x.icon || ctx.typeById(x.typeId)?.icon || "📅", label: "Termin",
          sub: d ? `${WEEKDAYS[(d.getDay() + 6) % 7]} ${dm(iso)}${d.getFullYear()}${x.allDay ? "" : " · " + x.start}` : "",
        };
      }),
    ...data.tasks.filter((x) => hay(x.title, x.description).includes(s))
      .map((x) => ({ kind: "tasks", item: x, ts: x.createdAt, title: x.title, who: x.addedBy, icon: x.done ? "☑️" : "✅", label: "Aufgabe" })),
    ...data.shopping.filter((x) => hay(x.text).includes(s))
      .map((x) => ({ kind: "shopping", item: x, ts: x.createdAt, title: x.text, who: x.addedBy, icon: "🛒", label: "Einkauf" })),
    ...data.notes.filter((x) => hay(x.title, x.text).includes(s))
      .map((x) => ({ kind: "notes", item: x, ts: x.createdAt, title: x.title || x.text, who: x.addedBy, icon: "💡", label: "Notiz" })),
    ...data.gossip.filter((x) => hay(x.title, x.text).includes(s))
      .map((x) => ({ kind: "gossip", item: x, ts: x.createdAt, title: x.title || x.text, who: x.addedBy, icon: "🍵", label: "Gossip" })),
    ...data.deadlines.filter((x) => hay(x.title, x.note, deadlineCat(x.cat).name).includes(s))
      .map((x) => ({ kind: "deadlines", item: x, ts: x.createdAt, title: x.title, who: x.owner || x.addedBy, icon: deadlineCat(x.cat).icon, label: "Frist", sub: x.date ? `bis ${fmtDateDE(x.date)}` : "" })),
    ...data.bdays.filter((x) => hay(x.name, x.ideas, x.note, bdayKind(x.kind).name).includes(s))
      .map((x) => ({ kind: "birthdays", item: x, ts: x.createdAt, title: x.name, who: x.addedBy, icon: bdayKind(x.kind).icon, label: bdayKind(x.kind).name, sub: fmtDateDE(bdayNext(x).date, false) })),
  ];
  // Termine: kommende zuerst (nächster oben), dann vergangene; Rest nach Datum
  const nowMs = Date.now();
  const evs = results.filter((r) => r.kind === "event");
  const upcoming = evs.filter((r) => r.ts >= nowMs - 86400000).sort((a, b) => a.ts - b.ts);
  const past = evs.filter((r) => r.ts < nowMs - 86400000).sort((a, b) => b.ts - a.ts);
  const rest = results.filter((r) => r.kind !== "event").sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const groups = [["Kommende Termine", upcoming], ["Aufgaben & Listen", rest], ["Vergangene Termine", past]].filter(([, l]) => l.length);

  return (
    <Modal t={t} title="Suche" onClose={onClose} tall>
      <div style={{ position: "relative", marginBottom: 6 }}>
        <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: t.faint }}><Icon name="search" size={19} /></span>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Termine, Aufgaben, Einkauf …" enterKeyHint="search" autoComplete="off"
          aria-label="Suche über alles" style={{
            width: "100%", minHeight: 48, padding: "10px 40px 10px 44px", borderRadius: 16, border: `1px solid ${t.border}`,
            background: t.input, color: t.text, fontSize: 17, fontFamily: "inherit", outline: "none",
          }} />
        {q && <button onClick={() => setQ("")} aria-label="Suche leeren" style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)", width: 40, height: 40, border: "none", background: "none", color: t.faint, cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={18} /></button>}
      </div>
      {!s && <div style={{ fontSize: 14.5, color: t.faint, textAlign: "center", padding: "26px 10px" }}>Sucht in Terminen, Aufgaben, Einkaufsliste, Fristen, Geburtstagen, Notizen und Gossip.</div>}
      {s && results.length === 0 && <div style={{ fontSize: 15, color: t.muted, textAlign: "center", padding: "26px 10px" }}>Nichts gefunden für „{q.trim()}".</div>}
      {groups.map(([label, list]) => (
        <React.Fragment key={label}>
          <GroupLabel t={t}>{label} <span style={{ opacity: 0.7 }}>{list.length}</span></GroupLabel>
          <Group t={t}>
            {list.slice(0, 40).map((r, i) => {
              const who = ctx.userById(r.who);
              return (
                <Row key={r.kind + r.item.id} t={t} onClick={() => onOpen(r)} last={i === Math.min(list.length, 40) - 1} style={{ minHeight: 56 }}>
                  <span style={{ fontSize: 20, flex: "none", width: 26, textAlign: "center" }}>{r.icon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title || "(ohne Titel)"}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: t.muted }}>{r.label}{r.sub ? ` · ${r.sub}` : ""}{who ? ` · ${who.name}` : ""}</span>
                  </span>
                  <Icon name="chevronRight" size={17} style={{ color: t.faint }} />
                </Row>
              );
            })}
          </Group>
        </React.Fragment>
      ))}
    </Modal>
  );
}
