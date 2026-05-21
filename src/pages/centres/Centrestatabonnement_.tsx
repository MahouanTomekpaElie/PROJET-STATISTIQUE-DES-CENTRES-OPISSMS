// src/pages/centres/Centrestatabonnement.tsx
import { useState, useEffect, useCallback, useMemo } from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://e-sante.ci/gcentre/affectationcentre/backend/api/";
const EP = "centres/affiche_centres.php";

async function apiFetch<T>(path: string): Promise<T> {
  const res  = await fetch(`${API_BASE}${path}`);
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}
interface Pagination { total: number; }

// ── Données fictives ──────────────────────────────────────────────────────────
const FAKE_DISTRICTS = [
  { id:1, label:"District Abidjan" },
  { id:2, label:"District Yamoussoukro" },
  { id:3, label:"District des Lacs" },
  { id:4, label:"District des Lagunes" },
  { id:5, label:"District du Bas-Sassandra" },
];

const FAKE_REGIONS: Record<number, { id:number; label:string }[]> = {
  1: [{ id:10, label:"Région Abidjan" }, { id:11, label:"Région Lagunes" }],
  2: [{ id:20, label:"Région Bélier" }, { id:21, label:"Région Moronou" }],
  3: [{ id:30, label:"Région N'Zi" }, { id:31, label:"Région Lacs" }],
  4: [{ id:40, label:"Région Grands Ponts" }, { id:41, label:"Région Sud-Comoé" }],
  5: [{ id:50, label:"Région San-Pédro" }, { id:51, label:"Région Gbôklé" }],
};

const FAKE_PATIENTS = Array.from({ length: 38 }, (_, i) => ({
  id: i + 1,
  centre:           ["CSU ADJAMÉ", "HG COCODY", "CES ABOBO", "CHU TREICHVILLE", "CSU YOPOUGON"][i % 5],
  district_id:      (i % 5) + 1,
  region_id:        10 + Math.floor(i / 5) % 2,
  nom:              ["KONAN Ama","DIALLO Fatou","BAMBA Sékou","KOUASSI Jean","TRAORÉ Marie",
                     "OUÉDRAOGO Paul","COULIBALY Aïcha","N'GUESSAN Koffi","TOURÉ Ibrahim","YAO Edwige"][i % 10],
  numero:           `PAT-${String(2024000 + i + 1).padStart(7, "0")}`,
  presence:          i % 3 === 0 ? 0 : 1,
  vaccin_programme:  i % 4 !== 0,
  vaccin_pris:       i % 4 !== 0 && i % 7 !== 0,
}));

const CURRENT_YEAR  = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth();
const YEARS = Array.from({ length: CURRENT_YEAR - 1999 }, (_, i) => CURRENT_YEAR - i);
const MOIS  = ["Janvier","Février","Mars","Avril","Mai","Juin",
               "Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const PER_PAGE = 5;

// ── Helpers ───────────────────────────────────────────────────────────────────
function prevMonth(month: number, year: number) {
  return month === 0 ? { m: 11, y: year - 1 } : { m: month - 1, y: year };
}
function prevPrevMonth(month: number, year: number) {
  const p = prevMonth(month, year);
  return prevMonth(p.m, p.y);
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
        <span style={{ fontSize:12, fontWeight:700, color:"#111827" }}>{MOIS[cm]} {cy}</span>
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
function StatBar({ label, value, total, color }: { label:string; value:number; total:number; color:string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6, flex:1, minWidth:0 }}>
      <div style={{ width:"100%", height:130, background:"#f3f4f6", borderRadius:10, position:"relative", overflow:"hidden", display:"flex", alignItems:"flex-end" }}>
        <div style={{ width:"100%", borderRadius:"8px 8px 0 0", background:`linear-gradient(180deg,${color},${color}77)`, height:`${Math.max(pct, 3)}%`, transition:"height 1s cubic-bezier(0.34,1.56,0.64,1)", boxShadow:`0 -3px 10px ${color}44` }}/>
        <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:800, color:"#111827", fontFamily:"'Syne',sans-serif", textShadow:"0 1px 2px rgba(255,255,255,0.8)" }}>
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
// Tableau patients + pagination
// ════════════════════════════════════════════════════════
function PatientTable({ data, label, accent = "#fb923c", showDistrict = false }: {
  data: typeof FAKE_PATIENTS;
  label: string;
  accent?: string;
  showDistrict?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [sfocus, setSfocus] = useState(false);
  const [page,   setPage]   = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter(p =>
      p.centre.toLowerCase().includes(q) ||
      p.nom.toLowerCase().includes(q)    ||
      p.numero.toLowerCase().includes(q)
    );
  }, [data, search]);

  const pages     = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // Stats barres
  const totalP   = data.length;
  const p0       = data.filter(p => p.presence === 0).length;
  const p1       = data.filter(p => p.presence === 1).length;
  const vProg    = data.filter(p => p.vaccin_programme).length;
  const vPris    = data.filter(p => p.vaccin_programme && p.vaccin_pris).length;
  const vNonPris = data.filter(p => p.vaccin_programme && !p.vaccin_pris).length;

  const BARS = [
    { label:"Total\npatients",           value:totalP,   color:"#fb923c" },
    { label:"Présence = 0\n(absents)",   value:p0,       color:"#f87171" },
    { label:"Présence = 1\n(présents)",  value:p1,       color:"#34d399" },
    { label:"Vaccins\nprogrammés",       value:vProg,    color:"#38bdf8" },
    { label:"Vaccins prog.\n& pris",     value:vPris,    color:"#a78bfa" },
    { label:"Vaccins prog.\nnon pris",   value:vNonPris, color:"#fbbf24" },
  ];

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
            {search && <button type="button" onClick={() => { setSearch(""); setPage(1); }} style={{ background:"none", border:"none", color:"#9ca3af", cursor:"pointer", fontSize:15, lineHeight:1, padding:0 }}>×</button>}
          </div>
          <span style={{ fontSize:11, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace", marginLeft:"auto", flexShrink:0 }}>
            {filtered.length} entrée{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* En-tête */}
        <div style={{ display:"grid", gridTemplateColumns: showDistrict ? "1.5fr 2fr 2.2fr 1.2fr 1.2fr" : "2fr 2.2fr 1.2fr 1.2fr", padding:"10px 18px", background:"#1F6F8B", color:"rgba(255,255,255,0.9)", fontSize:10, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase" }}>
          {showDistrict && <span>District</span>}
          <span>Centre</span>
          <span>Nom &amp; Numéro patient</span>
          <span style={{ textAlign:"center" }}>Présence</span>
          <span style={{ textAlign:"center" }}>Vaccin</span>
        </div>

        {/* Lignes */}
        {paginated.length === 0 ? (
          <div style={{ padding:"40px 18px", textAlign:"center" }}>
            <p style={{ fontSize:13, color:"#9ca3af", fontStyle:"italic", margin:0 }}>Aucun résultat pour «{search}»</p>
          </div>
        ) : paginated.map((p, i) => (
          <div key={p.id}
            style={{ display:"grid", gridTemplateColumns: showDistrict ? "1.5fr 2fr 2.2fr 1.2fr 1.2fr" : "2fr 2.2fr 1.2fr 1.2fr", padding:"11px 18px", alignItems:"center", borderBottom:"1px solid #f9fafb", background: i % 2 === 0 ? "#fff" : "#fafafa", transition:"background .1s", cursor:"pointer" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${accent}07`; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = i % 2 === 0 ? "#fff" : "#fafafa"; }}>
            {showDistrict && (
              <div style={{ minWidth:0, paddingRight:12 }}>
                <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, padding:"3px 9px", borderRadius:7, fontWeight:600, background:"rgba(251,146,60,0.08)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.2)", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:"100%" }}>
                  🗺️ {FAKE_DISTRICTS.find(d => d.id === p.district_id)?.label ?? `D${p.district_id}`}
                </span>
              </div>
            )}
            <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0, paddingRight:12 }}>
              {!showDistrict && (
                <div style={{ width:30, height:30, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:800, color:"#fff", flexShrink:0, background:"linear-gradient(135deg,#1F6F8B,#38bdf8)" }}>
                  {p.centre[0]}
                </div>
              )}
              <span style={{ fontSize:12, color:"#374151", fontWeight:500, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.centre}</span>
            </div>
            <div style={{ minWidth:0, paddingRight:12 }}>
              <p style={{ fontSize:12, fontWeight:700, color:"#111827", margin:0 }}>{p.nom}</p>
              <p style={{ fontSize:10, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace", margin:"2px 0 0" }}>{p.numero}</p>
            </div>
            <div style={{ textAlign:"center" }}>
              <span style={{ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 9px", borderRadius:7, fontWeight:700,
                background: p.presence === 1 ? "rgba(52,211,153,0.1)"  : "rgba(248,113,113,0.1)",
                color:      p.presence === 1 ? "#10b981"               : "#f87171",
                border:    `1px solid ${p.presence === 1 ? "rgba(52,211,153,0.25)" : "rgba(248,113,113,0.25)"}` }}>
                {p.presence === 1 ? "✓ Présent" : "✕ Absent"}
              </span>
            </div>
            <div style={{ textAlign:"center" }}>
              {p.vaccin_programme ? (
                <span style={{ display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"3px 9px", borderRadius:7, fontWeight:700,
                  background: p.vaccin_pris ? "rgba(167,139,250,0.1)" : "rgba(251,191,36,0.1)",
                  color:      p.vaccin_pris ? "#8b5cf6"               : "#f59e0b",
                  border:    `1px solid ${p.vaccin_pris ? "rgba(167,139,250,0.25)" : "rgba(251,191,36,0.25)"}` }}>
                  {p.vaccin_pris ? "✓ Pris" : "⏳ Non pris"}
                </span>
              ) : <span style={{ fontSize:12, color:"#d1d5db" }}>—</span>}
            </div>
          </div>
        ))}

        {/* Pagination */}
        <div style={{ padding:"11px 18px", display:"flex", alignItems:"center", justifyContent:"space-between", borderTop:"1px solid #f3f4f6", flexWrap:"wrap", gap:8 }}>
          <span style={{ fontSize:11, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
            Page {page}/{pages} · {filtered.length} entrée{filtered.length !== 1 ? "s" : ""}
          </span>
          <div style={{ display:"flex", gap:4 }}>
            <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              style={{ padding:"5px 11px", borderRadius:8, fontSize:11, fontWeight:600, background:"#f9fafb", color: page === 1 ? "#d1d5db" : "#374151", border:"1px solid #e5e7eb", cursor: page === 1 ? "not-allowed" : "pointer" }}>← Préc.</button>
            {Array.from({ length: pages }, (_, i) => i + 1).map(n => (
              <button key={n} type="button" onClick={() => setPage(n)}
                style={{ width:30, height:30, borderRadius:8, fontSize:11, fontWeight:700,
                  background: n === page ? `linear-gradient(135deg,${accent},${accent}cc)` : "#f9fafb",
                  color: n === page ? "#fff" : "#374151", border: n === page ? "none" : "1px solid #e5e7eb",
                  cursor:"pointer", boxShadow: n === page ? `0 2px 8px ${accent}40` : "none" }}>{n}</button>
            ))}
            <button type="button" onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages}
              style={{ padding:"5px 11px", borderRadius:8, fontSize:11, fontWeight:600, background:"#f9fafb", color: page === pages ? "#d1d5db" : "#374151", border:"1px solid #e5e7eb", cursor: page === pages ? "not-allowed" : "pointer" }}>Suiv. →</button>
          </div>
        </div>
      </div>

      {/* ── Barres de stat ── */}
      <div style={{ background:"#fff", borderRadius:14, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", padding:20 }}>
        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:18 }}>
          <span style={{ fontSize:13 }}>📊</span>
          <p style={{ fontFamily:"'Syne',sans-serif", fontSize:13, fontWeight:800, margin:0, color:"#111827" }}>
            Statistiques — <span style={{ color:accent }}>{label}</span>
          </p>
          <span style={{ marginLeft:"auto", fontSize:10, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
            {totalP} patient{totalP !== 1 ? "s" : ""}
          </span>
        </div>
        <div style={{ display:"flex", gap:12, alignItems:"flex-end" }}>
          {BARS.map(b => <StatBar key={b.label} label={b.label} value={b.value} total={totalP} color={b.color} />)}
        </div>
        <div style={{ marginTop:14, padding:"12px 14px", borderRadius:10, background:"#f9fafb", border:"1px solid #e5e7eb" }}>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {BARS.map(b => (
              <div key={b.label} style={{ display:"flex", alignItems:"center", gap:5, padding:"3px 9px", borderRadius:6, background:"#fff", border:"1px solid #e5e7eb" }}>
                <div style={{ width:8, height:8, borderRadius:2, background:b.color, flexShrink:0 }}/>
                <span style={{ fontSize:9, color:"#374151", fontWeight:600, whiteSpace:"nowrap" }}>{b.label.replace("\n", " ")}</span>
                <span style={{ fontSize:9, color:"#9ca3af", fontFamily:"'JetBrains Mono',monospace" }}>
                  {b.value}/{totalP} · {totalP > 0 ? Math.round((b.value/totalP)*100) : 0}%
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
// Bloc de section temporelle (ce mois / précédent / surpassé)
// ════════════════════════════════════════════════════════
function SectionTemporelle({
  titre, moisLabel, accent, badgeColor, data, icon, showDistrict,
}: {
  titre: string; moisLabel: string; accent: string; badgeColor: string;
  data: typeof FAKE_PATIENTS; icon: string; showDistrict?: boolean;
}) {
  return (
    <div style={{ background:"#f3f4f6", borderRadius:16, padding:16, marginTop:16, cursor:"pointer", transition:"box-shadow .2s" }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)"; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = "none"; }}>
      <div style={{ display:"flex", alignItems:"center", flexWrap:"wrap", gap:10, marginBottom:14 }}>
        <div style={{ width:3, height:22, borderRadius:3, background:`linear-gradient(180deg,${accent},${accent}77)`, flexShrink:0 }}/>
        <span style={{ fontSize:16 }}>{icon}</span>
        <h3 style={{ fontFamily:"'Syne',sans-serif", fontSize:15, fontWeight:800, margin:0, color:"#111827" }}>
          {titre}
        </h3>
        <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
          <span style={{ fontSize:11, padding:"3px 12px", borderRadius:50, background:badgeColor, color:accent, border:`1px solid ${accent}30`, fontWeight:700, fontFamily:"'JetBrains Mono',monospace" }}>
            {moisLabel}
          </span>
        </div>
      </div>
      <PatientTable data={data} label={moisLabel} accent={accent} showDistrict={showDistrict} />
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Select stylé
// ════════════════════════════════════════════════════════
function StyledSelect({
  value, onChange, options, placeholder, accent = "#fb923c",
}: {
  value: number;
  onChange: (v: number) => void;
  options: { id: number; label: string }[];
  placeholder: string;
  accent?: string;
}) {
  return (
    <div style={{ position:"relative" }}>
      <select
        value={value}
        onChange={e => onChange(+e.target.value)}
        style={{ width:"100%", padding:"10px 32px 10px 12px", borderRadius:10, fontSize:12, fontWeight:600, border:`1px solid ${value > 0 ? `${accent}50` : "#d1d5db"}`, color: value > 0 ? "#111827" : "#9ca3af", background: value > 0 ? `${accent}07` : "#fff", cursor:"pointer", fontFamily:"'DM Sans',sans-serif", outline:"none", appearance:"none", WebkitAppearance:"none", transition:"all .2s" }}>
        <option value={0}>{placeholder}</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <div style={{ position:"absolute", right:11, top:"50%", transform:"translateY(-50%)", pointerEvents:"none" }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={value > 0 ? accent : "#9ca3af"} strokeWidth="2.5"><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Composant principal
// ════════════════════════════════════════════════════════
export default function CentreStatAbonnement() {
  const [total,         setTotal]         = useState<number | null>(null);
  const [annee,         setAnnee]         = useState(CURRENT_YEAR);
  // null = aucune option; "district" | "region"
  const [perso,         setPerso]         = useState<null | "district" | "region">(null);
  const [selDistrict,   setSelDistrict]   = useState(0);
  const [selRegion,     setSelRegion]     = useState(0);

  const fetchTotal = useCallback(async () => {
    try {
      const d = await apiFetch<{ centres: unknown[]; pagination: Pagination }>(`${EP}?limit=1&offset=0`);
      setTotal(d.pagination.total);
    } catch (_) {}
  }, []);
  useEffect(() => { fetchTotal(); }, [fetchTotal]);

  // Régions disponibles selon district sélectionné
  const regionsForDistrict = useMemo(() =>
    selDistrict > 0 ? (FAKE_REGIONS[selDistrict] ?? []) : []
  , [selDistrict]);

  // Données filtrées selon le contexte
  const getFilteredData = useCallback((districtId: number, regionId: number) => {
    if (regionId > 0)  return FAKE_PATIENTS.filter(p => p.region_id   === regionId);
    if (districtId > 0) return FAKE_PATIENTS.filter(p => p.district_id === districtId);
    return FAKE_PATIENTS;
  }, []);

  // Contexte actif : faut-il afficher les sections ?
  const canShow = useMemo(() => {
    if (perso === null)       return true;                  // Vue annuelle par défaut
    if (perso === "district") return selDistrict > 0;
    if (perso === "region")   return selDistrict > 0 && selRegion > 0;
    return false;
  }, [perso, selDistrict, selRegion]);

  const activeData = useMemo(() => {
    if (perso === "region")   return getFilteredData(selDistrict, selRegion);
    if (perso === "district") return getFilteredData(selDistrict, 0);
    return FAKE_PATIENTS; // par défaut : tous
  }, [perso, selDistrict, selRegion, getFilteredData]);

  // Labels mois
  const mCurr   = CURRENT_MONTH;
  const mPrev   = prevMonth(mCurr, annee);
  const mPPrev  = prevPrevMonth(mCurr, annee);

  const labelCurr  = `${MOIS[mCurr]} ${annee}`;
  const labelPrev  = `${MOIS[mPrev.m]} ${mPrev.y}`;
  const labelPPrev = `${MOIS[mPPrev.m]} ${mPPrev.y}`;

  // Titre de contexte affiché dans les sections
  const contextLabel = useMemo(() => {
    if (perso === "region" && selRegion > 0) {
      const r = (FAKE_REGIONS[selDistrict] ?? []).find(r => r.id === selRegion);
      return r ? r.label : "";
    }
    if (perso === "district" && selDistrict > 0) {
      return FAKE_DISTRICTS.find(d => d.id === selDistrict)?.label ?? "";
    }
    return `Tous centres · ${annee}`;
  }, [perso, selDistrict, selRegion, annee]);

  // Reset sélections si changement de mode
  const handlePerso = (v: null | "district" | "region") => {
    setPerso(v);
    setSelDistrict(0);
    setSelRegion(0);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        @keyframes sa-up    { from { opacity:0; transform:translateY(14px) } to { opacity:1; transform:translateY(0) } }
        @keyframes sa-blink { 0%,100% { opacity:.4 } 50% { opacity:1 } }
        @keyframes sa-slide { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:translateY(0) } }
      `}</style>

      <div style={{ animation:"sa-up .35s ease both", minHeight:"100vh", padding:"28px 24px", background:"#fff", borderRadius:20, border:"1px solid #e0e0e0", boxShadow:"0 2px 8px rgba(0,0,0,0.06)", fontFamily:"'DM Sans',sans-serif" }}>

        {/* ══ HEADER ══════════════════════════════════════════════════════════ */}
        <div style={{ marginBottom:28 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:5 }}>
            <div style={{ width:3, height:34, borderRadius:4, background:"linear-gradient(180deg,#fb923c,#f59e0b,transparent)", flexShrink:0 }}/>
            <h2 style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:800, margin:0, background:"linear-gradient(90deg,#2ECC71 30%,#fb923c,#facc15)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
              Statistiques des Chiffres d'Affaires
            </h2>
          </div>
          <p style={{ fontSize:12, color:"#999", marginLeft:15, fontFamily:"'JetBrains Mono',monospace", letterSpacing:"0.1em" }}>
            {total === null
              ? <span style={{ animation:"sa-blink 1.2s ease infinite", display:"inline-block" }}>· · ·</span>
              : <>{total}&nbsp;C E N T R E{total > 1 ? " S" : ""}&nbsp;·&nbsp;O P I S M S&nbsp;·&nbsp;C Ô T E&nbsp;D ' I V O I R E</>
            }
          </p>
        </div>

        {/* ══ SECTION 1 — Paramètres ══════════════════════════════════════════ */}
        <div style={{ background:"#f3f4f6", borderRadius:16, padding:16, marginBottom:24 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
            <div style={{ width:3, height:18, borderRadius:3, background:"linear-gradient(180deg,#6b7280,#9ca3af)", flexShrink:0 }}/>
            <p style={{ fontSize:10, fontWeight:700, color:"#6b7280", letterSpacing:"0.12em", textTransform:"uppercase", margin:0 }}>Paramètres de visualisation</p>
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
                  style={{ width:"100%", padding:"9px 32px 9px 12px", borderRadius:10, fontSize:13, fontWeight:600, border:"1px solid rgba(251,146,60,0.4)", color:"#111827", background:"rgba(251,146,60,0.04)", cursor:"pointer", fontFamily:"'DM Sans',sans-serif", outline:"none", appearance:"none", WebkitAppearance:"none" }}>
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
                  { v:null,       l:"Vue par défaut (annuelle)",        i:"📋", c:"#6b7280" },
                  { v:"district", l:"Afficher des stats par district",  i:"🗺️", c:"#fb923c" },
                  { v:"region",   l:"Afficher des stats par région",    i:"📍", c:"#38bdf8" },
                ] as { v: null|"district"|"region"; l:string; i:string; c:string }[]).map(opt => {
                  const sel = perso === opt.v;
                  return (
                    <div key={String(opt.v)} onClick={() => handlePerso(opt.v)}
                      style={{ display:"flex", alignItems:"center", gap:9, padding:"10px 13px", borderRadius:10, cursor:"pointer", transition:"all .15s",
                        background:  sel ? `${opt.c}0d`         : "#f9fafb",
                        border:     `1px solid ${sel ? `${opt.c}40` : "#e5e7eb"}`,
                        transform:   sel ? "translateY(-1px)"  : "none",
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

              {/* Champs conditionnels sélection district / région */}
              {perso !== null && (
                <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8, animation:"sa-slide .25s ease" }}>
                  <div style={{ height:1, background:"#e5e7eb", margin:"0 -4px" }}/>

                  {/* Sélection district */}
                  <div>
                    <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>
                      Sélectionner le district
                    </label>
                    <StyledSelect
                      value={selDistrict}
                      onChange={v => { setSelDistrict(v); setSelRegion(0); }}
                      options={FAKE_DISTRICTS}
                      placeholder="— Choisir un district —"
                      accent="#fb923c"
                    />
                  </div>

                  {/* Sélection région (seulement si mode "region") */}
                  {perso === "region" && (
                    <div style={{ animation:"sa-slide .2s ease" }}>
                      <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5 }}>
                        Sélectionner la région
                      </label>
                      <StyledSelect
                        value={selRegion}
                        onChange={setSelRegion}
                        options={regionsForDistrict}
                        placeholder={selDistrict > 0 ? "— Choisir une région —" : "— Choisir un district d'abord —"}
                        accent="#38bdf8"
                      />
                      {selDistrict > 0 && regionsForDistrict.length === 0 && (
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
              <MiniCalendar />
            </div>

          </div>
        </div>

        {/* ══ Invitation si personnalisation incomplète ══════════════════════ */}
        {!canShow && (
          <div style={{ padding:"32px 20px", borderRadius:16, border:"2px dashed #e5e7eb", textAlign:"center", marginBottom:24, animation:"sa-slide .25s ease" }}>
            <span style={{ fontSize:28, display:"block", marginBottom:10 }}>
              {perso === "district" ? "🗺️" : "📍"}
            </span>
            <p style={{ fontSize:13, fontWeight:600, color:"#374151", margin:"0 0 6px" }}>
              {perso === "district"
                ? "Sélectionnez un district pour afficher les statistiques"
                : "Sélectionnez un district puis une région pour afficher les statistiques"
              }
            </p>
            <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>
              Utilisez le panneau Personnaliser ci-dessus
            </p>
          </div>
        )}

        {/* ══ SECTIONS TEMPORELLES ══════════════════════════════════════════ */}
        {canShow && (
          <div style={{ animation:"sa-slide .3s ease" }}>

            {/* Bandeau de contexte */}
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4, padding:"10px 16px", borderRadius:12, background:"rgba(251,146,60,0.06)", border:"1px solid rgba(251,146,60,0.18)", flexWrap:"wrap" }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
              <span style={{ fontSize:11, fontWeight:700, color:"#fb923c" }}>Vue active :</span>
              <span style={{ fontSize:11, color:"#374151", fontWeight:500 }}>{contextLabel}</span>
              {perso === null && (
                <span style={{ fontSize:10, padding:"2px 10px", borderRadius:50, background:"rgba(251,146,60,0.1)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.2)", fontFamily:"'JetBrains Mono',monospace", marginLeft:"auto" }}>
                  Tous centres · Annuelle {annee}
                </span>
              )}
            </div>

            {/* ─── CE MOIS ─── */}
            <SectionTemporelle
              titre={`Statistique de ce mois ${annee}`}
              moisLabel={labelCurr}
              accent="#fb923c"
              badgeColor="rgba(251,146,60,0.1)"
              data={activeData}
              icon="📅"
              showDistrict={perso === null}
            />

            {/* ─── MOIS PRÉCÉDENT ─── */}
            <SectionTemporelle
              titre={`Statistique pour le mois précédent ${mPrev.y}`}
              moisLabel={labelPrev}
              accent="#38bdf8"
              badgeColor="rgba(56,189,248,0.1)"
              data={activeData}
              icon="⏮️"
              showDistrict={perso === null}
            />

            {/* ─── MOIS SURPASSÉ ─── */}
            <SectionTemporelle
              titre={`Statistique pour le mois surpassé ${mPPrev.y}`}
              moisLabel={labelPPrev}
              accent="#a78bfa"
              badgeColor="rgba(167,139,250,0.1)"
              data={activeData}
              icon="⏪"
              showDistrict={perso === null}
            />

          </div>
        )}

      </div>
    </>
  );
}