// ===========================================================================
//  EventEditor.jsx – Termin erstellen / bearbeiten / ansehen (Glass-Sheet)
//  Oben: Titel (versteht „Zahnarzt Di 9:30"), darunter gruppierte Zeilen wie
//  in den iOS-Einstellungen. Selten Gebrauchtes steckt in „Weitere Details".
// ===========================================================================
import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  PRIORITIES, RECUR_FREQS, REMINDER_OPTIONS, WEEKDAYS,
  findConflicts, googleMapsLink, appleMapsLink, googleCalendarLink, uid, parseQuickEvent, todayISO, parseISODate,
} from "./data.js";
import { Modal, Btn, Group, Row, SelectRow, DTPill, Toggle, Icon, Pill, GroupLabel } from "./components.jsx";
// iPhone/iPad: Titel nicht automatisch fokussieren – die Tastatur würde das
// Sheet verdecken und iOS verschiebt dabei die Tippflächen (Presets).
const COARSE = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

const MAX_FILE = 800 * 1024; // 800 KB pro Anhang (Cloud-Sync)

// Datum + Uhrzeit <-> Zeitpunkt (lokale Zeit), für Dauer-Berechnungen.
const toMs = (date, time) => new Date(`${date}T${time || "00:00"}:00`).getTime();
const p2 = (n) => String(n).padStart(2, "0");
function fromMs(ms) {
  const d = new Date(ms);
  return { date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, time: `${p2(d.getHours())}:${p2(d.getMinutes())}` };
}
const DEFAULT_DURATION = 60 * 60000; // 1 Stunde
function durationOf(p) {
  if (!p.date || !p.start || !p.end) return DEFAULT_DURATION;
  const d = toMs(p.endDate || p.date, p.end) - toMs(p.date, p.start);
  return d > 0 ? d : DEFAULT_DURATION;
}
function shortDate(iso) {
  const d = parseISODate(iso);
  return `${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}.${d.getMonth() + 1}.`;
}

export function EventEditor({ t, ctx, draft, onSave, onDelete, onClose, canEdit, isNew }) {
  const [f, setF] = useState(draft);
  const [confirmConflict, setConfirmConflict] = useState(false);
  const hasDetails = !!(draft.description || draft.location || draft.address || draft.notes || (draft.attachments || []).length || draft.locked || draft.typeId || draft.priority);
  const [more, setMore] = useState(hasDetails);
  const conflictRef = useRef(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const setRec = (k, v) => setF((p) => ({ ...p, recurrence: { ...(p.recurrence || {}), [k]: v } }));

  const byName = (a, b) => (a.name || "").localeCompare(b.name || "", "de");
  const activeTypes = ctx.types.filter((x) => x.active || x.id === f.typeId).slice().sort(byName);
  const activeAreas = ctx.areas.filter((x) => x.active || x.id === f.areaId).slice().sort(byName);

  const conflicts = useMemo(() => {
    if (!f.date || !f.start || !f.end) return [];
    return findConflicts(f, ctx.events);
  }, [f.date, f.endDate, f.start, f.end, f.allDay, f.id, ctx.events]);
  // Bestätigte Überschneidung gilt nur für GENAU diese Zeit.
  useEffect(() => { setConfirmConflict(false); }, [f.date, f.endDate, f.start, f.end, f.allDay]);

  const rec = f.recurrence || { freq: "none" };
  const readOnly = !canEdit;

  // „Termin in einem Satz": erkannte Angaben als Vorschlag anbieten
  const parsed = useMemo(() => (isNew && !readOnly ? parseQuickEvent(f.title, todayISO()) : null), [f.title, isNew, readOnly]);
  function applyParsed() {
    if (!parsed) return;
    setF((p) => {
      const n = { ...p, title: parsed.title || p.title };
      if (parsed.date) { n.date = parsed.date; n.endDate = parsed.date; }
      if (parsed.start) {
        n.allDay = false; n.start = parsed.start; n.end = parsed.end;
        // „22:30–1:10" geht über Mitternacht -> Ende am Folgetag
        n.endDate = parsed.end <= parsed.start ? fromMs(toMs(n.date, "12:00") + 86400000).date : n.date;
      }
      return n;
    });
  }

  // Beginn ändern: das Ende wandert mit, die Dauer bleibt gleich.
  function setStartDate(v) {
    if (!v) return;
    setF((p) => {
      if (p.allDay) {
        const days = Math.max(0, Math.round((toMs(p.endDate || p.date) - toMs(p.date)) / 86400000));
        return { ...p, date: v, endDate: fromMs(toMs(v) + days * 86400000).date };
      }
      const end = fromMs(toMs(v, p.start) + durationOf(p));
      return { ...p, date: v, endDate: end.date, end: end.time };
    });
  }
  function setStartTime(v) {
    if (!v) { set("start", v); return; }
    setF((p) => {
      const end = fromMs(toMs(p.date, v) + durationOf(p));
      return { ...p, start: v, endDate: end.date, end: end.time };
    });
  }
  function setEndDate(v) { setF((p) => ({ ...p, endDate: (v && v < p.date) ? p.date : v })); }
  function toggleAllDay(on) {
    setF((p) => (on
      ? { ...p, allDay: true, start: "00:00", end: "23:59" }
      : { ...p, allDay: false,
          start: (!p.start || p.start === "00:00") ? "09:00" : p.start,
          end: (!p.end || p.end === "23:59") ? "10:00" : p.end }));
  }
  const endBeforeStart = !f.allDay && !!(f.date && f.start && f.end)
    && toMs(f.endDate || f.date, f.end) <= toMs(f.date, f.start);

  function validate() {
    if (!f.title.trim()) return "Bitte einen Titel eingeben.";
    if (!f.date) return "Bitte ein Beginn-Datum wählen.";
    const ed = f.endDate || f.date;
    if (ed < f.date) return "Das Ende-Datum darf nicht vor dem Beginn liegen.";
    if (!f.allDay) {
      if (!f.start || !f.end) return "Bitte Start- und Endzeit angeben.";
      if (endBeforeStart) return "Das Ende muss nach dem Beginn liegen.";
    }
    if (!f.creatorId) return "Bitte einen Ersteller wählen.";
    if (!f.areaId) return "Bitte einen Bereich wählen.";
    return null;
  }
  function trySave() {
    const err = validate();
    if (err) { ctx.flash(err, "error"); return; }
    if (conflicts.length > 0 && !confirmConflict) {
      setConfirmConflict(true);
      ctx.flash("Überschneidung – zum Speichern nochmals ✓ tippen.", "warn");
      if (conflictRef.current) conflictRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    onSave(f);
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []);
    const next = [...(f.attachments || [])];
    for (const file of files) {
      if (file.size > MAX_FILE) { ctx.flash(`„${file.name}" ist größer als 800 KB und wurde übersprungen.`, "warn"); continue; }
      const dataUrl = await new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = () => res(null);
        r.onabort = () => res(null);
        try { r.readAsDataURL(file); } catch { res(null); }
      });
      if (!dataUrl) { ctx.flash(`„${file.name}" konnte nicht gelesen werden.`, "warn"); continue; }
      next.push({ id: uid("att"), kind: "file", name: file.name, mime: file.type, dataUrl });
    }
    set("attachments", next);
  }
  function addLinkAttachment() {
    const url = (f.link || "").trim();
    if (!url) return;
    setF((p) => ({ ...p, attachments: [...(p.attachments || []), { id: uid("att"), kind: "link", name: url, url }], link: "" }));
  }
  function removeAtt(id) { set("attachments", (f.attachments || []).filter((a) => a.id !== id)); }

  const rowInput = {
    flex: 1, minWidth: 0, border: "none", background: "transparent", color: t.text, fontSize: 16, fontFamily: "inherit",
    outline: "none", padding: "14px 0", textAlign: "right",
  };
  const area = ctx.areaById(f.areaId);
  const multiDay = (f.endDate || f.date) > f.date;

  return (
    <Modal t={t} wide title={isNew ? "Neuer Termin" : readOnly ? "Termin (gesperrt)" : "Termin"} onClose={onClose}
      hasChanges={() => JSON.stringify(f) !== JSON.stringify(draft)}
      onConfirm={canEdit ? trySave : undefined} confirmLabel={confirmConflict ? "Trotzdem speichern" : "Speichern"} confirmDisabled={endBeforeStart}>

      {readOnly && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", background: "rgba(255,159,10,.14)", border: "1px solid rgba(255,159,10,.5)", padding: "10px 12px", borderRadius: 16, fontSize: 14, marginBottom: 12 }}>
          <Icon name="lock" size={18} /> Gesperrt – nur der Ersteller oder ein Administrator kann ihn ändern.
        </div>
      )}

      <fieldset disabled={readOnly} style={{ border: "none", padding: 0, margin: 0, minWidth: 0 }}>
        {/* Titel */}
        <div className="card" style={{ borderRadius: 22, padding: "4px 16px", marginBottom: parsed ? 8 : 12, display: "flex", alignItems: "center", gap: 10 }}>
          {f.icon && <span style={{ fontSize: 24 }} aria-hidden>{f.icon}</span>}
          <input value={f.title} onChange={(e) => set("title", e.target.value)} autoFocus={isNew && !COARSE}
            onKeyDown={(e) => { if (e.key === "Enter" && parsed) { e.preventDefault(); applyParsed(); } }}
            placeholder={isNew ? "z. B. Zahnarzt Di 9:30" : "Titel"} aria-label="Titel" enterKeyHint="done" style={{
              flex: 1, minWidth: 0, border: "none", background: "transparent", color: t.text, outline: "none",
              fontSize: 22, fontWeight: 700, letterSpacing: "-.01em", padding: "12px 0", fontFamily: "inherit",
            }} />
          {f.icon && !readOnly && <button type="button" onClick={() => set("icon", "")} aria-label="Symbol entfernen" style={{ background: "none", border: "none", color: t.faint, cursor: "pointer", padding: 8 }}><Icon name="x" size={16} /></button>}
        </div>
        {parsed && (
          <button type="button" onClick={applyParsed} className="press fade-up" style={{
            display: "flex", alignItems: "center", gap: 8, width: "100%", marginBottom: 12, padding: "10px 14px", borderRadius: 16,
            border: `1px solid ${t.accent}`, background: `rgba(61,107,255,${t.mode === "dark" ? 0.16 : 0.08})`, color: t.text,
            cursor: "pointer", fontFamily: "inherit", fontSize: 15, textAlign: "left",
          }}>
            <Icon name="sparkles" size={18} style={{ color: t.accentText }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{parsed.date ? shortDate(parsed.date) : shortDate(f.date)}{parsed.start ? ` · ${parsed.start}–${parsed.end}` : ""}</b>
              <span style={{ color: t.muted }}> · „{parsed.title || f.title}"</span>
            </span>
            <span style={{ color: t.accentText, fontWeight: 700, flex: "none" }}>Übernehmen</span>
          </button>
        )}

        {/* Vorlagen (nur neuer Termin) */}
        {isNew && (
          <div className="hscroll" style={{ display: "flex", gap: 8, margin: "0 -16px 14px", padding: "2px 16px 4px" }}>
            {ctx.quickTemplates.map((q) => {
              const icon = q.icon || ctx.typeById(q.typeId)?.icon || "📌";
              const on = f.title === q.label;
              return (
                <Pill key={q.id} t={t} active={on} onClick={() => setF((p) => ({ ...p, title: q.label, icon: q.icon || p.icon }))} style={{ minHeight: 36, fontSize: 14 }}>
                  <span aria-hidden>{icon}</span>{q.label}
                </Pill>
              );
            })}
          </div>
        )}

        {/* Zeit */}
        <Group t={t}>
          <Row t={t} label="Ganztägig"><Toggle t={t} checked={!!f.allDay} onChange={toggleAllDay} label="Ganztägig" disabled={readOnly} /></Row>
          <Row t={t} label="Beginn">
            <span style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", padding: "6px 0" }}>
              <DTPill t={t} type="date" value={f.date} onChange={setStartDate} label="Beginn – Datum" />
              {!f.allDay && <DTPill t={t} type="time" value={f.start} onChange={setStartTime} label="Beginn – Uhrzeit" />}
            </span>
          </Row>
          <Row t={t} label="Ende" last>
            <span style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end", padding: "6px 0" }}>
              <DTPill t={t} type="date" value={f.endDate || f.date} min={f.date} onChange={setEndDate} label="Ende – Datum" />
              {!f.allDay && <DTPill t={t} type="time" value={f.end} onChange={(v) => set("end", v)} invalid={endBeforeStart} label="Ende – Uhrzeit" />}
            </span>
          </Row>
        </Group>
        {endBeforeStart && (
          <div role="alert" style={{ margin: "-4px 6px 12px", fontSize: 14, fontWeight: 650, color: t.danger }}>
            Das Ende liegt vor dem Beginn – bitte anpassen.
          </div>
        )}
        {!f.allDay && multiDay && !endBeforeStart && (
          <div style={{ margin: "-4px 6px 12px", fontSize: 13, color: t.muted }}>Mehrtägiger Termin ({shortDate(f.date)} – {shortDate(f.endDate)}).</div>
        )}
        {conflicts.length > 0 && (
          <div ref={conflictRef} style={{ background: `rgba(229,72,77,${t.mode === "dark" ? 0.16 : 0.08})`, border: `1px solid ${t.danger}`, borderRadius: 18, padding: "10px 14px", marginBottom: 12 }}>
            <div style={{ fontWeight: 700, color: t.danger, fontSize: 14.5, marginBottom: 4 }}>⚠️ Überschneidung mit</div>
            {conflicts.slice(0, 4).map((c) => (
              <div key={c.id} style={{ fontSize: 14, color: t.text }}>{c.start}–{c.end} · {c.title}</div>
            ))}
            {confirmConflict && <div style={{ fontSize: 13, color: t.muted, marginTop: 6 }}>Trotzdem speichern? Nochmals ✓ tippen.</div>}
          </div>
        )}

        {/* Einordnung */}
        <Group t={t}>
          <SelectRow t={t} label="Bereich" value={f.areaId} onChange={(v) => set("areaId", v)} disabled={readOnly}
            display={area ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: area.color }} />{area.name}</span> : "– bitte wählen –"}
            options={[["", "– bitte wählen –"], ...activeAreas.map((a) => [a.id, a.name])]} />
          <SelectRow t={t} label="Erinnerung" value={f.reminder || "none"} onChange={(v) => set("reminder", v)} disabled={readOnly}
            options={REMINDER_OPTIONS.map((r) => [r.id, r.name])} />
          <SelectRow t={t} label="Wiederholen" value={rec.freq || "none"} onChange={(v) => setRec("freq", v)} disabled={readOnly} last={!rec.freq || rec.freq === "none"}
            options={RECUR_FREQS.map((r) => [r.id, r.name])} />
          {rec.freq && rec.freq !== "none" && (
            <>
              <Row t={t} label={rec.freq === "custom" ? "Alle" : "Intervall"}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                  <button type="button" onClick={() => setRec("interval", Math.max(1, (Number(rec.interval) || 1) - 1))} aria-label="Weniger" style={stepBtn(t)}><Icon name="minus" size={16} /></button>
                  <span style={{ minWidth: 24, textAlign: "center", fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>{rec.interval || 1}</span>
                  <button type="button" onClick={() => setRec("interval", (Number(rec.interval) || 1) + 1)} aria-label="Mehr" style={stepBtn(t)}><Icon name="plus" size={16} /></button>
                </span>
              </Row>
              {rec.freq === "custom" && (
                <SelectRow t={t} label="Einheit" value={rec.unit || "day"} onChange={(v) => setRec("unit", v)} disabled={readOnly}
                  options={[["day", "Tage"], ["week", "Wochen"], ["month", "Monate"], ["year", "Jahre"]]} />
              )}
              {(rec.freq === "weekly" || (rec.freq === "custom" && rec.unit === "week")) && (
                <Row t={t} label="Tage">
                  <span style={{ display: "flex", gap: 4, flexWrap: "wrap", justifyContent: "flex-end", padding: "6px 0" }}>
                    {WEEKDAYS.map((w, i) => {
                      const on = (rec.weekdays || []).includes(i);
                      return (
                        <button key={w} type="button" aria-pressed={on} onClick={() => {
                          const wd = new Set(rec.weekdays || []);
                          on ? wd.delete(i) : wd.add(i);
                          setRec("weekdays", Array.from(wd));
                        }} style={{
                          width: 34, height: 34, borderRadius: "50%", border: `1px solid ${on ? t.accent : t.border}`,
                          background: on ? t.accent : "transparent", color: on ? "#fff" : t.text, fontSize: 12.5,
                          fontWeight: 700, cursor: "pointer", fontFamily: "inherit", padding: 0,
                        }}>{w}</button>
                      );
                    })}
                  </span>
                </Row>
              )}
              <Row t={t} label="Endet" last>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  {rec.until && <button type="button" onClick={() => setRec("until", "")} aria-label="Ende der Wiederholung entfernen" style={{ ...stepBtn(t), width: 30, height: 30 }}><Icon name="x" size={14} /></button>}
                  {rec.until ? <DTPill t={t} type="date" value={rec.until} min={f.date} onChange={(v) => setRec("until", v)} label="Wiederholung bis" />
                    : <span style={{ position: "relative", color: t.muted }}>Nie <Icon name="chevronDown" size={15} style={{ display: "inline", verticalAlign: "-2px", opacity: 0.7 }} />
                        <input type="date" min={f.date} aria-label="Wiederholung bis" onChange={(e) => setRec("until", e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", fontSize: 16 }} />
                      </span>}
                </span>
              </Row>
            </>
          )}
        </Group>

        {/* Personen */}
        <GroupLabel t={t}>Wer ist dabei?</GroupLabel>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {ctx.users.map((u) => {
            const on = (f.participants || []).includes(u.id);
            return (
              <button key={u.id} type="button" aria-pressed={on} onClick={() => {
                const s = new Set(f.participants || []);
                s.has(u.id) ? s.delete(u.id) : s.add(u.id);
                set("participants", Array.from(s));
              }} className={on ? "press" : "glass-flat press"} style={{
                display: "flex", alignItems: "center", gap: 8, padding: "0 14px 0 6px", minHeight: 40, borderRadius: 999,
                cursor: "pointer", fontFamily: "inherit", fontSize: 15, fontWeight: 650, color: on ? "#fff" : t.text,
                ...(on ? { background: u.color, border: `1px solid ${u.color}`, boxShadow: "inset 0 1px 0 rgba(255,255,255,.35)" } : {}),
              }}>
                <span style={{ width: 28, height: 28, borderRadius: "50%", background: on ? "rgba(255,255,255,.25)" : u.color, color: "#fff", display: "grid", placeItems: "center", fontSize: 13, fontWeight: 750 }}>
                  {on ? <Icon name="check" size={16} stroke={3} /> : (u.avatar || u.name.slice(0, 1))}
                </span>
                {u.name}
              </button>
            );
          })}
          {ctx.users.length > 1 && (() => {
            const all = ctx.users.every((u) => (f.participants || []).includes(u.id));
            return <Pill t={t} onClick={() => set("participants", all ? [] : ctx.users.map((u) => u.id))} style={{ minHeight: 40, fontSize: 14 }}>{all ? "Keiner" : "Alle"}</Pill>;
          })()}
        </div>
        <Group t={t}>
          <SelectRow t={t} label="Erstellt von" value={f.creatorId} onChange={(v) => set("creatorId", v)} disabled={readOnly} last
            options={[["", "– bitte wählen –"], ...ctx.users.map((u) => [u.id, u.name])]} />
        </Group>

        {/* Weitere Details */}
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} style={{
          display: "flex", alignItems: "center", gap: 8, width: "100%", background: "none", border: "none", cursor: "pointer",
          color: t.accentText, fontSize: 15.5, fontWeight: 650, fontFamily: "inherit", padding: "10px 6px", marginBottom: 4,
        }}>
          <Icon name="chevronDown" size={18} style={{ transform: more ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
          <span style={{ whiteSpace: "nowrap", flex: "none" }}>{more ? "Weniger" : "Weitere Details"}</span>
          {!more && <span style={{ color: t.faint, fontWeight: 500, fontSize: 13.5, minWidth: 0, flex: 1, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Ort, Notizen, Anhänge, Terminart …</span>}
        </button>
        {more && (
          <div className="fade-up">
            <Group t={t}>
              <Row t={t} label="Ort"><input style={rowInput} value={f.location || ""} onChange={(e) => set("location", e.target.value)} placeholder="z. B. Büro, Terminal 3" aria-label="Ort" /></Row>
              <Row t={t} label="Adresse" last={!f.address}><input style={rowInput} value={f.address || ""} onChange={(e) => set("address", e.target.value)} placeholder="Straße, PLZ Ort" aria-label="Adresse" /></Row>
              {f.address && (
                <Row t={t} last>
                  <span style={{ display: "flex", gap: 8, padding: "8px 0", flexWrap: "wrap" }}>
                    <a href={appleMapsLink(f.address)} target="_blank" rel="noreferrer" style={linkPill(t)}><Icon name="nav" size={15} />Apple Karten</a>
                    <a href={googleMapsLink(f.address)} target="_blank" rel="noreferrer" style={linkPill(t)}><Icon name="pin" size={15} />Google Maps</a>
                  </span>
                </Row>
              )}
            </Group>
            <Group t={t}>
              <SelectRow t={t} label="Terminart" value={f.typeId || ""} onChange={(v) => set("typeId", v)} disabled={readOnly}
                options={[["", "– keine –"], ...activeTypes.map((x) => [x.id, `${x.icon} ${x.name}`])]} />
              <SelectRow t={t} label="Priorität" value={f.priority || ""} onChange={(v) => set("priority", v)} disabled={readOnly}
                options={[["", "– keine –"], ...PRIORITIES.map((p) => [p.id, `${p.dot} ${p.name}`])]} />
              <Row t={t} label="Gesperrt" last>
                <Toggle t={t} checked={!!f.locked} onChange={(v) => set("locked", v)} label="Gesperrt – nur Ersteller oder Administrator dürfen ändern" disabled={readOnly} />
              </Row>
            </Group>
            <Group t={t} style={{ padding: "4px 14px" }}>
              <textarea value={f.description || ""} onChange={(e) => set("description", e.target.value)} placeholder="Beschreibung" aria-label="Beschreibung" rows={2} style={areaStyle(t)} />
              <div style={{ borderTop: `1px solid ${t.borderSoft}` }} />
              <textarea value={f.notes || ""} onChange={(e) => set("notes", e.target.value)} placeholder="Notizen" aria-label="Notizen" rows={2} style={areaStyle(t)} />
            </Group>
            <GroupLabel t={t}>Anhänge & Links</GroupLabel>
            <Group t={t}>
              {(f.attachments || []).map((a) => (
                <Row key={a.id} t={t}>
                  <Icon name={a.kind === "link" ? "nav" : "clip"} size={16} style={{ color: t.muted }} />
                  <a href={a.kind === "link" ? a.url : a.dataUrl} target="_blank" rel="noreferrer" download={a.kind === "file" ? a.name : undefined}
                    style={{ flex: 1, minWidth: 0, fontSize: 15, color: t.accentText, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", padding: "14px 0" }}>{a.name}</a>
                  {!readOnly && <button type="button" onClick={() => removeAtt(a.id)} aria-label={`Anhang „${a.name}" entfernen`} style={{ background: "none", border: "none", color: t.faint, cursor: "pointer", width: 40, height: 40, display: "grid", placeItems: "center" }}><Icon name="x" size={17} /></button>}
                </Row>
              ))}
              <Row t={t}>
                <input style={{ ...rowInput, textAlign: "left" }} value={f.link || ""} onChange={(e) => set("link", e.target.value)}
                  placeholder="https://… Link einfügen" aria-label="Web-Link" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLinkAttachment())} />
                {f.link && <button type="button" onClick={addLinkAttachment} style={{ background: "none", border: "none", color: t.accentText, fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit", padding: "10px 0 10px 8px" }}>Hinzufügen</button>}
              </Row>
              <Row t={t} last>
                <label style={{ display: "flex", alignItems: "center", gap: 8, color: t.accentText, fontWeight: 600, cursor: "pointer", padding: "14px 0", flex: 1 }}>
                  <Icon name="clip" size={17} />Datei anhängen <span style={{ color: t.faint, fontWeight: 500, fontSize: 13 }}>(max. 800 KB)</span>
                  <input type="file" multiple style={{ display: "none" }} onChange={(e) => addFiles(e.target.files)} />
                </label>
              </Row>
            </Group>
            {!isNew && (
              <a href={googleCalendarLink(f)} target="_blank" rel="noreferrer" style={{ ...linkPill(t), marginBottom: 12 }}><Icon name="calendar" size={15} />Zu Google Kalender hinzufügen</a>
            )}
          </div>
        )}
      </fieldset>

      {!isNew && canEdit && (
        <Btn t={t} kind="ghost" onClick={() => onDelete(f)} style={{ width: "100%", color: t.danger, marginTop: 8 }}>
          <Icon name="trash" size={17} />Termin löschen
        </Btn>
      )}
    </Modal>
  );
}

function stepBtn(t) {
  return {
    width: 34, height: 34, borderRadius: "50%", border: `1px solid ${t.border}`, background: t.surface2, color: t.text,
    cursor: "pointer", display: "grid", placeItems: "center", padding: 0,
  };
}
function linkPill(t) {
  return {
    display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none", background: t.surface2, color: t.text,
    border: `1px solid ${t.border}`, borderRadius: 999, padding: "8px 13px", fontSize: 14, fontWeight: 600,
  };
}
function areaStyle(t) {
  return {
    width: "100%", border: "none", background: "transparent", color: t.text, fontSize: 16, fontFamily: "inherit",
    outline: "none", padding: "12px 0", resize: "vertical", minHeight: 48, display: "block",
  };
}
