// ===========================================================================
//  Deadlines.jsx – Fristen: Pass, Pickerl, Versicherung, Medical, Verträge …
//  Ablaufdatum + Vorlauf -> rechtzeitig sichtbar (Heute-Seite, Liste).
//  „Erneuert" schreibt das nächste Ablaufdatum aus der Gültigkeitsdauer vor.
// ===========================================================================
import React, { useState } from "react";
import {
  uid, todayISO, DEADLINE_CATS, deadlineCat, DEADLINE_LEADS, DEADLINE_CYCLES, DEADLINE_TEMPLATES,
  deadlineStatus, relDays, fmtDateDE, addPeriod,
} from "./data.js";
import { Modal, Group, Row, SelectRow, DTPill, Pill, Icon, GroupLabel, SwipeRow, UserAvatar, Btn, useHighlight, hexA } from "./components.jsx";

// Farbe/Text je Status
export function deadlineTone(st, t) {
  if (st.level === "expired") return { color: t.danger, label: "abgelaufen" };
  if (st.level === "soon") return { color: "#E8730C", label: "bald fällig" };
  if (st.level === "lead") return { color: "#C99A06", label: "kümmern" };
  return { color: t.muted, label: "gültig" };
}
export function deadlineWhen(x, st) {
  if (!x.date) return "";
  if (st.level === "expired") return `abgelaufen ${relDays(st.days).replace("vor ", "seit ")}`;
  return `läuft ab ${relDays(st.days)}`;
}

function blank(ctx, tpl) {
  return {
    id: null, title: tpl ? tpl.title : "", cat: tpl ? tpl.cat : "other", date: "", owner: "",
    lead: tpl ? tpl.lead : "3m", cycle: tpl ? tpl.cycle : "", note: "",
  };
}

export function Deadlines({ t, ctx, items, setItems }) {
  const [edit, setEdit] = useState(null); // { draft, isNew }
  const today = todayISO();
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Eintrag nicht mehr vorhanden.", "warn"));

  const rows = items.map((x) => ({ x, st: deadlineStatus(x, today) }))
    .sort((a, b) => ((a.x.date || "9999") < (b.x.date || "9999") ? -1 : 1));
  const groups = [
    ["Abgelaufen", rows.filter((r) => r.st.level === "expired")],
    ["Jetzt kümmern", rows.filter((r) => r.st.level === "soon" || r.st.level === "lead")],
    ["Gültig", rows.filter((r) => r.st.level === "ok")],
  ].filter(([, l]) => l.length);

  function save(d) {
    const clean = { ...d, title: d.title.trim() };
    if (d.id == null) setItems([...items, { ...clean, id: uid("dl"), addedBy: ctx.activeUserId, createdAt: Date.now() }]);
    else setItems(items.map((x) => (x.id === d.id ? { ...x, ...clean, updatedAt: Date.now() } : x)));
    ctx.flash(d.id == null ? "Frist gespeichert." : "Frist aktualisiert.");
    setEdit(null);
  }
  function remove(x) {
    if (ctx.deleteWithUndo) ctx.deleteWithUndo("deadline", x);
    else setItems(items.filter((y) => y.id !== x.id));
    setEdit(null);
  }

  return (
    <div>
      {/* Neu: Vorlagen */}
      <div className="hscroll" style={{ display: "flex", gap: 8, margin: "0 -16px 4px", padding: "2px 16px 6px" }}>
        <Pill t={t} accent onClick={() => setEdit({ draft: blank(ctx), isNew: true })}><Icon name="plus" size={17} stroke={2.4} />Neue Frist</Pill>
        {DEADLINE_TEMPLATES.map((tp) => (
          <Pill key={tp.title} t={t} onClick={() => setEdit({ draft: blank(ctx, tp), isNew: true })}>
            <span aria-hidden>{deadlineCat(tp.cat).icon}</span>{tp.title}
          </Pill>
        ))}
      </div>

      {groups.length === 0 ? (
        <div className="card" style={{ textAlign: "center", color: t.muted, padding: "28px 16px", fontSize: 15, borderRadius: 22, marginTop: 10 }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>🗂️</div>
          Noch keine Fristen. Pass, Pickerl, Versicherung, Medical …<br />oben eine Vorlage antippen.
        </div>
      ) : groups.map(([label, list]) => (
        <React.Fragment key={label}>
          <GroupLabel t={t} right={<span style={{ color: t.faint }}>{list.length}</span>}>
            <span style={{ color: label === "Abgelaufen" ? t.danger : undefined }}>{label}</span>
          </GroupLabel>
          <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
            {list.map(({ x, st }, i) => {
              const cat = deadlineCat(x.cat), tone = deadlineTone(st, t), owner = ctx.userById(x.owner);
              return (
                <SwipeRow key={x.id} t={t} onLeft={() => remove(x)} leftLabel="Löschen" style={{ borderTop: i ? `1px solid ${t.borderSoft}` : "none" }}>
                  <button id={"hl-" + x.id} onClick={() => setEdit({ draft: { ...x }, isNew: false })} style={{
                    display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 62, padding: "8px 14px", background: "none", border: "none",
                    textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: t.text,
                  }}>
                    <span aria-hidden style={{
                      width: 38, height: 38, borderRadius: 12, flex: "none", display: "grid", placeItems: "center", fontSize: 20,
                      background: st.level === "ok" ? t.surface2 : hexA(tone.color, 0.14), boxShadow: st.level === "ok" ? "none" : `inset 0 0 0 1.5px ${hexA(tone.color, 0.5)}`,
                    }}>{cat.icon}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.title || "(ohne Titel)"}</span>
                      <span style={{ display: "block", fontSize: 13, marginTop: 1, color: st.level === "ok" ? t.muted : tone.color, fontWeight: st.level === "ok" ? 500 : 650 }}>
                        {x.date ? `${fmtDateDE(x.date)} · ${deadlineWhen(x, st)}` : "kein Datum"}
                      </span>
                      {x.note && <span style={{ display: "block", fontSize: 12.5, color: t.faint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 1 }}>{x.note}</span>}
                    </span>
                    {owner && <UserAvatar user={owner} size={24} title={`Gehört zu ${owner.name}`} />}
                    <Icon name="chevronRight" size={17} style={{ color: t.faint }} />
                  </button>
                </SwipeRow>
              );
            })}
          </div>
        </React.Fragment>
      ))}
      {groups.length > 0 && <div style={{ fontSize: 12.5, color: t.faint, textAlign: "center", marginTop: 10 }}>Antippen: bearbeiten oder erneuern · ← löschen<br />Fristen im Vorlauf erscheinen auf „Heute".</div>}

      {edit && <DeadlineSheet t={t} ctx={ctx} draft={edit.draft} isNew={edit.isNew} onSave={save} onDelete={remove} onClose={() => setEdit(null)} />}
    </div>
  );
}

function DeadlineSheet({ t, ctx, draft, isNew, onSave, onDelete, onClose }) {
  const [d, setD] = useState(draft);
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  const today = todayISO();
  const ok = d.title.trim() && d.date;
  // Erneuern: Ausweise/abgelaufene ab heute, sonst ab bisherigem Ablaufdatum
  const renewBase = d.cat === "id" || !d.date || d.date < today ? today : d.date;
  const renewTo = d.cycle ? addPeriod(renewBase, d.cycle) : "";
  const changed = () => JSON.stringify(d) !== JSON.stringify(draft);
  const st = deadlineStatus(d, today), tone = deadlineTone(st, t);

  return (
    <Modal t={t} title={isNew ? "Neue Frist" : "Frist"} onClose={onClose} hasChanges={changed}
      onConfirm={() => ok && onSave(d)} confirmDisabled={!ok} confirmLabel="Speichern">
      <input value={d.title} onChange={(e) => set("title", e.target.value)} placeholder="z. B. Reisepass Patrick" aria-label="Bezeichnung"
        style={{
          width: "100%", minHeight: 52, padding: "10px 16px", borderRadius: 16, border: `1px solid ${t.border}`, background: t.input,
          color: t.text, fontSize: 19, fontWeight: 650, fontFamily: "inherit", outline: "none", marginBottom: 12,
        }} />
      <div className="hscroll" style={{ display: "flex", gap: 8, margin: "0 -16px 12px", padding: "2px 16px 4px" }}>
        {DEADLINE_CATS.map((c) => (
          <Pill key={c.id} t={t} active={d.cat === c.id} onClick={() => set("cat", c.id)}><span aria-hidden>{c.icon}</span>{c.name}</Pill>
        ))}
      </div>
      <Group t={t}>
        <Row t={t} label="Läuft ab am">
          <DTPill t={t} type="date" value={d.date} onChange={(v) => set("date", v)} label="Läuft ab am" placeholder="Datum wählen" />
        </Row>
        <SelectRow t={t} label="Erinnern" value={d.lead} onChange={(v) => set("lead", v)} options={DEADLINE_LEADS.map((l) => [l.id, l.label])} />
        <SelectRow t={t} label="Gültigkeit" value={d.cycle} onChange={(v) => set("cycle", v)} options={DEADLINE_CYCLES.map((c) => [c.id, c.label])} />
        <SelectRow t={t} label="Gehört zu" value={d.owner || ""} onChange={(v) => set("owner", v)} last
          options={[["", "– alle / Haushalt –"], ...ctx.users.map((u) => [u.id, u.name])]} />
      </Group>
      {d.date && (
        <div style={{ fontSize: 13.5, color: st.level === "ok" ? t.muted : tone.color, fontWeight: 600, margin: "-4px 6px 12px" }}>
          {deadlineWhen(d, st)} · Hinweis ab {fmtDateDE(addPeriod(d.date, d.lead || "3m", -1))}
        </div>
      )}
      <textarea value={d.note} onChange={(e) => set("note", e.target.value)} placeholder="Notiz (Nummer, Kennzeichen, wo erneuern …)" aria-label="Notiz" rows={2}
        style={{
          width: "100%", padding: "12px 14px", borderRadius: 16, border: `1px solid ${t.border}`, background: t.input, color: t.text,
          fontSize: 16, fontFamily: "inherit", outline: "none", resize: "vertical", marginBottom: 12,
        }} />
      {!isNew && d.cycle && d.date && (
        <Btn t={t} kind="primary" onClick={() => { set("date", renewTo); ctx.flash("Neues Ablaufdatum eingesetzt – prüfen und speichern."); }}
          style={{ width: "100%", marginBottom: 10 }}>
          <Icon name="refresh" size={17} />Erneuert → gültig bis {fmtDateDE(renewTo)}
        </Btn>
      )}
      {!isNew && <Btn t={t} kind="danger" onClick={() => onDelete(draft)} style={{ width: "100%" }}>Frist löschen</Btn>}
    </Modal>
  );
}
