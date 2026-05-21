import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const VALID_LOGIN    = import.meta.env.VITE_ADMIN_LOGIN    ?? "";
const VALID_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD ?? "";

const REMEMBER_KEY    = "opisms_remember";
const SAVED_LOGIN_KEY = "opisms_saved_login";

// ── Valeurs fictives affichées en exemple ─────────────────────────────────────
// Visuellement présentes au chargement, mais CE NE SONT PAS les vrais accès.
// L'utilisateur doit effacer et saisir les vrais identifiants.
const FAKE_LOGIN = "ex: utilisateur";
const FAKE_PWD   = "ex: ••••••••";

export default function LoginPage() {
  const navigate = useNavigate();

  const [login,        setLogin]        = useState("");
  const [password,     setPassword]     = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe,   setRememberMe]   = useState(false);
  const [focused,      setFocused]      = useState<"login" | "password" | null>(null);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState("");

  // isFake* = true → on affiche la valeur fictive en grisé (input réel reste vide)
  // Dès que l'utilisateur focus, on bascule en mode saisie réelle
  const [isFakeLogin, setIsFakeLogin] = useState(true);
  const [isFakePwd,   setIsFakePwd]   = useState(true);

  // Au montage : si "se souvenir de moi" était coché, charger le login réel sauvegardé
  useEffect(() => {
    const remembered = localStorage.getItem(REMEMBER_KEY) === "1";
    if (remembered) {
      const savedLogin = localStorage.getItem(SAVED_LOGIN_KEY) ?? "";
      setRememberMe(true);
      setLogin(savedLogin);
      setIsFakeLogin(false); // login réel chargé → pas de faux placeholder
    }
  }, []);

  const handleLogin = () => {
    setError("");
    // Si l'utilisateur n'a pas effacé les faux exemples → champs considérés vides
    const realLogin = isFakeLogin ? "" : login.trim();
    const realPwd   = isFakePwd   ? "" : password;

    if (!realLogin || !realPwd) {
      setError("Veuillez renseigner vos identifiants.");
      return;
    }
    setLoading(true);
    setTimeout(() => {
      if (realLogin === VALID_LOGIN && realPwd === VALID_PASSWORD) {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_KEY, "1");
          localStorage.setItem(SAVED_LOGIN_KEY, realLogin);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
          localStorage.removeItem(SAVED_LOGIN_KEY);
        }
        localStorage.setItem("token", "alph_sec_" + Date.now());
        localStorage.setItem("user", JSON.stringify({ login: realLogin, loggedAt: new Date().toISOString() }));
        navigate("/dashboard");
      } else {
        setError("Login ou mot de passe incorrect.");
      }
      setLoading(false);
    }, 1200);
  };

  const handleRememberToggle = () => {
    const next = !rememberMe;
    setRememberMe(next);
    if (!next) {
      localStorage.removeItem(REMEMBER_KEY);
      localStorage.removeItem(SAVED_LOGIN_KEY);
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: "linear-gradient(145deg,#0d1b3e 0%,#0a2a1a 60%,#1a2a00 100%)" }}
    >
      {/* Blobs de fond */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-15%] left-[-10%] w-[550px] h-[550px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(59,130,246,0.35) 0%, transparent 70%)", filter: "blur(70px)" }} />
        <div className="absolute bottom-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(74,222,128,0.3) 0%, transparent 70%)", filter: "blur(65px)" }} />
        <div className="absolute top-[35%] left-[55%] w-[280px] h-[280px] rounded-full"
          style={{ background: "radial-gradient(circle, rgba(250,204,21,0.18) 0%, transparent 70%)", filter: "blur(55px)" }} />
        <div className="absolute inset-0"
          style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)", backgroundSize: "56px 56px" }} />
      </div>

      {/* Card */}
      <div className="relative z-10 w-full max-w-lg mx-4 my-6"
        style={{ animation: "fadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) both" }}>

        <div className="h-1 rounded-t-3xl w-full"
          style={{ background: "linear-gradient(90deg, #3b82f6 0%, #4ade80 50%, #facc15 100%)" }} />

        <div className="rounded-b-3xl p-8"
          style={{ background: "rgba(10, 20, 40, 0.75)", border: "1px solid rgba(59,130,246,0.2)", borderTop: "none", boxShadow: "0 30px 70px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)", backdropFilter: "blur(24px)" }}>

          {/* Logo */}
          <div className="flex justify-center mb-5">
            <div className="w-16 h-16 rounded-full flex items-center justify-center relative"
              style={{ background: "linear-gradient(135deg, #1d4ed8 0%, #4ade80 100%)", boxShadow: "0 8px 32px rgba(74,222,128,0.35), 0 0 0 4px rgba(74,222,128,0.1)" }}>
              <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
              </svg>
              <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2"
                style={{ background: "#4ade80", borderColor: "#0a1428" }} />
            </div>
          </div>

          {/* Titre */}
          <div className="text-center mb-6">
            <h1 className="text-3xl font-bold uppercase mb-1"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", letterSpacing: "0.18em", background: "linear-gradient(90deg, #ffffff 0%, #4ade80 50%, #facc15 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
              Connexion
            </h1>
            <p className="text-xs tracking-widest uppercase" style={{ color: "rgba(74,222,128,0.6)", fontFamily: "monospace" }}>
              ● Bienvenue de retour
            </p>
          </div>

          {/* Champs */}
          <div className="space-y-4">

            {/* ── CHAMP LOGIN ─────────────────────────────────────────────── */}
            <div className="relative">
              <div className="flex items-center rounded-full px-5 py-3.5 transition-all duration-300"
                style={{
                  background: focused === "login" ? "rgba(59,130,246,0.08)" : "rgba(255,255,255,0.03)",
                  border: focused === "login" ? "1px solid rgba(74,222,128,0.7)" : "1px solid rgba(255,255,255,0.10)",
                  boxShadow: focused === "login" ? "0 0 0 3px rgba(74,222,128,0.1), 0 0 20px rgba(74,222,128,0.15)" : "none",
                }}>
                <svg className="w-4 h-4 mr-3 flex-shrink-0" style={{ color: focused === "login" ? "#4ade80" : "rgba(255,255,255,0.3)" }}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                </svg>

                {/* Affichage fictif quand pas focus et pas encore saisi */}
                {isFakeLogin && focused !== "login" ? (
                  <span className="flex-1 text-sm tracking-widest select-none"
                    style={{ color: "rgba(255,255,255,0.2)", fontFamily: "monospace", fontStyle: "italic" }}>
                    {FAKE_LOGIN}
                  </span>
                ) : (
                  <input
                    type="text"
                    placeholder="Votre login"
                    value={login}
                    onChange={e => setLogin(e.target.value)}
                    onBlur={() => {
                      setFocused(null);
                      // Si l'utilisateur a tout effacé sans rien saisir → revenir au faux
                      if (login.trim() === "") setIsFakeLogin(true);
                    }}
                    onKeyDown={e => e.key === "Enter" && handleLogin()}
                    className="flex-1 bg-transparent outline-none text-sm tracking-widest"
                    style={{ color: "#ffffff", fontFamily: "monospace", caretColor: "#4ade80" }}
                    autoComplete="username"
                    autoFocus={focused === "login"}
                  />
                )}

                {/* Zone cliquable sur le faux texte */}
                {isFakeLogin && focused !== "login" && (
                  <div className="absolute inset-0 cursor-text rounded-full"
                    onClick={() => { setIsFakeLogin(false); setFocused("login"); }} />
                )}

                {focused === "login" && (
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#4ade80" }} />
                )}
              </div>
            </div>

            {/* ── CHAMP MOT DE PASSE ──────────────────────────────────────── */}
            <div className="relative">
              <div className="flex items-center rounded-full px-5 py-3.5 transition-all duration-300"
                style={{
                  background: focused === "password" ? "rgba(59,130,246,0.08)" : "rgba(255,255,255,0.03)",
                  border: focused === "password" ? "1px solid rgba(59,130,246,0.8)" : "1px solid rgba(255,255,255,0.10)",
                  boxShadow: focused === "password" ? "0 0 0 3px rgba(59,130,246,0.1), 0 0 20px rgba(59,130,246,0.15)" : "none",
                }}>
                <svg className="w-4 h-4 mr-3 flex-shrink-0" style={{ color: focused === "password" ? "#3b82f6" : "rgba(255,255,255,0.3)" }}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                </svg>

                {/* Affichage fictif mot de passe */}
                {isFakePwd && focused !== "password" ? (
                  <span className="flex-1 text-sm tracking-widest select-none"
                    style={{ color: "rgba(255,255,255,0.2)", fontFamily: "monospace", fontStyle: "italic" }}>
                    {FAKE_PWD}
                  </span>
                ) : (
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    onBlur={() => {
                      setFocused(null);
                      if (password === "") setIsFakePwd(true);
                    }}
                    onKeyDown={e => e.key === "Enter" && handleLogin()}
                    className="flex-1 bg-transparent outline-none text-sm tracking-widest"
                    style={{ color: "#ffffff", fontFamily: "monospace", caretColor: "#3b82f6" }}
                    autoComplete="current-password"
                    autoFocus={focused === "password"}
                  />
                )}

                {/* Zone cliquable sur le faux texte */}
                {isFakePwd && focused !== "password" && (
                  <div className="absolute inset-0 cursor-text rounded-full"
                    onClick={() => { setIsFakePwd(false); setFocused("password"); }} />
                )}

                {/* Bouton œil — visible seulement en mode saisie réelle */}
                {!isFakePwd && (
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="ml-2 flex-shrink-0 transition-colors duration-200"
                    style={{ color: showPassword ? "#3b82f6" : "rgba(255,255,255,0.3)", cursor: "pointer" }}>
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* ── Petite aide discrète sous les champs ────────────────────── */}
            {(isFakeLogin || isFakePwd) && (
              <p className="text-[10px] px-2 tracking-wide"
                style={{ color: "rgba(255,255,255,0.18)", fontFamily: "monospace", fontStyle: "italic" }}>
                ↑ Cliquez sur un champ pour saisir vos identifiants
              </p>
            )}

            {/* Se souvenir de moi */}
            <div className="flex items-center justify-between px-2 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs tracking-wider select-none"
                  style={{ color: "rgba(255,255,255,0.5)", fontFamily: "monospace", cursor: "pointer" }}
                  onClick={handleRememberToggle}>
                  Se souvenir de moi
                </span>
                {rememberMe && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full"
                    style={{ background: "rgba(74,222,128,0.1)", color: "#4ade80", border: "1px solid rgba(74,222,128,0.2)", fontFamily: "monospace" }}>
                    login sauvegardé
                  </span>
                )}
              </div>
              <button type="button" onClick={handleRememberToggle}
                className="relative flex-shrink-0 transition-all duration-300"
                style={{ cursor: "pointer", width: "44px", height: "24px", borderRadius: "9999px", background: rememberMe ? "linear-gradient(135deg, #1d4ed8, #4ade80)" : "rgba(255,255,255,0.08)", border: rememberMe ? "1px solid rgba(74,222,128,0.4)" : "1px solid rgba(255,255,255,0.12)", boxShadow: rememberMe ? "0 0 14px rgba(74,222,128,0.35)" : "none" }}
                aria-pressed={rememberMe}>
                <span className="absolute top-[2px] flex items-center justify-center rounded-full transition-all duration-300"
                  style={{ width: "18px", height: "18px", left: rememberMe ? "calc(100% - 20px)" : "2px", background: rememberMe ? "#facc15" : "rgba(255,255,255,0.35)", boxShadow: rememberMe ? "0 0 8px rgba(250,204,21,0.6)" : "none" }}>
                  {rememberMe ? (
                    <svg style={{ width: "9px", height: "9px", color: "#1d4ed8" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                    </svg>
                  ) : (
                    <svg style={{ width: "9px", height: "9px", color: "rgba(255,255,255,0.5)" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  )}
                </span>
              </button>
            </div>

            {/* Erreur */}
            {error && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs"
                style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "#f87171", fontFamily: "monospace" }}>
                <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                </svg>
                {error}
              </div>
            )}

            {/* Bouton connexion */}
            <div className="pt-2">
              <button type="button" onClick={handleLogin} disabled={loading}
                className="w-full relative rounded-full py-4 text-sm font-bold tracking-[0.2em] uppercase overflow-hidden transition-all duration-300 flex items-center justify-center gap-3"
                style={{ cursor: loading ? "not-allowed" : "pointer", background: "linear-gradient(135deg, #1d4ed8 0%, #3b82f6 40%, #4ade80 100%)", color: "#ffffff", boxShadow: "0 8px 28px rgba(59,130,246,0.4), 0 2px 0 rgba(250,204,21,0.3)", fontFamily: "monospace", opacity: loading ? 0.9 : 1, border: "1px solid rgba(250,204,21,0.25)" }}
                onMouseEnter={e => { if (loading) return; (e.currentTarget as HTMLElement).style.boxShadow = "0 12px 36px rgba(74,222,128,0.45)"; (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 8px 28px rgba(59,130,246,0.4)"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}>
                {loading && (
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)" strokeWidth="3" />
                    <path fill="#facc15" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                  </svg>
                )}
                <span>{loading ? "Connexion en cours..." : "Je me connecte"}</span>
                {!loading && (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* Mot de passe oublié */}
          <div className="mt-5 text-center">
            <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.3)", fontFamily: "monospace" }}>
              Je ne me souviens plus de mon mot de passe,{" "}<br />
              <button type="button" className="mt-1 inline-block transition-all duration-200"
                style={{ cursor: "pointer", color: "#facc15", textDecoration: "underline", textDecorationColor: "rgba(250,204,21,0.35)", textUnderlineOffset: "3px", fontFamily: "monospace" }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.color = "#4ade80"; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.color = "#facc15"; }}>
                mot de passe oublié
              </button>
            </p>
          </div>
        </div>

        {/* Tagline */}
        <div className="flex items-center justify-center gap-3 mt-5">
          <span className="h-px flex-1" style={{ background: "linear-gradient(90deg, transparent, rgba(59,130,246,0.3))" }} />
          <p className="text-xs tracking-widest uppercase" style={{ color: "rgba(255,255,255,0.2)", fontFamily: "monospace" }}>
            Accès sécurisé · Données chiffrées
          </p>
          <span className="h-px flex-1" style={{ background: "linear-gradient(90deg, rgba(74,222,128,0.3), transparent)" }} />
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;700&display=swap');
        @keyframes fadeUp { from{opacity:0;transform:translateY(28px)} to{opacity:1;transform:translateY(0)} }
        input::placeholder { color: rgba(255,255,255,0.22); letter-spacing: 0.12em; }
        input:-webkit-autofill,input:-webkit-autofill:hover,input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0px 1000px transparent inset !important;
          -webkit-text-fill-color: #ffffff !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>
    </div>
  );
}