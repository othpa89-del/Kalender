// ===========================================================================
//  Gossip.jsx – Tratsch-Einträge: Überschrift, Notiz, Level, Area + Kommentare.
//  Cloud-synchron über alle Geräte.
// ===========================================================================
import React, { useState } from "react";
import { uid } from "./data.js";
import { Field, inputStyle, Btn, Dot, useHighlight, Icon, Pill } from "./components.jsx";

// Level = bewusste Steigerung (keine Alphabet-Sortierung); Leer-Option oben.
export const GOSSIP_LEVELS = [
  { id: "",                name: "– kein Level –",              emoji: "",   color: "#9DB0CE" },
  { id: "jeder",           name: "das weiß jeder",              emoji: "🤷", color: "#78909C" },
  { id: "ohaaaaa",         name: "ohaaaaa",                     emoji: "😮", color: "#43A047" },
  { id: "glaubst",         name: "das glaubst du nie",          emoji: "🤯", color: "#FB8C00" },
  { id: "staatsgeheimnis", name: "Staatsgeheimnis",             emoji: "🤫", color: "#E53935" },
  { id: "wieder",          name: "sie/er hat es wieder getan",  emoji: "🔁", color: "#8E24AA" },
];
const levelById = (id) => GOSSIP_LEVELS.find((l) => l.id === id);

// Area = alphabetisch, Leer-Option immer ganz oben.
export const GOSSIP_AREAS = [
  { id: "",          name: "– keine Area –", icon: "" },
  { id: "business",  name: "Business",  icon: "💼" },
  { id: "celebrity", name: "Celebrity", icon: "🌟" },
  { id: "others",    name: "Others",    icon: "🔖" },
  { id: "privat",    name: "Privat",    icon: "🏠" },
  { id: "worldwide", name: "Worldwide", icon: "🌍" },
];
const areaById = (id) => GOSSIP_AREAS.find((a) => a.id === id);

export function Gossip({ t, ctx, items, setItems }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [level, setLevel] = useState("");
  const [area, setArea] = useState("");
  const [editId, setEditId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [cDraft, setCDraft] = useState({}); // Kommentar-Entwurf je Eintrag-ID
  const [fLevel, setFLevel] = useState("all");
  const [fArea, setFArea] = useState("all");
  const [sort, setSort] = useState("new");
  const sel = inputStyle(t);
  // Aktueller Stand für „Rückgängig": setItems (persist.gossip) erwartet ein
  // Array, keine Updater-Funktion – sonst schlug das Wiederherstellen fehl.
  const itemsRef = React.useRef(items);
  itemsRef.current = items;
  // 16px: sonst zoomt iOS beim Antippen hinein.
  const ctrl = { ...sel, padding: "7px 9px" };
  // Rubrik-/Level-Filter zuruecksetzen, sonst waere der Treffer ausgeblendet.
  React.useEffect(() => {
    if (!ctx.highlightId || !items.some((x) => x.id === ctx.highlightId)) return;
    if (setFLevel) setFLevel("all");
    setFArea("all");
  }, [ctx.highlightId]);
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Eintrag nicht mehr vorhanden.", "warn"));

  const levelOrder = (id) => { const i = GOSSIP_LEVELS.findIndex((l) => l.id === (id || "")); return i < 0 ? 99 : i; };
  const areaOrder = (id) => { const i = GOSSIP_AREAS.findIndex((a) => a.id === (id || "")); return i < 0 ? 99 : i; };
  const visible = items
    .filter((x) => fLevel === "all" ? true : fLevel === "none" ? !x.level : x.level === fLevel)
    .filter((x) => fArea === "all" ? true : fArea === "none" ? !x.area : x.area === fArea)
    .slice()
    .sort((a, b) => {
      if (sort === "az") return (a.title || "").localeCompare(b.title || "", "de");
      if (sort === "level") return (levelOrder(b.level) - levelOrder(a.level)) || ((b.createdAt || 0) - (a.createdAt || 0));
      if (sort === "area") return (areaOrder(a.area) - areaOrder(b.area)) || ((b.createdAt || 0) - (a.createdAt || 0));
      return (b.createdAt || 0) - (a.createdAt || 0); // Neueste zuerst
    });

  function reset() { setTitle(""); setText(""); setLevel(""); setArea(""); setEditId(null); setFormOpen(false); }
  function save() {
    if (!title.trim() && !text.trim()) return;
    if (editId) {
      setItems(items.map((x) => (x.id === editId ? { ...x, title: title.trim(), text: text.trim(), level, area } : x)));
    } else {
      setItems([{ id: uid("gossip"), title: title.trim(), text: text.trim(), level, area, comments: [], addedBy: ctx.activeUserId, createdAt: Date.now() }, ...items]);
    }
    reset();
  }
  function edit(x) { setTitle(x.title || ""); setText(x.text || ""); setLevel(x.level || ""); setArea(x.area || ""); setEditId(x.id); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function remove(id) {
    const x = items.find((i) => i.id === id);
    if (x && ctx.deleteWithUndo) ctx.deleteWithUndo("gossip", x);
    else setItems(items.filter((y) => y.id !== id));
    if (editId === id) reset();
  }

  function addComment(id) {
    const v = (cDraft[id] || "").trim();
    if (!v) return;
    setItems(items.map((x) => (x.id === id
      ? { ...x, comments: [...(x.comments || []), { id: uid("c"), text: v, addedBy: ctx.activeUserId, createdAt: Date.now() }] }
      : x)));
    setCDraft((d) => ({ ...d, [id]: "" }));
  }
  function removeComment(id, cid) {
    const parent = items.find((x) => x.id === id);
    const gone = (parent?.comments || []).find((c) => c.id === cid);
    setItems(items.map((x) => (x.id === id ? { ...x, comments: (x.comments || []).filter((c) => c.id !== cid) } : x)));
    // Bisher der einzige Loeschweg ganz ohne Rueckgaengig – jetzt mit.
    if (gone && ctx.showUndo) {
      ctx.showUndo("Kommentar gelöscht", () => setItems(itemsRef.current.map((x) => (
        x.id === id && !(x.comments || []).some((c) => c.id === cid)
          ? { ...x, comments: [...(x.comments || []), gone] }
          : x))));
    }
  }

  return (
    <div>

      {/* Eingabe */}
      {formOpen || editId ? (
      <div className="card" style={{ borderRadius: 22, padding: 14, marginBottom: 14 }}>
        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10, color: t.text }}>{editId ? "Eintrag bearbeiten" : "Neuer Eintrag"}</div>
        <Field t={t} label="Überschrift">
          <input autoFocus style={sel} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Worum geht's?" />
        </Field>
        <Field t={t} label="Notiz">
          <textarea style={{ ...sel, minHeight: 80, resize: "vertical" }} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Die Details …" />
        </Field>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 150px", minWidth: 0 }}>
            <Field t={t} label="Level">
              <select style={sel} value={level} onChange={(e) => setLevel(e.target.value)}>
                {GOSSIP_LEVELS.map((l) => (
                  <option key={l.id || "none"} value={l.id}>{l.emoji ? `${l.emoji} ` : ""}{l.name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div style={{ flex: "1 1 150px", minWidth: 0 }}>
            <Field t={t} label="Area (optional)">
              <select style={sel} value={area} onChange={(e) => setArea(e.target.value)}>
                {GOSSIP_AREAS.map((a) => (
                  <option key={a.id || "none"} value={a.id}>{a.icon ? `${a.icon} ` : ""}{a.name}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Btn t={t} kind="ghost" onClick={reset}>Abbrechen</Btn>
          <Btn t={t} kind="primary" onClick={save}>{editId ? "Speichern" : "Hinzufügen"}</Btn>
        </div>
      </div>
      ) : (
        <button onClick={() => setFormOpen(true)} className="card press" style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", borderRadius: 20, padding: "14px 16px", marginBottom: 14, cursor: "pointer", fontFamily: "inherit", fontSize: 16, color: t.muted, textAlign: "left" }}>
          <span style={{ color: t.accentText }}><Icon name="plus" size={20} /></span>Neuer Gossip-Eintrag …
        </button>
      )}

      {/* Filter & Sortierung */}
      {items.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 140px", minWidth: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: t.muted }}>Level</span>
            <select style={ctrl} value={fLevel} onChange={(e) => setFLevel(e.target.value)}>
              <option value="all">Alle Level</option>
              <option value="none">– kein Level –</option>
              {GOSSIP_LEVELS.filter((l) => l.id).map((l) => (
                <option key={l.id} value={l.id}>{l.emoji} {l.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 140px", minWidth: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: t.muted }}>Area</span>
            <select style={ctrl} value={fArea} onChange={(e) => setFArea(e.target.value)}>
              <option value="all">Alle Areas</option>
              <option value="none">– keine Area –</option>
              {GOSSIP_AREAS.filter((a) => a.id).map((a) => (
                <option key={a.id} value={a.id}>{a.icon} {a.name}</option>
              ))}
            </select>
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 3, flex: "1 1 140px", minWidth: 0 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: t.muted }}>Sortieren</span>
            <select style={ctrl} value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="new">Neueste zuerst</option>
              <option value="az">A–Z (Überschrift)</option>
              <option value="level">Nach Level (heißeste zuerst)</option>
              <option value="area">Nach Area</option>
            </select>
          </label>
        </div>
      )}

      {/* Liste */}
      {items.length === 0 ? (
        <div style={{ textAlign: "center", color: t.faint, padding: "40px 16px", fontSize: 14 }}>
          <div style={{ fontSize: 30, marginBottom: 8 }}>🍵</div>
          Noch kein Gossip. Oben eintragen.
        </div>
      ) : visible.length === 0 ? (
        <div style={{ color: t.faint, padding: "20px 4px", fontSize: 14 }}>Kein Gossip mit diesen Filtern.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {visible.map((x) => {
            const lv = levelById(x.level);
            const ar = areaById(x.area);
            const who = ctx.userById && ctx.userById(x.addedBy);
            const comments = x.comments || [];
            return (
              <div key={x.id} id={"hl-" + x.id} className="card" style={{ borderLeft: `4px solid ${lv && lv.id ? lv.color : t.border}`, borderRadius: 18, padding: "12px 14px" }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {x.title && <div style={{ fontWeight: 800, fontSize: 15, color: t.text, wordBreak: "break-word" }}>{x.title}</div>}
                    {x.text && <div style={{ fontSize: 14, color: t.muted, marginTop: x.title ? 4 : 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{x.text}</div>}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: (x.title || x.text) ? 8 : 0 }}>
                      {lv && lv.id && (
                        <span style={{ fontSize: 12, fontWeight: 800, color: "#fff", background: lv.color, borderRadius: 20, padding: "3px 10px" }}>{lv.emoji} {lv.name}</span>
                      )}
                      {ar && ar.id && (
                        <span style={{ fontSize: 12, fontWeight: 700, color: t.text, background: t.chip, border: `1px solid ${t.borderSoft}`, borderRadius: 20, padding: "3px 10px" }}>{ar.icon} {ar.name}</span>
                      )}
                      {who && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, color: t.muted }}>
                          <Dot color={who.color} size={9} /> {who.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 12, flex: "none" }}>
                    <button onClick={() => edit(x)} title="Bearbeiten" aria-label="Bearbeiten" style={{ ...iconBtn, color: t.muted }}><Icon name="edit" size={18} /></button>
                    <button onClick={() => remove(x.id)} title="Löschen" aria-label="Löschen" style={{ ...iconBtn, color: t.muted }}><Icon name="trash" size={18} /></button>
                  </div>
                </div>

                {/* Kommentare */}
                <div style={{ marginTop: 10, borderTop: `1px solid ${t.borderSoft}`, paddingTop: 8 }}>
                  {comments.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
                      {comments.map((c) => {
                        const cWho = ctx.userById && ctx.userById(c.addedBy);
                        return (
                          <div key={c.id} style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 13, color: t.text }}>
                            {cWho
                              ? <span title={cWho.name} style={{ flex: "none", marginTop: 3 }}><Dot color={cWho.color} size={9} /></span>
                              : <span style={{ color: t.faint, flex: "none" }}>💬</span>}
                            <span style={{ flex: 1, minWidth: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{c.text}</span>
                            <button onClick={() => removeComment(x.id, c.id)} aria-label="Kommentar löschen"
                              style={{
                                background: "none", border: "none", color: t.faint, cursor: "pointer", fontSize: 19,
                                flex: "none", lineHeight: 1, minWidth: 44, minHeight: 44, padding: 0,
                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                              }}>×</button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: 6 }}>
                    <input style={{ ...sel, flex: 1, padding: "7px 10px" }} value={cDraft[x.id] || ""}
                      onChange={(e) => setCDraft((d) => ({ ...d, [x.id]: e.target.value }))}
                      placeholder="Kommentar hinzufügen …"
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addComment(x.id); } }} />
                    <Btn t={t} kind="soft" onClick={() => addComment(x.id)} aria-label="Kommentar hinzufügen" style={{ flex: "none", minWidth: 44 }}>＋</Btn>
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
