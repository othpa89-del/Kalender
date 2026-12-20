import React, { useState } from "react";
import { CalendarDays } from "lucide-react";

// muss mit REMEMBER_KEY in main.jsx übereinstimmen
const REMEMBER_KEY = "ctc_remember";

export default function Login({ supabase, recovery = false, onDone, notice = "" }) {
  // signin | signup | forgot | reset
  const [mode, setMode] = useState(recovery ? "reset" : "signin");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [remember, setRemember] = useState(() => {
    try { return window.localStorage.getItem(REMEMBER_KEY) !== "0"; } catch { return true; }
  });

  function toggleRemember(val) {
    setRemember(val);
    try { window.localStorage.setItem(REMEMBER_KEY, val ? "1" : "0"); } catch {}
  }

  async function submit() {
    setErr(""); setMsg(""); setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({ email: email.trim(), password: pw });
        if (error) throw error;
        setMsg("Konto erstellt. Du kannst dich jetzt anmelden.");
        setMode("signin");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.href });
        if (error) throw error;
        setMsg("Falls ein Konto mit dieser E-Mail existiert, wurde ein Link zum Zurücksetzen gesendet. Bitte E-Mail prüfen.");
      } else if (mode === "reset") {
        if ((pw || "").length < 6) throw new Error("Passwort muss mindestens 6 Zeichen haben.");
        if (pw !== pw2) throw new Error("Die Passwörter stimmen nicht überein.");
        const { error } = await supabase.auth.updateUser({ password: pw });
        if (error) throw error;
        setMsg("Passwort geändert. Du bist jetzt angemeldet.");
        if (onDone) setTimeout(() => onDone(), 800);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
        if (error) throw error;
      }
    } catch (e) {
      setErr(e.message || "Vorgang fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  const sub = mode === "forgot" ? "Passwort zurücksetzen" : mode === "reset" ? "Neues Passwort" : "Anmeldung";
  const cta = mode === "signin" ? "Anmelden" : mode === "signup" ? "Konto erstellen" : mode === "forgot" ? "Link senden" : "Passwort speichern";

  return (
    <div style={S.wrap}>
      <div style={S.card}>
        <div style={S.brandRow}>
          <span style={S.logo}><CalendarDays size={26} strokeWidth={2.2} color="#FFFFFF" /></span>
          <span style={S.brand}>Kalender</span>
        </div>
        <div style={S.sub}>{sub}</div>

        {notice && <div style={S.err}>{notice}</div>}

        {mode !== "reset" && (
          <input style={S.inp} type="email" placeholder="E-Mail" aria-label="E-Mail" value={email} inputMode="email" autoCapitalize="none" autoCorrect="off"
            onChange={(e) => setEmail(e.target.value)} autoComplete="username"
            onKeyDown={(e) => e.key === "Enter" && mode === "forgot" && submit()} />
        )}

        {mode !== "forgot" && (
          <input style={S.inp} type="password" placeholder={mode === "reset" ? "Neues Passwort" : "Passwort"} aria-label={mode === "reset" ? "Neues Passwort" : "Passwort"} value={pw}
            onChange={(e) => setPw(e.target.value)}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            onKeyDown={(e) => e.key === "Enter" && mode !== "reset" && submit()} />
        )}

        {mode === "reset" && (
          <input style={S.inp} type="password" placeholder="Neues Passwort wiederholen" aria-label="Neues Passwort wiederholen" value={pw2}
            onChange={(e) => setPw2(e.target.value)} autoComplete="new-password"
            onKeyDown={(e) => e.key === "Enter" && submit()} />
        )}

        {(mode === "signin" || mode === "signup") && (
          <label style={S.remember}>
            <input type="checkbox" checked={remember} onChange={(e) => toggleRemember(e.target.checked)}
              style={{ width: 20, height: 20, margin: 0, accentColor: "#3D6BFF" }} />
            Angemeldet bleiben
          </label>
        )}

        <button style={{ ...S.btn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={submit}>
          {busy ? "Bitte warten …" : cta}
        </button>

        {err && <div role="alert" style={S.err}>{err}</div>}
        {msg && <div role="status" style={S.msg}>{msg}</div>}

        {mode === "signin" && (
          <button style={S.link} onClick={() => { setErr(""); setMsg(""); setMode("forgot"); }}>
            Passwort vergessen?
          </button>
        )}

        {mode !== "reset" && (
          <button style={S.link} onClick={() => {
            setErr(""); setMsg("");
            setMode(mode === "signin" ? "signup" : "signin");
          }}>
            {mode === "signin" ? "Noch kein Konto? Registrieren"
              : mode === "signup" ? "Schon ein Konto? Anmelden"
              : "Zurück zur Anmeldung"}
          </button>
        )}
      </div>
    </div>
  );
}

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", Inter, "Segoe UI", Roboto, system-ui, sans-serif';
// Glass-Look passend zur App (dunkel, Aurora-Hintergrund)
const S = {
  wrap: {
    minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT, padding: 20,
    background: "radial-gradient(60% 45% at 15% 10%, rgba(61,107,255,.35), transparent 70%), radial-gradient(55% 40% at 90% 30%, rgba(240,80,138,.22), transparent 70%), radial-gradient(60% 45% at 30% 100%, rgba(63,207,158,.16), transparent 70%), #060B18",
    WebkitFontSmoothing: "antialiased",
  },
  card: {
    width: "100%", maxWidth: 380, background: "rgba(255,255,255,.065)", border: "1px solid rgba(255,255,255,.12)", borderRadius: 30, padding: 28,
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.14), 0 24px 60px rgba(0,0,0,.45)", display: "flex", flexDirection: "column", gap: 12,
    WebkitBackdropFilter: "blur(30px) saturate(180%)", backdropFilter: "blur(30px) saturate(180%)",
  },
  brandRow: { display: "flex", alignItems: "center", gap: 12 },
  logo: { width: 46, height: 46, borderRadius: 14, display: "grid", placeItems: "center", background: "linear-gradient(180deg, #6E8BFF, #3D6BFF)", boxShadow: "0 8px 22px rgba(61,107,255,.45), inset 0 1px 0 rgba(255,255,255,.35)" },
  brand: { fontSize: 32, fontWeight: 800, color: "#FFFFFF", letterSpacing: "-0.02em" },
  sub: { fontSize: 15, color: "rgba(235,240,255,.62)", marginBottom: 6, marginTop: -2, fontWeight: 550 },
  inp: { minHeight: 50, padding: "12px 16px", border: "1px solid rgba(255,255,255,.12)", borderRadius: 16, fontSize: 17, fontFamily: "inherit", background: "rgba(255,255,255,.06)", color: "#F2F5FC", outline: "none" },
  btn: { minHeight: 52, padding: "12px 16px", background: "linear-gradient(180deg, #6E8BFF, #3D6BFF)", color: "#fff", border: "none", borderRadius: 999, fontSize: 17, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 10px 26px rgba(61,107,255,.4), inset 0 1px 0 rgba(255,255,255,.3)", marginTop: 4 },
  remember: { display: "flex", alignItems: "center", gap: 10, fontSize: 15, color: "rgba(235,240,255,.72)", fontWeight: 550, cursor: "pointer", marginTop: 2, minHeight: 44 },
  link: { background: "none", border: "none", color: "#8FA8FF", fontSize: 15, fontWeight: 600, cursor: "pointer",
    padding: "10px 2px", minHeight: 44, alignSelf: "center", textAlign: "center", fontFamily: "inherit" },
  err: { color: "#FF7A7F", fontSize: 14, fontWeight: 600 },
  msg: { color: "#5BD6A0", fontSize: 14, fontWeight: 600 },
};
