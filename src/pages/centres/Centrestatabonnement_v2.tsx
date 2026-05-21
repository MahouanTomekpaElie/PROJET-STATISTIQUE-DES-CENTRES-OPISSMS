// src/pages/centres/Centrestatabonnement.tsx
import { useState, useEffect, useCallback, useMemo, useRef } from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

const EP_STAT = "statabonn/centrestatabonnement.php";

// ── Types ─────────────────────────────────────────────────────────────────────
interface GeoItem   { id: number; label: string; }

interface Patient {
  id:               number;
  nom:              string;
  numero:           string;
  centre:           string;
  district:         string;
  region:           string;
  id_centre:        number;
  id_district:      number;
  id_region:        number;
  presence:         number;
  vaccin_programme: number;
  vaccin_pris:      number;
  date_abonnement:  string;
}

interface PeriodeStats {
  total:                 number;
  presence_0:            number; presence_0_pct:            number;
  presence_1:            number; presence_1_pct:            number;
  vaccin_programme:      number; vaccin_programme_pct:      number;
  vaccin_pris:           number; vaccin_pris_pct:           number;
  vaccin_non_pris:       number; vaccin_non_pris_pct:       number;
}

interface Periode {
  mois:     number;
  annee:    number;
  label:    string;
  patients: Patient[];
  stats:    PeriodeStats;
}

interface ApiResponse {
  annee:           number;
  district_id:     number;
  region_id:       number;
  ce_mois:         Periode;
  mois_precedent:  Periode;
  mois_surpasse:   Periode;
}

interface StatsTotaux {
  total_centres:      number;
  total_patients:     number;
  districts_couverts: number;
}

// ── apiFetch ──────────────────────────────────────────────────────────────────
async function apiFetch<T>(path: string): Promise<T> {
  const res  = await fetch(`${API_BASE}${path}`);
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

// ── Constantes ────────────────────────────────────────────────────────────────
const CURRENT_YEAR  = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1; // PHP : 1-12
const YEARS  = Array.from({ length: CURRENT_YEAR - 1999 }, (_, i) => CURRENT_YEAR - i);
const MOIS   = ["","Janvier","Février","Mars","Avril","Mai","Juin",
                "Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const PER_PAGE = 5;

// ════════════════════════════════════════════════════════
// Spinner
// ════════════════════════════════════════════════════════
function Spin({ c = "#fb923c", s = 18 }: { c?: string; s?: number }) {
  return (
    <div style={{ width:s, height:s, borderRadius:"50%", border:`2px solid ${c}25`,
      borderTopColor:c, animation:"sa-spin 0.7s linear infinite", flexShrink:0 }}/>
  );
}

// ════════════════════════════════════════════════════════
// Mini calendrier
// ════════════════════════════════════════════════════════
function MiniCalendar() {
  const today = new Date();
  const [cm, setCm] = useState(today.getMonth());
  const [cy, setCy] = useState(today.getFullYear());
  const firstDay    = new Date(cy, cm, 1).getDay();
  const daysInMonth = new Date(cy, cm + 1, 0).getDate();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const cells  = Array.from({ length: offset + daysInMonth }, (_, i) =>
    i < offset ? null : i - offset + 1
  );
  const isToday = (d: number) =>
    d === today.getDate() && cm === today.getMonth() && cy === today.getFullYear();
  const prev = () => { if (cm === 0) { setCm(11); setCy(y => y-1); } else setCm(m => m-1); };
  const next = () => { if (cm === 11) { setCm(0); setCy(y => y+1); } else setCm(m => m+1); };

  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
        <button type="button" onClick={prev} style={{ width:26, height:26, borderRadius:7, border:"1px solid #e5e7eb", background:"#f9fafb", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"#6b7280" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <span style={{ fontSize:12, fontWeight:700, color:"#111827" }}>{MOIS[cm+1]} {cy}</span>
        <button type="button" onClick={next} style={{ width:26, height:26, borderRadius:7, border:"1px solid #e5e7eb", background:"#f9fafb", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", color:"#6b7280" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:1, marginBottom:3 }}>
        {["Lu","Ma","Me","Je","Ve","Sa","Di"].map(j => (
          <div key={j} style={{ textAlign:"center", fontSize:9, fontWeight:700, color:"#9ca3af", padding:"2px 0" }}>{j}</div>
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:1 }}>
        {cells.map((d, i) => (
          <div key={i} style={{
            textAlign:"center", padding:"5px 1px", borderRadius:5, fontSize:10,
            fontWeight: d && isToday(d) ? 800 : 400,
            background: d && isToday(d) ? "linear-gradient(135deg,#fb923c,#f59e0b)" : "transparent",
            color:      d ? (isToday(d) ? "#fff" : "#374151") : "transparent",
          }}>{d ?? ""}</div>
        ))}
      </div>
      <div style={{ marginTop:10, padding:"6px 10px", borderRadius:8, background:"rgba(251,146,60,0.07)", border:"1px solid rgba(251,146,60,0.18)", display:"flex", alignItems:"center", gap:6 }}>
        <span style={{ fontSize:11 }}>📅</span>
        <span style={{ fontSize:10, color:"#fb923c", fontWeight:600, fontFamily:"'JetBrains Mono',monospace" }}>
          {today.toLocaleDateString("fr-FR", { weekday:"long", day:"2-digit", month:"long", year:"numeric" })}
        </span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Barre verticale de stat
// ════════════════════════════════════════════════════════
function StatBar({ label, value, pct, color }: { label:string; value:number; pct:number; color:string }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6, flex:1, minWidth:0 }}>
      <div style={{ width:"100%", height:130, background:"#f3f4f6", borderRadius:10, position:"relative", overflow:"hidden", display:"flex", alignItems:"flex-end" }}>
        <div style={{ width:"100%", borderRadius:"8px 8px 0 0", background:`linear-gradient(180deg,${color},${color}77)`,
          height:`${Math.max(pct, 3)}%`, transition:"height 1s cubic-bezier(0.34,1.56,0.64,1)", boxShadow:`0 -3px 10px ${color}44` }}/>
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:13, fontWeight:800, color:"#111827", fontFamily:"'Syne',sans-serif", textShadow:"0 1px 2px rgba(255,255,255,0.8)" }}>
          {pct}%
        </div>
      </div>
      <p style={{ fontSize:9, color:"#6b7280", textAlign:"center", lineHeight:1.35, fontWeight:600, whiteSpace:"pre-line", margin:0 }}>{label}</p>
      <div style={{ padding:"2px 7px", borderRadius:5, background:`${color}14`, border:`1px solid ${color}30` }}>
        <span style={{ fontSize:10, fontWeight:700, color, fontFamily:"'JetBrains Mono',monospace" }}>{value}</span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Tableau patients + stats barres (pour une période)
// ════════════════════════════════════════════════════════
function PeriodeBlock({
  periode, accent, showDistrict,
}: {
  periode:      Periode;
  accent:       string;
  showDistrict: boolean;
}) {
  const [search, setSearch] = useState("");
  const [sfocus, setSfocus] = useState(false);
  const [page,   setPage]   = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return periode.patients;
    return periode.patients.filter(p =>
      p.centre.toLowerCase().includes(q)   ||
      p.nom.toLowerCase().includes(q)      ||
      p.numero.toLowerCase().includes(q)   ||
      p.district.toLowerCase().includes(q)
    );
  }, [periode.patients, search]);

  const pages     = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const s         = periode.stats;

  const BARS = [
    { label:"Total\npatients",           value:s.total,            pct: s.total > 0 ? 100 : 0,   color:"#fb923c" },
    { label:"Présence = 0\n(absents)",   value:s.presence_0,       pct: s.presence_0_pct,         color:"#f87171" },
    { label:"Présence = 1\n(présents)",  value:s.presence_1,       pct: s.presence_1_pct,         color:"#34d399" },
    { label:"Vaccins\nprogrammés",       value:s.vaccin_programme, pct: s.vaccin_programme_pct,   color:"#38bdf8" },
    { label:"Vaccins prog.\n& pris",     value:s.vaccin_pris,      pct: s.vaccin_pris_pct,        color:"#a78bfa" },
    { label:"Vaccins prog.\nnon pris",   value:s.vaccin_non_pris,  pct: s.vaccin_non_pris_pct,    color:"#fbbf24" },
  ];

  const cols = showDistrict
    ? "1.4fr 1.8fr 2fr 1.2fr 1.2fr"
    : "2fr 2.2fr 1.2fr 1.2fr";

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:12 }}>

      {/* ── Tableau ── */}
      <div style={{ background:"#fff", borderRadius:14, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", overflow:"hidden" }}>

        {/* Recherche */}
        <div style={{ padding:"12px 18px", borderBottom:"1px solid #f3f4f6", display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, flex:1, minWidth:200, maxWidth:360,
            padding:"7px 13px", borderRadius:50,
            background: sfocus ? `${accent}08` : "#f9fafb",
            border:    `1px solid ${sfocus ? `${accent}50` : "#e5e7eb"}`,
            transition:"all .2s", boxShadow: sfocus ? `0 0 0 3px ${accent}12` : "none" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={sfocus ? accent : "#9ca3af"} strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input type="text" placeholder="Rechercher centre, nom, numéro…" value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              onFocus={() => setSfocus(true)} onBlur={() => setSfocus(false)}
              style={{ background:"transparent", border:"none", outline:"none", fontSize:12, color:"#111827", flex:1, fontFamily:"'DM Sans',sans-serif", caretColor:accent }}/>
            {search && <button type="button" onClick={() => { setSearch(""); setPage(1); }}
              style={{ background:"none", border:"none", color:"#9ca3af", cursor:"pointer", fontSize:15, lineHeight:1, padding:0 }}>×</button>}
          </div>
          <span style={{ fontSize:11, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace", marginLeft:"auto", flexShrink:0 }}>
            {filtered.length} entrée{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* En-tête */}
        <div style={{ display:"grid", gridTemplateColumns:cols, padding:"10px 18px",
          background:"#1F6F8B", color:"rgba(255,255,255,0.9)", fontSize:10, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase" }}>
          {showDistrict && <span>District</span>}
          <span>Centre</span>
          <span>Nom &amp; Numéro patient</span>
          <span style={{ textAlign:"center" }}>Présence</span>
          <span style={{ textAlign:"center" }}>Vaccin</span>
        </div>

        {/* Lignes */}
        {paginated.length === 0 ? (
          <div style={{ padding:"40px 18px", textAlign:"center" }}>
            <p style={{ fontSize:13, color:"#9ca3af", fontStyle:"italic", margin:0 }}>
              {search ? `Aucun résultat pour «${search}»` : "Aucun patient pour cette période"}
            </p>
          </div>
        ) : paginated.map((p, i) => (
          <div key={p.id}
            style={{ display:"grid", gridTemplateColumns:cols, padding:"11px 18px", alignItems:"center",
              borderBottom:"1px solid #f9fafb", background: i % 2 === 0 ? "#fff" : "#fafafa",
              transition:"background .1s", cursor:"pointer" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${accent}07`; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = i % 2 === 0 ? "#fff" : "#fafafa"; }}>

            {/* District (vue défaut) */}
            {showDistrict && (
              <div style={{ minWidth:0, paddingRight:12 }}>
                <span style={{ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 9px",
                  borderRadius:7, fontWeight:600, background:"rgba(251,146,60,0.08)", color:"#fb923c",
                  border:"1px solid rgba(251,146,60,0.2)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:"100%" }}>
                  🗺️ {p.district || "—"}
                </span>
              </div>
            )}

            {/* Centre */}
            <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0, paddingRight:12 }}>
              {!showDistrict && (
                <div style={{ width:30, height:30, borderRadius:8, flexShrink:0, display:"flex", alignItems:"center",
                  justifyContent:"center", fontSize:11, fontWeight:800, color:"#fff",
                  background:"linear-gradient(135deg,#1F6F8B,#38bdf8)" }}>
                  {(p.centre || "?")[0].toUpperCase()}
                </div>
              )}
              <span style={{ fontSize:12, color:"#374151", fontWeight:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                {p.centre || "—"}
              </span>
            </div>

            {/* Nom & numéro */}
            <div style={{ minWidth:0, paddingRight:12 }}>
              <p style={{ fontSize:12, fontWeight:700, color:"#111827", margin:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.nom}</p>
              <p style={{ fontSize:10, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace", margin:"2px 0 0" }}>{p.numero}</p>
            </div>

            {/* Présence */}
            <div style={{ textAlign:"center" }}>
              <span style={{ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 9px", borderRadius:7, fontWeight:700,
                background: p.presence === 1 ? "rgba(52,211,153,0.1)"  : "rgba(248,113,113,0.1)",
                color:      p.presence === 1 ? "#10b981"               : "#f87171",
                border:    `1px solid ${p.presence === 1 ? "rgba(52,211,153,0.25)" : "rgba(248,113,113,0.25)"}` }}>
                {p.presence === 1 ? "✓ Présent" : "✕ Absent"}
              </span>
            </div>

            {/* Vaccin */}
            <div style={{ textAlign:"center" }}>
              {p.vaccin_programme === 1 ? (
                <span style={{ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 9px", borderRadius:7, fontWeight:700,
                  background: p.vaccin_pris === 1 ? "rgba(167,139,250,0.1)" : "rgba(251,191,36,0.1)",
                  color:      p.vaccin_pris === 1 ? "#8b5cf6"               : "#f59e0b",
                  border:    `1px solid ${p.vaccin_pris === 1 ? "rgba(167,139,250,0.25)" : "rgba(251,191,36,0.25)"}` }}>
                  {p.vaccin_pris === 1 ? "✓ Pris" : "⏳ Non pris"}
                </span>
              ) : <span style={{ fontSize:12, color:"#d1d5db" }}>—</span>}
            </div>
          </div>
        ))}

        {/* Pagination */}
        {(() => {
          const WIN  = 20;
          const half = Math.floor(WIN / 2);
          let wS     = Math.max(1, page - half);
          let wE     = Math.min(pages, wS + WIN - 1);
          if (wE - wS + 1 < WIN) wS = Math.max(1, wE - WIN + 1);
          const nb: React.CSSProperties = {
            flexShrink:0, width:28, height:28, borderRadius:7,
            fontSize:11, fontWeight:700, border:"1px solid #e5e7eb",
            background:"#f9fafb", color:"#374151", cursor:"pointer",
          };
          const nav: React.CSSProperties = {
            flexShrink:0, height:28, padding:"0 10px", borderRadius:7,
            fontSize:11, fontWeight:600, border:"1px solid #e5e7eb",
            background:"#f9fafb", color:"#374151",
          };
          return (
            <div style={{ padding:"10px 18px", borderTop:"1px solid #f3f4f6" }}>
              {/* Info + nav rapide */}
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8, flexWrap:"wrap", gap:6 }}>
                <span style={{ fontSize:11, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
                  Page <strong style={{ color:"#374151" }}>{page}</strong>/{pages} · {filtered.length} entrée{filtered.length !== 1?"s":""}
                </span>
                <div style={{ display:"flex", gap:3 }}>
                  <button type="button" title="Première" onClick={() => setPage(1)} disabled={page===1}
                    style={{ ...nav, opacity: page===1 ? 0.35 : 1, cursor: page===1 ? "not-allowed":"pointer" }}>«</button>
                  <button type="button" onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1}
                    style={{ ...nav, opacity: page===1 ? 0.35 : 1, cursor: page===1 ? "not-allowed":"pointer" }}>← Préc.</button>
                  <button type="button" onClick={() => setPage(p => Math.min(pages,p+1))} disabled={page===pages}
                    style={{ ...nav, opacity: page===pages ? 0.35 : 1, cursor: page===pages ? "not-allowed":"pointer" }}>Suiv. →</button>
                  <button type="button" title="Dernière" onClick={() => setPage(pages)} disabled={page===pages}
                    style={{ ...nav, opacity: page===pages ? 0.35 : 1, cursor: page===pages ? "not-allowed":"pointer" }}>»</button>
                </div>
              </div>

              {/* Numéros défilables horizontalement */}
              <div style={{ overflowX:"auto", paddingBottom:3,
                scrollbarWidth:"thin", scrollbarColor:`${accent}55 #f0f0f0` }}>
                <div style={{ display:"flex", gap:3, minWidth:"max-content", paddingBottom:2 }}>

                  {/* Page 1 + ellipse début si besoin */}
                  {wS > 1 && <>
                    <button type="button" onClick={() => setPage(1)} style={nb}>1</button>
                    {wS > 2 && <span style={{ alignSelf:"center", fontSize:12, color:"#9ca3af", padding:"0 2px" }}>…</span>}
                  </>}

                  {/* Fenêtre courante */}
                  {Array.from({ length: wE - wS + 1 }, (_, i) => wS + i).map(n => (
                    <button key={n} type="button" onClick={() => setPage(n)}
                      style={{
                        ...nb,
                        background: n===page ? `linear-gradient(135deg,${accent},${accent}bb)` : "#f9fafb",
                        color:      n===page ? "#fff" : "#374151",
                        border:     n===page ? "none" : "1px solid #e5e7eb",
                        boxShadow:  n===page ? `0 2px 8px ${accent}40` : "none",
                        transform:  n===page ? "translateY(-1px)" : "none",
                        transition: "all .12s",
                      }}>{n}</button>
                  ))}

                  {/* Ellipse fin + dernière page */}
                  {wE < pages && <>
                    {wE < pages - 1 && <span style={{ alignSelf:"center", fontSize:12, color:"#9ca3af", padding:"0 2px" }}>…</span>}
                    <button type="button" onClick={() => setPage(pages)} style={nb}>{pages}</button>
                  </>}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── Barres de stat ── */}
      <div style={{ background:"#fff", borderRadius:14, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", padding:20 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:18 }}>
          <span style={{ fontSize:13 }}>📊</span>
          <p style={{ fontFamily:"'Syne',sans-serif", fontSize:13, fontWeight:800, margin:0, color:"#111827" }}>
            Statistiques — <span style={{ color:accent }}>{MOIS[periode.mois]} {periode.annee}</span>
          </p>
          <span style={{ marginLeft:"auto", fontSize:10, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
            {s.total} patient{s.total !== 1 ? "s" : ""}
          </span>
        </div>
        <div style={{ display:"flex", gap:12, alignItems:"flex-end" }}>
          {BARS.map(b => <StatBar key={b.label} label={b.label} value={b.value} pct={b.pct} color={b.color}/>)}
        </div>
        <div style={{ marginTop:14, padding:"12px 14px", borderRadius:10, background:"#f9fafb", border:"1px solid #e5e7eb" }}>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {BARS.map(b => (
              <div key={b.label} style={{ display:"flex", alignItems:"center", gap:5, padding:"3px 9px", borderRadius:6, background:"#fff", border:"1px solid #e5e7eb" }}>
                <div style={{ width:8, height:8, borderRadius:2, background:b.color, flexShrink:0 }}/>
                <span style={{ fontSize:9, color:"#374151", fontWeight:600, whiteSpace:"nowrap" }}>{b.label.replace("\n"," ")}</span>
                <span style={{ fontSize:9, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
                  {b.value} · {b.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

    </div>
  );
}

// ════════════════════════════════════════════════════════
// Section temporelle (wrapper avec titre + couleur)
// ════════════════════════════════════════════════════════
function SectionTemporelle({
  titre, periode, accent, badgeColor, icon, showDistrict,
}: {
  titre:        string;
  periode:      Periode;
  accent:       string;
  badgeColor:   string;
  icon:         string;
  showDistrict: boolean;
}) {
  return (
    <div style={{ background:"#f3f4f6", borderRadius:16, padding:16, marginTop:16, cursor:"pointer", transition:"box-shadow .2s" }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
      <div style={{ display:"flex", alignItems:"center", flexWrap:"wrap", gap:10, marginBottom:14 }}>
        <div style={{ width:3, height:22, borderRadius:3, background:`linear-gradient(180deg,${accent},${accent}77)`, flexShrink:0 }}/>
        <span style={{ fontSize:16 }}>{icon}</span>
        <h3 style={{ fontFamily:"'Syne',sans-serif", fontSize:15, fontWeight:800, margin:0, color:"#111827" }}>{titre}</h3>
        <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6 }}>
          <span style={{ fontSize:11, padding:"3px 12px", borderRadius:50, background:badgeColor,
            color:accent, border:`1px solid ${accent}30`, fontWeight:700, fontFamily:"'JetBrains Mono',monospace" }}>
            {MOIS[periode.mois]} {periode.annee}
          </span>
          <span style={{ fontSize:11, padding:"3px 10px", borderRadius:50, background:"#f3f4f6",
            color:"#6b7280", border:"1px solid #e5e7eb", fontFamily:"'JetBrains Mono',monospace" }}>
            {periode.stats.total} patient{periode.stats.total !== 1 ? "s" : ""}
          </span>
        </div>
      </div>
      <PeriodeBlock periode={periode} accent={accent} showDistrict={showDistrict}/>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Select stylé
// ════════════════════════════════════════════════════════
function StyledSelect({ value, onChange, options, placeholder, accent = "#fb923c", loading = false }: {
  value:       number;
  onChange:    (v: number) => void;
  options:     GeoItem[];
  placeholder: string;
  accent?:     string;
  loading?:    boolean;
}) {
  return (
    <div style={{ position:"relative" }}>
      <select value={value} onChange={e => onChange(+e.target.value)} disabled={loading}
        style={{ width:"100%", padding:"10px 32px 10px 12px", borderRadius:10, fontSize:12, fontWeight:600,
          border:`1px solid ${value > 0 ? `${accent}50` : "#d1d5db"}`, color: value > 0 ? "#111827" : "#9ca3af",
          background: value > 0 ? `${accent}07` : "#fff", cursor: loading ? "wait" : "pointer",
          fontFamily:"'DM Sans',sans-serif", outline:"none", appearance:"none", WebkitAppearance:"none", transition:"all .2s" }}>
        <option value={0}>{loading ? "Chargement…" : placeholder}</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <div style={{ position:"absolute", right:11, top:"50%", transform:"translateY(-50%)", pointerEvents:"none" }}>
        {loading
          ? <Spin c={accent} s={12}/>
          : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={value > 0 ? accent : "#9ca3af"} strokeWidth="2.5"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Composant principal
// ════════════════════════════════════════════════════════
export default function CentreStatAbonnement() {

  // ── État paramètres ───────────────────────────────────
  const [annee,       setAnnee]       = useState(CURRENT_YEAR);
  const [perso,       setPerso]       = useState<null | "district" | "region">(null);
  const [selDistrict, setSelDistrict] = useState(0);
  const [selRegion,   setSelRegion]   = useState(0);

  // ── Données géo ───────────────────────────────────────
  const [districts,     setDistricts]     = useState<GeoItem[]>([]);
  const [regions,       setRegions]       = useState<GeoItem[]>([]);
  const [loadingDist,   setLoadingDist]   = useState(false);
  const [loadingReg,    setLoadingReg]    = useState(false);

  // ── Données stats ─────────────────────────────────────
  const [statsTotaux,  setStatsTotaux]  = useState<StatsTotaux | null>(null);
  const [apiData,      setApiData]      = useState<ApiResponse | null>(null);
  const [loadingData,  setLoadingData]  = useState(false);
  const [errorMsg,     setErrorMsg]     = useState<string | null>(null);

  // Ref cache : évite de re-fetcher les districts déjà chargés
  const distFetched = useRef(false);

  // Chargement initial : stats totaux uniquement
  useEffect(() => {
    apiFetch<StatsTotaux>(`${EP_STAT}?action=stats_totaux`)
      .then(setStatsTotaux)
      .catch(() => {});
  }, []);

  // Chargement districts : uniquement quand une perso est activee, 1 seule fois
  useEffect(() => {
    if (perso === null) return;        // vue defaut -> inutile
    if (distFetched.current) return;   // deja charges -> skip
    distFetched.current = true;
    setLoadingDist(true);
    apiFetch<{ districts: GeoItem[] }>(`${EP_STAT}?action=districts`)
      .then(d => setDistricts(d.districts ?? []))
      .catch(() => { distFetched.current = false; }) // reset si erreur pour retry
      .finally(() => setLoadingDist(false));
  }, [perso]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chargement regions : des qu'un district est choisi en mode region
  useEffect(() => {
    setRegions([]);
    setSelRegion(0);
    if (selDistrict <= 0 || perso !== "region") return;
    setLoadingReg(true);
    apiFetch<{ regions: GeoItem[] }>(`${EP_STAT}?action=regions&district_id=${selDistrict}`)
      .then(d => setRegions(d.regions ?? []))
      .catch(() => {})
      .finally(() => setLoadingReg(false));
  }, [selDistrict, perso]);

  // ── Condition d'affichage des sections ────────────────
  const canShow = useMemo(() => {
    if (perso === null)       return true;
    if (perso === "district") return selDistrict > 0;
    if (perso === "region")   return selDistrict > 0 && selRegion > 0;
    return false;
  }, [perso, selDistrict, selRegion]);

  // ── Chargement des données stats dès que canShow ──────
  const fetchData = useCallback(() => {
    setLoadingData(true); setErrorMsg(null);
    const ps = new URLSearchParams({
      annee:  String(annee),
      mois:   String(CURRENT_MONTH),
      ...(selDistrict > 0 ? { district_id: String(selDistrict) } : {}),
      ...(selRegion   > 0 ? { region_id:   String(selRegion)   } : {}),
    });
    apiFetch<ApiResponse>(`${EP_STAT}?${ps}`)
      .then(setApiData)
      .catch(e => setErrorMsg(e.message ?? "Erreur"))
      .finally(() => setLoadingData(false));
  }, [annee, selDistrict, selRegion]);

  useEffect(() => {
    if (canShow) fetchData();
    else         setApiData(null);
  }, [canShow, fetchData]);

  // ── Réinitialisation filtres au changement de mode ────
  const handlePerso = (v: null | "district" | "region") => {
    setPerso(v); setSelDistrict(0); setSelRegion(0); setApiData(null);
  };

  // ── Label de contexte ─────────────────────────────────
  const contextLabel = useMemo(() => {
    if (perso === "region"   && selRegion   > 0) return regions.find(r   => r.id === selRegion)?.label   ?? "";
    if (perso === "district" && selDistrict > 0) return districts.find(d => d.id === selDistrict)?.label ?? "";
    return `Tous centres · ${annee}`;
  }, [perso, selDistrict, selRegion, districts, regions, annee]);

  const totalCentres = statsTotaux?.total_centres ?? null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        @keyframes sa-up    { from { opacity:0; transform:translateY(14px) } to { opacity:1; transform:translateY(0) } }
        @keyframes sa-blink { 0%,100% { opacity:.4 } 50% { opacity:1 } }
        @keyframes sa-slide { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:translateY(0) } }
        @keyframes sa-spin  { to { transform:rotate(360deg) } }
        @keyframes sa-sk    { 0%,100% { opacity:.35 } 50% { opacity:.7 } }
      `}</style>

      <div style={{ animation:"sa-up .35s ease both", minHeight:"100vh", padding:"28px 24px",
        background:"#fff", borderRadius:20, border:"1px solid #e0e0e0",
        boxShadow:"0 2px 8px rgba(0,0,0,0.06)", fontFamily:"'DM Sans',sans-serif" }}>

        {/* ══ HEADER ═══════════════════════════════════════════════════════════ */}
        <div style={{ marginBottom:28 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:5 }}>
            <div style={{ width:3, height:34, borderRadius:4, background:"linear-gradient(180deg,#fb923c,#f59e0b,transparent)", flexShrink:0 }}/>
            <h2 style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:800, margin:0,
              background:"linear-gradient(90deg,#2ECC71 30%,#fb923c,#facc15)",
              WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
              Statistiques des Chiffres d'Affaires
            </h2>
          </div>
          <p style={{ fontSize:12, color:"#999", marginLeft:15, fontFamily:"'JetBrains Mono',monospace", letterSpacing:"0.1em" }}>
            {totalCentres === null
              ? <span style={{ animation:"sa-blink 1.2s ease infinite", display:"inline-block" }}>· · ·</span>
              : <>{totalCentres}&nbsp;C E N T R E{totalCentres > 1 ? " S" : ""}&nbsp;·&nbsp;O P I S M S&nbsp;·&nbsp;C Ô T E&nbsp;D ' I V O I R E</>
            }
          </p>
        </div>

        {/* ══ SECTION 1 — Paramètres ═══════════════════════════════════════════ */}
        <div style={{ background:"#f3f4f6", borderRadius:16, padding:16, marginBottom:24 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
            <div style={{ width:3, height:18, borderRadius:3, background:"linear-gradient(180deg,#6b7280,#9ca3af)", flexShrink:0 }}/>
            <p style={{ fontSize:10, fontWeight:700, color:"#6b7280", letterSpacing:"0.12em", textTransform:"uppercase", margin:0 }}>
              Paramètres de visualisation
            </p>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, alignItems:"start" }}>

            {/* ─ Card 1 : Année ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(251,146,60,0.1)", border:"1px solid rgba(251,146,60,0.2)", fontSize:14 }}>📅</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Période</p>
              </div>
              <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:6 }}>
                Sélectionner une année
              </label>
              <div style={{ position:"relative" }}>
                <select value={annee} onChange={e => setAnnee(+e.target.value)}
                  style={{ width:"100%", padding:"9px 32px 9px 12px", borderRadius:10, fontSize:13, fontWeight:600,
                    border:"1px solid rgba(251,146,60,0.4)", color:"#111827", background:"rgba(251,146,60,0.04)",
                    cursor:"pointer", fontFamily:"'DM Sans',sans-serif", outline:"none", appearance:"none", WebkitAppearance:"none" }}>
                  {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <div style={{ position:"absolute", right:11, top:"50%", transform:"translateY(-50%)", pointerEvents:"none" }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2.5"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </div>
              </div>
              <div style={{ marginTop:12 }}>
                <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:6 }}>
                  Année active
                </label>
                <div style={{ padding:"10px 14px", borderRadius:10, background:"#f3f4f6", border:"1px solid #e5e7eb", display:"flex", alignItems:"center", gap:8 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                  <span style={{ fontSize:15, fontWeight:800, color:"#fb923c", fontFamily:"'JetBrains Mono',monospace" }}>{annee}</span>
                </div>
              </div>
            </div>

            {/* ─ Card 2 : Personnaliser ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(56,189,248,0.1)", border:"1px solid rgba(56,189,248,0.2)", fontSize:14 }}>⚙️</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Personnaliser</p>
              </div>
              <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:10 }}>
                Afficher les stats par
              </label>
              <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
                {([
                  { v:null,       l:"Vue par défaut (annuelle)",       i:"📋", c:"#6b7280" },
                  { v:"district", l:"Afficher des stats par district", i:"🗺️", c:"#fb923c" },
                  { v:"region",   l:"Afficher des stats par région",   i:"📍", c:"#38bdf8" },
                ] as { v: null|"district"|"region"; l:string; i:string; c:string }[]).map(opt => {
                  const sel = perso === opt.v;
                  return (
                    <div key={String(opt.v)} onClick={() => handlePerso(opt.v)}
                      style={{ display:"flex", alignItems:"center", gap:9, padding:"10px 13px", borderRadius:10, cursor:"pointer", transition:"all .15s",
                        background:  sel ? `${opt.c}0d`         : "#f9fafb",
                        border:     `1px solid ${sel ? `${opt.c}40` : "#e5e7eb"}`,
                        transform:   sel ? "translateY(-1px)"   : "none",
                        boxShadow:   sel ? `0 2px 8px ${opt.c}20` : "none" }}>
                      <div style={{ width:15, height:15, borderRadius:"50%", flexShrink:0, border:`2px solid ${sel ? opt.c : "#d1d5db"}`, display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}>
                        {sel && <div style={{ width:7, height:7, borderRadius:"50%", background:opt.c }}/>}
                      </div>
                      <span style={{ fontSize:11, fontWeight: sel ? 700 : 400, color: sel ? opt.c : "#374151" }}>
                        {opt.i}&nbsp;{opt.l}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Champs conditionnels */}
              {perso !== null && (
                <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8, animation:"sa-slide .25s ease" }}>
                  <div style={{ height:1, background:"#e5e7eb" }}/>
                  <div>
                    <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>
                      Sélectionner le district
                    </label>
                    <StyledSelect
                      value={selDistrict}
                      onChange={v => { setSelDistrict(v); setSelRegion(0); }}
                      options={districts}
                      placeholder="— Choisir un district —"
                      accent="#fb923c"
                      loading={loadingDist}
                    />
                  </div>
                  {perso === "region" && (
                    <div style={{ animation:"sa-slide .2s ease" }}>
                      <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>
                        Sélectionner la région
                      </label>
                      <StyledSelect
                        value={selRegion}
                        onChange={setSelRegion}
                        options={regions}
                        placeholder={selDistrict > 0 ? "— Choisir une région —" : "— Choisir un district d'abord —"}
                        accent="#38bdf8"
                        loading={loadingReg}
                      />
                      {selDistrict > 0 && !loadingReg && regions.length === 0 && (
                        <p style={{ fontSize:10, color:"#f87171", marginTop:5, fontStyle:"italic" }}>Aucune région pour ce district</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ─ Card 3 : Calendrier ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(52,211,153,0.1)", border:"1px solid rgba(52,211,153,0.2)", fontSize:14 }}>🗓️</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Calendrier actuel</p>
              </div>
              <MiniCalendar/>
            </div>

          </div>
        </div>

        {/* ══ Invitation si personnalisation incomplète ════════════════════════ */}
        {!canShow && (
          <div style={{ padding:"32px 20px", borderRadius:16, border:"2px dashed #e5e7eb", textAlign:"center", animation:"sa-slide .25s ease" }}>
            <span style={{ fontSize:28, display:"block", marginBottom:10 }}>
              {perso === "district" ? "🗺️" : "📍"}
            </span>
            <p style={{ fontSize:13, fontWeight:600, color:"#374151", margin:"0 0 6px" }}>
              {perso === "district"
                ? "Sélectionnez un district pour afficher les statistiques"
                : "Sélectionnez un district puis une région pour afficher les statistiques"
              }
            </p>
            <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>Utilisez le panneau Personnaliser ci-dessus</p>
          </div>
        )}

        {/* ══ SECTIONS TEMPORELLES ════════════════════════════════════════════ */}
        {canShow && (
          <div style={{ animation:"sa-slide .3s ease" }}>

            {/* Bandeau contexte */}
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4, padding:"10px 16px",
              borderRadius:12, background:"rgba(251,146,60,0.06)", border:"1px solid rgba(251,146,60,0.18)", flexWrap:"wrap" }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2">
                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
              </svg>
              <span style={{ fontSize:11, fontWeight:700, color:"#fb923c" }}>Vue active :</span>
              <span style={{ fontSize:11, color:"#374151", fontWeight:500 }}>{contextLabel}</span>
              {loadingData && <Spin c="#fb923c" s={14}/>}
              {perso === null && (
                <span style={{ fontSize:10, padding:"2px 10px", borderRadius:50, background:"rgba(251,146,60,0.1)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.2)", fontFamily:"'JetBrains Mono',monospace", marginLeft:"auto" }}>
                  Tous centres · Annuelle {annee}
                </span>
              )}
            </div>

            {/* Erreur */}
            {errorMsg && (
              <div style={{ margin:"12px 0", padding:"12px 16px", borderRadius:12, background:"rgba(248,113,113,0.07)", border:"1px solid rgba(248,113,113,0.25)", display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ fontSize:14 }}>⚠️</span>
                <p style={{ fontSize:12, color:"#f87171", margin:0, fontWeight:600 }}>{errorMsg}</p>
                <button type="button" onClick={fetchData}
                  style={{ marginLeft:"auto", padding:"5px 12px", borderRadius:8, fontSize:11, fontWeight:700, background:"rgba(248,113,113,0.1)", color:"#f87171", border:"1px solid rgba(248,113,113,0.25)", cursor:"pointer" }}>
                  Réessayer
                </button>
              </div>
            )}

            {/* Skeleton pendant chargement */}
            {loadingData && !apiData && (
              <div style={{ display:"flex", flexDirection:"column", gap:16, marginTop:16 }}>
                {[1,2,3].map(n => (
                  <div key={n} style={{ background:"#f3f4f6", borderRadius:16, padding:16 }}>
                    <div style={{ height:22, width:"35%", borderRadius:8, background:"rgba(0,0,0,0.07)", animation:"sa-sk 1.3s ease infinite", marginBottom:14 }}/>
                    <div style={{ height:200, borderRadius:12, background:"rgba(0,0,0,0.05)", animation:"sa-sk 1.3s ease infinite" }}/>
                  </div>
                ))}
              </div>
            )}

            {/* Sections réelles */}
            {apiData && (
              <>
                <SectionTemporelle
                  titre={`Statistique de ce mois ${apiData.ce_mois.annee}`}
                  periode={apiData.ce_mois}
                  accent="#fb923c"
                  badgeColor="rgba(251,146,60,0.1)"
                  icon="📅"
                  showDistrict={perso === null}
                />
                <SectionTemporelle
                  titre={`Statistique pour le mois précédent ${apiData.mois_precedent.annee}`}
                  periode={apiData.mois_precedent}
                  accent="#38bdf8"
                  badgeColor="rgba(56,189,248,0.1)"
                  icon="⏮️"
                  showDistrict={perso === null}
                />
                <SectionTemporelle
                  titre={`Statistique pour le mois surpassé ${apiData.mois_surpasse.annee}`}
                  periode={apiData.mois_surpasse}
                  accent="#a78bfa"
                  badgeColor="rgba(167,139,250,0.1)"
                  icon="⏪"
                  showDistrict={perso === null}
                />
              </>
            )}

          </div>
        )}

      </div>
    </>
  );
}