// ===========================================================================
//  offline.js – Offline-Speicher vor Supabase
//
//  • Alle Daten liegen zusätzlich auf dem Gerät (IndexedDB). Die App startet
//    dadurch sofort und funktioniert auch im Funkloch / Flugmodus.
//  • Änderungen landen zuerst lokal und in einer Warteschlange („Outbox") und
//    werden gesendet, sobald Verbindung besteht. Pro Eintrag gilt die letzte
//    Änderung (jeder Termin / Artikel ist eine eigene Zeile).
//  • Abgleich mit der Cloud: Abruf aller Zeilen (in Teilen zu 1000, mehr
//    liefert Supabase je Abruf nicht); lokale Änderungen, die noch nicht
//    gesendet oder erst während des Abrufs entstanden sind, bleiben erhalten.
//  • Status für die Oberfläche: Ereignis „ctc:sync" { offline, pending, lastSync }.
//    Geänderte Cloud-Daten: Ereignis „ctc:remote" (detail.silent = ohne Hinweis).
// ===========================================================================

const READ_TIMEOUT = 8000;     // Abruf aller Daten
const WRITE_TIMEOUT = 20000;   // Senden (Anhänge können groß sein)
const RETRY_MS = 15000;        // neuer Versuch, solange offline
const CHUNK_BYTES = 900000;    // Senden in Paketen (große Anhänge)
const PAGE_ROWS = 1000;        // Zeilen je Abruf (Obergrenze von Supabase)

function withTimeout(promise, ms) {
  let timer;
  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timer)),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("Zeitüberschreitung")), ms); }),
  ]);
}

// ---- IndexedDB (ohne Zusatzbibliothek; fällt bei Fehlern auf „nur Speicher" zurück)
function idbOpen(name) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of ["kv", "outbox", "meta"]) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}
function idbReadAll(db, store) {
  return new Promise((resolve) => {
    const out = new Map();
    if (!db) return resolve(out);
    try {
      const req = db.transaction(store, "readonly").objectStore(store).openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { out.set(c.key, c.value); c.continue(); } else resolve(out); };
      req.onerror = () => resolve(out);
    } catch { resolve(out); }
  });
}
function idbWrite(db, store, puts = [], dels = []) {
  return new Promise((resolve) => {
    if (!db || (!puts.length && !dels.length)) return resolve();
    try {
      const tx = db.transaction(store, "readwrite");
      const os = tx.objectStore(store);
      for (const [k, v] of puts) os.put(v, k);
      for (const k of dels) os.delete(k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch { resolve(); }
  });
}

export function createOfflineStore(supabase) {
  let uid = null, db = null, initP = Promise.resolve();
  let mem = new Map();       // key -> value (aktueller Stand inkl. lokaler Änderungen)
  let pending = new Map();   // key -> { op: "set"|"delete", value?, ts }
  let hydrated = false;      // wurde schon einmal vollständig aus der Cloud geladen?
  let offline = false, lastSync = 0;
  let flushing = false, flushAgain = false, flushT = null, retryT = null, syncP = null;
  let remoteT = null, hiddenAt = 0, reconnectAfterFlush = false;
  let during = null;         // Änderungen, die während eines laufenden Abrufs entstehen

  const emit = () => {
    try { window.dispatchEvent(new CustomEvent("ctc:sync", { detail: { offline, pending: pending.size, lastSync } })); } catch {}
  };
  function setOffline(v) {
    if (offline !== v) { offline = v; emit(); }
    if (v) scheduleRetry();
  }
  function scheduleRetry() {
    clearTimeout(retryT);
    retryT = setTimeout(() => reconnect(true), RETRY_MS);
  }

  // ---- Benutzer wechseln / Gerätespeicher laden
  function init(id) {
    if (id === uid) return initP;
    uid = id; db = null; mem = new Map(); pending = new Map(); hydrated = false; offline = false; lastSync = 0;
    clearTimeout(retryT); clearTimeout(flushT);
    if (!id) { initP = Promise.resolve(); return initP; }
    initP = (async () => {
      const d = await idbOpen("kalender-" + id);
      const [kv, ob, meta] = await Promise.all([idbReadAll(d, "kv"), idbReadAll(d, "outbox"), idbReadAll(d, "meta")]);
      if (uid !== id) return;
      db = d;
      // Änderungen, die während des Ladens schon passiert sind, behalten
      for (const [k, v] of mem) kv.set(k, v);
      for (const [k, p] of pending) ob.set(k, p);
      mem = kv; pending = ob;
      hydrated = !!meta.get("hydrated");
      lastSync = meta.get("lastSync") || 0;
      emit();
    })();
    return initP;
  }

  // ---- Cloud -> Gerät (ein Abruf; lokale, ungesendete Änderungen bleiben)
  function syncDown() {
    if (!syncP) syncP = doSyncDown().finally(() => { syncP = null; });
    return syncP;
  }
  // Alle Zeilen laden. Weiter geht es jeweils NACH dem letzten Schlüssel, damit
  // gleichzeitiges Hinzufügen/Löschen keine Zeile überspringt.
  async function fetchAll(id) {
    const rows = new Map();
    let last = null;
    for (;;) {
      let q = supabase.from("kv").select("key,value", { count: "exact" }).eq("user_id", id);
      if (last !== null) q = q.gt("key", last);
      const { data, error, count } = await withTimeout(
        q.order("key", { ascending: true }).limit(PAGE_ROWS), READ_TIMEOUT);
      if (error) throw error;
      const part = data || [];
      for (const r of part) rows.set(r.key, r.value);
      // count = Zeilen ab hier; fehlt er, gilt eine nicht volle Seite als letzte
      if (!part.length || (count != null ? part.length >= count : part.length < PAGE_ROWS)) return rows;
      last = part[part.length - 1].key;
    }
  }
  async function doSyncDown() {
    const id = uid;
    if (!id) return false;
    await initP;
    // Der Abruf kann älter sein als eine Änderung, die inzwischen schon gesendet
    // wurde -> alles merken, was seit Beginn offen war oder dazugekommen ist.
    const mine = during = new Map(pending);
    let next;
    try { next = await fetchAll(id); }
    finally { if (during === mine) during = null; }
    if (id !== uid) return false;
    for (const [k, p] of [...mine, ...pending]) { if (p.op === "delete") next.delete(k); else next.set(k, p.value); }
    const puts = [], dels = [];
    for (const [k, v] of next) if (mem.get(k) !== v) puts.push([k, v]);
    for (const k of mem.keys()) if (!next.has(k)) dels.push(k);
    mem = next;
    hydrated = true;
    lastSync = Date.now();
    await idbWrite(db, "kv", puts, dels);
    await idbWrite(db, "meta", [["hydrated", true], ["lastSync", lastSync]]);
    offline = false;
    emit();
    return puts.length + dels.length > 0;
  }

  // ---- Gerät -> Cloud (Warteschlange senden)
  function scheduleFlush() {
    clearTimeout(flushT);
    flushT = setTimeout(() => { flush(); }, 150);
  }
  async function flush() {
    if (!uid || !pending.size) return true;
    if (flushing) { flushAgain = true; return false; }
    flushing = true;
    const id = uid;
    try {
      const batch = [...pending.entries()];
      const sets = batch.filter(([, p]) => p.op === "set");
      const dels = batch.filter(([, p]) => p.op === "delete").map(([k]) => k);
      let chunk = [], size = 0;
      const send = async () => {
        if (!chunk.length) return;
        const { error } = await withTimeout(supabase.from("kv").upsert(chunk, { onConflict: "user_id,key" }), WRITE_TIMEOUT);
        if (error) throw error;
        chunk = []; size = 0;
      };
      for (const [k, p] of sets) {
        const len = (p.value || "").length;
        if (chunk.length && (size + len > CHUNK_BYTES || chunk.length >= 50)) await send();
        chunk.push({ user_id: id, key: k, value: p.value, updated_at: new Date(p.ts || Date.now()).toISOString() });
        size += len;
      }
      await send();
      for (let i = 0; i < dels.length; i += 100) {
        const { error } = await withTimeout(
          supabase.from("kv").delete().eq("user_id", id).in("key", dels.slice(i, i + 100)), WRITE_TIMEOUT);
        if (error) throw error;
      }
      if (id !== uid) return false;
      // nur entfernen, was seit dem Senden nicht erneut geändert wurde
      const done = batch.filter(([k, p]) => pending.get(k) === p).map(([k]) => k);
      for (const k of done) pending.delete(k);
      await idbWrite(db, "outbox", [], done);
      offline = false;
      emit();
      return true;
    } catch {
      setOffline(true);
      return false;
    } finally {
      flushing = false;
      if (reconnectAfterFlush) { reconnectAfterFlush = false; flushAgain = false; setTimeout(() => reconnect(true), 0); }
      else if (flushAgain) { flushAgain = false; if (pending.size) scheduleFlush(); }
    }
  }

  // ---- Verbindung (wieder) herstellen: senden, dann abgleichen
  async function reconnect(silent = true) {
    clearTimeout(retryT);
    if (!uid) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") { scheduleRetry(); return; }
    await initP;
    if (flushing) { reconnectAfterFlush = true; return; } // nach dem laufenden Senden erneut
    const ok = await flush();
    if (!ok) return; // flush plant den nächsten Versuch
    try {
      const changed = await syncDown();
      if (changed) window.dispatchEvent(new CustomEvent("ctc:remote", { detail: { silent } }));
    } catch {
      setOffline(true);
    }
  }

  // Realtime meldet eine Änderung in der Cloud
  function remoteChanged() {
    clearTimeout(remoteT);
    remoteT = setTimeout(async () => {
      try {
        // Ein schon laufender Abruf kennt diese Änderung evtl. noch nicht
        if (syncP) await syncP.catch(() => {});
        const changed = await syncDown();
        if (changed) window.dispatchEvent(new CustomEvent("ctc:remote", { detail: { silent: false } }));
      } catch { setOffline(true); }
    }, 250);
  }

  // Erster Start auf diesem Gerät: einmal vollständig laden (ohne Netz -> Fehler)
  async function ready() {
    await initP;
    if (hydrated) return;
    if (offline) throw new Error("offline"); // nicht für jede Abfrage erneut warten
    try { await syncDown(); } catch (e) { setOffline(true); throw e; }
  }

  function write(key, p) {
    if (p.op === "delete") mem.delete(key); else mem.set(key, p.value);
    pending.set(key, p);
    if (during) during.set(key, p);
    idbWrite(db, "kv", p.op === "delete" ? [] : [[key, p.value]], p.op === "delete" ? [key] : []);
    idbWrite(db, "outbox", [[key, p]]);
    emit();
    scheduleFlush();
  }

  const byKey = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  const storage = {
    async get(key) {
      if (!uid) return null;
      await ready();
      return mem.has(key) ? { key, value: mem.get(key) } : null;
    },
    async set(key, value) {
      if (!uid) throw new Error("Nicht angemeldet");
      await initP;
      write(key, { op: "set", value, ts: Date.now() });
      return { key, value };
    },
    async delete(key) {
      if (!uid) return { key, deleted: true };
      await initP;
      write(key, { op: "delete", ts: Date.now() });
      return { key, deleted: true };
    },
    async list(prefix = "") {
      if (!uid) return { keys: [] };
      await ready();
      return { keys: [...mem.keys()].filter((k) => k.startsWith(prefix)).sort() };
    },
    async getAll(prefix = "") {
      if (!uid) return { items: [] };
      await ready();
      return { items: [...mem.entries()].filter(([k]) => k.startsWith(prefix)).sort(byKey).map(([key, value]) => ({ key, value })) };
    },
  };

  // Browser-Ereignisse: Netz zurück, App wieder im Vordergrund
  if (typeof window !== "undefined") {
    window.addEventListener("online", () => reconnect(true));
    window.addEventListener("offline", () => setOffline(true));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
      // iOS pausiert die Live-Verbindung im Hintergrund -> verpasste Änderungen holen
      if (Date.now() - hiddenAt > 5000) reconnect(true);
    });
  }

  return {
    storage, init, reconnect, remoteChanged,
    status: () => ({ offline, pending: pending.size, lastSync }),
  };
}
