// ===========================================================================
//  RosterImport.jsx – Dienstplan importieren
//  • PDF: monatlicher Eurowings-Dienstplan (NetLine „Individual duty plan")
//  • ICS: Kalenderdatei aus Crew-App/Outlook
//  Datei wählen -> Vorschau -> ausgewählte übernehmen. Erneuter Import
//  aktualisiert statt zu verdoppeln; beim PDF werden gestrichene Dienste
//  des Monats als „entfällt" angeboten. Optional: Gültigkeiten -> Fristen.
// ===========================================================================
import React, { useMemo, useRef, useState } from "react";
import { Modal, Btn, inputStyle } from "./components.jsx";
import { WEEKDAYS, parseISODate, todayISO, uid, WORK_CATEGORIES, workCategoryOf, fmtDateDE } from "./data.js";
import { parseICS, isOffDay, categoryById } from "./ics.js";

// Dienstplan-Einträge werden immer als Eurowings übernommen.
const ROSTER_CAT = "eurowings";
const NL_PREFIX = "netline:";

const STATUS = {
  neu: { label: "neu", color: "#2FA36B" },
  geaendert: { label: "geändert", color: "#FB8C00" },
  gleich: { label: "vorhanden", color: "#64748B" },
  entfaellt: { label: "entfällt", color: "#E53935" },
};

// Schlüssel eines Eintrags: UID, bei mehrfach vorkommender UID (Serien-
// Ausnahmen) plus Datum; ohne UID aus Titel/Datum/Zeit.
function entryKeys(entries) {
  const count = {};
  for (const e of entries) if (e.uid) count[e.uid] = (count[e.uid] || 0) + 1;
  return entries.map((e) => (e.uid
    ? (count[e.uid] > 1 ? `${e.uid}#${e.date}` : e.uid)
    : `noid:${e.title.toLowerCase()}|${e.date}|${e.start}`));
}

function sameCore(ev, e) {
  return ev.title === e.title && ev.date === e.date && ev.endDate === e.endDate
    && !!ev.allDay === e.allDay && (e.allDay || (ev.start === e.start && ev.end === e.end))
    && (!e.location || ev.location === e.location);
}
function samePdf(ev, e) {
  return sameCore(ev, e) && (ev.location || "") === (e.location || "")
    && (ev.description || "") === (e.description || "") && ev.icon === e.icon && ev.workCat === ROSTER_CAT;
}

// Händisch angelegte Frist, die zu einer Gültigkeit passt (z. B. „Medical")
// (nur Kategorie „Lizenz & Medical", eigene oder ohne Zuordnung)
function similarDeadline(deadlines, c, userId, used) {
  const words = (s) => String(s || "").toLowerCase().split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 3);
  const nameW = words(c.name), code = c.code.toLowerCase();
  return deadlines.find((d) => {
    if (d.srcKey || used.has(d.id) || d.cat !== "lic" || (d.owner && d.owner !== userId)) return false;
    if (/\bAAA\b/i.test(`${d.title} ${d.note || ""}`)) return false; // AAA bleibt getrennt
    const tw = words(d.title);
    if (!tw.length) return false;
    return tw.includes(code) || (tw[0].length >= 5 && nameW.includes(tw[0]));
  }) || null;
}

const fmtHM = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;

export function RosterImport({ t, events, areas, deadlines = [], activeUserId = "", blank, onApply, onClose }) {
  const fileRef = useRef(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("ics"); // "ics" | "pdf"
  const [rows, setRows] = useState(null); // null = noch keine Datei
  const [checkRows, setCheckRows] = useState([]);
  const [planInfo, setPlanInfo] = useState(null);
  const [onlyFuture, setOnlyFuture] = useState(true);
  const [showSame, setShowSame] = useState(false);
  const [showChecks, setShowChecks] = useState(false);
  const activeAreas = areas.filter((a) => a.active !== false);
  const [areaId, setAreaIdRaw] = useState(() => {
    let last = "";
    try { last = localStorage.getItem("kal_rosterArea") || ""; } catch {}
    if (last && activeAreas.some((a) => a.id === last)) return last;
    const ew = activeAreas.find((a) => /eurowings/i.test(a.name));
    return (ew || activeAreas.find((a) => a.id === "a_privat") || activeAreas[0] || {}).id || "a_privat";
  });
  const setAreaId = (id) => {
    setAreaIdRaw(id);
    try { localStorage.setItem("kal_rosterArea", id); } catch {}
  };
  const today = todayISO();

  function readFile(file) {
    if (!file) return;
    setError(""); setFileName(file.name);
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") { readPdf(file); return; }
    const reader = new FileReader();
    reader.onload = () => {
      let entries;
      try { entries = parseICS(String(reader.result || "")); }
      catch { setError("Die Datei konnte nicht gelesen werden."); setRows(null); return; }
      if (!/BEGIN:VCALENDAR/i.test(String(reader.result || ""))) {
        setError("Bitte den Dienstplan als PDF oder eine Kalenderdatei (.ics) wählen."); setRows(null); return;
      }
      setMode("ics"); setPlanInfo(null); setCheckRows([]);
      setRows(buildRows(entries));
    };
    reader.onerror = () => setError("Die Datei konnte nicht gelesen werden.");
    reader.readAsText(file);
  }

  async function readPdf(file) {
    setBusy(true); setRows(null);
    try {
      const buf = await file.arrayBuffer();
      const nl = await import("./netline.js");
      const plan = await nl.readDutyPlanPdf(buf);
      const entries = nl.dutyPlanEntries(plan);
      setMode("pdf");
      setPlanInfo({ from: plan.from, to: plan.to, days: entries.length, minutes: entries.reduce((s, e) => s + (e.dutyMin || 0), 0) });
      setRows(buildPdfRows(entries, plan));
      setCheckRows(buildCheckRows(nl.dutyPlanChecks(plan, today)));
    } catch (err) {
      const msg = String((err && err.message) || "");
      setError(/NetLine|Zeitraum/.test(msg)
        ? "Das PDF ist kein Eurowings-Dienstplan („Individual duty plan“ aus NetLine/Crew)."
        : "Das PDF konnte nicht gelesen werden.");
      setRows(null);
    } finally {
      setBusy(false);
    }
  }

  function buildRows(entries) {
    const byUid = new Map();
    for (const ev of events) {
      if (ev.icsUid) byUid.set(ev.icsUid, ev);
      byUid.set(`${ev.id}@kalender-app`, ev); // eigener ICS-Export
    }
    const keys = entryKeys(entries);
    const out = [];
    entries.forEach((e, i) => {
      const key = keys[i];
      let existing = byUid.get(key) || (e.uid && byUid.get(e.uid)) || null;
      // Von Hand eingetragen? Gleicher Titel, Tag und Beginn = derselbe Termin.
      if (!existing) {
        existing = events.find((ev) => ev.date === e.date && (ev.start || "") === (e.start || "")
          && String(ev.title || "").trim().toLowerCase() === e.title.trim().toLowerCase()) || null;
      }
      let status;
      if (e.cancelled) { if (!existing) return; status = "entfaellt"; }
      else status = !existing ? "neu" : sameCore(existing, e) ? "gleich" : "geaendert";
      const cat = ROSTER_CAT;
      const off = isOffDay(e);
      out.push({
        key, entry: e, existing, status, cat,
        // Vorauswahl: alles Neue/Geänderte/Entfallene – außer freien Tagen (OFF/Frei/Urlaub)
        selected: status !== "gleich" && (status === "entfaellt" || !off),
      });
    });
    return out;
  }

  function buildPdfRows(entries, plan) {
    const byUid = new Map();
    for (const ev of events) if (ev.icsUid) byUid.set(ev.icsUid, ev);
    const keys = new Set(entries.map((e) => e.uid));
    const out = entries.map((e) => {
      const existing = byUid.get(e.uid) || null;
      const status = !existing ? "neu" : samePdf(existing, e) ? "gleich" : "geaendert";
      // Schon von Hand eingetragene Dienste am selben Tag als Hinweis zeigen
      const similar = existing ? [] : events.filter((ev) => ev.date === e.date && !String(ev.icsUid || "").startsWith(NL_PREFIX)
        && (workCategoryOf(ev) || {}).id && workCategoryOf(ev).id !== "aaa");
      return { key: e.uid, entry: e, existing, status, cat: ROSTER_CAT, similar, selected: status !== "gleich" };
    });
    // Aus einem früheren Import, im neuen Plan nicht mehr enthalten -> entfällt
    for (const ev of events) {
      const k = String(ev.icsUid || ""), planDay = k.slice(NL_PREFIX.length);
      if (!k.startsWith(NL_PREFIX) || keys.has(k) || planDay < plan.from || planDay > plan.to) continue;
      out.push({
        key: k, existing: ev, status: "entfaellt", cat: ROSTER_CAT, similar: [], selected: true,
        entry: { title: ev.title || "", date: ev.date, endDate: ev.endDate || ev.date, start: ev.start || "", end: ev.end || "", allDay: !!ev.allDay, location: ev.location || "", icon: ev.icon },
      });
    }
    return out.sort((a, b) => (a.entry.date < b.entry.date ? -1 : a.entry.date > b.entry.date ? 1 : 0));
  }

  function buildCheckRows(checks) {
    const used = new Set();
    return checks.map((c) => {
      const linked = deadlines.find((d) => d.srcKey === c.key) || null;
      const similar = linked ? null : similarDeadline(deadlines, c, activeUserId, used);
      if (similar) used.add(similar.id);
      const target = linked || similar;
      const status = !target ? "neu" : target.date === c.date && linked ? "gleich" : "geaendert";
      // Neue Gültigkeiten nur auf Wunsch; bereits verknüpfte werden aktualisiert.
      return { ...c, target, similar: !!similar, status, selected: status === "geaendert" };
    }).sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  const visible = useMemo(() => (rows || []).filter((r) =>
    (!onlyFuture || r.entry.endDate >= today) && (showSame || r.status !== "gleich")), [rows, onlyFuture, showSame, today]);
  const sameHidden = (rows || []).filter((r) => r.status === "gleich" && (!onlyFuture || r.entry.endDate >= today)).length;
  const chosen = visible.filter((r) => r.selected);
  const checksVisible = checkRows.filter((c) => c.status !== "gleich");
  const chosenChecks = checksVisible.filter((c) => c.selected);

  const setRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const setCheck = (key, patch) => setCheckRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const allOn = visible.length > 0 && visible.every((r) => r.selected);
  const toggleAll = () => {
    const keys = new Set(visible.map((r) => r.key));
    setRows((rs) => rs.map((r) => (keys.has(r.key) ? { ...r, selected: !allOn } : r)));
  };

  function apply() {
    const now = Date.now();
    let next = [...events];
    const n = { neu: 0, geaendert: 0, entfaellt: 0 };
    for (const r of chosen) {
      const e = r.entry;
      if (r.status === "entfaellt") { next = next.filter((x) => x.id !== r.existing.id); n.entfaellt++; continue; }
      let fields;
      if (mode === "pdf") {
        fields = {
          title: e.title, date: e.date, endDate: e.endDate, start: e.start, end: e.end, allDay: false,
          icsUid: r.key, icon: e.icon, workCat: ROSTER_CAT, location: e.location || "", description: e.description || "",
        };
      } else {
        const cat = categoryById(r.cat);
        fields = {
          title: e.title, date: e.date, endDate: e.endDate, start: e.start, end: e.end, allDay: e.allDay,
          icsUid: r.key,
          ...(cat ? { icon: cat.icon } : {}),
          ...(e.location ? { location: e.location } : {}),
          ...(e.description ? { description: e.description } : {}),
        };
      }
      if (r.existing) {
        next = next.map((x) => (x.id === r.existing.id ? { ...x, ...fields, updatedAt: now } : x));
        n.geaendert++;
      } else {
        next.push({ ...blank(), ...fields, areaId, id: uid("ev"), createdAt: now, updatedAt: now });
        n.neu++;
      }
    }
    let nextDl = null;
    if (chosenChecks.length) {
      nextDl = [...deadlines];
      for (const c of chosenChecks) {
        if (c.target) {
          nextDl = nextDl.map((d) => (d.id === c.target.id ? { ...d, date: c.date, srcKey: c.key, updatedAt: now } : d));
        } else {
          nextDl.push({
            id: uid("dl"), title: c.name, cat: "lic", date: c.date, owner: activeUserId, lead: "2m", cycle: "",
            note: `Eurowings · laut Dienstplan (${c.code})`, srcKey: c.key, addedBy: activeUserId, createdAt: now,
          });
        }
      }
    }
    onApply(next, n, nextDl, chosenChecks.length);
  }

  const sel = inputStyle(t, true);
  const fmtRow = (e) => {
    const d = parseISODate(e.date);
    const wd = WEEKDAYS[(d.getDay() + 6) % 7];
    const dd = `${wd} ${e.date.slice(8, 10)}.${e.date.slice(5, 7)}.`;
    const multi = e.endDate > e.date ? ` – ${e.endDate.slice(8, 10)}.${e.endDate.slice(5, 7)}.` : "";
    const time = e.allDay ? "ganztägig" : `${e.start}–${e.end}`;
    return { dd: dd + multi, time };
  };
  const total = chosen.length + chosenChecks.length;
  const btnLabel = chosenChecks.length
    ? `${chosen.length} ${chosen.length === 1 ? "Dienst" : "Dienste"} + ${chosenChecks.length} ${chosenChecks.length === 1 ? "Frist" : "Fristen"} übernehmen`
    : chosen.length === 1 ? "1 Eintrag übernehmen" : `${chosen.length} Einträge übernehmen`;
  const linkBtn = { background: "none", border: "none", color: t.accentText || t.accent, fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit", minHeight: 44, padding: "0 4px" };

  return (
    <Modal t={t} wide title="Dienstplan importieren" onClose={onClose}
      hasChanges={() => total > 0}
      footer={(close) => (
        <>
          <Btn t={t} kind="ghost" onClick={close}>Abbrechen</Btn>
          <Btn t={t} kind="primary" disabled={!rows || total === 0} onClick={apply}
            style={{ opacity: !rows || total === 0 ? 0.5 : 1 }}>
            {btnLabel}
          </Btn>
        </>
      )}>
      <input ref={fileRef} type="file" accept=".pdf,.ics,application/pdf,text/calendar" style={{ display: "none" }}
        onChange={(e) => { readFile(e.target.files && e.target.files[0]); e.target.value = ""; }} />

      {/* Datei wählen */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
        <Btn t={t} kind={rows ? "soft" : "primary"} disabled={busy} onClick={() => fileRef.current && fileRef.current.click()}>
          📂 {rows ? "Andere Datei" : "Dienstplan auswählen (PDF oder ICS)"}
        </Btn>
        {fileName && <span style={{ fontSize: 13, color: t.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{fileName}</span>}
      </div>
      {busy && <div role="status" style={{ fontSize: 13.5, color: t.muted, fontWeight: 700 }}>Dienstplan wird gelesen …</div>}
      {!rows && !error && !busy && (
        <div style={{ fontSize: 13.5, color: t.muted, lineHeight: 1.5 }}>
          Wähle den monatlichen <b>Eurowings-Dienstplan als PDF</b> („Individual duty plan“ – z. B. aus der Mail in
          „Dateien“ gesichert). Off-Tage und Abwesenheiten werden nicht eingetragen, alle Dienste kommen als
          <b> Eurowings</b> in den Kalender – mit Zeiten, Positionierung und Hotel. Die UTC-Zeiten des Plans werden in
          Wiener Zeit umgerechnet. Das PDF wird nur auf diesem Gerät
          gelesen, Crew-Namen werden nicht übernommen. Lädst du einen geänderten Plan erneut hoch, werden Dienste
          aktualisiert und gestrichene entfernt.
          <div style={{ marginTop: 6 }}>Alternativ geht auch eine <b>.ics</b>-Datei aus Crew-App oder Outlook.</div>
        </div>
      )}
      {error && <div role="alert" style={{ fontSize: 13.5, color: "#E53935", fontWeight: 700 }}>{error}</div>}

      {rows && (
        <>
          {planInfo && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10, padding: "8px 10px", borderRadius: 10, background: t.surface2 || t.surface, fontSize: 13, color: t.text }}>
              <span aria-hidden>🛩️</span>
              <span style={{ fontWeight: 750 }}>Eurowings {fmtDateDE(planInfo.from, false)}–{fmtDateDE(planInfo.to)}</span>
              <span style={{ color: t.muted }}>{planInfo.days} Diensttage · {fmtHM(planInfo.minutes)} h Dienstzeit</span>
              <span style={{ color: t.muted }}>Zeiten von UTC in Wiener Zeit umgerechnet</span>
            </div>
          )}
          {/* Optionen */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 160px", minWidth: 0 }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: t.muted }}>Bereich für neue Einträge</span>
              <select style={sel} value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                {activeAreas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, fontSize: 13.5, fontWeight: 700, color: t.text, cursor: "pointer" }}>
              <input type="checkbox" checked={onlyFuture} onChange={(e) => setOnlyFuture(e.target.checked)} style={{ width: 20, height: 20 }} />
              Nur ab heute
            </label>
          </div>

          {/* Zusammenfassung */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 8, fontSize: 13, color: t.muted }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              {visible.length === 0
                ? (rows.length === 0 ? "Keine Dienste gefunden." : "Nichts Neues – alles schon im Kalender.")
                : `${visible.length} Einträge · ${chosen.length} ausgewählt`}
            </span>
            {visible.length > 0 && (
              <button onClick={toggleAll} style={linkBtn}>{allOn ? "Keine auswählen" : "Alle auswählen"}</button>
            )}
          </div>

          {/* Einträge */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {visible.map((r) => {
              const e = r.entry, f = fmtRow(e), st = STATUS[r.status];
              const cat = categoryById(r.cat);
              const icon = mode === "pdf" ? (e.icon || "🛩️") : cat ? cat.icon : "📌";
              return (
                <div key={r.key} style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 4px",
                  border: `1px solid ${r.selected ? t.accent : t.border}`, borderRadius: 10,
                  background: t.surface, opacity: r.selected ? 1 : 0.7,
                }}>
                  <label style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 40, minHeight: 44, flex: "none", cursor: "pointer" }}>
                    <input type="checkbox" checked={r.selected} aria-label={`${e.title} übernehmen`}
                      onChange={(ev) => setRow(r.key, { selected: ev.target.checked })} style={{ width: 20, height: 20 }} />
                  </label>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                      <span aria-hidden style={{ flex: "none" }}>{icon}</span>
                      <span style={{ fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, textDecoration: r.status === "entfaellt" ? "line-through" : "none" }}>{e.title}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 2, fontSize: 12, color: t.muted }}>
                      <span style={{ fontWeight: 700, color: t.text }}>{f.dd} · {f.time}</span>
                      <span style={{ color: "#fff", background: st.color, borderRadius: 6, padding: "0 6px", fontWeight: 800, fontSize: 11 }}>{st.label}</span>
                      {e.recurring && <span title="Nur der erste Termin der Serie wird übernommen">🔁 nur 1. Termin</span>}
                      {e.location && <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 200 }}>📍 {e.location}</span>}
                    </div>
                    {r.similar && r.similar.length > 0 && (
                      <div style={{ marginTop: 2, fontSize: 12, color: "#B26A00", fontWeight: 650, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        ⚠︎ Am selben Tag schon: {r.similar.map((x) => x.title || "(ohne Titel)").join(", ")}
                      </div>
                    )}
                  </div>
                  {mode === "ics" && r.status !== "entfaellt" && (
                    <select value={r.cat} aria-label="Kategorie" onChange={(ev) => setRow(r.key, { cat: ev.target.value })}
                      style={{ ...sel, width: "auto", maxWidth: 130, flex: "none", padding: "8px 6px" }}>
                      {WORK_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                      <option value="">Sonstiges</option>
                    </select>
                  )}
                </div>
              );
            })}
          </div>
          {sameHidden > 0 && (
            <button onClick={() => setShowSame((v) => !v)} style={{ ...linkBtn, marginTop: 8, padding: 0 }}>
              {showSame ? "Vorhandene ausblenden" : `${sameHidden} bereits vorhandene anzeigen`}
            </button>
          )}

          {/* Gültigkeiten -> Fristen (nur PDF) */}
          {mode === "pdf" && checksVisible.length > 0 && (
            <div style={{ marginTop: 14, borderTop: `1px solid ${t.border}`, paddingTop: 10 }}>
              <button onClick={() => setShowChecks((v) => !v)} aria-expanded={showChecks}
                style={{ ...linkBtn, padding: 0, display: "flex", alignItems: "center", gap: 6, color: t.text, fontSize: 14, width: "100%", textAlign: "left" }}>
                <span aria-hidden>✈️</span>
                <span style={{ flex: 1 }}>Gültigkeiten → Fristen</span>
                <span style={{ color: t.muted, fontWeight: 650, fontSize: 12.5 }}>
                  {chosenChecks.length ? `${chosenChecks.length} ausgewählt` : `${checksVisible.length} im Plan`} {showChecks ? "▲" : "▼"}
                </span>
              </button>
              {showChecks && (
                <>
                  <div style={{ fontSize: 12.5, color: t.muted, lineHeight: 1.45, margin: "4px 0 8px" }}>
                    Ablaufdaten aus „Recurrent Training / Checks“. Was du hier einmal übernimmst, wird bei jedem
                    weiteren Import automatisch aktualisiert.
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {checksVisible.map((c) => {
                      const st = STATUS[c.status];
                      const expired = c.date < today;
                      return (
                        <label key={c.key} style={{
                          display: "flex", alignItems: "center", gap: 8, padding: "4px 8px 4px 4px", minHeight: 44, cursor: "pointer",
                          border: `1px solid ${c.selected ? t.accent : t.border}`, borderRadius: 10, background: t.surface, opacity: c.selected ? 1 : 0.75,
                        }}>
                          <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 40, flex: "none" }}>
                            <input type="checkbox" checked={c.selected} aria-label={`${c.name} als Frist übernehmen`}
                              onChange={(ev) => setCheck(c.key, { selected: ev.target.checked })} style={{ width: 20, height: 20 }} />
                          </span>
                          <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: "block", fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {c.name}{c.name !== c.code && <span style={{ color: t.muted, fontWeight: 600 }}> · {c.code}</span>}
                            </span>
                            <span style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 12, color: t.muted }}>
                              <span style={{ fontWeight: 700, color: expired ? "#E53935" : t.text }}>gültig bis {fmtDateDE(c.date)}</span>
                              <span style={{ color: "#fff", background: st.color, borderRadius: 6, padding: "0 6px", fontWeight: 800, fontSize: 11 }}>{st.label}</span>
                              {c.similar && <span>ersetzt Datum von „{c.target.title}“{c.target.date ? ` (${fmtDateDE(c.target.date)})` : ""}</span>}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
