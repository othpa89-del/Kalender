// ===========================================================================
//  NiceToKnow.jsx – einfache Notizen ("Dinge, die man sich merken sollte")
//  Überschrift + Notizfeld + optionale Rubrik. Cloud-synchron.
// ===========================================================================
import React, { useState } from "react";
import { uid } from "./data.js";
import { Field, inputStyle, Btn, Dot, useHighlight, Icon, Pill } from "./components.jsx";

// Rubriken: alphabetisch, Leer-Option immer ganz oben.
export const NTK_RUBRIKEN = [
  { id: "",           name: "– keine Rubrik –", icon: "" },
  { id: "auto",       name: "Auto",        icon: "🚗" },
  { id: "diverses",   name: "Diverses",    icon: "🗂️" },
  { id: "elektronik", name: "Elektronik",  icon: "🔌" },
  { id: "event",      name: "Event",       icon: "🎉" },
  { id: "garten",     name: "Garten",      icon: "🌳" },
  { id: "haus",       name: "Haus",        icon: "🏠" },
  { id: "hotel",      name: "Hotel",       icon: "🏨" },
  { id: "kinder",     name: "Kinder",      icon: "🧸" },
  { id: "ort",        name: "Land/Ort",    icon: "📍" },
  { id: "restaurant", name: "Restaurant",  icon: "🍽️" },
  { id: "schoenheit", name: "Schönheit",   icon: "💄" },
];
const rubrikById = (id) => NTK_RUBRIKEN.find((r) => r.id === id);

export function NiceToKnow({ t, ctx, items, setItems }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [rubrik, setRubrik] = useState("");
  const [editId, setEditId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [fRubrik, setFRubrik] = useState("all");
  const [sort, setSort] = useState("new");
  const sel = inputStyle(t, true);
  // 16px: sonst zoomt iOS beim Antippen hinein.
  const ctrl = { ...sel, padding: "7px 9px" };
  // Rubrik-/Level-Filter zuruecksetzen, sonst waere der Treffer ausgeblendet.
  React.useEffect(() => {
    if (!ctx.highlightId || !items.some((x) => x.id === ctx.highlightId)) return;
    if (setFRubrik) setFRubrik("all");
  }, [ctx.highlightId]);
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Eintrag nicht mehr vorhanden.", "warn"));

  // Reihenfolge der Rubriken für die Sortierung "Nach Rubrik"
  const rubrikOrder = (id) => { const i = NTK_RUBRIKEN.findIndex((r) => r.id === (id || "")); return i < 0 ? 99 : i; };
  const visible = items
    .filter((x) => fRubrik === "all" ? true : fRubrik === "none" ? !x.rubrik : x.rubrik === fRubrik)
    .slice()
    .sort((a, b) => {
      if (sort === "az") return (a.title || "").localeCompare(b.title || "", "de");
      if (sort === "rubrik") return (rubrikOrder(a.rubrik) - rubrikOrder(b.rubrik)) || ((b.createdAt || 0) - (a.createdAt || 0));
      return (b.createdAt || 0) - (a.createdAt || 0); // Neueste zuerst
    });

  function reset() { setTitle(""); setText(""); setRubrik(""); setEditId(null); setFormOpen(false); }
  function save() {
    if (!title.trim() && !text.trim()) return;
    if (editId) {
      setItems(items.map((x) => (x.id === editId ? { ...x, title: title.trim(), text: text.trim(), rubrik } : x)));
    } else {
      setItems([{ id: uid("note"), title: title.trim(), text: text.trim(), rubrik, addedBy: ctx.activeUserId, createdAt: Date.now() }, ...items]);
    }
    reset();
  }
  function edit(x) { setTitle(x.title || ""); setText(x.text || ""); setRubrik(x.rubrik || ""); setEditId(x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function remove(id) {
    const x = items.find((i) => i.id === id);
    if (x && ctx.deleteWithUndo) ctx.deleteWithUndo("note", x);
    else setItems(items.filter((y) => y.id !== id));
    if (editId === id) reset();
  }

  return (
    <div>

      {/* Eingabe */}
      {formOpen || editId ? (
      <div className="card" style={{ borderRadius: 22, padding: 14, marginBottom: 14 }}>
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 8, color: t.text }}>{editId ? "Notiz bearbeiten" : "Neue Notiz"}</div>
        <Field t={t} dense label="Überschrift">
          <input autoFocus style={sel} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. WLAN-Passwort" />
        </Field>
        <Field t={t} dense label="Notiz">
          <textarea style={{ ...sel, minHeight: 54, resize: "vertical" }} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Was möchtest du dir merken?" />
        </Field>
        <Field t={t} dense label="Rubrik (optional)">
          <select style={sel} value={rubrik} onChange={(e) => setRubrik(e.target.value)}>
            {NTK_RUBRIKEN.map((r) => (
              <option key={r.id || "none"} value={r.id}>{r.icon ? `${r.icon} ` : ""}{r.name}</option>
            ))}
          </select>
        </Field>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Btn t={t} kind="ghost" onClick={reset}>Abbrechen</Btn>
          <Btn t={t} kind="primary" onClick={save}>{editId ? "Speichern" : "Hinzufügen"}</Btn>
        </div>
      </div>
      ) : (
        <button onClick={() => setFormOpen(true)} className="card press" style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", borderRadius: 20, padding: "14px 16px", marginBottom: 14, cursor: "pointer", fontFamily: "inherit", fontSize: 16, color: t.muted, textAlign: "left" }}>
          <span style={{ color: t.accentText }}><Icon name="plus" size={20} /></span>Neue Notiz …
        </button>
      )}

      {/* Filter & Sortierung */}
      {items.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 150px", minWidth: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: t.muted }}>Rubrik</span>
            <select style={ctrl} value={fRubrik} onChange={(e) => setFRubrik(e.target.value)}>
              <option value="all">Alle Rubriken</option>
              <option value="none">– ohne Rubrik –</option>
              {NTK_RUBRIKEN.filter((r) => r.id).map((r) => (
                <option key={r.id} value={r.id}>{r.icon} {r.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 150px", minWidth: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: t.muted }}>Sortieren</span>
            <select style={ctrl} value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="new">Neueste zuerst</option>
              <option value="az">A–Z (Überschrift)</option>
              <option value="rubrik">Nach Rubrik</option>
            </select>
          </label>
        </div>
      )}

      {/* Liste */}
      {items.length === 0 ? (
        <div style={{ textAlign: "center", color: t.faint, padding: "40px 16px", fontSize: 14 }}>
          <div style={{ fontSize: 30, marginBottom: 8 }}>💡</div>
          Noch keine Notizen. Oben etwas eintragen.
        </div>
      ) : visible.length === 0 ? (
        <div style={{ color: t.faint, padding: "20px 4px", fontSize: 14 }}>Keine Notizen in dieser Rubrik.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {visible.map((x) => {
            const r = rubrikById(x.rubrik);
            const who = ctx.userById && ctx.userById(x.addedBy);
            return (
              <div key={x.id} id={"hl-" + x.id} className="card" style={{ borderRadius: 18, padding: "12px 14px" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {x.title && <div style={{ fontWeight: 700, fontSize: 14, color: t.text, wordBreak: "break-word" }}>{x.title}</div>}
                    {x.text && <div style={{ fontSize: 12.5, color: t.muted, marginTop: x.title ? 2 : 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{x.text}</div>}
                    {(( r && r.id) || who) && (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 5, flexWrap: "wrap", fontSize: 11.5, color: t.muted }}>
                        {r && r.id && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontWeight: 700, color: t.text, background: t.chip, border: `1px solid ${t.borderSoft}`, borderRadius: 14, padding: "1px 8px" }}>
                            {r.icon} {r.name}
                          </span>
                        )}
                        {who && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Dot color={who.color} size={9} /> {who.name}</span>}
                      </div>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 12, flex: "none" }}>
                    <button onClick={() => edit(x)} title="Bearbeiten" aria-label="Bearbeiten" style={{ ...iconBtn, color: t.muted }}><Icon name="edit" size={18} /></button>
                    <button onClick={() => remove(x.id)} title="Löschen" aria-label="Löschen" style={{ ...iconBtn, color: t.muted }}><Icon name="trash" size={18} /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const iconBtn = {
  background: "none", border: "none", cursor: "pointer", fontSize: 17, borderRadius: 8, lineHeight: 1,
  minWidth: 44, minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0,
};
