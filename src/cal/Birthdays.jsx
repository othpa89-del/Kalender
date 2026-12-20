// ===========================================================================
//  Birthdays.jsx – Geburtstage, Hochzeits-/Jahrestage, Namenstage
//  Sortiert nach dem nächsten Termin, mit Alter und Geschenkideen.
//  Erscheinen im Kalender als Ganztags-Eintrag und auf „Heute" im Vorlauf.
// ===========================================================================
import React, { useState } from "react";
import { uid, todayISO, MONTHS, WEEKDAYS, parseISODate, BDAY_KINDS, bdayKind, BDAY_LEADS, bdayNext, bdayNumLabel, relDays } from "./data.js";
import { Modal, Group, SelectRow, Pill, Icon, GroupLabel, SwipeRow, Btn, useHighlight, hexA } from "./components.jsx";

const wdShort = (iso) => { const d = parseISODate(iso); return `${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}.${d.getMonth() + 1}.`; };
// „Mi 23.12. · wird 7 · in 3 Tagen"
export function bdayLine(b, nx) {
  const parts = [nx.days === 0 ? "heute" : wdShort(nx.date)];
  const num = bdayNumLabel(b, nx.n);
  if (num) parts.push(num);
  if (nx.days > 0) parts.push(relDays(nx.days));
  return parts.join(" · ");
}

function blank() {
  return { id: null, name: "", kind: "bday", date: "", year: "", lead: 7, ideas: "", note: "" };
}

export function Birthdays({ t, ctx, items, setItems }) {
  const [edit, setEdit] = useState(null); // { draft, isNew }
  const today = todayISO();
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Eintrag nicht mehr vorhanden.", "warn"));

  const rows = items.map((b) => ({ b, nx: bdayNext(b, today) })).sort((a, b) => a.nx.days - b.nx.days || a.b.name.localeCompare(b.b.name));
  const soon = rows.filter((r) => r.nx.days <= 30);
  const later = rows.filter((r) => r.nx.days > 30);
  // spätere nach Monat gruppieren
  const byMonth = [];
  for (const r of later) {
    const d = parseISODate(r.nx.date);
    const key = `${MONTHS[d.getMonth()]}${d.getFullYear() !== Number(today.slice(0, 4)) ? " " + d.getFullYear() : ""}`;
    let g = byMonth.find((x) => x[0] === key);
    if (!g) { g = [key, []]; byMonth.push(g); }
    g[1].push(r);
  }
  const groups = [...(soon.length ? [["Nächste 30 Tage", soon]] : []), ...byMonth];

  function save(d) {
    const clean = { ...d, name: d.name.trim(), year: d.year ? Number(d.year) : "", lead: Number(d.lead) };
    if (d.id == null) setItems([...items, { ...clean, id: uid("bd"), addedBy: ctx.activeUserId, createdAt: Date.now() }]);
    else setItems(items.map((x) => (x.id === d.id ? { ...x, ...clean, updatedAt: Date.now() } : x)));
    ctx.flash("Gespeichert.");
    setEdit(null);
  }
  function remove(b) {
    if (ctx.deleteWithUndo) ctx.deleteWithUndo("bday", b);
    else setItems(items.filter((y) => y.id !== b.id));
    setEdit(null);
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
        <Pill t={t} accent onClick={() => setEdit({ draft: blank(), isNew: true })}><Icon name="plus" size={17} stroke={2.4} />Geburtstag</Pill>
        <Pill t={t} onClick={() => setEdit({ draft: { ...blank(), kind: "wedding", lead: 14 }, isNew: true })}><span aria-hidden>💍</span>Jahrestag</Pill>
      </div>

      {groups.length === 0 ? (
        <div className="card" style={{ textAlign: "center", color: t.muted, padding: "28px 16px", fontSize: 15, borderRadius: 22, marginTop: 14 }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>🎂</div>
          Noch keine Geburtstage.<br />Sie erscheinen dann auch im Kalender und auf „Heute".
        </div>
      ) : groups.map(([label, list]) => (
        <React.Fragment key={label}>
          <GroupLabel t={t} right={<span style={{ color: t.faint }}>{list.length}</span>}>{label}</GroupLabel>
          <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
            {list.map(({ b, nx }, i) => {
              const k = bdayKind(b.kind), isToday = nx.days === 0, near = nx.days <= (b.lead ?? 7);
              return (
                <SwipeRow key={b.id} t={t} onLeft={() => remove(b)} leftLabel="Löschen" style={{ borderTop: i ? `1px solid ${t.borderSoft}` : "none" }}>
                  <button id={"hl-" + b.id} onClick={() => setEdit({ draft: { ...b }, isNew: false })} style={{
                    display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, padding: "8px 14px", border: "none",
                    background: isToday ? hexA("#F0508A", 0.08) : "none", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: t.text,
                  }}>
                    <span aria-hidden style={{
                      width: 38, height: 38, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center", fontSize: 20,
                      background: isToday ? hexA("#F0508A", 0.18) : t.surface2,
                    }}>{k.icon}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontSize: 16, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {b.name || "(ohne Namen)"}{isToday && " 🎉"}
                      </span>
                      <span style={{ display: "block", fontSize: 13, marginTop: 1, color: isToday ? "#D6336C" : near ? t.accentText : t.muted, fontWeight: isToday || near ? 650 : 500 }}>
                        {bdayLine(b, nx)}
                      </span>
                    </span>
                    {b.ideas && <span title="Geschenkideen" style={{ fontSize: 15, flex: "none" }}>🎁</span>}
                    <Icon name="chevronRight" size={17} style={{ color: t.faint }} />
                  </button>
                </SwipeRow>
              );
            })}
          </div>
        </React.Fragment>
      ))}
      {groups.length > 0 && <div style={{ fontSize: 12.5, color: t.faint, textAlign: "center", marginTop: 10 }}>Antippen: bearbeiten & Geschenkideen · ← löschen</div>}

      {edit && <BirthdaySheet t={t} ctx={ctx} draft={edit.draft} isNew={edit.isNew} onSave={save} onDelete={remove} onClose={() => setEdit(null)} />}
    </div>
  );
}

export function BirthdaySheet({ t, ctx, draft, isNew, onSave, onDelete, onClose }) {
  const [d, setD] = useState(() => ({ ...blank(), ...draft }));
  const set = (k, v) => setD((p) => ({ ...p, [k]: v }));
  const [mm, dd] = d.date ? d.date.split("-").map(Number) : [0, 0];
  const setDay = (m, day) => set("date", m && day ? `${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}` : m ? `${String(m).padStart(2, "0")}-${String(dd || 1).padStart(2, "0")}` : "");
  const maxDay = mm ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1] : 31;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 110 }, (_, i) => thisYear - i);
  const ok = d.name.trim() && mm && dd;
  const changed = () => JSON.stringify(d) !== JSON.stringify({ ...blank(), ...draft });
  const nx = ok ? bdayNext(d) : null;
  const k = bdayKind(d.kind);
  const author = ctx.userById(draft.addedBy);
  const field = {
    width: "100%", padding: "12px 14px", borderRadius: 16, border: `1px solid ${t.border}`, background: t.input, color: t.text,
    fontSize: 16, fontFamily: "inherit", outline: "none", resize: "vertical",
  };

  return (
    <Modal t={t} title={isNew ? `Neuer ${k.name}` : k.name} onClose={onClose} hasChanges={changed}
      onConfirm={() => ok && onSave(d)} confirmDisabled={!ok}>
      <input value={d.name} onChange={(e) => set("name", e.target.value)} placeholder={d.kind === "wedding" ? "z. B. Patrick & Nadja" : "Name"} aria-label="Name"
        style={{ ...field, minHeight: 52, fontSize: 19, fontWeight: 650, marginBottom: 12 }} />
      <div className="hscroll" style={{ display: "flex", gap: 8, margin: "0 -16px 12px", padding: "2px 16px 4px" }}>
        {BDAY_KINDS.map((x) => <Pill key={x.id} t={t} active={d.kind === x.id} onClick={() => set("kind", x.id)}><span aria-hidden>{x.icon}</span>{x.name}</Pill>)}
      </div>
      <Group t={t}>
        <SelectRow t={t} label="Tag" value={dd || ""} onChange={(v) => setDay(mm || 1, Number(v))}
          options={[["", "–"], ...Array.from({ length: maxDay }, (_, i) => [i + 1, String(i + 1)])]} />
        <SelectRow t={t} label="Monat" value={mm || ""} onChange={(v) => setDay(Number(v), Math.min(dd || 1, [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(v) - 1]))}
          options={[["", "–"], ...MONTHS.map((m, i) => [i + 1, m])]} />
        <SelectRow t={t} label={d.kind === "bday" ? "Geburtsjahr" : "Seit"} value={d.year || ""} onChange={(v) => set("year", v ? Number(v) : "")}
          options={[["", "unbekannt"], ...years.map((y) => [y, String(y)])]} />
        <SelectRow t={t} label="Erinnern" value={d.lead ?? 7} onChange={(v) => set("lead", Number(v))} last options={BDAY_LEADS.map((l) => [l.id, l.label])} />
      </Group>
      {nx && (
        <div style={{ fontSize: 13.5, color: t.muted, fontWeight: 600, margin: "-4px 6px 12px" }}>
          Nächstes Mal: {bdayLine(d, nx)}{mm === 2 && dd === 29 ? " · in Nicht-Schaltjahren am 28.2." : ""}
        </div>
      )}
      <GroupLabel t={t}>🎁 Geschenkideen</GroupLabel>
      <textarea value={d.ideas} onChange={(e) => set("ideas", e.target.value)} placeholder="Ideen sammeln, sobald sie einem einfallen …" aria-label="Geschenkideen" rows={3}
        style={{ ...field, marginBottom: 10 }} />
      <textarea value={d.note} onChange={(e) => set("note", e.target.value)} placeholder="Notiz (Adresse, Kleidergröße …)" aria-label="Notiz" rows={2}
        style={{ ...field, marginBottom: 12 }} />
      {!isNew && <Btn t={t} kind="danger" onClick={() => onDelete(draft)} style={{ width: "100%" }}>Löschen</Btn>}
      {!isNew && author && <div style={{ fontSize: 12.5, color: t.faint, textAlign: "center", marginTop: 10 }}>Eingetragen von {author.name}</div>}
    </Modal>
  );
}
