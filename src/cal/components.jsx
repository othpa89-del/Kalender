// ===========================================================================
//  components.jsx – wiederverwendbare UI-Bausteine im „Glass"-Look
// ===========================================================================
import React from "react";
import { createPortal } from "react-dom";
import {
  Search, Plus, X, Check, ChevronLeft, ChevronRight, ChevronDown, Sun, Moon, CalendarDays,
  BriefcaseBusiness, ListChecks, SlidersHorizontal, Download, Bell, MapPin, Users, Repeat, Clock,
  Flag, Sparkles, Trash2, RefreshCw, LogOut, Settings, Save, Lock, Tag, Paperclip, Navigation,
  ArrowUpDown, Minus, Ellipsis, Upload, ArrowUp, ArrowDown, CheckCheck, User, Store, SunMoon, Pencil, MessageCircle, ShoppingCart, CloudOff,
} from "lucide-react";
import { priorityById, occTimeLabel, eventColor, WEEKDAYS, parseISODate } from "./data.js";

// --- Scroll-Sperre hinter Dialogen ---------------------------------------
// iOS Safari ignoriert overflow:hidden am body – daher body fixieren und die
// Scrollposition merken. Zähler, weil Dialoge verschachtelt sein können.
let scrollLocks = 0, lockedY = 0;
function lockScroll() {
  if (scrollLocks++ > 0) return;
  lockedY = window.scrollY || 0;
  const b = document.body.style;
  b.position = "fixed"; b.top = `-${lockedY}px`; b.left = "0"; b.right = "0"; b.width = "100%";
}
function unlockScroll() {
  if (scrollLocks === 0 || --scrollLocks > 0) return;
  const b = document.body.style;
  b.position = ""; b.top = ""; b.left = ""; b.right = ""; b.width = "";
  window.scrollTo(0, lockedY);
}
export function useScrollLock(active = true) {
  React.useLayoutEffect(() => {
    if (!active) return;
    lockScroll();
    return unlockScroll;
  }, [active]);
}

// --- Icons (Lucide, Linienstil wie iOS SF Symbols) ----------------------
const ICONS = {
  search: Search, plus: Plus, x: X, check: Check, chevronLeft: ChevronLeft, chevronRight: ChevronRight,
  chevronDown: ChevronDown, sun: Sun, moon: Moon, sunMoon: SunMoon, calendar: CalendarDays, briefcase: BriefcaseBusiness,
  list: ListChecks, sliders: SlidersHorizontal, download: Download, upload: Upload, bell: Bell, pin: MapPin,
  users: Users, repeat: Repeat, clock: Clock, flag: Flag, sparkles: Sparkles, trash: Trash2, refresh: RefreshCw,
  logout: LogOut, settings: Settings, save: Save, lock: Lock, tag: Tag, clip: Paperclip, nav: Navigation,
  sort: ArrowUpDown, minus: Minus, more: Ellipsis, up: ArrowUp, down: ArrowDown, checkAll: CheckCheck,
  user: User, store: Store, edit: Pencil, comment: MessageCircle, cart: ShoppingCart, cloudOff: CloudOff,
};
export function Icon({ name, size = 20, stroke = 2, style }) {
  const C = ICONS[name];
  if (!C) return null;
  return <C aria-hidden="true" size={size} strokeWidth={stroke} style={{ display: "block", flex: "none", ...(style || {}) }} />;
}

// App-Logo: Kalenderblatt mit heutigem Wochentag und Tag.
export function AppLogo({ size = 34, accent = "#3D6BFF" }) {
  const d = new Date();
  const wd = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"][d.getDay()];
  return (
    <span aria-hidden="true" style={{
      width: size, height: size, borderRadius: size * 0.27, flex: "none", overflow: "hidden",
      display: "inline-flex", flexDirection: "column", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.35)",
    }}>
      <span style={{ background: accent, color: "#fff", fontSize: size * 0.24, fontWeight: 800, lineHeight: `${size * 0.32}px`, textAlign: "center", letterSpacing: ".04em" }}>{wd}</span>
      <span style={{ flex: 1, color: "#16233F", fontSize: size * 0.46, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", lineHeight: 1 }}>{d.getDate()}</span>
    </span>
  );
}

// --- Runder Glas-Knopf --------------------------------------------------
export function CircleBtn({ t, children, onClick, label, size = 42, accent, danger, style, badge, disabled }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} disabled={disabled} className={accent ? "press" : "glass press"} style={{
      width: size, height: size, borderRadius: "50%", flex: "none", padding: 0, cursor: disabled ? "default" : "pointer",
      display: "inline-flex", alignItems: "center", justifyContent: "center", position: "relative",
      color: accent ? "#fff" : danger ? t.danger : t.text, fontFamily: "inherit", opacity: disabled ? 0.45 : 1,
      ...(accent ? accentFill : {}), ...(style || {}),
    }}>
      {children}
      {badge ? <span style={{
        position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, padding: "0 5px",
        background: t.accent, color: "#fff", fontSize: 11, fontWeight: 800, lineHeight: "18px", textAlign: "center",
        boxShadow: "0 2px 6px rgba(0,0,0,.3)",
      }}>{badge}</span> : null}
    </button>
  );
}
export const accentFill = {
  background: "radial-gradient(120% 120% at 30% 15%, #7C9BFF 0%, #3D6BFF 45%, #2447D6 100%)",
  border: "1px solid rgba(255,255,255,.35)",
  boxShadow: "inset 0 1.5px 0 rgba(255,255,255,.5), inset 0 -6px 14px rgba(0,0,30,.22), 0 10px 26px rgba(61,107,255,.5)",
};

// --- Pillen-Knopf (Glas) -------------------------------------------------
export function Pill({ t, children, onClick, active, style, label, accent }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={active} className={accent ? "press" : "glass press"} style={{
      display: "inline-flex", alignItems: "center", gap: 6, minHeight: 40, padding: "0 14px", borderRadius: 999,
      fontFamily: "inherit", fontSize: 14.5, fontWeight: 650, cursor: "pointer", whiteSpace: "nowrap", flex: "none",
      color: accent ? "#fff" : t.text,
      ...(accent ? accentFill : active ? (t.mode === "dark"
        ? { background: t.segOn, boxShadow: `inset 0 1px 0 ${t.glassHi}, 0 2px 10px rgba(0,0,0,.15)` }
        : { background: "rgba(61,107,255,.13)", color: t.accentText, borderColor: "rgba(61,107,255,.42)", boxShadow: "inset 0 0 0 1px rgba(61,107,255,.42)" }) : {}),
      ...(style || {}),
    }}>{children}</button>
  );
}

// --- Segment-Umschalter (Glas) ------------------------------------------
export function Segmented({ t, options, value, onChange, small, style }) {
  return (
    <div role="tablist" className="glass" style={{ display: "flex", padding: 4, gap: 2, borderRadius: 999, ...(style || {}) }}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button key={o.id} role="tab" aria-selected={active} onClick={() => onChange(o.id)} style={{
            flex: "1 1 0", minWidth: 0, border: "none", borderRadius: 999, cursor: "pointer", fontFamily: "inherit",
            minHeight: small ? 34 : 38, padding: "0 8px", fontSize: small ? 13 : 14, fontWeight: active ? 700 : 600,
            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            background: active ? t.segOn : "transparent", color: active ? t.text : t.muted,
            boxShadow: active ? `inset 0 1px 0 ${t.glassHi}, 0 2px 8px rgba(0,0,0,.18)` : "none",
            display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5,
          }}>
            {o.label}
            {o.badge ? <span style={{ color: o.badgeColor || t.cEw, fontWeight: 800 }}>{o.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

// --- Große Überschrift (iOS Large Title) --------------------------------
export function LargeTitle({ t, title, sub, right, size = 34, style }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10, ...(style || {}) }}>
      <div style={{ minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: size, fontWeight: 800, letterSpacing: "-.025em", lineHeight: 1.08, color: t.text }}>{title}</h1>
        {sub && <div style={{ marginTop: 3, fontSize: 15, fontWeight: 500, color: t.muted }}>{sub}</div>}
      </div>
      {right && <div style={{ display: "flex", gap: 8, alignItems: "center", flex: "none" }}>{right}</div>}
    </div>
  );
}

// Abschnitts-Überschrift („Heute 3 ……… Tag öffnen")
export function SectionHead({ t, title, count, action, onAction, style }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "22px 4px 9px", ...(style || {}) }}>
      <h3 style={{ margin: 0, fontSize: 19, fontWeight: 750, letterSpacing: "-.01em", color: t.text }}>
        {title}{count != null && <span style={{ color: t.faint, fontWeight: 600, fontSize: 15, marginLeft: 7 }}>{count}</span>}
      </h3>
      {action && <button onClick={onAction} style={{
        background: "none", border: "none", color: t.accentText, fontSize: 14.5, fontWeight: 600, cursor: "pointer",
        fontFamily: "inherit", padding: "10px 0 10px 12px", margin: "-10px 0",
      }}>{action}</button>}
    </div>
  );
}
export function GroupLabel({ t, children, right, style }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12.5, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: t.muted, margin: "18px 6px 7px", ...(style || {}) }}>
      <span>{children}</span>{right && <span style={{ textTransform: "none", letterSpacing: 0 }}>{right}</span>}
    </div>
  );
}

// --- Modal / Sheet -------------------------------------------------------
// Am iPhone gleitet es als Sheet von unten herein (CSS in index.html), am
// iPad/Desktop erscheint es als schwebende Glas-Karte.
// Kopf: ✕ links, Titel mittig, optional ✓ rechts (onConfirm).
export function Modal({ t, title, onClose, children, footer, wide, tall, hasChanges, onConfirm, confirmLabel = "Speichern", confirmDisabled, headerRight }) {
  function requestClose() {
    if (hasChanges && hasChanges()) {
      if (typeof window !== "undefined" && !window.confirm("Änderungen verwerfen?")) return;
    }
    onClose();
  }
  useScrollLock();
  const foot = typeof footer === "function" ? footer(requestClose) : footer;
  const hasFooter = !!foot;
  const closeRef = React.useRef(requestClose);
  closeRef.current = requestClose;
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Per Portal direkt in .app-root: sonst sperrt der Stapelkontext des
  // Inhalts (.app-layer) den Dialog unter die schwebende Tab-Leiste.
  const host = typeof document !== "undefined" ? document.querySelector(".app-root") : null;
  const node = (
    <div className="modal-ovl" onClick={requestClose} style={{
      position: "fixed", inset: 0, background: t.mode === "dark" ? "rgba(0,0,0,.42)" : "rgba(10,20,40,.22)",
      WebkitBackdropFilter: "blur(3px)", backdropFilter: "blur(3px)", zIndex: 200,
      display: "flex", alignItems: "flex-start", justifyContent: "center",
      padding: "max(24px, env(safe-area-inset-top)) 16px 24px", overflowY: "auto",
    }}>
      <div className={tall ? "modal-dlg modal-dlg--tall" : "modal-dlg"} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}
        onClick={(e) => e.stopPropagation()} style={{
          width: "100%", maxWidth: wide ? 640 : 520, background: t.glassSheet, color: t.text,
          WebkitBackdropFilter: "blur(30px) saturate(180%)", backdropFilter: "blur(30px) saturate(180%)",
          borderRadius: 30, border: `1px solid ${t.glassBorder}`, boxShadow: `inset 0 1px 0 ${t.glassHi}, ${t.shadow}`,
          marginTop: 30, overflow: "hidden", position: "relative",
        }}>
        <div className="modal-head" style={{ position: "relative", padding: "10px 14px 8px", flex: "none" }}>
          <div aria-hidden style={{ width: 38, height: 5, borderRadius: 3, background: t.faint, opacity: 0.6, margin: "0 auto 8px" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CircleBtn t={t} onClick={requestClose} label="Schließen" size={40}><Icon name="x" size={20} /></CircleBtn>
            <div style={{ flex: 1, minWidth: 0, textAlign: "center", fontWeight: 700, fontSize: 17, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</div>
            {onConfirm ? (
              <CircleBtn t={t} onClick={onConfirm} label={confirmLabel} size={40} accent disabled={confirmDisabled}><Icon name="check" size={21} stroke={2.6} /></CircleBtn>
            ) : headerRight || <span style={{ width: 40, flex: "none" }} />}
          </div>
        </div>
        <div className={hasFooter ? "modal-body" : "modal-body modal-body--last"} style={{ padding: "8px 16px 18px" }}>{children}</div>
        {hasFooter && (
          <div className="modal-foot" style={{
            padding: "12px 16px", borderTop: `1px solid ${t.borderSoft}`,
            display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap",
          }}>{foot}</div>
        )}
      </div>
    </div>
  );
  return host ? createPortal(node, host) : node;
}

// --- Formularfeld ------------------------------------------------------
export function Field({ t, label, children, required, hint, dense, group }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag role={group ? "group" : undefined} aria-label={group && typeof label === "string" ? label : undefined}
      style={{ display: "block", marginBottom: dense ? 8 : 12 }}>
      <div style={{ fontSize: dense ? 12 : 12.5, fontWeight: 650, color: t.muted, marginBottom: dense ? 4 : 6, marginLeft: 2 }}>
        {label}{required && <span style={{ color: t.danger }}> *</span>}
      </div>
      {children}
      {hint && <div style={{ fontSize: 12, color: t.faint, marginTop: 5, marginLeft: 2 }}>{hint}</div>}
    </Tag>
  );
}

// 16px Schrift: sonst zoomt iOS beim Antippen in das Feld hinein.
export function inputStyle(t, dense) {
  return {
    width: "100%", maxWidth: "100%", minWidth: 0, boxSizing: "border-box",
    padding: dense ? "9px 12px" : "11px 14px", border: `1px solid ${t.border}`, borderRadius: 14,
    fontSize: 16, fontFamily: "inherit", background: t.input, color: t.text, outline: "none",
  };
}

export function Btn({ t, kind = "ghost", children, ...rest }) {
  const base = {
    padding: "10px 16px", borderRadius: 14, fontSize: 15, fontWeight: 650,
    cursor: "pointer", fontFamily: "inherit", border: "1px solid transparent", lineHeight: 1.1,
    minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6,
  };
  const styles = {
    primary: { ...base, ...accentFill, color: "#fff" },
    navy: { ...base, ...accentFill, color: "#fff" },
    ghost: { ...base, background: t.surface, color: t.text, border: `1px solid ${t.border}` },
    danger: { ...base, background: t.danger, color: "#fff" },
    soft: { ...base, background: t.chip, color: t.text, border: `1px solid ${t.borderSoft}` },
  };
  return <button {...rest} style={{ ...(styles[kind] || styles.ghost), ...(rest.style || {}) }}>{children}</button>;
}

// --- Datums-Navigation ‹ Heute › + Titel --------------------------------
export function DateNav({ t, title, onPrev, onNext, onToday, prevLabel = "Zurück", nextLabel = "Weiter", style }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, rowGap: 6, flexWrap: "wrap", ...(style || {}) }}>
      <NavGroup t={t} onPrev={onPrev} onNext={onNext} onToday={onToday} prevLabel={prevLabel} nextLabel={nextLabel} />
      <span aria-live="polite" style={{ fontWeight: 700, fontSize: 15.5, color: t.text, minWidth: 0 }}>{title}</span>
    </div>
  );
}
export function NavGroup({ t, onPrev, onNext, onToday, prevLabel = "Zurück", nextLabel = "Weiter" }) {
  const b = { background: "transparent", border: "none", color: t.text, cursor: "pointer", fontFamily: "inherit", minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center" };
  return (
    <div className="glass" style={{ display: "inline-flex", alignItems: "center", borderRadius: 999, flex: "none", padding: "0 2px" }}>
      <button onClick={onPrev} aria-label={prevLabel} title={prevLabel} style={{ ...b, width: 38 }}><Icon name="chevronLeft" size={20} /></button>
      <button onClick={onToday} style={{ ...b, padding: "0 6px", fontSize: 14.5, fontWeight: 650 }}>Heute</button>
      <button onClick={onNext} aria-label={nextLabel} title={nextLabel} style={{ ...b, width: 38 }}><Icon name="chevronRight" size={20} /></button>
    </div>
  );
}

// --- Gruppierte Liste (iOS Einstellungen-Stil) --------------------------
export function Group({ t, children, style }) {
  return <div className="card" style={{ borderRadius: 22, overflow: "hidden", marginBottom: 12, ...(style || {}) }}>{children}</div>;
}
export function Row({ t, icon, iconBg, label, children, onClick, last, style, danger }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} style={{
      display: "flex", alignItems: "center", gap: 12, padding: "0 14px", minHeight: 50, width: "100%",
      border: "none", borderBottom: last ? "none" : `1px solid ${t.borderSoft}`, background: "transparent",
      fontFamily: "inherit", fontSize: 16, color: danger ? t.danger : t.text, textAlign: "left", cursor: onClick ? "pointer" : "default",
      position: "relative", ...(style || {}),
    }}>
      {icon && <span style={{ width: 30, height: 30, borderRadius: 9, display: "grid", placeItems: "center", color: "#fff", background: iconBg || t.accent, flex: "none", fontSize: 16 }}>{icon}</span>}
      {label != null && <span style={{ flex: 1, minWidth: 0, fontWeight: 500 }}>{label}</span>}
      {children}
    </Tag>
  );
}
// Auswahl-Zeile: zeigt den Wert rechts, darüber liegt ein unsichtbares
// <select> – so öffnet sich die native iOS-Auswahl beim Antippen der Zeile.
export function SelectRow({ t, icon, iconBg, label, value, options, onChange, last, disabled, display }) {
  const cur = options.find(([v]) => String(v) === String(value));
  return (
    <Row t={t} icon={icon} iconBg={iconBg} label={label} last={last}>
      <span style={{ color: t.muted, display: "inline-flex", alignItems: "center", gap: 4, maxWidth: "58%", minWidth: 0 }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{display || (cur ? cur[1] : "–")}</span>
        <Icon name="chevronDown" size={16} style={{ opacity: 0.7 }} />
      </span>
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={{
        position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, fontSize: 16, cursor: "pointer",
      }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Row>
  );
}
// Datums-/Zeit-Pille: formatierter Text, darüber ein unsichtbares natives Feld.
export function DTPill({ t, type, value, onChange, min, invalid, label, placeholder }) {
  let text = value || placeholder || "–";
  if (type === "date" && value) {
    const d = parseISODate(value);
    text = `${WEEKDAYS[(d.getDay() + 6) % 7]} ${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
  }
  return (
    <span style={{
      position: "relative", display: "inline-flex", alignItems: "center", padding: "7px 11px", borderRadius: 11,
      background: t.surface2, border: `1px solid ${invalid ? t.danger : t.border}`, color: invalid ? t.danger : value ? t.text : t.accentText,
      fontSize: 15.5, fontWeight: 600, whiteSpace: "nowrap", flex: "none", fontVariantNumeric: "tabular-nums",
    }}>
      {text}
      <input type={type} value={value || ""} min={min} aria-label={label} aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)} style={{
          position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, fontSize: 16, minHeight: 0, cursor: "pointer",
        }} />
    </span>
  );
}
// iOS-Schalter
export function Toggle({ t, checked, onChange, label, disabled }) {
  return (
    <button role="switch" aria-checked={!!checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} style={{
      width: 51, height: 31, borderRadius: 16, border: "none", padding: 0, position: "relative", cursor: "pointer", flex: "none",
      background: checked ? "#34C759" : (t.mode === "dark" ? "rgba(255,255,255,.16)" : "rgba(15,27,48,.14)"), transition: "background .2s",
    }}>
      <span style={{
        position: "absolute", top: 2, left: checked ? 22 : 2, width: 27, height: 27, borderRadius: "50%", background: "#fff",
        boxShadow: "0 2px 6px rgba(0,0,0,.3)", transition: "left .2s cubic-bezier(.2,.8,.2,1)",
      }} />
    </button>
  );
}

// --- Toast -------------------------------------------------------------
export function Toast({ t, toast, bottom = 110 }) {
  if (!toast) return null;
  const tint = toast.kind === "error" ? "rgba(229,72,77,.92)" : toast.kind === "warn" ? "rgba(230,130,20,.92)" : null;
  return (
    <div role={toast.kind === "error" ? "alert" : "status"} className={tint ? "fade-up" : "glass fade-up"} style={{
      position: "fixed", left: 0, right: 0, margin: "0 auto", width: "max-content",
      bottom: `calc(${bottom}px + env(safe-area-inset-bottom))`, zIndex: 400,
      color: tint ? "#fff" : t.text, padding: "12px 18px", borderRadius: 18,
      fontSize: 14.5, fontWeight: 650, maxWidth: "90vw", textAlign: "center",
      ...(tint ? { background: tint, boxShadow: "0 10px 30px rgba(0,0,0,.35)" } : { background: t.glassSheet }),
    }}>{toast.msg}</div>
  );
}

// --- Suchtreffer anspringen -------------------------------------------
export function useHighlight(highlightId, onDone, notFoundMsg) {
  React.useEffect(() => {
    if (!highlightId) return;
    const raf = requestAnimationFrame(() => {
      const el = document.getElementById("hl-" + highlightId);
      if (!el) { if (notFoundMsg) notFoundMsg(); if (onDone) onDone(); return; }
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const prev = el.style.boxShadow;
      el.style.transition = "box-shadow .25s ease";
      el.style.boxShadow = "0 0 0 3px #3D6BFF";
      setTimeout(() => { el.style.boxShadow = prev; }, 2200);
      if (onDone) onDone();
    });
    return () => cancelAnimationFrame(raf);
  }, [highlightId]);
}

// --- Farbpunkt ---------------------------------------------------------
export function Dot({ color, size = 10 }) {
  return <span style={{ display: "inline-block", width: size, height: size, borderRadius: "50%", background: color, flex: "none" }} />;
}

// --- Benutzer-Avatar ---------------------------------------------------
export function initials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
}
export function UserAvatar({ user, size = 22, title }) {
  if (!user) return null;
  return (
    <span title={title || `Erstellt von ${user.name}`} style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      width: size, height: size, borderRadius: "50%", background: user.color,
      color: "#fff", fontSize: Math.round(size * 0.46), fontWeight: 750,
      flex: "none", lineHeight: 1, boxShadow: "0 1px 3px rgba(0,0,0,.25)",
    }}>{user.avatar ? user.avatar : initials(user.name)}</span>
  );
}

// --- Teilnehmer-Punkte -------------------------------------------------
export function ParticipantDots({ ev, ctx, size = 11, max = 4 }) {
  const ids = ev.participants || [];
  if (!ids.length) return null;
  const users = ids.map((id) => ctx.userById(id)).filter(Boolean).slice(0, max);
  if (!users.length) return null;
  return (
    <span title={"Dabei: " + users.map((u) => u.name).join(", ")} style={{ display: "inline-flex", alignItems: "center", flex: "none" }}>
      {users.map((u, i) => (
        <span key={u.id} style={{
          display: "inline-block", width: size, height: size, borderRadius: "50%", background: u.color,
          border: "1.5px solid rgba(255,255,255,.9)", marginLeft: i === 0 ? 0 : -3,
        }} />
      ))}
    </span>
  );
}

// =====================================================================
//  EventRow – Termin als Glas-Karte (Heute, Listen, Suche, Arbeit)
//  Zeitspalte · Farbstreifen (Bereich) · Titel · Zusatz · Ersteller
// =====================================================================
export function EventRow({ t, ev, ctx, onClick, dateLabel, meta, dim, conflict, badge }) {
  const type = ctx.typeById(ev.typeId);
  const icon = ev.icon || (type && type.icon) || "";
  const creator = ctx.userById(ev.creatorId);
  const color = eventColor(ev, t);
  const prio = ev.priority ? priorityById(ev.priority) : null;
  const timed = !ev.allDay && !((ev._span || 1) > 1 && !ev._spanStart && !ev._spanEnd);
  const multi = (ev._span || 1) > 1;
  const areaName = ctx.areaById(ev.areaId)?.name;
  const metaParts = meta != null ? [meta] : [
    ev.location ? <span key="l" style={{ display: "inline-flex", alignItems: "center", gap: 3 }}><Icon name="pin" size={12} />{ev.location}</span> : null,
    !ev.location && areaName ? areaName : null,
    multi ? (ev._spanStart ? "Beginn" : ev._spanEnd ? "Ende" : "läuft") : null,
  ].filter(Boolean);
  return (
    <button onClick={onClick} className="card press" style={{
      display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", padding: "11px 14px",
      borderRadius: 20, cursor: "pointer", fontFamily: "inherit", color: t.text, marginBottom: 8,
      opacity: dim ? 0.55 : 1, position: "relative",
      ...(conflict ? { borderColor: t.danger } : {}),
    }}>
      <span style={{ width: 4, alignSelf: "stretch", borderRadius: 3, background: color, flex: "none" }} />
      <span style={{ width: dateLabel ? 56 : 48, flex: "none", fontSize: 14, fontWeight: 650, lineHeight: 1.25, fontVariantNumeric: "tabular-nums" }}>
        {dateLabel ? <>{dateLabel}<span style={{ display: "block", color: t.faint, fontWeight: 500, fontSize: 12.5 }}>{timed ? ev.start : "ganzt."}</span></>
          : timed ? <>{ev._span > 1 && !ev._spanStart ? "–" : ev.start}<span style={{ display: "block", color: t.faint, fontWeight: 500, fontSize: 12.5 }}>{ev._span > 1 && !ev._spanEnd ? "" : ev.end}</span></>
            : <span style={{ fontSize: 12.5, color: t.muted }}>ganz&shy;tägig</span>}
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          {conflict && <span title="Überschneidung" style={{ flex: "none", fontSize: 13 }}>⚠️</span>}
          <span style={{ fontSize: 15.5, fontWeight: 650, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", letterSpacing: "-.005em" }}>
            {icon && <span aria-hidden style={{ marginRight: 5 }}>{icon}</span>}{ev.title || "(ohne Titel)"}
          </span>
          {ev.locked && <Icon name="lock" size={13} style={{ opacity: 0.7 }} />}
          {prio && <span title={prio.name} style={{ flex: "none", fontSize: 10 }}>{prio.dot}</span>}
        </span>
        {(metaParts.length > 0 || (ev.participants || []).length > 0 || (ev.recurrence && ev.recurrence.freq && ev.recurrence.freq !== "none")) && (
          <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2, fontSize: 12.5, color: t.muted, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden" }}>
            {metaParts.map((m, i) => <React.Fragment key={i}>{i > 0 && <span>·</span>}{m}</React.Fragment>)}
            {ev.recurrence && ev.recurrence.freq && ev.recurrence.freq !== "none" && <Icon name="repeat" size={12} />}
            {(ev.attachments || []).length > 0 && <Icon name="clip" size={12} />}
            <ParticipantDots ev={ev} ctx={ctx} size={10} />
          </span>
        )}
      </span>
      {badge}
      <UserAvatar user={creator} size={24} />
    </button>
  );
}
// Alter Name (wird noch an einzelnen Stellen verwendet)
export function EventChip({ t, ev, ctx, onClick, showDate, conflict }) {
  const d = showDate ? parseISODate(ev.date) : null;
  const dateLabel = d ? `${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}.${d.getMonth() + 1}.` : null;
  return <EventRow t={t} ev={ev} ctx={ctx} onClick={onClick} dateLabel={dateLabel} conflict={conflict} />;
}

// =====================================================================
//  Wischen
// =====================================================================
// Ganze Ansicht links/rechts wischen = blättern (Tag/Woche/Monat).
// touch-action: pan-y -> der Browser scrollt weiter senkrecht, waagrechte
// Bewegungen bekommen wir. Der Inhalt folgt dem Finger leicht gedämpft.
export function SwipeArea({ onPrev, onNext, children, animKey, style }) {
  const st = React.useRef(null);
  const [dx, setDx] = React.useState(0);
  const [dir, setDir] = React.useState(null);
  const lastKey = React.useRef(animKey);
  React.useEffect(() => { lastKey.current = animKey; }, [animKey]);
  function start(e) {
    const p = e.touches[0];
    st.current = { x: p.clientX, y: p.clientY, lock: null };
  }
  function move(e) {
    const s = st.current; if (!s) return;
    const p = e.touches[0];
    const mx = p.clientX - s.x, my = p.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.3) s.lock = "x";
      else if (Math.abs(my) > 10) s.lock = "y";
    }
    if (s.lock === "x") setDx(mx * 0.35);
  }
  function end(e) {
    const s = st.current; st.current = null;
    if (!s || s.lock !== "x") { setDx(0); return; }
    const p = e.changedTouches[0];
    const mx = p.clientX - s.x;
    setDx(0);
    if (mx < -60 && onNext) { setDir("l"); onNext(); }
    else if (mx > 60 && onPrev) { setDir("r"); onPrev(); }
  }
  return (
    <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={() => { st.current = null; setDx(0); }}
      style={{ touchAction: "pan-y", ...(style || {}) }}>
      <div key={animKey} className={dir === "l" ? "slide-l" : dir === "r" ? "slide-r" : undefined}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : "transform .2s ease" }}>
        {children}
      </div>
    </div>
  );
}

// Listen-Zeile wischen: nach rechts = Aktion links (z. B. abhaken),
// nach links = Aktion rechts (z. B. löschen).
export function SwipeRow({ t, children, onRight, onLeft, rightLabel, leftLabel, rightColor = "#2FB57F", leftColor = "#E5484D", rightIcon = "check", leftIcon = "trash", style }) {
  const st = React.useRef(null);
  const [dx, setDx] = React.useState(0);
  const [anim, setAnim] = React.useState(false);
  const TH = 76, MAX = 140;
  function start(e) { const p = e.touches[0]; st.current = { x: p.clientX, y: p.clientY, lock: null }; setAnim(false); }
  function move(e) {
    const s = st.current; if (!s) return;
    const p = e.touches[0]; const mx = p.clientX - s.x, my = p.clientY - s.y;
    if (!s.lock) {
      if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my) * 1.2) s.lock = "x";
      else if (Math.abs(my) > 8) s.lock = "y";
    }
    if (s.lock !== "x") return;
    let v = mx;
    if (v > 0 && !onRight) v = 0;
    if (v < 0 && !onLeft) v = 0;
    setDx(Math.max(-MAX, Math.min(MAX, v)));
  }
  function end() {
    const s = st.current; st.current = null; setAnim(true);
    if (!s || s.lock !== "x") { setDx(0); return; }
    if (dx >= TH && onRight) { setDx(0); onRight(); }
    else if (dx <= -TH && onLeft) { setDx(0); onLeft(); }
    else setDx(0);
  }
  const showR = dx > 0, showL = dx < 0;
  return (
    <div style={{ position: "relative", overflow: "hidden", ...(style || {}) }}>
      {(showR || showL) && (
        <div aria-hidden style={{
          position: "absolute", inset: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 18px",
          justifyContent: showR ? "flex-start" : "flex-end", color: "#fff", fontWeight: 700, fontSize: 14,
          background: showR ? rightColor : leftColor, opacity: Math.min(1, Math.abs(dx) / TH),
        }}>
          {showR ? <><Icon name={rightIcon} size={18} />{rightLabel}</> : <>{leftLabel}<Icon name={leftIcon} size={18} /></>}
        </div>
      )}
      <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={() => { st.current = null; setDx(0); }}
        style={{ position: "relative", touchAction: "pan-y", transform: `translateX(${dx}px)`, transition: anim ? "transform .2s ease" : "none", background: dx ? (t.mode === "dark" ? "#141d33" : "#f7f9fc") : "transparent" }}>
        {children}
      </div>
    </div>
  );
}

// Hex + Alpha -> rgba
export function hexA(hex, a) {
  const h = (hex || "#000000").replace("#", "");
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const r = parseInt(n.slice(0, 2), 16), g = parseInt(n.slice(2, 4), 16), b = parseInt(n.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
