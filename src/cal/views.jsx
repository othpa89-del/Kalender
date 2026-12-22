// ===========================================================================
//  views.jsx – Heute · Zeitraster (Tag / 3 Tage / Woche) · Monat · Arbeit
// ===========================================================================
import React from "react";
import {
  WEEKDAYS, WEEKDAYS_LONG, MONTHS,
  toISODate, parseISODate, addDays, startOfWeek, monthGrid, todayISO, isoWeek,
  timeToMin, minToTime, occTimeLabel, occurrencesInRange, WORK_CATEGORIES, workCategoryOf,
  eventColor, COLOR_LEGEND, appleMapsLink, fmtDuration, priorityById,
  bdayNext, bdayKind, deadlineStatus, deadlineCat, fmtDateDE,
} from "./data.js";
import { bdayLine } from "./Birthdays.jsx";
import { deadlineTone, deadlineWhen } from "./Deadlines.jsx";
import {
  EventRow, hexA, UserAvatar, Icon, SectionHead, Segmented, NavGroup, SwipeArea, Pill, Dot,
} from "./components.jsx";

const MONTHS_SHORT = ["Jän.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
const wdIdx = (d) => (d.getDay() + 6) % 7;
const dm = (iso) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`;

// Leeransicht
function Empty({ t, icon = "📅", text, children }) {
  return (
    <div className="card" style={{ textAlign: "center", color: t.muted, padding: "26px 16px", fontSize: 15, borderRadius: 22, marginBottom: 8 }}>
      <div style={{ fontSize: 28, marginBottom: 6 }}>{icon}</div>{text}
      {children}
    </div>
  );
}

// Cluster-basiertes Layout: nur zusammenhängend überlappende Termine teilen
// sich die Breite. conflict = mind. 2 Termine MIT Uhrzeit überschneiden sich.
function layoutDay(items) {
  const sorted = items.slice().sort((a, b) =>
    timeToMin(a.start) - timeToMin(b.start) || timeToMin(a.end) - timeToMin(b.end));
  const placed = [];
  let cluster = [], clusterEnd = -1;
  const flush = () => {
    if (!cluster.length) return;
    const lanes = [], cols = [];
    for (const ev of cluster) {
      const s = timeToMin(ev.start), e = Math.max(timeToMin(ev.end), s + 15);
      let lane = lanes.findIndex((end) => end <= s);
      if (lane === -1) { lane = lanes.length; lanes.push(e); } else lanes[lane] = e;
      cols.push({ ev, lane, s, e });
    }
    const colCount = Math.max(1, lanes.length);
    const conflict = cluster.filter((e) => !e.allDay).length > 1;
    for (const c of cols) placed.push({ ...c, colCount, conflict: conflict && !c.ev.allDay });
    cluster = []; clusterEnd = -1;
  };
  for (const ev of sorted) {
    const s = timeToMin(ev.start), e = Math.max(timeToMin(ev.end), s + 15);
    if (cluster.length && s < clusterEnd) { cluster.push(ev); clusterEnd = Math.max(clusterEnd, e); }
    else { flush(); cluster = [ev]; clusterEnd = e; }
  }
  flush();
  return placed;
}

// Pastell-Block (deckend, damit überlappende Blöcke sauber wirken)
function mixHex(a, b, r) {
  const p = (h) => { const n = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)); };
  const x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v * (1 - r) + y[i] * r).toString(16).padStart(2, "0")).join("");
}
export function softBlock(color, t) {
  const dark = t.mode === "dark";
  return {
    bg: mixHex(t.surfaceSolid, color, dark ? 0.32 : 0.16),
    ink: dark ? mixHex(color, "#FFFFFF", 0.62) : mixHex(color, "#000000", 0.42),
    stripe: color,
  };
}
const isMulti = (e) => (e._span || 1) > 1;
const evIcon = (ev, ctx) => ev.icon || ctx.typeById(ev.typeId)?.icon || "";

// Höhe bis zum unteren Bildschirmrand messen (Raster scrollt in sich)
function useFillHeight(ref, min, deps) {
  const [h, setH] = React.useState(min * 2);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setH(Math.max(min, Math.round(window.innerHeight - Math.max(0, r.top))));
    };
    measure();
    // Offline-Hinweis kann oben ein-/ausgeblendet werden -> neu messen
    const later = () => requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    window.addEventListener("ctc:sync", later);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("ctc:sync", later); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return h;
}

// =====================================================================
//  Wochenleiste (Tagesansicht): Mo–So zum schnellen Springen
// =====================================================================
function WeekStrip({ t, dateISO, occ, onPick }) {
  const ws = startOfWeek(parseISODate(dateISO));
  const today = todayISO();
  const has = new Set(occ.map((o) => o.date));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginBottom: 8 }}>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(ws, i), iso = toISODate(d);
        const sel = iso === dateISO, isT = iso === today;
        return (
          <button key={iso} onClick={() => onPick(iso)} aria-pressed={sel} aria-label={`${WEEKDAYS_LONG[i]} ${d.getDate()}.`} style={{
            background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: "2px 0",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 3, color: t.text,
          }}>
            <span style={{ fontSize: 11.5, fontWeight: 650, color: i >= 5 ? t.weekend : t.muted }}>{WEEKDAYS[i]}</span>
            <span style={{
              width: 34, height: 34, borderRadius: "50%", display: "grid", placeItems: "center",
              fontSize: 16.5, fontWeight: sel || isT ? 750 : 550,
              background: sel ? (isT ? t.accent : t.segOn) : "transparent",
              color: sel && isT ? "#fff" : isT ? t.accentText : t.text,
              boxShadow: sel && !isT ? `inset 0 1px 0 ${t.glassHi}, 0 2px 8px rgba(0,0,0,.15)` : "none",
            }}>{d.getDate()}</span>
            <span style={{ width: 5, height: 5, borderRadius: "50%", background: has.has(iso) ? t.faint : "transparent" }} />
          </button>
        );
      })}
    </div>
  );
}

// =====================================================================
//  ZEITRASTER – 1, 3 oder 7 Tage nebeneinander
//  Oben ganz-/mehrtägige Termine als Balken, darunter Termine als Blöcke.
//  Der Titel eines Blocks wandert beim Scrollen mit (bleibt lesbar, auch
//  wenn der Beginn schon oben aus dem Bild ist).
// =====================================================================
export function TimeGrid({ t, ctx, days, occ, onSelect, onPickDay, onCreateAt, wide, bottomPad = 0, dateISO, onPickDate }) {
  const n = days.length;
  const today = todayISO();
  const HOUR = n === 1 ? 60 : n === 3 ? 54 : wide ? 50 : 46;
  const narrowWeek = n === 7 && !wide;
  const timeColW = narrowWeek ? 28 : 44;
  const cols = `${timeColW}px repeat(${n}, minmax(0, 1fr))`;
  const sideBySide = n === 1 || wide;

  // Ganztägig / mehrtägig -> Balken
  const bars = [], seen = new Set();
  for (const e of occ) {
    if (!(e.allDay || isMulti(e)) || !days.includes(e.date)) continue;
    const k = e.id + "_" + e._occStart;
    if (seen.has(k)) continue; seen.add(k);
    const idxs = days.map((iso, i) => (occ.some((o) => o.id === e.id && o._occStart === e._occStart && o.date === iso) ? i : -1)).filter((i) => i >= 0);
    bars.push({ ev: e, start: Math.min(...idxs), end: Math.max(...idxs) });
  }
  bars.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
  const laneEnds = [];
  for (const b of bars) {
    let lane = laneEnds.findIndex((end) => end < b.start);
    if (lane === -1) { lane = laneEnds.length; laneEnds.push(b.end); } else laneEnds[lane] = b.end;
    b.lane = lane;
  }
  const timed = days.map((iso) => layoutDay(occ.filter((e) => e.date === iso && !e.allDay && !isMulti(e))));

  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => { const iv = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(iv); }, []);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowIdx = days.indexOf(today);

  const scrollRef = React.useRef(null);
  const gridH = useFillHeight(scrollRef, HOUR * 5, [laneEnds.length, n, wide]);
  const [st, setSt] = React.useState(0);
  const raf = React.useRef(0);
  function onScroll() {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => { if (scrollRef.current) setSt(scrollRef.current.scrollTop); });
  }
  // Beim Öffnen und Blättern an eine sinnvolle Stelle springen
  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const starts = timed.flat().map((p) => p.s);
    const target = nowIdx >= 0 ? nowMin - 90 : starts.length ? Math.min(...starts) - 30 : 7 * 60;
    el.scrollTop = Math.max(0, (target / 60) * HOUR);
    setSt(el.scrollTop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0], n]);

  function createAt(e, iso) {
    if (!onCreateAt) return;
    const r = e.currentTarget.getBoundingClientRect();
    const min = Math.max(0, Math.min(23 * 60, Math.floor(((e.clientY - r.top) / HOUR) * 2) * 30));
    onCreateAt(iso, minToTime(min));
  }

  const titleSize = n === 1 ? 15 : n === 3 ? 13 : wide ? 12.5 : 11;
  return (
    <div>
      {n === 1 && <WeekStrip t={t} dateISO={days[0]} occ={occ} onPick={onPickDate || (() => {})} />}
      {n > 1 && (
        <div style={{ display: "grid", gridTemplateColumns: cols, paddingBottom: 6 }}>
          <div style={{ fontSize: 10.5, fontWeight: 650, color: t.faint, alignSelf: "end", paddingBottom: 6, textAlign: "center" }}>KW{narrowWeek ? "" : " "}{isoWeek(days[0])}</div>
          {days.map((iso) => {
            const d = parseISODate(iso), wd = wdIdx(d), isT = iso === today;
            return (
              <button key={iso} onClick={() => onPickDay && onPickDay(iso)} aria-label={`${WEEKDAYS_LONG[wd]} ${d.getDate()}. – Tagesansicht`} style={{
                background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", padding: "2px 0", color: t.text,
                display: "flex", flexDirection: n === 3 ? "row" : "column", alignItems: "center", justifyContent: "center", gap: n === 3 ? 6 : 2, minHeight: 44,
              }}>
                <span style={{ fontSize: n === 3 ? 14 : 11, fontWeight: 650, color: wd >= 5 ? t.weekend : t.muted }}>{WEEKDAYS[wd]}</span>
                <span style={{
                  fontSize: n === 3 ? 17 : 15, fontWeight: isT ? 800 : 650, minWidth: 30, height: 30, lineHeight: "30px", borderRadius: 15, padding: "0 4px",
                  textAlign: "center", background: isT ? t.accent : "transparent", color: isT ? "#fff" : wd >= 5 ? t.weekend : t.text,
                }}>{d.getDate()}</span>
              </button>
            );
          })}
        </div>
      )}
      {bars.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: cols, gridAutoRows: n === 1 ? 30 : 24, rowGap: 4, marginBottom: 6 }}>
          {bars.map((b) => {
            const sb = softBlock(eventColor(b.ev, t), t);
            const ic = evIcon(b.ev, ctx);
            return (
              <button key={b.ev.id + b.ev._occStart} onClick={() => onSelect(b.ev)} title={`${b.ev.title || "(ohne Titel)"} · ${occTimeLabel(b.ev)}`} style={{
                gridColumn: `${b.start + 2} / ${b.end + 3}`, gridRow: b.lane + 1, minWidth: 0,
                background: sb.bg, color: sb.ink, border: "none", borderLeft: `3px solid ${sb.stripe}`, borderRadius: 7, margin: "0 1px",
                fontSize: n === 1 ? 14 : narrowWeek ? 10.5 : 12, fontWeight: 650, padding: "0 6px", overflow: "hidden", whiteSpace: "nowrap",
                textOverflow: "ellipsis", cursor: "pointer", fontFamily: "inherit", textAlign: "left",
              }}>{ic && <span aria-hidden style={{ fontWeight: 400 }}>{ic} </span>}{b.ev.title || "(ohne Titel)"}</button>
            );
          })}
        </div>
      )}
      <div ref={scrollRef} onScroll={onScroll} className="noscrollbar" style={{
        height: gridH, overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch",
        borderTop: `1px solid ${t.borderSoft}`, margin: "0 -2px", padding: "0 2px",
      }}>
        <div style={{ position: "relative", display: "grid", gridTemplateColumns: cols, paddingTop: 8, paddingBottom: bottomPad }}>
          {/* Uhrzeiten */}
          <div>
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} style={{ height: HOUR, position: "relative" }}>
                <span style={{
                  position: "absolute", top: 0, right: narrowWeek ? 4 : 8, transform: "translateY(-50%)",
                  fontSize: narrowWeek ? 10 : 11.5, color: t.faint, fontWeight: 600, lineHeight: 1, fontVariantNumeric: "tabular-nums",
                  opacity: nowIdx >= 0 && Math.abs(nowMin - h * 60) < 14 && !narrowWeek ? 0 : 1,
                }}>{narrowWeek ? String(h).padStart(2, "0") : `${String(h).padStart(2, "0")}:00`}</span>
              </div>
            ))}
            {nowIdx >= 0 && !narrowWeek && (
              <span style={{
                position: "absolute", left: 0, top: 8 + (nowMin / 60) * HOUR, transform: "translateY(-50%)", zIndex: 6,
                background: t.danger, color: "#fff", fontSize: 10.5, fontWeight: 750, borderRadius: 7, padding: "2px 4px",
                fontVariantNumeric: "tabular-nums", lineHeight: 1.1,
              }}>{minToTime(nowMin)}</span>
            )}
          </div>
          {days.map((iso, di) => {
            const wd = wdIdx(parseISODate(iso));
            return (
              <div key={iso} onClick={(e) => createAt(e, iso)} style={{
                position: "relative", borderLeft: n > 1 ? `1px solid ${t.borderSoft}` : "none",
                background: n > 1 && iso === today ? t.todayBg : n > 1 && wd >= 5 ? hexA(t.weekend, t.mode === "dark" ? 0.05 : 0.04) : "transparent",
              }}>
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} style={{ height: HOUR, borderTop: `1px solid ${t.borderSoft}`, position: "relative" }}>
                    {!narrowWeek && <div style={{ position: "absolute", left: 0, right: 0, top: HOUR / 2, borderTop: `1px dashed ${t.mode === "dark" ? "rgba(255,255,255,.035)" : "rgba(15,27,48,.04)"}` }} />}
                  </div>
                ))}
                {timed[di].map(({ ev, lane, s, e, colCount, conflict }, i) => {
                  const top = (s / 60) * HOUR;
                  const height = Math.max(((e - s) / 60) * HOUR - 2, n === 7 ? 18 : 22);
                  let left, w;
                  if (sideBySide) { w = 100 / colCount; left = lane * w; }
                  else { const indent = colCount > 1 ? Math.min(30, 60 / (colCount - 1)) : 0; left = lane * indent; w = 100 - left; }
                  const sb = softBlock(eventColor(ev, t), t);
                  const ic = evIcon(ev, ctx);
                  const roomy = height >= 40;
                  // „Mitwandernder" Titel: ist der Block oben angeschnitten, rutscht
                  // die Beschriftung an den sichtbaren Rand (sticky ohne CSS-sticky).
                  const visTop = st - 8;
                  const LBL = roomy ? (n === 7 ? 46 : 40) : 20;
                  const shift = roomy && visTop > top ? Math.max(0, Math.min(visTop - top, height - LBL)) : 0;
                  const creator = n === 1 ? ctx.userById(ev.creatorId) : null;
                  return (
                    <button key={ev.id + i} onClick={(x) => { x.stopPropagation(); onSelect(ev); }}
                      aria-label={`${ev.title || "(ohne Titel)"}, ${occTimeLabel(ev)}${conflict ? ", Überschneidung" : ""}`} style={{
                        position: "absolute", top, height, left: `calc(${left}% + 1px)`, width: `calc(${w}% - 3px)`,
                        background: sb.bg, color: sb.ink, borderRadius: n === 7 ? 6 : 9,
                        border: conflict ? `1.5px solid ${t.danger}` : "none", borderLeft: `3px solid ${sb.stripe}`,
                        boxShadow: lane > 0 && !sideBySide ? `0 0 0 1.5px ${t.surfaceSolid}` : "none",
                        padding: n === 7 ? "2px 3px" : "4px 7px", overflow: "hidden", textAlign: "left", cursor: "pointer", fontFamily: "inherit",
                        zIndex: 1 + lane, display: "flex", flexDirection: "column", justifyContent: "flex-start", alignItems: "stretch",
                      }}>
                      <div style={{ transform: shift ? `translateY(${shift}px)` : undefined, display: "flex", flexDirection: "column", gap: 1 }}>
                        {roomy ? (
                          <>
                            <span style={{ fontSize: n === 7 ? 9.5 : 11.5, fontWeight: 650, opacity: 0.85, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums" }}>
                              {conflict ? "⚠️ " : ""}{shift ? "↑ " : ""}{n === 7 ? ev.start : `${ev.start}–${ev.end}`}
                            </span>
                            <span lang="de" style={{
                              fontSize: titleSize, fontWeight: 700, lineHeight: 1.18, overflowWrap: n === 7 ? "anywhere" : "break-word",
                              hyphens: "auto", WebkitHyphens: "auto", display: "-webkit-box", WebkitBoxOrient: "vertical",
                              WebkitLineClamp: Math.max(1, Math.floor((height - 18) / (titleSize * 1.2))), overflow: "hidden",
                            }}>{ic && n < 7 && <span aria-hidden style={{ fontWeight: 400 }}>{ic} </span>}{ev.title || "(ohne Titel)"}</span>
                            {n === 1 && height >= 70 && (ev.location || creator) && (
                              <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, opacity: 0.85, marginTop: 2 }}>
                                {ev.location && <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>📍 {ev.location}</span>}
                                <span style={{ flex: 1 }} />
                                {creator && <UserAvatar user={creator} size={18} />}
                              </span>
                            )}
                          </>
                        ) : (
                          <span style={{ fontSize: n === 7 ? 10 : 12, fontWeight: 700, lineHeight: `${Math.min(16, height - 4)}px`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {n < 7 && <span style={{ fontWeight: 600, opacity: 0.8 }}>{ev.start} </span>}{ev.title || "(ohne Titel)"}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                {di === nowIdx && (
                  <div style={{ position: "absolute", left: 0, right: 0, top: (nowMin / 60) * HOUR, height: 2, background: t.danger, zIndex: 5, pointerEvents: "none" }}>
                    <span style={{ position: "absolute", left: -4, top: -3, width: 8, height: 8, borderRadius: "50%", background: t.danger }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
//  MONAT
//  iPhone: kompaktes Raster mit Farbpunkten (+ Balken für mehrtägige
//  Termine), darunter die Termine des gewählten Tages.
//  iPad: große Zellen mit Balken (ganztägig) und Zeilen (mit Uhrzeit).
// =====================================================================
function weekRuns(weekDays, byDay) {
  const isoList = weekDays.map(toISODate);
  const idxOf = {}; isoList.forEach((iso, i) => { idxOf[iso] = i; });
  const per = {};
  isoList.forEach((iso) => {
    (byDay[iso] || []).forEach((o) => {
      const key = o.id + "|" + (o._occStart || o.date);
      (per[key] = per[key] || []).push({ idx: idxOf[iso], o });
    });
  });
  const runs = [];
  Object.values(per).forEach((arr) => {
    arr.sort((a, b) => a.idx - b.idx);
    let start = null, prev = null, rep = null;
    arr.forEach((c) => {
      if (start === null) { start = prev = c.idx; rep = c.o; }
      else if (c.idx === prev + 1) prev = c.idx;
      else { runs.push({ startIdx: start, span: prev - start + 1, ev: rep }); start = prev = c.idx; rep = c.o; }
    });
    if (start !== null) runs.push({ startIdx: start, span: prev - start + 1, ev: rep });
  });
  runs.sort((a, b) => a.startIdx - b.startIdx || b.span - a.span || timeToMin(a.ev.start) - timeToMin(b.ev.start));
  return runs;
}
function placeLanes(runs, maxLanes) {
  const lanes = [], placed = [], overflow = {};
  runs.forEach((r) => {
    const end = r.startIdx + r.span - 1;
    let lane = lanes.findIndex((ranges) => ranges.every(([s, e]) => r.startIdx > e || end < s));
    if (lane === -1) { lane = lanes.length; lanes.push([]); }
    if (lane < maxLanes) { lanes[lane].push([r.startIdx, end]); placed.push({ ...r, lane }); }
    else for (let i = r.startIdx; i <= end; i++) overflow[i] = (overflow[i] || 0) + 1;
  });
  return { placed, overflow, laneCount: Math.min(maxLanes, lanes.length) };
}

export function Legend({ t, style }) {
  return (
    <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap", fontSize: 12, color: t.muted, ...(style || {}) }}>
      {COLOR_LEGEND.map((c) => (
        <span key={c.key} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Dot color={t[c.key]} size={9} />{c.label}</span>
      ))}
    </div>
  );
}

export function MonthView({ t, ctx, dateISO, occ, onSelect, onPickDay, onSelectDay, onCreateAt, wide, legend = true }) {
  const cur = parseISODate(dateISO);
  const year = cur.getFullYear(), month = cur.getMonth();
  const grid = monthGrid(year, month);
  const today = todayISO();
  const weeks = Math.round(grid.length / 7);
  const byDay = {};
  for (const e of occ) (byDay[e.date] = byDay[e.date] || []).push(e);

  const kwW = wide ? 30 : 20;
  const cols = `${kwW}px repeat(7, minmax(0, 1fr))`;

  const head = (
    <div style={{ display: "grid", gridTemplateColumns: cols, marginBottom: 4 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: t.faint, textAlign: "center", alignSelf: "center" }}>KW</div>
      {WEEKDAYS.map((w, i) => (
        <div key={w} style={{ textAlign: "center", fontSize: 12, fontWeight: 650, color: i >= 5 ? t.weekend : t.muted }}>{w}</div>
      ))}
    </div>
  );

  if (wide) {
    return (
      <div>
        {head}
        <div className="card" style={{ borderRadius: 22, overflow: "hidden" }}>
          {Array.from({ length: weeks }, (_, w) => {
            const wDays = grid.slice(w * 7, w * 7 + 7);
            const runs = weekRuns(wDays, byDay);
            const { placed, overflow } = placeLanes(runs, 4);
            return (
              <div key={w} style={{ display: "grid", gridTemplateColumns: cols, gridTemplateRows: `30px repeat(4, 22px) 18px`, borderTop: w ? `1px solid ${t.borderSoft}` : "none", position: "relative", paddingBottom: 4 }}>
                <div style={{ gridRow: "1 / -1", gridColumn: 1, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 650, color: t.faint, background: t.mode === "dark" ? "rgba(255,255,255,.03)" : "rgba(15,27,48,.03)" }}>{isoWeek(toISODate(wDays[0]))}</div>
                {wDays.map((d, i) => {
                  const iso = toISODate(d), inM = d.getMonth() === month, isT = iso === today, wd = i;
                  return (
                    <div key={iso} onClick={() => onCreateAt && onCreateAt(iso, "09:00")} style={{
                      gridRow: "1 / -1", gridColumn: i + 2, borderLeft: `1px solid ${t.borderSoft}`,
                      background: wd >= 5 ? hexA(t.weekend, t.mode === "dark" ? 0.05 : 0.035) : "transparent", cursor: onCreateAt ? "copy" : "default",
                    }}>
                      <button onClick={(e) => { e.stopPropagation(); onPickDay(iso); }} title="Tagesansicht" style={{
                        margin: "4px 0 0 6px", minWidth: 26, height: 26, borderRadius: 13, border: "none", cursor: "pointer", fontFamily: "inherit",
                        background: isT ? t.accent : "transparent", color: isT ? "#fff" : !inM ? t.faint : wd >= 5 ? t.weekend : t.text,
                        fontSize: 14, fontWeight: isT ? 800 : 600, padding: "0 6px", opacity: inM ? 1 : 0.6,
                      }}>{d.getDate()}</button>
                    </div>
                  );
                })}
                {placed.map((p, i) => {
                  const col = eventColor(p.ev, t);
                  const bar = p.ev.allDay || isMulti(p.ev);
                  const sb = softBlock(col, t);
                  return (
                    <button key={p.ev.id + "_" + p.startIdx + "_" + i} onClick={() => onSelect(p.ev)} title={`${p.ev.title || "(ohne Titel)"} · ${occTimeLabel(p.ev)}`} style={{
                      gridColumn: `${p.startIdx + 2} / span ${p.span}`, gridRow: p.lane + 2, zIndex: 1, minWidth: 0,
                      margin: "1px 3px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit",
                      fontSize: 12, fontWeight: 600, textAlign: "left", padding: "0 6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      display: "flex", alignItems: "center", gap: 5,
                      ...(bar ? { background: sb.bg, color: sb.ink, borderLeft: `3px solid ${sb.stripe}` } : { background: "transparent", color: t.text }),
                    }}>
                      {!bar && <Dot color={col} size={7} />}
                      {!bar && <span style={{ color: t.muted, fontVariantNumeric: "tabular-nums", flex: "none" }}>{p.ev.start}</span>}
                      {evIcon(p.ev, ctx) && <span aria-hidden style={{ flex: "none", fontSize: 12 }}>{evIcon(p.ev, ctx)}</span>}
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{p.ev.title || "(ohne Titel)"}</span>
                    </button>
                  );
                })}
                {Object.keys(overflow).map((idx) => (
                  <button key={"of" + idx} onClick={() => onPickDay(toISODate(wDays[Number(idx)]))} style={{
                    gridColumn: `${Number(idx) + 2} / span 1`, gridRow: 6, zIndex: 1, fontSize: 11.5, fontWeight: 700, color: t.accentText,
                    background: "none", border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left", padding: "0 9px",
                  }}>+{overflow[idx]} weitere</button>
                ))}
              </div>
            );
          })}
        </div>
        {legend && <Legend t={t} style={{ marginTop: 12 }} />}
      </div>
    );
  }

  // ---- iPhone ----
  const selItems = (byDay[dateISO] || []);
  const selD = parseISODate(dateISO);
  return (
    <div>
      {head}
      <div className="card" style={{ borderRadius: 22, padding: "4px 0 6px" }}>
        {Array.from({ length: weeks }, (_, w) => {
          const wDays = grid.slice(w * 7, w * 7 + 7);
          // Mehrtägige Termine als Balken mit Icon + Titel, alle anderen als Icons
          const multiRuns = weekRuns(wDays, Object.fromEntries(wDays.map((d) => {
            const iso = toISODate(d); return [iso, (byDay[iso] || []).filter(isMulti)];
          })));
          const { placed, overflow } = placeLanes(multiRuns, 2);
          const laneCount = placed.reduce((m, p) => Math.max(m, p.lane + 1), 0);
          return (
            <div key={w} style={{ display: "grid", gridTemplateColumns: cols, gridTemplateRows: `36px 19px${laneCount ? ` repeat(${laneCount}, 17px)` : ""} 6px`, position: "relative" }}>
              <div style={{ gridRow: "1 / -1", gridColumn: 1, display: "grid", placeItems: "center", fontSize: 10, fontWeight: 650, color: t.faint }}>{isoWeek(toISODate(wDays[0]))}</div>
              {wDays.map((d, i) => {
                const iso = toISODate(d), inM = d.getMonth() === month, isT = iso === today, sel = iso === dateISO;
                const singles = (byDay[iso] || []).filter((o) => !isMulti(o));
                const shown = singles.length > 3 ? singles.slice(0, 2) : singles;
                const more = singles.length - shown.length + (overflow[i] || 0);
                return (
                  <button key={iso} onClick={() => onSelectDay(iso)} aria-pressed={sel} aria-label={`${d.getDate()}. ${MONTHS[d.getMonth()]}, ${(byDay[iso] || []).length} Termine`} style={{
                    gridRow: "1 / -1", gridColumn: i + 2, background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
                    display: "flex", flexDirection: "column", alignItems: "center", padding: "3px 0 0", gap: 1, minWidth: 0,
                  }}>
                    <span style={{
                      width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 16, flex: "none",
                      fontWeight: isT || sel ? 750 : 550,
                      background: sel ? (isT ? t.accent : t.segOn) : "transparent",
                      boxShadow: sel && !isT ? `inset 0 1px 0 ${t.glassHi}, 0 2px 8px rgba(0,0,0,.15)` : "none",
                      color: sel && isT ? "#fff" : isT ? t.accentText : !inM ? t.faint : i >= 5 ? t.weekend : t.text, opacity: inM ? 1 : 0.55,
                    }}>{d.getDate()}</span>
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 0, height: 18, width: "100%", overflow: "hidden", opacity: inM ? 1 : 0.5 }}>
                      {shown.map((o, k) => {
                        const ic = evIcon(o, ctx);
                        return ic
                          ? <span key={k} aria-hidden style={{ fontSize: shown.length > 2 ? 11.5 : 13, lineHeight: "18px", flex: "none", letterSpacing: 0 }}>{ic}</span>
                          : <span key={k} style={{ width: 6, height: 6, margin: "0 2px", borderRadius: "50%", background: eventColor(o, t), flex: "none" }} />;
                      })}
                      {more > 0 && <span style={{ fontSize: 9.5, fontWeight: 750, color: t.muted, flex: "none", marginLeft: 1 }}>+{more}</span>}
                    </span>
                  </button>
                );
              })}
              {placed.map((p, i) => {
                const col = eventColor(p.ev, t), sb = softBlock(col, t), ic = evIcon(p.ev, ctx);
                return (
                  <span key={i} aria-hidden style={{
                    gridColumn: `${p.startIdx + 2} / span ${p.span}`, gridRow: p.lane + 3, alignSelf: "center", height: 15, minWidth: 0,
                    borderRadius: 5, margin: "0 2px", background: sb.bg, color: sb.ink, borderLeft: `2.5px solid ${sb.stripe}`,
                    pointerEvents: "none", zIndex: 1, display: "flex", alignItems: "center", gap: 2, padding: "0 3px",
                    fontSize: 10, fontWeight: 650, lineHeight: "15px", whiteSpace: "nowrap", overflow: "hidden",
                  }}>
                    {ic && <span style={{ fontSize: 10.5, flex: "none" }}>{ic}</span>}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{p.ev.title || ""}</span>
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <SectionHead t={t} title={`${WEEKDAYS_LONG[wdIdx(selD)]}, ${selD.getDate()}. ${MONTHS[selD.getMonth()]}`} count={selItems.length || null}
        action="Tag öffnen" onAction={() => onPickDay(dateISO)} />
      {selItems.length === 0
        ? <Empty t={t} icon="🗓️" text="Keine Termine an diesem Tag.">
            {onCreateAt && <div style={{ marginTop: 12 }}><Pill t={t} onClick={() => onCreateAt(dateISO, "09:00")}><Icon name="plus" size={17} />Termin eintragen</Pill></div>}
          </Empty>
        : selItems.map((ev, i) => <EventRow key={ev.id + i} t={t} ev={ev} ctx={ctx} onClick={() => onSelect(ev)} />)}
      {legend && <Legend t={t} style={{ marginTop: 14 }} />}
    </div>
  );
}

// =====================================================================
//  HEUTE
// =====================================================================
function relTime(ts) {
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  const h = Math.floor(min / 60);
  if (h < 24) return `vor ${h} Std.`;
  return Math.floor(h / 24) === 1 ? "gestern" : `vor ${Math.floor(h / 24)} Tagen`;
}
function startDate(o) { return new Date(`${o._occStart || o.date}T${o.allDay ? "00:00" : o.start || "00:00"}:00`); }
function endDate(o) {
  const s = parseISODate(o._occStart || o.date);
  const e = addDays(s, (o._span || 1) - 1);
  return new Date(`${toISODate(e)}T${o.allDay ? "23:59" : o.end || "23:59"}:00`);
}
function countdown(ms) {
  const min = Math.max(0, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "1 Tag" : `${d} Tagen`;
}

export function TodayView({ t, ctx, events, tasks, setTasks, gossip = [], shoppingOpen = 0, deadlines = [], bdays = [], onSelect, onOpenList, onPickDay, wide }) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => { const iv = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(iv); }, []);
  const today = todayISO();
  const base = parseISODate(today);
  const tomorrow = toISODate(addDays(base, 1));
  const weekEnd = toISODate(addDays(base, 7));
  const occ = React.useMemo(() => occurrencesInRange(events, today, weekEnd), [events, today, weekEnd]);

  const todays = occ.filter((e) => e.date === today);
  const tomorrows = occ.filter((e) => e.date === tomorrow);
  const later = [], seenL = new Set();
  for (const o of occ) {
    if (o.date <= tomorrow) continue;
    const k = o.id + "_" + o._occStart; if (seenL.has(k)) continue; seenL.add(k);
    later.push(o);
  }

  // „Als Nächstes": läuft gerade oder beginnt als Nächstes (mit Uhrzeit)
  const nowMs = now.getTime();
  const candidates = [], seenN = new Set();
  for (const o of occ) {
    if (o.allDay) continue;
    const k = o.id + "_" + o._occStart; if (seenN.has(k)) continue; seenN.add(k);
    const s = startDate(o).getTime(), e = endDate(o).getTime();
    if (e > nowMs) candidates.push({ o, s, e });
  }
  candidates.sort((a, b) => a.s - b.s);
  const next = candidates[0] || null;
  const running = next && next.s <= nowMs;

  const due = tasks.filter((x) => !x.done && x.due && x.due <= tomorrow)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const openTasks = tasks.filter((x) => !x.done).length;

  const cutoff = Date.now() - 2 * 86400000;
  const recent = [
    ...events.map((x) => ({ kind: "event", item: x, ts: x.createdAt, title: x.title, who: x.creatorId, icon: x.icon || ctx.typeById(x.typeId)?.icon || "📅", label: "Termin" })),
    ...gossip.map((x) => ({ kind: "gossip", item: x, ts: x.createdAt, title: x.title, who: x.addedBy, icon: "🍵", label: "Gossip" })),
  ].filter((r) => r.ts && r.ts >= cutoff && r.who !== ctx.activeUserId).sort((a, b) => b.ts - a.ts).slice(0, 5);

  // Demnächst: Geburtstage im Vorlauf + Fristen, um die man sich kümmern muss
  const upcoming = [
    ...bdays.map((b) => ({ b, nx: bdayNext(b, today) })).filter((r) => r.nx.days <= (r.b.lead ?? 7)).map(({ b, nx }) => ({
      key: "b" + b.id, sort: nx.days, icon: bdayKind(b.kind).icon, hot: nx.days === 0,
      title: b.name + (nx.days === 0 ? " 🎉" : ""), sub: bdayLine(b, nx), color: nx.days === 0 ? "#D6336C" : t.accentText,
      extra: b.ideas ? "🎁" : "", open: () => onOpenList("birthdays", b.id),
    })),
    ...deadlines.map((x) => ({ x, st: deadlineStatus(x, today) })).filter((r) => r.st.level !== "ok").map(({ x, st }) => ({
      key: "d" + x.id, sort: st.days, icon: deadlineCat(x.cat).icon, hot: st.level === "expired",
      title: x.title, sub: `${fmtDateDE(x.date)} · ${deadlineWhen(x, st)}`, color: deadlineTone(st, t).color,
      open: () => onOpenList("deadlines", x.id),
    })),
  ].sort((a, b) => a.sort - b.sort);

  function toggleTask(id) {
    if (ctx.toggleTask) ctx.toggleTask(id);
    else setTasks(tasks.map((x) => (x.id === id ? { ...x, done: !x.done, doneAt: !x.done ? Date.now() : null } : x)));
  }

  const hero = next && (() => {
    const ev = next.o, col = eventColor(ev, t);
    const ic = evIcon(ev, ctx);
    const addr = ev.address || ev.location;
    const sameDay = ev.date === today;
    const when = sameDay ? `${ev.start}–${ev.end}` : `${ev.date === tomorrow ? "Morgen" : WEEKDAYS_LONG[wdIdx(parseISODate(ev.date))]}, ${ev.start}–${ev.end}`;
    const prio = ev.priority ? priorityById(ev.priority) : null;
    return (
      <div className="card" style={{ borderRadius: 26, padding: "16px 16px 14px", marginTop: 16, position: "relative", overflow: "hidden" }}>
        <div aria-hidden style={{ position: "absolute", inset: 0, background: `radial-gradient(120% 90% at 0% 0%, ${hexA(col, t.mode === "dark" ? 0.32 : 0.16)}, transparent 60%)`, pointerEvents: "none" }} />
        <div style={{ position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, color: col, textTransform: "uppercase", letterSpacing: ".05em" }}>
            {running ? <><span className="pulse-dot" style={{ width: 8, height: 8, borderRadius: "50%", background: col }} />Läuft gerade</> : "Als Nächstes"}
            <span style={{ marginLeft: "auto", textTransform: "none", letterSpacing: 0, fontSize: 14, color: t.text, fontWeight: 700 }}>
              {running ? `noch ${countdown(next.e - nowMs)}` : `in ${countdown(next.s - nowMs)}`}
            </span>
          </div>
          <button onClick={() => onSelect(ev)} style={{ display: "block", width: "100%", background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: t.text, marginTop: 8 }}>
            <div style={{ fontSize: 24, fontWeight: 780, letterSpacing: "-.02em", lineHeight: 1.15 }}>{ic && <span aria-hidden>{ic} </span>}{ev.title || "(ohne Titel)"}{prio && <span style={{ fontSize: 12, marginLeft: 6, verticalAlign: "middle" }}>{prio.dot}</span>}</div>
            <div style={{ fontSize: 15.5, color: t.muted, marginTop: 4, fontWeight: 550, fontVariantNumeric: "tabular-nums" }}>
              {when}{ev.location ? ` · ${ev.location}` : ""}
            </div>
          </button>
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
            {addr && (
              <a href={appleMapsLink(addr)} target="_blank" rel="noopener noreferrer" className="glass press" style={{
                display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 14px", borderRadius: 999,
                color: t.text, fontSize: 14, fontWeight: 650, textDecoration: "none",
              }}><Icon name="nav" size={16} />Route</a>
            )}
            {ev.reminder && ev.reminder !== "none" && (
              <span className="glass-flat" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 12px", borderRadius: 999, fontSize: 13.5, color: t.muted, fontWeight: 600 }}>
                <Icon name="bell" size={15} />Erinnerung
              </span>
            )}
            <span style={{ flex: 1 }} />
            <UserAvatar user={ctx.userById(ev.creatorId)} size={26} />
          </div>
        </div>
      </div>
    );
  })();

  const listsCard = (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
      {[
        { id: "shopping", icon: "🛒", label: "Einkauf", n: shoppingOpen, sub: shoppingOpen ? "offen" : "alles erledigt" },
        { id: "tasks", icon: "✅", label: "Aufgaben", n: openTasks, sub: openTasks ? "offen" : "alles erledigt" },
      ].map((c) => (
        <button key={c.id} onClick={() => onOpenList(c.id)} className="card press" style={{
          borderRadius: 20, padding: "12px 14px", textAlign: "left", cursor: "pointer", fontFamily: "inherit", color: t.text,
          display: "flex", alignItems: "center", gap: 10,
        }}>
          <span style={{ fontSize: 22 }}>{c.icon}</span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 13, color: t.muted, fontWeight: 600 }}>{c.label}</span>
            <span style={{ display: "block", fontSize: 18, fontWeight: 750 }}>{c.n || "✓"} <span style={{ fontSize: 13, fontWeight: 550, color: t.muted }}>{c.n ? c.sub : ""}</span></span>
          </span>
          <Icon name="chevronRight" size={18} style={{ color: t.faint }} />
        </button>
      ))}
    </div>
  );

  const left = (
    <>
      {hero}
      {!next && todays.length === 0 && (
        <div className="card" style={{ borderRadius: 26, padding: "18px 16px", marginTop: 16, fontSize: 16, color: t.muted }}>
          <div style={{ fontSize: 22, fontWeight: 750, color: t.text, marginBottom: 4 }}>Freie Bahn ☀️</div>
          In den nächsten 7 Tagen steht nichts mit Uhrzeit an.
        </div>
      )}
      {listsCard}
      {upcoming.length > 0 && (
        <>
          <SectionHead t={t} title="Demnächst" count={upcoming.length} />
          <div className="card" style={{ borderRadius: 20, overflow: "hidden", marginBottom: 8 }}>
            {upcoming.slice(0, 4).map((r, i) => (
              <button key={r.key} onClick={r.open} style={{
                display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", border: "none",
                background: r.hot ? hexA(r.color, 0.07) : "none", borderTop: i ? `1px solid ${t.borderSoft}` : "none",
                padding: "10px 14px", cursor: "pointer", fontFamily: "inherit", color: t.text,
              }}>
                <span aria-hidden style={{ fontSize: 21, flex: "none", width: 26, textAlign: "center" }}>{r.icon}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: r.color, fontWeight: 650 }}>{r.sub}</span>
                </span>
                {r.extra && <span title="Geschenkideen" style={{ fontSize: 15, flex: "none" }}>{r.extra}</span>}
                <Icon name="chevronRight" size={17} style={{ color: t.faint }} />
              </button>
            ))}
          </div>
          {upcoming.length > 4 && (
            <div style={{ display: "flex", gap: 14, fontSize: 13.5, color: t.muted, margin: "2px 6px 8px", alignItems: "center", flexWrap: "wrap" }}>
              + {upcoming.length - 4} weitere:
              <button onClick={() => onOpenList("deadlines")} style={{ background: "none", border: "none", padding: "6px 0", color: t.accentText, fontWeight: 650, fontSize: 13.5, fontFamily: "inherit", cursor: "pointer" }}>Fristen</button>
              <button onClick={() => onOpenList("birthdays")} style={{ background: "none", border: "none", padding: "6px 0", color: t.accentText, fontWeight: 650, fontSize: 13.5, fontFamily: "inherit", cursor: "pointer" }}>Geburtstage</button>
            </div>
          )}
        </>
      )}
      {due.length > 0 && (
        <>
          <SectionHead t={t} title="Fällige Aufgaben" count={due.length} action="Alle" onAction={() => onOpenList("tasks")} />
          <div className="card" style={{ borderRadius: 20, overflow: "hidden", marginBottom: 8 }}>
            {due.map((x, i) => {
              const overdue = x.due < today;
              const who = ctx.userById(x.assigneeId);
              return (
                <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderTop: i ? `1px solid ${t.borderSoft}` : "none" }}>
                  <button onClick={() => toggleTask(x.id)} aria-label={`„${x.title}" erledigt`} style={{
                    width: 44, height: 44, margin: "-9px -6px -9px -10px", padding: 0, border: "none", background: "none",
                    cursor: "pointer", flex: "none", display: "grid", placeItems: "center",
                  }}><span style={{ width: 24, height: 24, borderRadius: "50%", border: `2px solid ${overdue ? t.danger : t.faint}` }} /></button>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 15.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.title}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, color: overdue ? t.danger : t.muted, fontWeight: overdue ? 700 : 500 }}>
                      {overdue ? `überfällig seit ${dm(x.due)}` : x.due === today ? "heute fällig" : "morgen fällig"}
                      {x.repeat && <span style={{ display: "inline-flex", color: t.accentText }} title="wiederkehrend"><Icon name="repeat" size={12} stroke={2.4} /></span>}
                    </span>
                  </span>
                  {who && <UserAvatar user={who} size={22} title={`Verantwortlich: ${who.name}`} />}
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );

  const right = (
    <>
      <SectionHead t={t} title="Heute" count={todays.length || null} action="Tag öffnen" onAction={() => onPickDay(today)} />
      {todays.length === 0 ? <Empty t={t} icon="🌤️" text="Heute keine Termine." />
        : todays.map((ev, i) => {
          const past = !ev.allDay && !isMulti(ev) && endDate(ev).getTime() < nowMs;
          return <EventRow key={ev.id + i} t={t} ev={ev} ctx={ctx} onClick={() => onSelect(ev)} dim={past} />;
        })}
      <SectionHead t={t} title="Morgen" count={tomorrows.length || null} action="Tag öffnen" onAction={() => onPickDay(tomorrow)} />
      {tomorrows.length === 0 ? <Empty t={t} icon="🛋️" text="Morgen keine Termine." />
        : tomorrows.map((ev, i) => <EventRow key={ev.id + i} t={t} ev={ev} ctx={ctx} onClick={() => onSelect(ev)} />)}
      {later.length > 0 && (
        <>
          <SectionHead t={t} title="Später diese Woche" count={later.length} />
          {later.slice(0, 8).map((ev, i) => {
            const d = parseISODate(ev.date);
            return <EventRow key={ev.id + i} t={t} ev={ev} ctx={ctx} onClick={() => onSelect(ev)} dateLabel={`${WEEKDAYS[wdIdx(d)]} ${d.getDate()}.`} />;
          })}
        </>
      )}
      {recent.length > 0 && (
        <>
          <SectionHead t={t} title="Neu von anderen" count={recent.length} />
          <div className="card" style={{ borderRadius: 20, overflow: "hidden" }}>
            {recent.map((r, i) => {
              const who = ctx.userById(r.who);
              return (
                <button key={r.kind + r.item.id} onClick={() => (r.kind === "event" ? onSelect(r.item) : onOpenList("gossip"))} style={{
                  display: "flex", alignItems: "center", gap: 11, width: "100%", textAlign: "left", background: "none", border: "none",
                  borderTop: i ? `1px solid ${t.borderSoft}` : "none", padding: "10px 14px", cursor: "pointer", fontFamily: "inherit", color: t.text,
                }}>
                  <span style={{ fontSize: 19, flex: "none" }}>{r.icon}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title || "(ohne Titel)"}</span>
                    <span style={{ fontSize: 12.5, color: t.muted }}>{r.label}{who ? ` · ${who.name}` : ""} · {relTime(r.ts)}</span>
                  </span>
                  <Icon name="chevronRight" size={17} style={{ color: t.faint }} />
                </button>
              );
            })}
          </div>
        </>
      )}
    </>
  );

  if (wide) {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 22, alignItems: "start" }}>
        <div>{left}</div>
        <div>{right}</div>
      </div>
    );
  }
  return <div>{left}{right}</div>;
}

// =====================================================================
//  ARBEIT – AAA, Eurowings, Flug, Meeting, Simulator automatisch gesammelt.
//  Liste nach Kalenderwoche (mit Summe der Dienstzeit), Woche, Monat.
// =====================================================================
const WORK_RANGE_DAYS = 365;
function uniqueOcc(list) {
  const seen = new Set(), out = [];
  for (const o of list) {
    const k = o.id + "_" + o._occStart;
    if (!seen.has(k)) { seen.add(k); out.push(o); }
  }
  return out;
}
// Mehrtägig mit Uhrzeit (z. B. Kurs 30.–31. 08:00–16:00) zählt als
// tägliche Blöcke; nur über Mitternacht (Ende vor Beginn) zählt durchgehend.
function occMinutes(o) {
  if (o.allDay) return 0;
  const span = o._span || 1, d = timeToMin(o.end) - timeToMin(o.start);
  const m = span > 1 && d > 0 ? span * d : (span - 1) * 1440 + d;
  return m > 0 ? m : 0;
}
function occDurLabel(o) {
  const span = o._span || 1, d = timeToMin(o.end) - timeToMin(o.start);
  if (o.allDay) return span > 1 ? `${span} Tage` : "";
  return span > 1 && d > 0 ? `${span} × ${fmtDuration(d)}` : fmtDuration(occMinutes(o));
}
// Stand des Arbeit-Tabs merken (nur im Arbeitsspeicher, 30 Min.)
const WORK_MEMORY_MS = 30 * 60 * 1000;
let workMemory = null;

export function WorkView({ t, ctx, events, mode, setMode, onSelect, onCreateAt, wide, bottomPad }) {
  const today = todayISO();
  // Tagesansicht bleibt in „Arbeit" (der normale Kalender blendet Arbeit aus)
  const [dayISO, setDayISO] = React.useState(null);
  const [mem] = React.useState(() => (workMemory && Date.now() - workMemory.ts < WORK_MEMORY_MS ? workMemory : null));
  const [cat, setCat] = React.useState(mem ? mem.cat : "all");
  const [past, setPast] = React.useState(mem ? mem.past : false);
  const [anchorISO, setAnchorISO] = React.useState(mem ? mem.anchorISO : today);
  React.useEffect(() => { workMemory = { cat, past, anchorISO, ts: Date.now() }; }, [cat, past, anchorISO]);
  React.useEffect(() => () => { if (workMemory) workMemory.ts = Date.now(); }, []);

  const work = React.useMemo(
    () => events.filter((e) => workCategoryOf(e)).map((e) => ({ ...e, _cat: workCategoryOf(e).id })), [events]);

  const listOcc = React.useMemo(() => {
    if (mode !== "list") return [];
    const b = parseISODate(today);
    const from = past ? toISODate(addDays(b, -WORK_RANGE_DAYS)) : today;
    const to = past ? toISODate(addDays(b, -1)) : toISODate(addDays(b, WORK_RANGE_DAYS));
    const out = uniqueOcc(occurrencesInRange(work, from, to));
    return past ? out.reverse() : out;
  }, [work, mode, past, today]);

  const anchor = parseISODate(anchorISO);
  const ws = startOfWeek(anchor);
  const wsISO = toISODate(ws), weISO = toISODate(addDays(ws, 6));
  const mY = anchor.getFullYear(), mM = anchor.getMonth();
  const grid = monthGrid(mY, mM);
  const gsISO = toISODate(grid[0]), geISO = toISODate(grid[grid.length - 1]);
  const msISO = toISODate(new Date(mY, mM, 1)), meISO = toISODate(new Date(mY, mM + 1, 0));

  const rangeOcc = React.useMemo(() => {
    if (mode === "week") return occurrencesInRange(work, wsISO, weISO);
    if (mode === "month") return occurrencesInRange(work, gsISO, geISO);
    return [];
  }, [work, mode, wsISO, weISO, gsISO, geISO]);

  const base = mode === "week" ? uniqueOcc(rangeOcc)
    : mode === "month" ? uniqueOcc(rangeOcc.filter((o) => o.date >= msISO && o.date <= meISO))
    : listOcc;
  const counts = {};
  for (const o of base) counts[o._cat] = (counts[o._cat] || 0) + 1;
  const byCat = (o) => cat === "all" || o._cat === cat;
  const shownCount = cat === "all" ? base.length : (counts[cat] || 0);
  const catInfo = WORK_CATEGORIES.find((c) => c.id === cat);

  const rangeEnd = mode === "week" ? weISO : meISO;
  const nextOcc = React.useMemo(() => {
    if (mode === "list" || shownCount > 0) return null;
    const from = toISODate(addDays(parseISODate(rangeEnd), 1));
    const to = toISODate(addDays(parseISODate(from), WORK_RANGE_DAYS));
    return occurrencesInRange(work.filter((o) => cat === "all" || o._cat === cat), from, to)[0] || null;
  }, [work, mode, shownCount, rangeEnd, cat]);

  if (dayISO) {
    const d = parseISODate(dayISO), ds = startOfWeek(d);
    const dayOcc = occurrencesInRange(work, toISODate(ds), toISODate(addDays(ds, 6)))
      .filter((o) => cat === "all" || o._cat === cat);
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
          <Pill t={t} onClick={() => { setAnchorISO(dayISO); setDayISO(null); }} style={{ minHeight: 44 }}>
            <Icon name="chevronLeft" size={17} />{mode === "month" ? "Monat" : "Woche"}
          </Pill>
          <span style={{ fontWeight: 700, fontSize: 16 }}>{WEEKDAYS_LONG[wdIdx(d)]}, {d.getDate()}. {MONTHS[d.getMonth()]}</span>
        </div>
        <TimeGrid t={t} ctx={ctx} days={[dayISO]} occ={dayOcc} wide={wide} onSelect={onSelect}
          onPickDate={setDayISO} onCreateAt={onCreateAt} bottomPad={bottomPad} />
      </div>
    );
  }

  const step = (dir) => setAnchorISO(mode === "week" ? toISODate(addDays(ws, dir * 7)) : toISODate(new Date(mY, mM + dir, 1)));
  const periodTitle = mode === "week" ? `KW ${isoWeek(wsISO)} · ${dm(wsISO)}–${dm(weISO)}` : `${MONTHS[mM]} ${mY}`;
  const minutes = base.filter(byCat).reduce((s, o) => s + occMinutes(o), 0);

  return (
    <div>
      <Segmented t={t} value={mode} onChange={setMode} options={[
        { id: "list", label: "Liste" }, { id: "week", label: "Woche" }, { id: "month", label: "Monat" },
      ]} style={{ marginBottom: 12, maxWidth: 460 }} />

      {mode === "list" ? (
        <Segmented t={t} small value={past ? "past" : "next"} onChange={(v) => setPast(v === "past")} options={[
          { id: "next", label: "Kommend" }, { id: "past", label: "Vergangen" },
        ]} style={{ marginBottom: 12, maxWidth: 300 }} />
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <NavGroup t={t} onPrev={() => step(-1)} onNext={() => step(1)} onToday={() => setAnchorISO(today)}
            prevLabel={mode === "week" ? "Vorige Woche" : "Voriger Monat"} nextLabel={mode === "week" ? "Nächste Woche" : "Nächster Monat"} />
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", fontWeight: 700, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{periodTitle}</span>
            <span style={{ fontSize: 13, color: t.muted }}>{shownCount} {shownCount === 1 ? "Termin" : "Termine"}{minutes ? ` · ${fmtDuration(minutes)}` : ""}</span>
          </span>
        </div>
      )}

      <div className="hscroll" style={{ margin: "0 -16px 12px", padding: "2px 16px 6px", display: "flex", gap: 8 }}>
        <Pill t={t} active={cat === "all"} onClick={() => setCat("all")}>Alle <span style={{ color: t.muted, fontWeight: 700 }}>{base.length}</span></Pill>
        {WORK_CATEGORIES.map((c) => (
          <Pill key={c.id} t={t} active={cat === c.id} onClick={() => setCat(c.id)}>
            <span aria-hidden>{c.icon}</span>{c.label} <span style={{ color: counts[c.id] ? t.muted : t.faint, fontWeight: 700 }}>{counts[c.id] || 0}</span>
          </Pill>
        ))}
      </div>

      {mode !== "list" && shownCount === 0 && (
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12, borderRadius: 18, padding: "8px 8px 8px 14px", fontSize: 14.5, color: t.muted }}>
          <span style={{ flex: "1 1 180px", minWidth: 0, padding: "6px 0" }}>
            {catInfo ? `Keine ${catInfo.label}-Termine ${mode === "week" ? "in dieser Woche" : "in diesem Monat"}.` : `Keine Arbeitstermine ${mode === "week" ? "in dieser Woche" : "in diesem Monat"}.`}
          </span>
          {nextOcc && <Pill t={t} onClick={() => setAnchorISO(nextOcc.date)} style={{ color: t.accentText }}>Nächster: {dm(nextOcc.date)} ›</Pill>}
        </div>
      )}

      {mode === "week" && <TimeGrid t={t} ctx={ctx} days={Array.from({ length: 7 }, (_, i) => toISODate(addDays(ws, i)))} occ={rangeOcc.filter(byCat)}
        onSelect={onSelect} onPickDay={setDayISO} onCreateAt={onCreateAt} wide={wide} bottomPad={bottomPad} />}
      {mode === "month" && <MonthView t={t} ctx={ctx} dateISO={anchorISO.slice(0, 7) === msISO.slice(0, 7) ? anchorISO : msISO} occ={rangeOcc.filter(byCat)} wide={wide}
        onSelect={onSelect} onPickDay={setDayISO} onSelectDay={setAnchorISO} />}
      {mode === "list" && <WorkList t={t} ctx={ctx} items={listOcc.filter(byCat)} past={past} today={today} catLabel={catInfo && catInfo.label} onSelect={onSelect} />}
    </div>
  );
}

function WorkList({ t, ctx, items, past, today, catLabel, onSelect }) {
  // Nach Kalenderwoche gruppieren, je Woche Anzahl und Dienstzeit
  const groups = [];
  for (const o of items) {
    const key = toISODate(startOfWeek(parseISODate(o.date)));
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) { g = { key, items: [], min: 0 }; groups.push(g); }
    g.items.push(o); g.min += occMinutes(o);
  }
  if (groups.length === 0) {
    const what = catLabel ? `${catLabel}-Termine` : "Arbeitstermine";
    return <Empty t={t} icon="💼" text={past ? `Keine vergangenen ${what} im letzten Jahr.` : `Keine kommenden ${what} in den nächsten 12 Monaten.`} />;
  }
  const thisWeek = toISODate(startOfWeek(parseISODate(today)));
  return groups.map((g) => {
    const we = toISODate(addDays(parseISODate(g.key), 6));
    const label = g.key === thisWeek ? "Diese Woche" : g.key === toISODate(addDays(parseISODate(thisWeek), 7)) ? "Nächste Woche" : `KW ${isoWeek(g.key)}`;
    const ys = g.key.slice(0, 4) !== today.slice(0, 4) ? ` ${g.key.slice(0, 4)}` : "";
    return (
      <div key={g.key} style={{ marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "16px 4px 8px" }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 750, color: t.text, whiteSpace: "nowrap", flex: "none" }}>{label}</h3>
          <span style={{ fontSize: 13.5, color: t.muted, fontWeight: 550, minWidth: 0, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label.startsWith("KW") ? "" : `KW ${isoWeek(g.key)} · `}{dm(g.key)}–{dm(we)}{ys}</span>
          <span style={{ marginLeft: "auto", fontSize: 13.5, color: t.muted, fontWeight: 650, whiteSpace: "nowrap" }}>{g.items.length}{g.min ? ` · ${fmtDuration(g.min)}` : ""}</span>
        </div>
        {g.items.map((ev) => {
          const d = parseISODate(ev.date);
          return (
            <EventRow key={ev.id + "_" + ev._occStart} t={t} ev={ev} ctx={ctx} onClick={() => onSelect(ev)}
              dateLabel={ev.date === today ? "Heute" : `${WEEKDAYS[wdIdx(d)]} ${d.getDate()}.${d.getMonth() + 1}.`}
              meta={[ev.location, occDurLabel(ev)].filter(Boolean).join(" · ") || undefined} />
          );
        })}
      </div>
    );
  });
}
