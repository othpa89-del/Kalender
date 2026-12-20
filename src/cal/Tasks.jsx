// ===========================================================================
//  Tasks.jsx – Aufgaben / To-dos
//  Schnell eintippen; Details (wer, Priorität, fällig) klappen beim Tippen auf.
//  Liste nach Fälligkeit gruppiert. Wischen: → erledigt, ← löschen.
// ===========================================================================
import React, { useState } from "react";
import { uid, PRIORITIES, priorityById, todayISO, addDays, parseISODate, toISODate, WEEKDAYS, TASK_REPEATS, repeatLabel, toggleTaskState } from "./data.js";
import { Btn, Dot, useHighlight, Icon, Segmented, GroupLabel, SwipeRow, DTPill, UserAvatar, accentFill } from "./components.jsx";

const dm = (iso) => { const d = parseISODate(iso); return `${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}.${d.getMonth() + 1}.`; };

export function Tasks({ t, ctx, tasks, setTasks }) {
  const [f, setF] = useState(blankTask());
  const [editId, setEditId] = useState(null);
  const [filter, setFilter] = useState("open"); // open | done | all
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  React.useEffect(() => {
    if (ctx.highlightId && tasks.some((x) => x.id === ctx.highlightId)) setFilter("all");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.highlightId]);
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Eintrag nicht mehr vorhanden.", "warn"));

  const expanded = !!editId || !!f.title.trim();
  function reset() { setF(blankTask()); setEditId(null); }
  function save() {
    if (!f.title.trim()) { ctx.flash("Bitte einen Titel eingeben.", "error"); return; }
    // Wiederkehrend braucht ein Datum – ohne Angabe ab heute
    const g = { ...f, title: f.title.trim(), due: f.repeat && !f.due ? today : f.due };
    if (editId) setTasks(tasks.map((x) => (x.id === editId
      ? { ...x, ...g, repeatDay: g.due !== x.due || g.repeat !== x.repeat ? null : x.repeatDay || null } : x)));
    else setTasks([...tasks, { ...g, id: uid("task"), done: false, addedBy: ctx.activeUserId, createdAt: Date.now() }]);
    reset();
  }
  function edit(x) { setF({ title: x.title || "", description: x.description || "", assigneeId: x.assigneeId || "", due: x.due || "", priority: x.priority || "", repeat: x.repeat || "" }); setEditId(x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function toggle(id) {
    if (ctx.toggleTask) { ctx.toggleTask(id); return; }
    setTasks(tasks.map((x) => (x.id === id ? toggleTaskState(x, ctx.activeUserId) : x)));
  }
  function remove(id) {
    const x = tasks.find((y) => y.id === id);
    if (x && ctx.deleteWithUndo) ctx.deleteWithUndo("task", x);
    else setTasks(tasks.filter((y) => y.id !== id));
    if (editId === id) reset();
  }

  const today = todayISO();
  const tomorrow = toISODate(addDays(parseISODate(today), 1));
  const weekEnd = toISODate(addDays(parseISODate(today), 7));
  const visible = tasks.filter((x) => (filter === "all" ? true : filter === "done" ? x.done : !x.done));
  const byDue = (a, b) => ((a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : (a.createdAt || 0) - (b.createdAt || 0));
  const groups = [
    ["Überfällig", visible.filter((x) => !x.done && x.due && x.due < today)],
    ["Heute", visible.filter((x) => !x.done && x.due === today)],
    ["Morgen", visible.filter((x) => !x.done && x.due === tomorrow)],
    ["Diese Woche", visible.filter((x) => !x.done && x.due > tomorrow && x.due <= weekEnd)],
    ["Später", visible.filter((x) => !x.done && x.due > weekEnd)],
    ["Ohne Datum", visible.filter((x) => !x.done && !x.due)],
    ["Erledigt", visible.filter((x) => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))],
  ].map(([label, list]) => [label, label === "Erledigt" ? list : list.slice().sort(byDue)]).filter(([, l]) => l.length);

  const openCount = tasks.filter((x) => !x.done).length;
  const doneCount = tasks.length - openCount;
  const chipSel = { position: "relative", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, padding: "0 12px", borderRadius: 999, fontSize: 14, fontWeight: 600, color: t.text, background: t.surface2, border: `1px solid ${t.border}` };
  const who = ctx.userById(f.assigneeId);
  const prio = f.priority ? priorityById(f.priority) : null;
  const shortDate = (ms) => { const d = new Date(ms); return `${d.getDate()}.${d.getMonth() + 1}.`; };

  return (
    <div>
      {/* Eingabe */}
      <div className="card" style={{ borderRadius: 22, padding: 6, marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ paddingLeft: 10, color: t.faint }}><Icon name={editId ? "edit" : "plus"} size={20} /></span>
          <input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={editId ? "Titel" : "Neue Aufgabe …"} aria-label="Aufgabe"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }} enterKeyHint="done" style={{
              flex: 1, minWidth: 0, border: "none", background: "transparent", color: t.text, fontSize: 17, fontFamily: "inherit", outline: "none", padding: "11px 4px",
            }} />
          <button onClick={save} disabled={!f.title.trim()} aria-label={editId ? "Speichern" : "Hinzufügen"} className="press" style={{
            width: 44, height: 44, borderRadius: "50%", flex: "none", padding: 0, display: "grid", placeItems: "center", color: "#fff",
            cursor: f.title.trim() ? "pointer" : "default", opacity: f.title.trim() ? 1 : 0.4, ...accentFill,
          }}><Icon name="check" size={22} stroke={2.6} /></button>
        </div>
        {expanded && (
          <div className="fade-up" style={{ padding: "4px 10px 8px" }}>
            <textarea value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Beschreibung (optional)" aria-label="Beschreibung" rows={1}
              style={{ width: "100%", border: "none", borderTop: `1px solid ${t.borderSoft}`, background: "transparent", color: t.text, fontSize: 15.5, fontFamily: "inherit", outline: "none", padding: "10px 4px", resize: "vertical" }} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <label style={chipSel}>
                {who ? <UserAvatar user={who} size={20} title={who.name} /> : <Icon name="user" size={16} />}{who ? who.name : "Wer?"}
                <select value={f.assigneeId} onChange={(e) => set("assigneeId", e.target.value)} aria-label="Verantwortlich" style={{ position: "absolute", inset: 0, opacity: 0, fontSize: 16, width: "100%" }}>
                  <option value="">– niemand –</option>
                  {ctx.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </label>
              <label style={chipSel}>
                {prio ? <span>{prio.dot}</span> : <Icon name="flag" size={16} />}{prio ? prio.name : "Priorität"}
                <select value={f.priority} onChange={(e) => set("priority", e.target.value)} aria-label="Priorität" style={{ position: "absolute", inset: 0, opacity: 0, fontSize: 16, width: "100%" }}>
                  <option value="">– keine –</option>
                  {PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.dot} {p.name}</option>)}
                </select>
              </label>
              <label style={chipSel}>
                <Icon name="repeat" size={16} />{f.repeat ? repeatLabel(f.repeat) : "Wiederholen"}
                <select value={f.repeat} onChange={(e) => setF((p) => ({ ...p, repeat: e.target.value, due: e.target.value && !p.due ? today : p.due }))} aria-label="Wiederholen" style={{ position: "absolute", inset: 0, opacity: 0, fontSize: 16, width: "100%" }}>
                  {TASK_REPEATS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                </select>
              </label>
              {f.due ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <DTPill t={t} type="date" value={f.due} onChange={(v) => set("due", v)} label="Fällig am" />
                  <button onClick={() => set("due", "")} aria-label="Fälligkeit entfernen" style={{ width: 32, height: 32, border: "none", background: "none", color: t.faint, cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={15} /></button>
                </span>
              ) : (
                <>
                  <button onClick={() => set("due", today)} style={{ ...chipSel, cursor: "pointer", fontFamily: "inherit" }}>Heute</button>
                  <button onClick={() => set("due", tomorrow)} style={{ ...chipSel, cursor: "pointer", fontFamily: "inherit" }}>Morgen</button>
                  <label style={chipSel}><Icon name="calendar" size={16} />Datum
                    <input type="date" onChange={(e) => set("due", e.target.value)} aria-label="Fällig am" style={{ position: "absolute", inset: 0, opacity: 0, fontSize: 16, width: "100%" }} />
                  </label>
                </>
              )}
              <span style={{ flex: 1 }} />
              <Btn t={t} kind="ghost" onClick={reset} style={{ minHeight: 36, padding: "0 12px", fontSize: 14 }}>Abbrechen</Btn>
            </div>
          </div>
        )}
      </div>

      <Segmented t={t} small value={filter} onChange={setFilter} style={{ maxWidth: 360, marginBottom: 4 }} options={[
        { id: "open", label: `Offen ${openCount || ""}` }, { id: "done", label: `Erledigt ${doneCount || ""}` }, { id: "all", label: "Alle" },
      ]} />

      {groups.length === 0 ? (
        <div className="card" style={{ textAlign: "center", color: t.muted, padding: "28px 16px", fontSize: 15, borderRadius: 22, marginTop: 14 }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>✅</div>
          {tasks.length === 0 ? "Noch keine Aufgaben. Oben eintippen." : filter === "open" ? "Alles erledigt – nichts offen." : filter === "done" ? "Noch nichts erledigt." : "Keine Aufgaben."}
        </div>
      ) : groups.map(([label, list]) => (
        <React.Fragment key={label}>
          <GroupLabel t={t} right={<span style={{ color: label === "Überfällig" ? t.danger : t.faint }}>{list.length}</span>}>
            <span style={{ color: label === "Überfällig" ? t.danger : undefined }}>{label}</span>
          </GroupLabel>
          <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
            {list.map((x, i) => {
              const p = x.priority ? priorityById(x.priority) : null;
              const assignee = ctx.userById(x.assigneeId);
              const overdue = x.due && !x.done && x.due < today;
              return (
                <SwipeRow key={x.id} t={t} onRight={() => toggle(x.id)} onLeft={() => remove(x.id)} rightLabel={x.done ? "Offen" : "Erledigt"} leftLabel="Löschen"
                  rightIcon={x.done ? "refresh" : x.repeat ? "repeat" : "check"} style={{ borderTop: i ? `1px solid ${t.borderSoft}` : "none" }}>
                  <div id={"hl-" + x.id} style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 12px 0 2px", minHeight: 56 }}>
                    <button onClick={() => toggle(x.id)} aria-label={`„${x.title}" ${x.done ? "wieder öffnen" : "erledigt"}`} style={{ width: 46, height: 50, border: "none", background: "none", cursor: "pointer", display: "grid", placeItems: "center", flex: "none", padding: 0 }}>
                      <span style={{ width: 25, height: 25, borderRadius: "50%", display: "grid", placeItems: "center", color: "#fff", border: x.done ? "none" : `2px solid ${overdue ? t.danger : p ? p.color : t.faint}`, background: x.done ? "#34C759" : "transparent" }}>
                        {x.done && <Icon name="check" size={15} stroke={3} />}
                      </span>
                    </button>
                    <button onClick={() => edit(x)} style={{ flex: 1, minWidth: 0, background: "none", border: "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: t.text, padding: "10px 0" }}>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 550, textDecoration: x.done ? "line-through" : "none", opacity: x.done ? 0.55 : 1, overflowWrap: "anywhere" }}>{x.title}</span>
                      {x.description && <span style={{ display: "block", fontSize: 13.5, color: t.muted, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.description}</span>}
                      {(x.due || p || x.repeat) && (
                        <span style={{ display: "flex", flexWrap: "wrap", columnGap: 10, rowGap: 2, marginTop: 3, fontSize: 12.5, color: overdue ? t.danger : t.muted, fontWeight: overdue ? 700 : 500 }}>
                          {x.due && <span>{x.due === today ? "Heute" : x.due === tomorrow ? "Morgen" : dm(x.due)}</span>}
                          {x.repeat && !x.done && (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 3, color: t.accentText, fontWeight: 600 }}>
                              <Icon name="repeat" size={12} stroke={2.4} />{repeatLabel(x.repeat)}
                            </span>
                          )}
                          {p && <span style={{ color: t.muted, fontWeight: 500 }}>{p.dot} {p.name}</span>}
                          {x.repeat && x.lastDoneAt && (
                            <span style={{ color: t.faint, fontWeight: 500 }}>zuletzt {shortDate(x.lastDoneAt)}{ctx.userById(x.lastDoneBy) ? ` · ${ctx.userById(x.lastDoneBy).name}` : ""}</span>
                          )}
                        </span>
                      )}
                    </button>
                    {assignee && <UserAvatar user={assignee} size={24} title={`Verantwortlich: ${assignee.name}`} />}
                    {!assignee && ctx.userById(x.addedBy) && <span title={`Eingetragen von ${ctx.userById(x.addedBy).name}`}><Dot color={ctx.userById(x.addedBy).color} size={9} /></span>}
                  </div>
                </SwipeRow>
              );
            })}
          </div>
        </React.Fragment>
      ))}
      {groups.length > 0 && <div style={{ fontSize: 12.5, color: t.faint, textAlign: "center", marginTop: 10 }}>Wischen: → erledigt · ← löschen · Antippen: bearbeiten<br />Wiederkehrende Aufgaben rücken beim Erledigen zum nächsten Termin weiter.</div>}
    </div>
  );
}

function blankTask() {
  return { title: "", description: "", assigneeId: "", due: "", priority: "", repeat: "" };
}
