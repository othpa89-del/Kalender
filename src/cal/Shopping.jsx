// ===========================================================================
//  Shopping.jsx – Einkaufsliste
//  Eintippen mit Vorschlägen („mil" -> Milch), Menge gleich mit eingeben
//  („2 Milch", „500 g Mehl"), mehrere auf einmal („Milch, Brot und Eier").
//  Rubrik wird automatisch erkannt; eine Korrektur wird für alle gemerkt.
//  Wischen nach rechts = erledigt, nach links = löschen. Rubriken in der
//  Reihenfolge des Laufwegs (pro Geschäft einstellbar). Cloud-synchron.
// ===========================================================================
import React, { useState, useRef, useMemo, useEffect } from "react";
import { uid, local } from "./data.js";
import { Modal, Btn, Group, Row, Icon, CircleBtn, Pill, GroupLabel, SwipeRow, UserAvatar, Dot, useHighlight, accentFill } from "./components.jsx";
import { SHOP_CATS, DEFAULT_CAT_ORDER, catById, categorize, parseQty, fmtQty, splitItems, suggest, norm, UNITS } from "./shopcat.js";

const wordId = (key) => key.replace(/\s+/g, "_");

export function Shopping({ t, ctx, items, setItems, setItemsFn, favs = [], setFavs, lists = [], setLists, words = [], setWords, setWordsFn, wide }) {
  const upd = setItemsFn || ((fn) => setItems(fn(items)));
  const updWords = setWordsFn || ((fn) => setWords && setWords(fn(words)));
  const [activeList, setActiveListRaw] = useState(() => local.get("shopList") || "");
  const setActiveList = (id) => { local.set("shopList", id); setActiveListRaw(id); };
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [sheetId, setSheetId] = useState(null);
  const [actions, setActions] = useState(null); // null | main | lists | favs | order
  const [showDone, setShowDone] = useState(false);
  const [keepOn, setKeepOnRaw] = useState(() => local.get("shopAwake") !== "0");
  const setKeepOn = (v) => { local.set("shopAwake", v ? "1" : "0"); setKeepOnRaw(v); };
  const inputRef = useRef(null);
  const lastAdd = useRef({ key: "", time: 0 });

  const learned = useMemo(() => new Map(words.filter((w) => w.cat).map((w) => [w.key || norm(w.text), w.cat])), [words]);
  const itemCatId = (x) => (x.cat && SHOP_CATS.some((c) => c.id === x.cat) ? x.cat : categorize(x.text, learned));

  // Standardliste: „Allgemein" (falls vorhanden), sonst die erste.
  const defaultList = lists.find((l) => (l.name || "").trim().toLowerCase() === "allgemein") || lists[0];
  const activeId = lists.some((l) => l.id === activeList) ? activeList : (defaultList ? defaultList.id : "");
  const active = lists.find((l) => l.id === activeId);
  const itemListId = (x) => x.list || (defaultList ? defaultList.id : "");
  const inActive = (x) => itemListId(x) === activeId;
  const sortedLists = lists.slice().sort((a, b) => {
    const A = (a.name || "").trim().toLowerCase(), B = (b.name || "").trim().toLowerCase();
    if (A === "allgemein") return -1; if (B === "allgemein") return 1;
    return A.localeCompare(B, "de");
  });

  // Suchtreffer: Liste wechseln und ggf. „Erledigt" aufklappen
  useEffect(() => {
    const hit = items.find((x) => x.id === ctx.highlightId);
    if (!hit) return;
    const lid = itemListId(hit);
    if (lid) setActiveList(lid);
    if (hit.done) setShowDone(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx.highlightId]);
  useHighlight(ctx.highlightId, ctx.clearHighlight, () => ctx.flash && ctx.flash("Artikel nicht mehr vorhanden.", "warn"));

  const open = items.filter((x) => !x.done && inActive(x));
  const done = items.filter((x) => x.done && inActive(x)).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));

  // Bildschirm beim Einkaufen anlassen (Wake Lock, wo unterstützt)
  const canWake = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const wantWake = canWake && keepOn && open.length > 0;
  useEffect(() => {
    if (!wantWake) return;
    let lock = null, alive = true;
    const req = async () => { try { lock = await navigator.wakeLock.request("screen"); } catch { /* nicht erlaubt */ } };
    req();
    const onVis = () => { if (alive && document.visibilityState === "visible") req(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { alive = false; document.removeEventListener("visibilitychange", onVis); try { if (lock) lock.release(); } catch {} };
  }, [wantWake]);

  // ---------- Hinzufügen ----------
  function rememberUse(names) {
    if (!names.length) return;
    const now = Date.now();
    updWords((prev) => {
      const next = prev.slice();
      for (const n of names) {
        const key = norm(n); if (!key) continue;
        const i = next.findIndex((w) => (w.key || norm(w.text)) === key);
        if (i >= 0) next[i] = { ...next[i], n: (next[i].n || 0) + 1, last: now };
        else next.push({ id: wordId(key), key, text: n, cat: "", n: 1, last: now });
      }
      return next;
    });
  }
  function addText(raw, forcedCat) {
    const parts = splitItems(raw);
    if (!parts.length || !activeId) return;
    const now = Date.now();
    const tapKey = activeId + "|" + norm(raw);
    if (lastAdd.current.key === tapKey && now - lastAdd.current.time < 900) return; // Doppeltipp
    lastAdd.current = { key: tapKey, time: now };
    const msgs = [], names = [];
    upd((prev) => {
      let next = prev.slice();
      for (const part of parts) {
        const { name, qty, unit } = parseQty(part);
        if (!name) continue;
        const key = norm(name);
        names.push(name);
        const iOpen = next.findIndex((x) => !x.done && itemListId(x) === activeId && norm(x.text) === key);
        if (iOpen >= 0) {
          // schon auf der Liste -> Menge erhöhen statt doppelt eintragen
          const x = next[iOpen];
          let nq, nu = x.unit || "";
          if ((unit || "") === (x.unit || "")) nq = (x.qty || 1) + (qty || 1);
          else if (!x.unit && unit) { nq = qty; nu = unit; }
          else nq = x.qty;
          next[iOpen] = { ...x, qty: nq, unit: nu };
          msgs.push(`${x.text}: jetzt ${fmtQty(nq, nu) || nq}`);
          continue;
        }
        const iDone = next.findIndex((x) => x.done && itemListId(x) === activeId && norm(x.text) === key);
        if (iDone >= 0) {
          // erledigt -> wieder offen („Wieder kaufen")
          const x = next[iDone];
          next.splice(iDone, 1);
          next = [{ ...x, done: false, doneAt: null, qty: qty ?? null, unit: unit || "", addedBy: ctx.activeUserId, createdAt: now }, ...next];
          continue;
        }
        next = [{ id: uid("shop"), text: name, qty: qty ?? null, unit: unit || "", cat: forcedCat || "", list: activeId, done: false, addedBy: ctx.activeUserId, createdAt: now }, ...next];
      }
      return next;
    });
    rememberUse(names);
    if (msgs.length && ctx.flash) ctx.flash(msgs.join(" · "));
  }
  function submit() {
    const v = text.trim();
    if (!v) return;
    addText(v);
    setText("");
  }
  function toggle(id) {
    upd((prev) => prev.map((x) => (x.id === id ? { ...x, done: !x.done, doneAt: !x.done ? Date.now() : null, doneBy: !x.done ? ctx.activeUserId : null } : x)));
  }
  function remove(id) {
    const x = items.find((i) => i.id === id);
    if (x && ctx.deleteWithUndo) ctx.deleteWithUndo("shopping", x);
    else upd((prev) => prev.filter((y) => y.id !== id));
  }
  function checkAll() { upd((prev) => prev.map((x) => (inActive(x) && !x.done ? { ...x, done: true, doneAt: Date.now(), doneBy: ctx.activeUserId } : x))); }
  function clearDone() {
    const removed = items.filter((x) => x.done && inActive(x));
    if (!removed.length) return;
    if (ctx.deleteManyWithUndo) ctx.deleteManyWithUndo("shopping", removed, `${removed.length} erledigte entfernt`);
    else upd((prev) => prev.filter((x) => !(x.done && inActive(x))));
  }
  function clearAll() {
    const removed = items.filter(inActive);
    if (!removed.length) return;
    if (!window.confirm(`Liste „${active ? active.name : ""}" leeren? (${removed.length} Artikel)`)) return;
    if (ctx.deleteManyWithUndo) ctx.deleteManyWithUndo("shopping", removed, `Liste geleert (${removed.length})`);
    else upd((prev) => prev.filter((x) => !inActive(x)));
  }

  // ---------- Vorschläge ----------
  const sources = useMemo(() => {
    const m = new Map();
    const add = (text, w, cat) => { const k = norm(text); if (!k) return; const p = m.get(k); m.set(k, { text: p ? p.text : text, weight: (p ? p.weight : 0) + w, cat: cat || (p && p.cat) || null }); };
    for (const w of words) add(w.text, (w.n || 1) * 1.5, w.cat || null);
    for (const f of favs) add(f.text, 3, f.cat || null);
    for (const x of items) add(x.text, 1, x.cat || null);
    return [...m.values()];
  }, [words, favs, items]);
  const parts = splitItems(text);
  const sugg = text.trim() && parts.length <= 1 ? suggest(text, sources, learned, 6) : [];
  const typedQty = parseQty(text);
  const typedKey = norm(typedQty.name);
  const openKeys = new Set(open.map((x) => norm(x.text)));

  // Schnell-Chips: häufige Artikel + zuletzt gekauft (nicht schon offen)
  const chips = useMemo(() => {
    const seen = new Set(), out = [];
    const push = (text, cat, kind) => { const k = norm(text); if (!k || seen.has(k) || openKeys.has(k)) return; seen.add(k); out.push({ text, cat, kind }); };
    favs.slice().sort((a, b) => (a.text || "").localeCompare(b.text || "", "de")).forEach((f) => push(f.text, f.cat, "fav"));
    items.filter((x) => x.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 12).forEach((x) => push(x.text, x.cat, "recent"));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favs, items, activeId]);

  // ---------- Gruppen in Laufweg-Reihenfolge ----------
  const order = (active && Array.isArray(active.catOrder) && active.catOrder.length ? active.catOrder : DEFAULT_CAT_ORDER);
  const orderFull = [...order.filter((id) => SHOP_CATS.some((c) => c.id === id)), ...DEFAULT_CAT_ORDER.filter((id) => !order.includes(id))];
  const byText = (a, b) => (a.text || "").localeCompare(b.text || "", "de");
  const groups = orderFull.map((id) => ({ cat: catById(id), list: open.filter((x) => itemCatId(x) === id).sort(byText) })).filter((g) => g.list.length);

  const sheetItem = sheetId ? items.find((x) => x.id === sheetId) : null;

  return (
    <div>
      {/* Listen / Geschäfte */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <div className="hscroll" style={{ display: "flex", gap: 8, flex: 1, minWidth: 0, margin: "-4px 0", padding: "4px 2px" }}>
          {sortedLists.map((l) => {
            const cnt = items.filter((x) => !x.done && itemListId(x) === l.id).length;
            const on = l.id === activeId;
            return (
              <Pill key={l.id} t={t} active={on} onClick={() => setActiveList(l.id)} style={{ minHeight: 38 }}>
                {l.name}{cnt > 0 && <span style={{ color: on ? t.accentText : t.muted, fontWeight: 750 }}>{cnt}</span>}
              </Pill>
            );
          })}
        </div>
        <CircleBtn t={t} label="Einkaufsliste – Aktionen" onClick={() => setActions("main")} size={40}><Icon name="more" size={20} /></CircleBtn>
      </div>

      {/* Eingabe */}
      <div className="card" style={{ borderRadius: 22, padding: 6, display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ paddingLeft: 10, color: t.faint, flex: "none" }}><Icon name="plus" size={20} /></span>
        <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 150)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } if (e.key === "Escape") setText(""); }}
          placeholder={active ? `Zu „${active.name}" – z. B. 2 Milch, Brot` : "Artikel hinzufügen"} enterKeyHint="done" autoComplete="off" autoCorrect="off"
          aria-label="Artikel hinzufügen" style={{
            flex: 1, minWidth: 0, border: "none", background: "transparent", color: t.text, fontSize: 17, fontFamily: "inherit",
            outline: "none", padding: "11px 4px",
          }} />
        {text && <button onClick={() => setText("")} aria-label="Eingabe leeren" style={{ width: 36, height: 36, border: "none", background: "none", color: t.faint, cursor: "pointer", display: "grid", placeItems: "center", flex: "none" }}><Icon name="x" size={17} /></button>}
        <button onClick={submit} disabled={!text.trim()} aria-label="Hinzufügen" className="press" style={{
          width: 44, height: 44, borderRadius: "50%", flex: "none", cursor: text.trim() ? "pointer" : "default", padding: 0,
          display: "grid", placeItems: "center", color: "#fff", opacity: text.trim() ? 1 : 0.4, ...accentFill,
        }}><Icon name="check" size={22} stroke={2.6} /></button>
      </div>

      {/* Vorschläge beim Tippen */}
      {text.trim() && (
        <div className="card fade-up" style={{ borderRadius: 20, marginTop: 8, overflow: "hidden" }}>
          {parts.length > 1 ? (
            <SuggRow t={t} first onPick={submit} icon="🧺" title={`${parts.length} Artikel hinzufügen`} sub={parts.map((p) => parseQty(p).name).join(" · ")} />
          ) : (
            <>
              {!sugg.some((s) => norm(s.text) === typedKey) && typedKey && (() => {
                const c = catById(categorize(typedQty.name, learned));
                return <SuggRow t={t} first onPick={submit} icon={c.icon} title={<>„{typedQty.name}"{typedQty.qty ? <span style={{ color: t.muted }}> · {fmtQty(typedQty.qty, typedQty.unit) || typedQty.qty}</span> : null}</>} sub={`neu · ${c.name}`} />;
              })()}
              {sugg.map((s, i) => {
                const c = catById(s.cat);
                const onList = openKeys.has(norm(s.text));
                const label = (typedQty.qty ? `${fmtQty(typedQty.qty, typedQty.unit) || typedQty.qty} ` : "") + s.text;
                return (
                  <SuggRow key={s.text} t={t} first={i === 0 && sugg.some((x) => norm(x.text) === typedKey)} icon={c.icon}
                    title={label} sub={onList ? `schon auf der Liste · Menge +${String(typedQty.qty || 1).replace(".", ",")}${typedQty.unit ? " " + typedQty.unit : ""}` : c.name}
                    onPick={() => { addText((typedQty.qty ? `${typedQty.qty}${typedQty.unit ? " " + typedQty.unit : ""} ` : "") + s.text, s.cat && s.cat !== categorize(s.text, null) ? s.cat : ""); setText(""); if (inputRef.current) inputRef.current.focus(); }} />
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Häufig & zuletzt gekauft */}
      {!text.trim() && chips.length > 0 && (
        <div className="hscroll" style={{ display: "flex", gap: 8, margin: "10px -16px 0", padding: "2px 16px 4px" }}>
          {chips.map((c) => (
            <Pill key={c.text} t={t} onClick={() => addText(c.text, c.cat || "")} style={{ minHeight: 36, fontSize: 14, fontWeight: 600 }}>
              <span aria-hidden style={{ color: t.accentText, fontWeight: 800 }}>+</span>{c.text}
              {c.kind === "recent" && <Icon name="refresh" size={12} style={{ color: t.faint }} />}
            </Pill>
          ))}
        </div>
      )}

      {/* Übersicht */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "16px 4px 4px", minHeight: 32 }}>
        <span style={{ fontSize: 15, color: t.muted, fontWeight: 600 }}>
          {open.length ? `${open.length} offen` : "Alles erledigt"}{done.length ? ` · ${done.length} im Wagen` : ""}
        </span>
        <span style={{ flex: 1 }} />
        {canWake && open.length > 0 && (
          <button onClick={() => setKeepOn(!keepOn)} aria-pressed={keepOn} title="Bildschirm beim Einkaufen nicht sperren" style={{
            display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
            fontSize: 13, fontWeight: 600, color: keepOn ? t.accentText : t.faint, padding: "8px 0",
          }}><Icon name="sun" size={15} />{keepOn ? "Bildschirm bleibt an" : "Bildschirm darf aus"}</button>
        )}
      </div>

      {open.length + done.length === 0 && (
        <div className="card" style={{ textAlign: "center", color: t.muted, padding: "28px 16px", fontSize: 15, borderRadius: 22, marginTop: 8 }}>
          <div style={{ fontSize: 30, marginBottom: 6 }}>🛒</div>
          Diese Liste ist leer.<br />Oben eintippen – mehrere mit Komma: „Milch, 2 Brot, Eier".
        </div>
      )}

      {/* Offene Artikel nach Rubrik */}
      <div style={wide ? { columns: 2, columnGap: 18 } : undefined}>
        {groups.map((g) => (
          <div key={g.cat.id} style={{ breakInside: "avoid", display: "inline-block", width: "100%", verticalAlign: "top" }}>
            <GroupLabel t={t} right={<span style={{ color: t.faint }}>{g.list.length}</span>}>{g.cat.icon} {g.cat.name}</GroupLabel>
            <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
              {g.list.map((x, i) => (
                <ItemRow key={x.id} t={t} ctx={ctx} x={x} first={i === 0} onToggle={() => toggle(x.id)} onRemove={() => remove(x.id)} onOpen={() => setSheetId(x.id)} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {open.length > 0 && <div style={{ fontSize: 12.5, color: t.faint, textAlign: "center", marginTop: 10 }}>Wischen: → erledigt · ← löschen · Antippen: Menge & Rubrik</div>}

      {/* Erledigt */}
      {done.length > 0 && (
        <>
          <GroupLabel t={t} right={<button onClick={clearDone} style={{ background: "none", border: "none", color: t.accentText, fontWeight: 650, fontSize: 14, cursor: "pointer", fontFamily: "inherit", padding: "8px 0" }}>Entfernen</button>}>
            <button onClick={() => setShowDone((s) => !s)} aria-expanded={showDone} style={{ background: "none", border: "none", color: "inherit", font: "inherit", letterSpacing: "inherit", textTransform: "inherit", cursor: "pointer", padding: "8px 0", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Icon name="chevronDown" size={15} style={{ transform: showDone ? "none" : "rotate(-90deg)", transition: "transform .15s" }} />Im Wagen ({done.length})
            </button>
          </GroupLabel>
          {showDone && (
            <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
              {done.map((x, i) => (
                <ItemRow key={x.id} t={t} ctx={ctx} x={x} first={i === 0} onToggle={() => toggle(x.id)} onRemove={() => remove(x.id)} onOpen={() => setSheetId(x.id)} />
              ))}
            </div>
          )}
        </>
      )}

      {sheetItem && (
        <ItemSheet t={t} ctx={ctx} x={sheetItem} lists={sortedLists} learnedCat={itemCatId(sheetItem)} onClose={() => setSheetId(null)}
          onRemove={() => { setSheetId(null); remove(sheetItem.id); }}
          onSave={(patch, learnCat) => {
            upd((prev) => prev.map((y) => (y.id === sheetItem.id ? { ...y, ...patch } : y)));
            if (learnCat) {
              const key = norm(patch.text || sheetItem.text);
              updWords((prev) => {
                const i = prev.findIndex((w) => (w.key || norm(w.text)) === key);
                const next = prev.slice();
                if (i >= 0) next[i] = { ...next[i], cat: learnCat };
                else next.push({ id: wordId(key), key, text: patch.text || sheetItem.text, cat: learnCat, n: 1, last: Date.now() });
                return next;
              });
              ctx.flash && ctx.flash(`Gemerkt: „${patch.text || sheetItem.text}" → ${catById(learnCat).name}`);
            }
            setSheetId(null);
          }} />
      )}

      {actions && (
        <ActionsSheet t={t} ctx={ctx} page={actions} setPage={setActions} lists={sortedLists} setLists={setLists} active={active}
          items={items} upd={upd} itemListId={itemListId} favs={favs} setFavs={setFavs} openCount={open.length} doneCount={done.length}
          onCheckAll={() => { checkAll(); setActions(null); }} onClearDone={() => { clearDone(); setActions(null); }} onClearAll={() => { setActions(null); clearAll(); }}
          setActiveList={setActiveList} />
      )}
    </div>
  );
}

function SuggRow({ t, icon, title, sub, onPick, first }) {
  return (
    <button onPointerDown={(e) => e.preventDefault()} onClick={onPick} style={{
      display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", background: "none", border: "none",
      borderTop: first ? "none" : `1px solid ${t.borderSoft}`, padding: "10px 14px", cursor: "pointer", fontFamily: "inherit", color: t.text, minHeight: 52,
    }}>
      <span style={{ fontSize: 20, width: 26, textAlign: "center", flex: "none" }}>{icon}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 16, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</span>
        <span style={{ display: "block", fontSize: 12.5, color: t.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span>
      </span>
      <span style={{ color: t.accentText, flex: "none" }}><Icon name="plus" size={20} /></span>
    </button>
  );
}

// Auf Modulebene (NICHT im Render-Body), sonst baut React die Zeile ständig neu.
function ItemRow({ t, ctx, x, first, onToggle, onRemove, onOpen }) {
  const who = ctx.userById && ctx.userById(x.addedBy);
  const q = fmtQty(x.qty, x.unit);
  return (
    <SwipeRow t={t} onRight={onToggle} onLeft={onRemove} rightLabel={x.done ? "Zurück" : "Erledigt"} leftLabel="Löschen"
      rightIcon={x.done ? "refresh" : "check"} style={{ borderTop: first ? "none" : `1px solid ${t.borderSoft}` }}>
      <div id={"hl-" + x.id} style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 12px 0 2px", minHeight: 52 }}>
        <button onClick={onToggle} aria-label={x.done ? `„${x.text}" wieder offen` : `„${x.text}" abhaken`} style={{
          width: 46, height: 48, border: "none", background: "none", cursor: "pointer", display: "grid", placeItems: "center", flex: "none", padding: 0,
        }}>
          <span style={{
            width: 25, height: 25, borderRadius: "50%", display: "grid", placeItems: "center",
            border: x.done ? "none" : `2px solid ${t.faint}`, background: x.done ? "#34C759" : "transparent", color: "#fff",
          }}>{x.done && <Icon name="check" size={15} stroke={3} />}</span>
        </button>
        <button onClick={onOpen} style={{
          flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", cursor: "pointer",
          fontFamily: "inherit", color: t.text, textAlign: "left", padding: "12px 0",
        }}>
          {q && <span style={{ flex: "none", fontSize: 13.5, fontWeight: 750, color: t.accentText, background: t.mode === "dark" ? "rgba(91,140,255,.16)" : "rgba(61,107,255,.10)", borderRadius: 8, padding: "2px 7px", fontVariantNumeric: "tabular-nums" }}>{q}</span>}
          <span style={{
            fontSize: 16.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            textDecoration: x.done ? "line-through" : "none", opacity: x.done ? 0.5 : 1,
          }}>{x.text}</span>
        </button>
        {who && <span title={`Eingetragen von ${who.name}`} style={{ flex: "none", display: "inline-flex" }}><Dot color={who.color} size={9} /></span>}
      </div>
    </SwipeRow>
  );
}

// Artikel bearbeiten: Name, Menge, Einheit, Rubrik (wird gemerkt), Liste
function ItemSheet({ t, ctx, x, lists, learnedCat, onClose, onSave, onRemove }) {
  const [name, setName] = useState(x.text);
  const [qty, setQty] = useState(x.qty ?? null);
  const [unit, setUnit] = useState(x.unit || "");
  const [cat, setCat] = useState(learnedCat);
  const [list, setList] = useState(x.list || (lists[0] && lists[0].id));
  const who = ctx.userById(x.addedBy);
  const step = (d) => {
    const s = unit === "g" ? 100 : (unit === "kg" || unit === "l") ? 0.5 : 1;
    const base = qty ?? (unit === "g" ? 0 : 1);
    let v = Math.round((base + d * s) * 100) / 100;
    if (v < s) v = s;
    setQty(!unit && v === 1 ? null : v);
  };
  function save() {
    const v = name.trim();
    if (!v) { ctx.flash("Bitte einen Namen eingeben.", "error"); return; }
    const patch = { text: v, qty: qty ?? null, unit, list };
    let learn = null;
    if (cat !== learnedCat || cat !== categorize(v, null)) { patch.cat = cat; if (cat !== learnedCat) learn = cat; }
    onSave(patch, learn);
  }
  const qLabel = qty == null ? (unit ? `1 ${unit}` : "1") : fmtQty(qty, unit) || String(qty);
  return (
    <Modal t={t} title="Artikel" onClose={onClose} onConfirm={save}>
      <div className="card" style={{ borderRadius: 20, padding: "2px 16px", marginBottom: 12 }}>
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" style={{
          width: "100%", border: "none", background: "transparent", color: t.text, outline: "none",
          fontSize: 21, fontWeight: 700, padding: "12px 0", fontFamily: "inherit",
        }} />
      </div>
      <Group t={t}>
        <Row t={t} label="Menge">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => step(-1)} aria-label="Weniger" style={roundBtn(t)}><Icon name="minus" size={18} /></button>
            <span style={{ minWidth: 56, textAlign: "center", fontWeight: 700, fontSize: 17, fontVariantNumeric: "tabular-nums" }}>{qLabel}</span>
            <button onClick={() => step(1)} aria-label="Mehr" style={roundBtn(t)}><Icon name="plus" size={18} /></button>
          </span>
        </Row>
        <Row t={t} last>
          <span className="hscroll" style={{ display: "flex", gap: 6, padding: "8px 0", flex: 1 }}>
            {(UNITS.includes(unit) ? UNITS : [...UNITS, unit]).map((u) => (
              <button key={u || "none"} onClick={() => setUnit(u)} aria-pressed={unit === u} style={{
                minWidth: 44, height: 34, borderRadius: 999, border: `1px solid ${unit === u ? t.accent : t.border}`, cursor: "pointer",
                background: unit === u ? t.accent : "transparent", color: unit === u ? "#fff" : t.text, fontFamily: "inherit", fontSize: 14, fontWeight: 650, padding: "0 10px", flex: "none",
              }}>{u || "Stück"}</button>
            ))}
          </span>
        </Row>
      </Group>
      <GroupLabel t={t}>Rubrik</GroupLabel>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginBottom: 6 }}>
        {SHOP_CATS.map((c) => {
          const on = cat === c.id;
          return (
            <button key={c.id} onClick={() => setCat(c.id)} aria-pressed={on} className={on ? "press" : "card press"} style={{
              display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderRadius: 14, cursor: "pointer", fontFamily: "inherit",
              fontSize: 14, fontWeight: on ? 700 : 550, textAlign: "left", color: on ? "#fff" : t.text, minHeight: 46,
              ...(on ? { background: t.accent, border: `1px solid ${t.accent}` } : {}),
            }}><span style={{ fontSize: 18 }}>{c.icon}</span><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</span></button>
          );
        })}
      </div>
      <div style={{ fontSize: 12.5, color: t.faint, margin: "0 4px 12px" }}>Eine geänderte Rubrik wird für diesen Artikel gemerkt – auch auf den anderen Geräten.</div>
      {lists.length > 1 && (
        <>
          <GroupLabel t={t}>Liste</GroupLabel>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            {lists.map((l) => <Pill key={l.id} t={t} active={list === l.id} onClick={() => setList(l.id)} style={{ minHeight: 36, fontSize: 14 }}>{l.name}</Pill>)}
          </div>
        </>
      )}
      {who && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: t.muted, margin: "4px 4px 14px" }}><UserAvatar user={who} size={20} />Eingetragen von {who.name}</div>}
      <Btn t={t} kind="ghost" onClick={onRemove} style={{ width: "100%", color: t.danger }}><Icon name="trash" size={17} />Artikel löschen</Btn>
    </Modal>
  );
}
function roundBtn(t) {
  return { width: 38, height: 38, borderRadius: "50%", border: `1px solid ${t.border}`, background: t.surface2, color: t.text, cursor: "pointer", display: "grid", placeItems: "center", padding: 0 };
}

// Aktionen: Listen verwalten, häufige Artikel, Laufweg, Sammel-Aktionen
function ActionsSheet({ t, ctx, page, setPage, lists, setLists, active, items, upd, itemListId, favs, setFavs, openCount, doneCount, onCheckAll, onClearDone, onClearAll, setActiveList }) {
  const [newList, setNewList] = useState("");
  const [newFav, setNewFav] = useState("");
  const titles = { main: "Einkaufsliste", lists: "Listen", favs: "Häufige Artikel", order: `Laufweg · ${active ? active.name : ""}` };
  const back = page !== "main" && (
    <button onClick={() => setPage("main")} style={{ display: "inline-flex", alignItems: "center", gap: 4, background: "none", border: "none", color: t.accentText, fontSize: 16, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", padding: "4px 0 12px" }}>
      <Icon name="chevronLeft" size={18} />Zurück
    </button>
  );

  function addList() {
    const v = newList.trim(); if (!v) return;
    const nl = { id: uid("list"), name: v };
    setLists([...lists, nl]); setNewList(""); setActiveList(nl.id);
  }
  function renameList(id, v) {
    const name = v.trim(); if (!name) return;
    setLists(lists.map((l) => (l.id === id ? { ...l, name } : l)));
  }
  function removeList(id) {
    if (lists.length <= 1) { ctx.flash("Mindestens eine Liste muss bleiben.", "warn"); return; }
    const target = lists.find((l) => l.id === id);
    if (!window.confirm(`Liste „${target ? target.name : ""}" löschen? Die Artikel werden verschoben.`)) return;
    const remaining = lists.filter((l) => l.id !== id);
    const fallback = (remaining.find((l) => (l.name || "").trim().toLowerCase() === "allgemein") || remaining[0]).id;
    if (items.some((x) => itemListId(x) === id)) upd((prev) => prev.map((x) => (itemListId(x) === id ? { ...x, list: fallback } : x)));
    setLists(remaining);
  }
  function addFav() {
    const v = newFav.trim(); if (!v) return;
    if (!favs.some((f) => f.text.toLowerCase() === v.toLowerCase())) setFavs([...favs, { id: uid("fav"), text: v.charAt(0).toUpperCase() + v.slice(1), cat: "" }]);
    setNewFav("");
  }
  const order = active && Array.isArray(active.catOrder) && active.catOrder.length ? [...active.catOrder.filter((id) => SHOP_CATS.some((c) => c.id === id)), ...DEFAULT_CAT_ORDER.filter((id) => !active.catOrder.includes(id))] : DEFAULT_CAT_ORDER;
  function move(i, d) {
    const j = i + d; if (j < 0 || j >= order.length || !active) return;
    const next = order.slice(); [next[i], next[j]] = [next[j], next[i]];
    setLists(lists.map((l) => (l.id === active.id ? { ...l, catOrder: next } : l)));
  }
  const inputS = { flex: 1, minWidth: 0, border: "none", background: "transparent", color: t.text, fontSize: 16, fontFamily: "inherit", outline: "none", padding: "14px 0" };

  return (
    <Modal t={t} title={titles[page]} onClose={() => setPage(null)}>
      {back}
      {page === "main" && (
        <>
          <Group t={t}>
            <Row t={t} icon={<Icon name="store" size={17} />} iconBg="#3D6BFF" label="Listen & Geschäfte" onClick={() => setPage("lists")}><Icon name="chevronRight" size={17} style={{ color: t.faint }} /></Row>
            <Row t={t} icon={<Icon name="sort" size={17} />} iconBg="#2FB57F" label={`Laufweg in „${active ? active.name : ""}"`} onClick={() => setPage("order")}><Icon name="chevronRight" size={17} style={{ color: t.faint }} /></Row>
            <Row t={t} icon={<Icon name="sparkles" size={17} />} iconBg="#FF9F0A" label="Häufige Artikel" last onClick={() => setPage("favs")}><Icon name="chevronRight" size={17} style={{ color: t.faint }} /></Row>
          </Group>
          <Group t={t}>
            <Row t={t} icon={<Icon name="checkAll" size={17} />} iconBg="#34C759" label={`Alle abhaken (${openCount})`} onClick={openCount ? onCheckAll : undefined} style={{ opacity: openCount ? 1 : 0.45 }} />
            <Row t={t} icon={<Icon name="check" size={17} />} iconBg="#8E8E93" label={`Erledigte entfernen (${doneCount})`} onClick={doneCount ? onClearDone : undefined} style={{ opacity: doneCount ? 1 : 0.45 }} />
            <Row t={t} icon={<Icon name="trash" size={17} />} iconBg="#FF3B30" danger label="Liste leeren" last onClick={onClearAll} />
          </Group>
        </>
      )}
      {page === "lists" && (
        <>
          <Group t={t}>
            {lists.map((l, i) => (
              <Row key={l.id} t={t}>
                <input defaultValue={l.name} aria-label={`Liste ${l.name} umbenennen`} onBlur={(e) => renameList(l.id, e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} style={inputS} />
                <span style={{ color: t.faint, fontSize: 14 }}>{items.filter((x) => !x.done && itemListId(x) === l.id).length}</span>
                <button onClick={() => removeList(l.id)} aria-label={`Liste ${l.name} löschen`} style={{ width: 40, height: 40, border: "none", background: "none", color: t.danger, cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="trash" size={17} /></button>
              </Row>
            ))}
            <Row t={t} last>
              <input value={newList} onChange={(e) => setNewList(e.target.value)} placeholder="Neue Liste, z. B. Hofer" aria-label="Neue Liste"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addList(); } }} style={inputS} />
              {newList.trim() && <button onClick={addList} style={{ background: "none", border: "none", color: t.accentText, fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>Hinzufügen</button>}
            </Row>
          </Group>
          <div style={{ fontSize: 13, color: t.faint, margin: "0 6px" }}>Namen antippen zum Umbenennen. Beim Löschen wandern die Artikel nach „Allgemein".</div>
        </>
      )}
      {page === "favs" && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
            {favs.slice().sort((a, b) => (a.text || "").localeCompare(b.text || "", "de")).map((f) => (
              <span key={f.id} className="glass-flat" style={{ display: "inline-flex", alignItems: "center", gap: 2, borderRadius: 999, padding: "0 4px 0 14px", fontSize: 15, fontWeight: 600, minHeight: 40 }}>
                {f.text}
                <button onClick={() => setFavs(favs.filter((x) => x.id !== f.id))} aria-label={`${f.text} entfernen`} style={{ width: 34, height: 34, border: "none", background: "none", color: t.faint, cursor: "pointer", display: "grid", placeItems: "center" }}><Icon name="x" size={15} /></button>
              </span>
            ))}
            {favs.length === 0 && <span style={{ color: t.faint, fontSize: 14 }}>Noch keine häufigen Artikel.</span>}
          </div>
          <Group t={t}>
            <Row t={t} last>
              <input value={newFav} onChange={(e) => setNewFav(e.target.value)} placeholder="Häufigen Artikel hinzufügen" aria-label="Häufigen Artikel hinzufügen"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addFav(); } }} style={inputS} />
              {newFav.trim() && <button onClick={addFav} style={{ background: "none", border: "none", color: t.accentText, fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit" }}>Hinzufügen</button>}
            </Row>
          </Group>
          <div style={{ fontSize: 13, color: t.faint, margin: "0 6px" }}>Erscheinen als Schnell-Knöpfe unter dem Eingabefeld – zusammen mit zuletzt Gekauftem.</div>
        </>
      )}
      {page === "order" && active && (
        <>
          <div style={{ fontSize: 14, color: t.muted, margin: "0 6px 10px" }}>So sortiert erscheinen die Rubriken in „{active.name}" – wie du durchs Geschäft gehst.</div>
          <Group t={t}>
            {order.map((id, i) => {
              const c = catById(id);
              return (
                <Row key={id} t={t} last={i === order.length - 1} style={{ minHeight: 48 }}>
                  <span style={{ fontSize: 19, width: 26, textAlign: "center" }}>{c.icon}</span>
                  <span style={{ flex: 1, fontWeight: 550 }}>{c.name}</span>
                  <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${c.name} nach oben`} style={{ ...roundBtn(t), width: 34, height: 34, opacity: i === 0 ? 0.3 : 1 }}><Icon name="up" size={16} /></button>
                  <button onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`${c.name} nach unten`} style={{ ...roundBtn(t), width: 34, height: 34, opacity: i === order.length - 1 ? 0.3 : 1 }}><Icon name="down" size={16} /></button>
                </Row>
              );
            })}
          </Group>
          <Btn t={t} kind="ghost" style={{ width: "100%" }} onClick={() => setLists(lists.map((l) => (l.id === active.id ? { ...l, catOrder: null } : l)))}>Standard-Reihenfolge</Btn>
        </>
      )}
    </Modal>
  );
}
