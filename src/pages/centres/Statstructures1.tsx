// src/pages/centres/Statstructures.tsx
import React, { useState, useEffect, useCallback } from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

const EP_STAT = "statabonn/centrestatabonn.php";

// ── Types ──────────────────────────────────────────────────────────────────────
interface GeoItem { id: number; label: string; }

interface RowAnnuel {
  district_id:      number;
  district:         string;
  region_label?:    string;
  total_centres:    number;
  centres_actifs:   number;
  centres_inactifs: number;
  total_abonnes:    number;
  abonnes_actifs:   number;
  abonnes_inactifs: number;
  abonnes_M:        number;
  abonnes_F:        number;
  age_0_1:          number;
  age_1_3:          number;
  age_3_5:          number;
  age_5_9:          number;
  age_9_plus:       number;
  rdv_attendus:     number;
  rdv_respectes:    number;
  rdv_manques:      number;
}

interface RowCentre {
  centre_id:        number;
  centre:           string;
  total_abonnes:    number;
  abonnes_actifs:   number;
  abonnes_inactifs: number;
  abonnes_M:        number;
  abonnes_F:        number;
  age_0_1:          number;
  age_1_3:          number;
  age_3_5:          number;
  age_5_9:          number;
  age_9_plus:       number;
  rdv_attendus:     number;
  rdv_respectes:    number;
  rdv_manques:      number;
}

interface GraphMois {
  mois:            number;
  label:           string;
  total_centres:   number;
  centres_actifs:  number;
  total_abonnes:   number;
  abonnes_actifs:  number;
  rdv_attendus:    number;
  rdv_respectes:   number;
  rdv_manques:     number;
}

async function apiFetch<T>(path: string): Promise<T> {
  const res  = await fetch(`${API_BASE}${path}`);
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: CURRENT_YEAR - 1999 }, (_, i) => CURRENT_YEAR - i);
const MOIS  = ["","Janvier","Février","Mars","Avril","Mai","Juin",
               "Juillet","Août","Septembre","Octobre","Novembre","Décembre"];

// ═══════════════════════════════════════════════════════════════════════════════
// ✅ MODIFICATION 1 — Police chiffres
// DM Sans (déjà chargée) : zéro ovale simple sans barre ni slash,
// parfaitement lisible et distinct du 8 grâce à sa forme ovale allongée.
// ═══════════════════════════════════════════════════════════════════════════════
const FONT_NUM = "'DM Sans', system-ui, sans-serif";

const COLS: { label: string; key: keyof RowAnnuel; tip: string }[] = [
  { label: "Total\nCentres",          key: "total_centres",    tip: "Total Centres"              },
  { label: "Centres\n(Actifs)",       key: "centres_actifs",   tip: "Centres Actifs"             },
  { label: "Centres\n(Non Actifs)",   key: "centres_inactifs", tip: "Centres Non Actifs"         },
  { label: "Total\nAbonnés",          key: "total_abonnes",    tip: "Total Abonnés"              },
  { label: "Abonnés\n(Actifs)",       key: "abonnes_actifs",   tip: "Abonnés Actifs"             },
  { label: "Abonnés\n(Non-Actifs)",   key: "abonnes_inactifs", tip: "Abonnés Non-Actifs"         },
  { label: "Abonnés\n(Sexe M)",       key: "abonnes_M",        tip: "Abonnés Sexe Masculin"      },
  { label: "Abonnés\n(Sexe F)",       key: "abonnes_F",        tip: "Abonnés Sexe Féminin"       },
  { label: "Abonnés\n(0 → 1 an)",     key: "age_0_1",          tip: "Abonnés de 0 à 1 an"        },
  { label: "Abonnés\n(1 → 3 ans)",    key: "age_1_3",          tip: "Abonnés de 1 à 3 ans"       },
  { label: "Abonnés\n(3 → 5 ans)",    key: "age_3_5",          tip: "Abonnés de 3 à 5 ans"       },
  { label: "Abonnés\n(5 → 9 ans)",    key: "age_5_9",          tip: "Abonnés de 5 à 9 ans"       },
  { label: "Abonnés\n(9 ans +)",      key: "age_9_plus",       tip: "Abonnés de 9 ans et plus"   },
  { label: "Total RDV\nAttendus",     key: "rdv_attendus",     tip: "Total RDV Attendus"         },
  { label: "RDV\n(Respectés)",        key: "rdv_respectes",    tip: "RDV Respectés (présence)"   },
  { label: "RDV\n(Manqués)",          key: "rdv_manques",      tip: "RDV Manqués"                },
];

// ════════════════════════════════════════════════════════
// Spinner
// ════════════════════════════════════════════════════════
function Spin({ c = "#fb923c", s = 18 }: { c?: string; s?: number }) {
  return (
    <div style={{ width:s, height:s, borderRadius:"50%",
      border:`2px solid ${c}25`, borderTopColor:c,
      animation:"sa-spin 0.7s linear infinite", flexShrink:0 }}/>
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
        <button type="button" onClick={prev} style={{ width:26,height:26,borderRadius:7,border:"1px solid #e5e7eb",background:"#f9fafb",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#6b7280" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <span style={{ fontSize:12, fontWeight:700, color:"#111827" }}>{MOIS[cm+1]} {cy}</span>
        <button type="button" onClick={next} style={{ width:26,height:26,borderRadius:7,border:"1px solid #e5e7eb",background:"#f9fafb",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#6b7280" }}>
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
            color: d ? (isToday(d) ? "#fff" : "#374151") : "transparent",
          }}>{d ?? ""}</div>
        ))}
      </div>
      <div style={{ marginTop:10, padding:"6px 10px", borderRadius:8, background:"rgba(251,146,60,0.07)", border:"1px solid rgba(251,146,60,0.18)", display:"flex", alignItems:"center", gap:6 }}>
        <span style={{ fontSize:11 }}>📅</span>
        {/* ✅ FONT_NUM sur la date */}
        <span style={{ fontSize:10, color:"#fb923c", fontWeight:600, fontFamily: FONT_NUM }}>
          {today.toLocaleDateString("fr-FR", { weekday:"long", day:"2-digit", month:"long", year:"numeric" })}
        </span>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════
// Select stylé
// ════════════════════════════════════════════════════════
function StyledSelect({ value, onChange, options, placeholder, accent = "#fb923c", loading = false }: {
  value: number; onChange: (v: number) => void; options: GeoItem[];
  placeholder: string; accent?: string; loading?: boolean;
}) {
  return (
    <div style={{ position:"relative" }}>
      <select value={value} onChange={e => onChange(+e.target.value)} disabled={loading}
        style={{ width:"100%", padding:"10px 32px 10px 12px", borderRadius:10, fontSize:12, fontWeight:600,
          border:`1px solid ${value > 0 ? `${accent}50` : "#d1d5db"}`,
          color: value > 0 ? "#111827" : "#9ca3af",
          background: value > 0 ? `${accent}07` : "#fff",
          cursor: loading ? "wait" : "pointer",
          fontFamily:"'DM Sans',sans-serif", outline:"none",
          appearance:"none", WebkitAppearance:"none", transition:"all .2s" }}>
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
// Card valeur verte avec tooltip
// ════════════════════════════════════════════════════════
function ValCard({ v, bold = false, tip = "" }: { v: number; bold?: boolean; tip?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position:"relative", display:"inline-flex" }}
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}>
      <div style={{
        display:"inline-flex", alignItems:"center", justifyContent:"center",
        minWidth:54, padding:"5px 10px", borderRadius:10, cursor:"pointer",
        border: bold ? "2px solid rgba(34,197,94,0.7)" : "1.5px solid rgba(34,197,94,0.35)",
        background: bold ? "rgba(34,197,94,0.12)" : "rgba(34,197,94,0.06)",
        boxShadow: bold ? "0 2px 8px rgba(34,197,94,0.18)" : "0 1px 3px rgba(34,197,94,0.08)",
        transition:"transform .1s, box-shadow .1s",
        transform: show ? "translateY(-2px)" : "none",
      }}>
        {/* ✅ FONT_NUM — DM Sans : zéro ovale simple, distinct du 8 */}
        <span style={{ fontSize:12, fontWeight:800, color:"#15803d", fontFamily: FONT_NUM, letterSpacing:"0.04em" }}>
          {v.toLocaleString("fr-FR")}
        </span>
      </div>
      {show && tip && (
        <div style={{
          position:"absolute", bottom:"calc(100% + 6px)", left:"50%",
          transform:"translateX(-50%)", whiteSpace:"nowrap",
          background:"#1F6F8B", color:"#fff", fontSize:10, fontWeight:700,
          padding:"4px 9px", borderRadius:7,
          boxShadow:"0 3px 10px rgba(0,0,0,0.2)", zIndex:99,
          pointerEvents:"none", letterSpacing:"0.04em",
          animation:"sa-slide .15s ease",
        }}>
          {tip}
          <div style={{
            position:"absolute", top:"100%", left:"50%", transform:"translateX(-50%)",
            width:0, height:0,
            borderLeft:"5px solid transparent",
            borderRight:"5px solid transparent",
            borderTop:"5px solid #1F6F8B",
          }}/>
        </div>
      )}
    </div>
  );
}

const COLS_CENTRE: { key: keyof RowCentre; label: string }[] = [
  { key:"total_abonnes",    label:"Total Abonnés"    },
  { key:"abonnes_actifs",   label:"Abonnés Actifs"   },
  { key:"abonnes_inactifs", label:"Abonnés Inactifs" },
  { key:"abonnes_M",        label:"Sexe M"           },
  { key:"abonnes_F",        label:"Sexe F"           },
  { key:"age_0_1",          label:"0→1 an"           },
  { key:"age_1_3",          label:"1→3 ans"          },
  { key:"age_3_5",          label:"3→5 ans"          },
  { key:"age_5_9",          label:"5→9 ans"          },
  { key:"age_9_plus",       label:"9+ ans"           },
  { key:"rdv_attendus",     label:"RDV Attendus"     },
  { key:"rdv_respectes",    label:"RDV Respectés"    },
  { key:"rdv_manques",      label:"RDV Manqués"      },
];

// ════════════════════════════════════════════════════════
// Composant principal
// ════════════════════════════════════════════════════════
export default function StatStructures() {

  const [annee,       setAnnee]       = useState(CURRENT_YEAR);
  const [perso,       setPerso]       = useState<null | "district" | "region">(null);
  const [selDistrict, setSelDistrict] = useState(0);
  const [selRegion,   setSelRegion]   = useState(0);
  const [dateDebut,   setDateDebut]   = useState("");
  const [dateFin,     setDateFin]     = useState("");
  const [dateErreur,  setDateErreur]  = useState<string | null>(null);

  const handleAnnee = (y: number) => { setAnnee(y); setDateDebut(""); setDateFin(""); setDateErreur(null); };
  const handleDateDebut = (v: string) => { setDateDebut(v); setDateErreur(v && dateFin && v > dateFin ? "La date de début doit être avant la date de fin." : null); };
  const handleDateFin   = (v: string) => { setDateFin(v);   setDateErreur(dateDebut && v && dateDebut > v ? "La date de fin doit être après la date de début." : null); };

  const [regions,        setRegions]        = useState<GeoItem[]>([]);
  const [loadingReg,     setLoadingReg]     = useState(false);
  const [loadingDist,    setLoadingDist]    = useState(false);
  const [districts,      setDistricts]      = useState<GeoItem[]>([]);
  const [centresDetail,  setCentresDetail]  = useState<RowCentre[]>([]);
  const [loadingCentres, setLoadingCentres] = useState(false);
  const [rowsAnnuel,     setRowsAnnuel]     = useState<RowAnnuel[]>([]);
  const [totalAnnuel,    setTotalAnnuel]    = useState<RowAnnuel | null>(null);
  const [loadingAnnuel,  setLoadingAnnuel]  = useState(false);
  const [errorAnnuel,    setErrorAnnuel]    = useState<string | null>(null);
  const [modeAffichage,  setModeAffichage]  = useState<"global"|"region"|"district">("global");
  const [showGraphique,  setShowGraphique]  = useState(false);
  const [typeGraphique,  setTypeGraphique]  = useState<"annuel"|"ce_mois"|"mois_passe"|"mois_surpasse">("annuel");
  const [graphData,      setGraphData]      = useState<GraphMois[]>([]);
  const [loadingGraph,   setLoadingGraph]   = useState(false);
  const [errorGraph,     setErrorGraph]     = useState<string | null>(null);

  const isPlage = !!(dateDebut && dateFin && !dateErreur);

  // ✅ MODIFICATION 2 — Total abonnés : somme de total_abonnes sur toutes les lignes
  const totalAbonnesTableau = rowsAnnuel.reduce((acc, row) => acc + (row.total_abonnes ?? 0), 0);

  const loadRegionsGlobal = useCallback(() => {
    setRegions([]); setLoadingReg(true);
    apiFetch<{ regions: GeoItem[] }>(`${EP_STAT}?action=all_regions`)
      .then(d => setRegions(d.regions ?? []))
      .catch(() => {})
      .finally(() => setLoadingReg(false));
  }, []);

  const loadDistrictsDeRegion = useCallback((regionId: number) => {
    setDistricts([]); setLoadingDist(true);
    apiFetch<{ districts: GeoItem[] }>(`${EP_STAT}?action=districts&region_id=${regionId}`)
      .then(d => setDistricts(d.districts ?? []))
      .catch(() => {})
      .finally(() => setLoadingDist(false));
  }, []);

  const fetchGlobal = useCallback((dd: string, df: string) => {
    setLoadingAnnuel(true); setErrorAnnuel(null);
    const ps = new URLSearchParams({ action:"stat_annuelle", annee: String(annee) });
    if (dd) ps.set("date_debut", dd);
    if (df) ps.set("date_fin",   df);
    apiFetch<{ lignes: RowAnnuel[]; total: RowAnnuel }>(`${EP_STAT}?${ps}`)
      .then(d => { setModeAffichage("global"); setRowsAnnuel(d.lignes ?? []); setTotalAnnuel(d.total ?? null); })
      .catch(e => setErrorAnnuel(e.message ?? "Erreur"))
      .finally(() => setLoadingAnnuel(false));
  }, [annee]);

  const fetchParRegion = useCallback((regionId: number, dd: string, df: string) => {
    setLoadingAnnuel(true); setErrorAnnuel(null);
    const ps = new URLSearchParams({ action:"stat_annuelle", annee: String(annee) });
    if (dd) ps.set("date_debut", dd);
    if (df) ps.set("date_fin",   df);
    ps.set("region_id", String(regionId));
    apiFetch<{ lignes: RowAnnuel[]; total: RowAnnuel }>(`${EP_STAT}?${ps}`)
      .then(d => { setModeAffichage("region"); setRowsAnnuel(d.lignes ?? []); setTotalAnnuel(d.total ?? null); })
      .catch(e => setErrorAnnuel(e.message ?? "Erreur"))
      .finally(() => setLoadingAnnuel(false));
  }, [annee]);

  const fetchParDistrict = useCallback((districtId: number, dd: string, df: string) => {
    setRowsAnnuel([]); setTotalAnnuel(null); setErrorAnnuel(null); setLoadingAnnuel(true);
    const ps = new URLSearchParams({ action:"stat_annuelle", annee: String(annee) });
    if (dd) ps.set("date_debut", dd);
    if (df) ps.set("date_fin",   df);
    ps.set("district_id", String(districtId));
    apiFetch<{ lignes: RowAnnuel[]; total: RowAnnuel }>(`${EP_STAT}?${ps}`)
      .then(d => { setModeAffichage("district"); setRowsAnnuel(d.lignes ?? []); setTotalAnnuel(d.total ?? null); })
      .catch(e => setErrorAnnuel(e.message ?? "Erreur"))
      .finally(() => setLoadingAnnuel(false));
    setCentresDetail([]); setLoadingCentres(true);
    const ps2 = new URLSearchParams({ action:"centres_district", annee: String(annee), district_id: String(districtId) });
    if (dd) ps2.set("date_debut", dd);
    if (df) ps2.set("date_fin",   df);
    apiFetch<{ centres: RowCentre[] }>(`${EP_STAT}?${ps2}`)
      .then(d => setCentresDetail(d.centres ?? []))
      .catch(() => setCentresDetail([]))
      .finally(() => setLoadingCentres(false));
  }, [annee]);

  const fetchGraphData = useCallback((type: "annuel"|"ce_mois"|"mois_passe"|"mois_surpasse") => {
    setLoadingGraph(true); setErrorGraph(null); setGraphData([]);
    const ps = new URLSearchParams({ action:"graph_mensuel", annee: String(annee), type });
    if (perso === "region"   && selRegion   > 0) ps.set("region_id",   String(selRegion));
    if (perso === "district" && selDistrict > 0) ps.set("district_id", String(selDistrict));
    apiFetch<{ mois: GraphMois[] }>(`${EP_STAT}?${ps}`)
      .then(d => setGraphData(d.mois ?? []))
      .catch(e => setErrorGraph(e.message ?? "Erreur"))
      .finally(() => setLoadingGraph(false));
  }, [annee, perso, selRegion, selDistrict]);

  const fetchAnnuel = useCallback(() => {
    if (perso === "region"   && selRegion   > 0) { fetchParRegion(selRegion, dateDebut, dateFin); return; }
    if (perso === "district" && selDistrict > 0) { fetchParDistrict(selDistrict, dateDebut, dateFin); return; }
    fetchGlobal(dateDebut, dateFin);
  }, [perso, selRegion, selDistrict, dateDebut, dateFin, fetchGlobal, fetchParRegion, fetchParDistrict]);

  const handlePersoAvecFiltrage = useCallback((v: null | "district" | "region") => {
    setPerso(v); setSelDistrict(0); setSelRegion(0);
    setDistricts([]); setRegions([]); setCentresDetail([]);
    setRowsAnnuel([]); setTotalAnnuel(null); setErrorAnnuel(null);
  }, []);

  const handleRegionAvecFiltrage = useCallback((id: number) => {
    setSelRegion(id); setSelDistrict(0); setDistricts([]); setCentresDetail([]);
    setRowsAnnuel([]); setTotalAnnuel(null);
    if (id <= 0) return;
    if (perso === "district")    loadDistrictsDeRegion(id);
    else if (perso === "region") fetchParRegion(id, dateDebut, dateFin);
  }, [perso, dateDebut, dateFin, loadDistrictsDeRegion, fetchParRegion]);

  const handleDistrictMode = useCallback((id: number) => {
    setSelDistrict(id); setCentresDetail([]); setRowsAnnuel([]); setTotalAnnuel(null);
    if (id <= 0) return;
    fetchParDistrict(id, dateDebut, dateFin);
  }, [dateDebut, dateFin, fetchParDistrict]);

  const resetTableau = useCallback(() => {
    setDateDebut(""); setDateFin(""); setDateErreur(null);
    setSelDistrict(0); setSelRegion(0); setPerso(null);
    setDistricts([]); setRegions([]); setCentresDetail([]);
    setModeAffichage("global"); fetchGlobal("", "");
  }, [fetchGlobal]);

  useEffect(() => {
    if (perso === null) { setModeAffichage("global"); fetchGlobal("", ""); }
    else loadRegionsGlobal();
  }, [perso]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (showGraphique) fetchGraphData(typeGraphique);
  }, [typeGraphique, annee, showGraphique]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (perso === null)                            fetchGlobal(dateDebut, dateFin);
    else if (perso === "region"   && selRegion   > 0) fetchParRegion(selRegion, dateDebut, dateFin);
    else if (perso === "district" && selDistrict > 0) fetchParDistrict(selDistrict, dateDebut, dateFin);
  }, [annee]); // eslint-disable-line react-hooks/exhaustive-deps

  const labelPeriode = (() => {
    if (dateDebut && dateFin) {
      const fmt = (s: string) => new Date(s).toLocaleDateString("fr-FR", { day:"2-digit", month:"short", year:"numeric" });
      return `${fmt(dateDebut)} → ${fmt(dateFin)}`;
    }
    return String(annee);
  })();

  const labelPerso = (() => {
    if (perso === "district" && selDistrict > 0) { const d = districts.find(d => d.id === selDistrict); return d ? ` · District : ${d.label}` : ""; }
    if (perso === "region"   && selRegion   > 0) { const r = regions.find(r => r.id === selRegion);     return r ? ` · Région : ${r.label}`   : ""; }
    return "";
  })();

  return (
    <>
      {/* ✅ Import DM Sans — police chiffres sans zéro barré */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&display=swap');
        @keyframes sa-up    { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes sa-slide { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        @keyframes sa-spin  { to{transform:rotate(360deg)} }
        @keyframes sa-blink { 0%,100%{opacity:.4} 50%{opacity:1} }
        @keyframes sa-sk    { 0%,100%{opacity:.35} 50%{opacity:.7} }
        .stat-table-wrap { overflow-x:auto; border-radius:14px; }
        .stat-table-wrap::-webkit-scrollbar { height:6px; }
        .stat-table-wrap::-webkit-scrollbar-thumb { background:rgba(34,197,94,0.35); border-radius:3px; }
        .stat-table-wrap::-webkit-scrollbar-track { background:#f0fdf4; }
      `}</style>

      <div style={{ animation:"sa-up .35s ease both", minHeight:"100vh", padding:"28px 24px",
        background:"#fff", borderRadius:20, border:"1px solid #e0e0e0",
        boxShadow:"0 2px 8px rgba(0,0,0,0.06)", fontFamily:"'DM Sans',sans-serif" }}>

        {/* ══ HEADER ══ */}
        <div style={{ marginBottom:28 }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:5 }}>
            <div style={{ width:3, height:34, borderRadius:4, background:"linear-gradient(180deg,#fb923c,#f59e0b,transparent)", flexShrink:0 }}/>
            <h2 style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:800, margin:0,
              background:"linear-gradient(90deg,#2ECC71 30%,#fb923c,#facc15)",
              WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
              Statistiques des Structures
            </h2>
          </div>
          {/* ✅ FONT_NUM sur le sous-titre */}
          <p style={{ fontSize:12, color:"#999", marginLeft:15, fontFamily: FONT_NUM, letterSpacing:"0.1em" }}>
            <span style={{ animation:"sa-blink 1.2s ease infinite", display:"inline-block" }}>
              O P I S M S · C Ô T E D ' I V O I R E
            </span>
          </p>
        </div>

        {/* ══ PARAMÈTRES ══ */}
        <div style={{ background:"#f3f4f6", borderRadius:16, padding:16, marginBottom:24 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
            <div style={{ width:3, height:18, borderRadius:3, background:"linear-gradient(180deg,#6b7280,#9ca3af)", flexShrink:0 }}/>
            <p style={{ fontSize:10, fontWeight:700, color:"#6b7280", letterSpacing:"0.12em", textTransform:"uppercase", margin:0 }}>
              Paramètres de visualisation
            </p>
          </div>

          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:14, alignItems:"stretch" }}>

            {/* ─ Card 1 : Période ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", boxSizing:"border-box", display:"flex", flexDirection:"column" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(251,146,60,0.1)", border:"1px solid rgba(251,146,60,0.2)", fontSize:14 }}>📅</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Période</p>
              </div>
              <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:6 }}>
                Sélectionner une année
              </label>
              <div style={{ position:"relative" }}>
                <select value={annee} onChange={e => handleAnnee(+e.target.value)}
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
                  {/* ✅ FONT_NUM sur l'année active */}
                  <span style={{ fontSize:15, fontWeight:700, color:"#fb923c", fontFamily: FONT_NUM, letterSpacing:"0.06em" }}>{annee}</span>
                </div>
              </div>

              <div style={{ marginTop:14 }}>
                <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:8 }}>
                  <div style={{ height:1, flex:1, background:"#e5e7eb" }}/>
                  <label style={{ fontSize:9, fontWeight:700, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.1em", whiteSpace:"nowrap" }}>Plage précise</label>
                  <div style={{ height:1, flex:1, background:"#e5e7eb" }}/>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:6, alignItems:"center" }}>
                  <div>
                    <label style={{ display:"block", fontSize:9, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:4 }}>📅 Début</label>
                    <input type="date" value={dateDebut} min={`${annee}-01-01`} max={dateFin || `${annee}-12-31`}
                      onChange={e => handleDateDebut(e.target.value)}
                      style={{ width:"100%", padding:"8px 10px", borderRadius:9, fontSize:11, fontWeight:600,
                        border:`1px solid ${dateErreur ? "rgba(248,113,113,0.5)" : "rgba(251,146,60,0.35)"}`,
                        color:"#111827", background: dateErreur ? "rgba(248,113,113,0.04)" : "rgba(251,146,60,0.04)",
                        fontFamily:"'DM Sans',sans-serif", outline:"none", boxSizing:"border-box", cursor:"pointer", transition:"all .2s" }}/>
                  </div>
                  <div style={{ display:"flex", alignItems:"flex-end", paddingBottom:2 }}>
                    <div style={{ width:24, height:24, borderRadius:7, background:"rgba(251,146,60,0.08)", border:"1px solid rgba(251,146,60,0.2)", display:"flex", alignItems:"center", justifyContent:"center" }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </div>
                  </div>
                  <div>
                    <label style={{ display:"block", fontSize:9, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.07em", marginBottom:4 }}>🏁 Fin</label>
                    <input type="date" value={dateFin} min={dateDebut || `${annee}-01-01`} max={`${annee}-12-31`}
                      onChange={e => handleDateFin(e.target.value)}
                      style={{ width:"100%", padding:"8px 10px", borderRadius:9, fontSize:11, fontWeight:600,
                        border:`1px solid ${dateErreur ? "rgba(248,113,113,0.5)" : "rgba(56,189,248,0.35)"}`,
                        color:"#111827", background: dateErreur ? "rgba(248,113,113,0.04)" : "rgba(56,189,248,0.04)",
                        fontFamily:"'DM Sans',sans-serif", outline:"none", boxSizing:"border-box", cursor:"pointer", transition:"all .2s" }}/>
                  </div>
                </div>
                {dateErreur && (
                  <div style={{ marginTop:7, display:"flex", alignItems:"center", gap:5, padding:"6px 10px", borderRadius:8, background:"rgba(248,113,113,0.07)", border:"1px solid rgba(248,113,113,0.22)", animation:"sa-slide .2s ease" }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#f87171" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    <span style={{ fontSize:10, color:"#f87171", fontWeight:600 }}>{dateErreur}</span>
                  </div>
                )}
                {!dateErreur && dateDebut && dateFin && (
                  <div style={{ marginTop:8, padding:"7px 11px", borderRadius:9, background:"rgba(251,146,60,0.05)", border:"1px solid rgba(251,146,60,0.15)", display:"flex", alignItems:"center", gap:6, animation:"sa-slide .2s ease" }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    {/* ✅ FONT_NUM sur le résumé plage */}
                    <span style={{ fontSize:10, fontWeight:600, color:"#fb923c", fontFamily: FONT_NUM }}>
                      {new Date(dateDebut).toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"})}
                      {" → "}
                      {new Date(dateFin).toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"})}
                    </span>
                  </div>
                )}
                <div style={{ marginTop:12, display:"flex", gap:7 }}>
                  <button type="button" onClick={resetTableau} disabled={loadingAnnuel}
                    title="Revenir à l'affichage annuel complet"
                    style={{ flex:"0 0 auto", padding:"9px 12px", borderRadius:10, fontSize:11, fontWeight:700,
                      background: loadingAnnuel ? "#e5e7eb" : "#fff", color: loadingAnnuel ? "#9ca3af" : "#6b7280",
                      border: loadingAnnuel ? "1px solid #e5e7eb" : "1px solid #d1d5db",
                      cursor: loadingAnnuel ? "not-allowed" : "pointer",
                      display:"flex", alignItems:"center", justifyContent:"center", gap:5, transition:"all .2s" }}
                    onMouseEnter={e => { if (!loadingAnnuel) { (e.currentTarget as HTMLElement).style.borderColor="#f87171"; (e.currentTarget as HTMLElement).style.color="#f87171"; (e.currentTarget as HTMLElement).style.background="rgba(248,113,113,0.05)"; }}}
                    onMouseLeave={e => { if (!loadingAnnuel) { (e.currentTarget as HTMLElement).style.borderColor="#d1d5db"; (e.currentTarget as HTMLElement).style.color="#6b7280"; (e.currentTarget as HTMLElement).style.background="#fff"; }}}>
                    🔄 Réinitialiser
                  </button>
                  <button type="button" onClick={fetchAnnuel} disabled={loadingAnnuel || !!dateErreur}
                    style={{ flex:1, padding:"9px", borderRadius:10, fontSize:11, fontWeight:700,
                      background: loadingAnnuel || dateErreur ? "#e5e7eb" : "linear-gradient(135deg,#22c55e,#16a34a)",
                      color: loadingAnnuel || dateErreur ? "#9ca3af" : "#fff", border:"none",
                      cursor: loadingAnnuel || dateErreur ? "not-allowed" : "pointer",
                      display:"flex", alignItems:"center", justifyContent:"center", gap:7, transition:"all .2s",
                      boxShadow: loadingAnnuel || dateErreur ? "none" : "0 3px 10px rgba(34,197,94,0.3)" }}>
                    {loadingAnnuel ? <><Spin c="#9ca3af" s={13}/> Chargement…</> : "🔍 Afficher le tableau"}
                  </button>
                </div>
              </div>
            </div>

            {/* ─ Card 2 : Personnaliser ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", boxSizing:"border-box", display:"flex", flexDirection:"column" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(56,189,248,0.1)", border:"1px solid rgba(56,189,248,0.2)", fontSize:14 }}>⚙️</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Personnaliser</p>
              </div>
              <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:10 }}>
                Afficher les stats par
              </label>
              <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
                {([
                  { v:null,       l:"Vue par défaut (par région)",      i:"📋", c:"#6b7280" },
                  { v:"region",   l:"Afficher des stats par région",   i:"📍", c:"#38bdf8" },
                  { v:"district", l:"Afficher des stats par district", i:"🗺️", c:"#fb923c" },
                ] as { v:null|"district"|"region"; l:string; i:string; c:string }[]).map(opt => {
                  const sel = perso === opt.v;
                  return (
                    <div key={String(opt.v)} onClick={() => handlePersoAvecFiltrage(opt.v)}
                      style={{ display:"flex", alignItems:"center", gap:9, padding:"10px 13px", borderRadius:10, cursor:"pointer", transition:"all .15s",
                        background: sel ? `${opt.c}0d` : "#f9fafb", border:`1px solid ${sel ? `${opt.c}40` : "#e5e7eb"}`,
                        transform: sel ? "translateY(-1px)" : "none", boxShadow: sel ? `0 2px 8px ${opt.c}20` : "none" }}>
                      <div style={{ width:15, height:15, borderRadius:"50%", flexShrink:0, border:`2px solid ${sel ? opt.c : "#d1d5db"}`, display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}>
                        {sel && <div style={{ width:7, height:7, borderRadius:"50%", background:opt.c }}/>}
                      </div>
                      <span style={{ fontSize:11, fontWeight:sel ? 700 : 400, color:sel ? opt.c : "#374151" }}>{opt.i}&nbsp;{opt.l}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8 }}>
                <div style={{ height:1, background:"#e5e7eb" }}/>
                <div style={{ opacity: perso === "region" || perso === "district" ? 1 : 0.38, transition:"opacity .2s", pointerEvents: perso === "region" || perso === "district" ? "auto" : "none" }}>
                  <label style={{ display:"block", fontSize:10, fontWeight:600, color: perso !== null ? "#374151" : "#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5, transition:"color .2s" }}>
                    📍 Sélectionner la région
                    {perso === null && <span style={{ marginLeft:6, fontSize:9, color:"#d1d5db", fontWeight:400, textTransform:"none" }}>(choisir un mode)</span>}
                  </label>
                  <div style={{ borderRadius:10, overflow:"hidden", boxShadow: perso !== null ? "0 0 0 2px rgba(56,189,248,0.15)" : "none", transition:"box-shadow .2s" }}>
                    <StyledSelect value={selRegion} onChange={handleRegionAvecFiltrage} options={regions}
                      placeholder={perso === null ? "— Désactivé —" : "— Choisir une région —"} accent="#38bdf8" loading={loadingReg}/>
                  </div>
                </div>
                <div style={{ opacity: perso === "district" && selRegion > 0 ? 1 : 0.38, transition:"opacity .2s", pointerEvents: perso === "district" && selRegion > 0 ? "auto" : "none" }}>
                  <label style={{ display:"block", fontSize:10, fontWeight:600, color: perso === "district" && selRegion > 0 ? "#374151" : "#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:5, transition:"color .2s" }}>
                    🗺️ Sélectionner le district
                    {(perso !== "district" || selRegion === 0) && (
                      <span style={{ marginLeft:6, fontSize:9, color:"#d1d5db", fontWeight:400, textTransform:"none" }}>
                        {perso !== "district" ? "(mode district requis)" : "(choisir une région d'abord)"}
                      </span>
                    )}
                  </label>
                  <div style={{ borderRadius:10, overflow:"hidden", boxShadow: perso === "district" && selRegion > 0 ? "0 0 0 2px rgba(251,146,60,0.15)" : "none", transition:"box-shadow .2s" }}>
                    <StyledSelect value={selDistrict} onChange={handleDistrictMode} options={districts}
                      placeholder={perso !== "district" ? "— Désactivé —" : selRegion === 0 ? "— Choisir une région d'abord —" : "— Choisir un district —"}
                      accent="#fb923c" loading={loadingDist}/>
                  </div>
                  {perso === "district" && selRegion > 0 && !loadingDist && districts.length === 0 && (
                    <p style={{ fontSize:10, color:"#f87171", marginTop:5, fontStyle:"italic" }}>Aucun district pour cette région</p>
                  )}
                </div>
              </div>
            </div>

            {/* ─ Card 3 : Calendrier ─ */}
            <div style={{ background:"#fff", borderRadius:14, padding:20, border:"1px solid #e5e7eb", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", boxSizing:"border-box", display:"flex", flexDirection:"column" }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
                <div style={{ width:28, height:28, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(52,211,153,0.1)", border:"1px solid rgba(52,211,153,0.2)", fontSize:14 }}>🗓️</div>
                <p style={{ fontSize:11, fontWeight:700, color:"#374151", margin:0 }}>Calendrier actuel</p>
              </div>
              <MiniCalendar/>
            </div>
          </div>
        </div>

        {/* ══ BOUTON GRAPHIQUE ══ */}
        <div style={{ display:"flex", justifyContent:"flex-end", marginBottom:16 }}>
          <button type="button" onClick={() => setShowGraphique(v => !v)}
            style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 20px", borderRadius:12, fontSize:12, fontWeight:700,
              background: showGraphique ? "linear-gradient(135deg,#f59e0b,#fb923c)" : "linear-gradient(135deg,#fb923c,#f59e0b)",
              color:"#fff", border:"none", cursor:"pointer",
              boxShadow: showGraphique ? "0 4px 14px rgba(251,146,60,0.55)" : "0 4px 14px rgba(251,146,60,0.35)",
              letterSpacing:"0.04em", transition:"all .2s", transform: showGraphique ? "translateY(-1px)" : "none" }}
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform="translateY(-2px)"; (e.currentTarget as HTMLElement).style.boxShadow="0 6px 20px rgba(251,146,60,0.5)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform= showGraphique ? "translateY(-1px)" : "none"; (e.currentTarget as HTMLElement).style.boxShadow= showGraphique ? "0 4px 14px rgba(251,146,60,0.55)" : "0 4px 14px rgba(251,146,60,0.35)"; }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"/>
            </svg>
            {showGraphique ? "Masquer le graphique" : "Affichage graphique"}
          </button>
        </div>

        {/* ══ CARD GRAPHIQUE ══ */}
        {showGraphique && (
          <div style={{ marginBottom:20, background:"#fff", borderRadius:16, border:"1px solid #e5e7eb", boxShadow:"0 2px 12px rgba(251,146,60,0.1)", overflow:"hidden", animation:"sa-slide .25s ease" }}>
            <div style={{ padding:"14px 20px", background:"linear-gradient(135deg,rgba(251,146,60,0.08),rgba(245,158,11,0.04))", borderBottom:"1px solid rgba(251,146,60,0.15)", display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
              <div style={{ width:3, height:20, borderRadius:3, background:"linear-gradient(180deg,#fb923c,#f59e0b)", flexShrink:0 }}/>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fb923c" strokeWidth="2.2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"/>
              </svg>
              <span style={{ fontFamily:"'Syne',sans-serif", fontSize:13, fontWeight:800, color:"#111827" }}>Type de statistique à afficher</span>
              <span style={{ fontSize:10, color:"#9ca3af", marginLeft:4 }}>— Sélection unique</span>
            </div>
            <div style={{ padding:"18px 20px", display:"flex", flexWrap:"wrap", gap:12 }}>
              {([
                { val:"annuel",        label:"Stat Annuel",      desc:"Vue globale sur l'année",           icon:"📊", color:"#fb923c" },
                { val:"ce_mois",       label:"Stat Ce Mois",     desc:"Statistiques du mois en cours",     icon:"📅", color:"#22c55e" },
                { val:"mois_passe",    label:"Stat Mois Passé",  desc:"Statistiques du mois précédent",    icon:"⏮️", color:"#38bdf8" },
                { val:"mois_surpasse", label:"Mois Surpassé",    desc:"Statistiques de 2 mois en arrière", icon:"⏪", color:"#a78bfa" },
              ] as { val: typeof typeGraphique; label:string; desc:string; icon:string; color:string }[]).map(opt => {
                const sel = typeGraphique === opt.val;
                return (
                  <div key={opt.val} onClick={() => setTypeGraphique(opt.val)}
                    style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 18px", borderRadius:12, cursor:"pointer",
                      flex:"1 1 200px", minWidth:180, maxWidth:260,
                      border: sel ? `2px solid ${opt.color}` : "1.5px solid #e5e7eb",
                      background: sel ? `${opt.color}0d` : "#f9fafb",
                      boxShadow: sel ? `0 3px 12px ${opt.color}25` : "none",
                      transform: sel ? "translateY(-2px)" : "none", transition:"all .18s" }}
                    onMouseEnter={e => { if (!sel) { (e.currentTarget as HTMLElement).style.borderColor=`${opt.color}50`; (e.currentTarget as HTMLElement).style.background=`${opt.color}06`; (e.currentTarget as HTMLElement).style.transform="translateY(-1px)"; }}}
                    onMouseLeave={e => { if (!sel) { (e.currentTarget as HTMLElement).style.borderColor="#e5e7eb"; (e.currentTarget as HTMLElement).style.background="#f9fafb"; (e.currentTarget as HTMLElement).style.transform="none"; }}}>
                    <div style={{ width:18, height:18, borderRadius:"50%", flexShrink:0, border: sel ? `2px solid ${opt.color}` : "2px solid #d1d5db", background: sel ? `${opt.color}15` : "#fff", display:"flex", alignItems:"center", justifyContent:"center", transition:"all .15s" }}>
                      {sel && <div style={{ width:8, height:8, borderRadius:"50%", background:opt.color }}/>}
                    </div>
                    <span style={{ fontSize:18, flexShrink:0 }}>{opt.icon}</span>
                    <div style={{ minWidth:0 }}>
                      <p style={{ margin:0, fontSize:12, fontWeight: sel ? 800 : 600, color: sel ? opt.color : "#374151", transition:"color .15s" }}>{opt.label}</p>
                      <p style={{ margin:"2px 0 0", fontSize:9, color:"#9ca3af", lineHeight:1.4 }}>{opt.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Graphique dynamique */}
            {(() => {
              const META = {
                annuel:        { titre:`Statistiques Annuelles ${annee}`,       accent:"#fb923c", badge:"rgba(251,146,60,0.1)",  badgeC:"#fb923c" },
                ce_mois:       { titre:`Statistiques — Mois en cours ${annee}`, accent:"#22c55e", badge:"rgba(34,197,94,0.1)",   badgeC:"#22c55e" },
                mois_passe:    { titre:`Statistiques — Mois Précédent ${annee}`,accent:"#38bdf8", badge:"rgba(56,189,248,0.1)",  badgeC:"#38bdf8" },
                mois_surpasse: { titre:`Statistiques — Mois Surpassé ${annee}`, accent:"#a78bfa", badge:"rgba(167,139,250,0.1)",badgeC:"#a78bfa" },
              };
              const meta = META[typeGraphique];
              const H = 180;
              const SERIES = typeGraphique === "annuel"
                ? [
                    { key:"total_centres"  as keyof GraphMois, label:"Total Centres",  color:"#fb923c" },
                    { key:"centres_actifs" as keyof GraphMois, label:"Centres Actifs", color:"#22c55e" },
                    { key:"total_abonnes"  as keyof GraphMois, label:"Total Abonnés",  color:"#38bdf8" },
                    { key:"abonnes_actifs" as keyof GraphMois, label:"Abonnés Actifs", color:"#a78bfa" },
                    { key:"rdv_attendus"   as keyof GraphMois, label:"RDV Attendus",   color:"#fbbf24" },
                    { key:"rdv_respectes"  as keyof GraphMois, label:"RDV Respectés",  color:"#34d399" },
                  ]
                : [
                    { key:"centres_actifs" as keyof GraphMois, label:"Centres Actifs", color:"#22c55e" },
                    { key:"total_abonnes"  as keyof GraphMois, label:"Total Abonnés",  color:"#fb923c" },
                    { key:"rdv_attendus"   as keyof GraphMois, label:"RDV Attendus",   color:"#38bdf8" },
                    { key:"rdv_respectes"  as keyof GraphMois, label:"RDV Respectés",  color:"#34d399" },
                    { key:"rdv_manques"    as keyof GraphMois, label:"RDV Manqués",    color:"#f87171" },
                  ];
              const allVals = graphData.flatMap(m => SERIES.map(s => m[s.key] as number));
              const maxVal  = Math.max(...allVals, 1);
              return (
                <div style={{ padding:"0 20px 20px" }}>
                  <div style={{ background:"#f9fafb", borderRadius:14, border:"1px solid #e5e7eb", overflow:"hidden" }}>
                    <div style={{ padding:"12px 18px", borderBottom:"1px solid #f0f0f0", display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                      <div style={{ width:8, height:8, borderRadius:2, background:meta.accent, flexShrink:0 }}/>
                      <span style={{ fontFamily:"'Syne',sans-serif", fontSize:12, fontWeight:800, color:"#111827" }}>{meta.titre}</span>
                      {loadingGraph && <div style={{ width:14, height:14, borderRadius:"50%", border:`2px solid ${meta.accent}33`, borderTopColor:meta.accent, animation:"sa-spin .7s linear infinite", marginLeft:4 }}/>}
                      <span style={{ marginLeft:"auto", fontSize:9, padding:"2px 10px", borderRadius:50, background:meta.badge, color:meta.badgeC, fontWeight:700, border:`1px solid ${meta.badgeC}30` }}>
                        {graphData.length > 0 ? `${graphData.length} période${graphData.length > 1 ? "s" : ""}` : "Chargement…"}
                      </span>
                    </div>
                    {errorGraph && (
                      <div style={{ padding:"12px 18px", display:"flex", alignItems:"center", gap:8, background:"rgba(248,113,113,0.05)", borderBottom:"1px solid rgba(248,113,113,0.2)" }}>
                        <span style={{ fontSize:12 }}>⚠️</span>
                        <span style={{ fontSize:11, color:"#f87171" }}>{errorGraph}</span>
                        <button type="button" onClick={() => fetchGraphData(typeGraphique)}
                          style={{ marginLeft:"auto", padding:"4px 10px", borderRadius:7, fontSize:10, fontWeight:700, background:"rgba(248,113,113,0.1)", color:"#f87171", border:"1px solid rgba(248,113,113,0.25)", cursor:"pointer" }}>Réessayer</button>
                      </div>
                    )}
                    {loadingGraph && graphData.length === 0 && (
                      <div style={{ padding:"24px 18px", display:"flex", alignItems:"flex-end", gap:8, height:240 }}>
                        {Array.from({length:12}).map((_,i) => (
                          <div key={i} style={{ flex:1, borderRadius:"4px 4px 0 0", height:`${30 + Math.random() * 60}%`, background:"rgba(0,0,0,0.06)", animation:"sa-sk 1.3s ease infinite", animationDelay:`${i*0.08}s` }}/>
                        ))}
                      </div>
                    )}
                    {!loadingGraph && graphData.length > 0 && (
                      <div style={{ padding:"16px 18px 8px", overflowX:"auto" }}>
                        <div style={{ display:"flex", alignItems:"flex-end", gap:8, minWidth:"max-content", height:H + 40 }}>
                          {graphData.map((moisData, li) => (
                            <div key={li} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
                              <div style={{ display:"flex", alignItems:"flex-end", gap:2 }}>
                                {SERIES.map((serie, si) => {
                                  const val = moisData[serie.key] as number;
                                  const h   = Math.max(4, Math.round((val / maxVal) * H));
                                  return (
                                    <div key={si} title={`${serie.label} : ${val.toLocaleString("fr-FR")}`}
                                      style={{ width:10, height:h, borderRadius:"3px 3px 0 0", background:`linear-gradient(180deg,${serie.color},${serie.color}88)`, cursor:"pointer", transition:"opacity .15s, height .8s ease", boxShadow:`0 -1px 4px ${serie.color}40` }}
                                      onMouseEnter={e => (e.currentTarget as HTMLElement).style.opacity="0.7"}
                                      onMouseLeave={e => (e.currentTarget as HTMLElement).style.opacity="1"}/>
                                  );
                                })}
                              </div>
                              {/* ✅ FONT_NUM sur les labels de mois */}
                              <span style={{ fontSize:8, color:"#9ca3af", fontFamily: FONT_NUM, textAlign:"center", whiteSpace:"nowrap" }}>
                                {moisData.label}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginTop:12, paddingTop:10, borderTop:"1px dashed #e5e7eb" }}>
                          {SERIES.map((s, i) => (
                            <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
                              <div style={{ width:10, height:10, borderRadius:2, background:s.color, flexShrink:0 }}/>
                              <span style={{ fontSize:9, color:"#6b7280", fontWeight:600 }}>{s.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {!loadingGraph && !errorGraph && graphData.length === 0 && (
                      <div style={{ padding:"32px 18px", textAlign:"center" }}>
                        <span style={{ fontSize:24, display:"block", marginBottom:8 }}>📭</span>
                        <p style={{ fontSize:12, color:"#9ca3af", margin:0 }}>Aucune donnée graphique pour {annee}</p>
                      </div>
                    )}
                    {!loadingGraph && graphData.length > 0 && (
                      <div style={{ padding:"10px 18px", borderTop:"1px solid #e5e7eb", background:"#fff", display:"flex", flexWrap:"wrap", gap:12 }}>
                        {SERIES.map((s, i) => {
                          const total = graphData.reduce((acc, m) => acc + (m[s.key] as number), 0);
                          return (
                            <div key={i} style={{ display:"flex", alignItems:"center", gap:6, padding:"4px 10px", borderRadius:8, background:`${s.color}0d`, border:`1px solid ${s.color}25` }}>
                              <div style={{ width:8, height:8, borderRadius:2, background:s.color }}/>
                              <span style={{ fontSize:9, color:"#374151", fontWeight:600 }}>{s.label}</span>
                              {/* ✅ FONT_NUM sur les totaux du graphique */}
                              <span style={{ fontSize:10, fontWeight:800, color:s.color, fontFamily: FONT_NUM, letterSpacing:"0.04em" }}>
                                {total.toLocaleString("fr-FR")}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ══ INVITATIONS ══ */}
        {perso !== null && selRegion === 0 && selDistrict === 0 && !loadingAnnuel && !loadingCentres && (
          <div style={{ padding:"32px 20px", borderRadius:16, border:"2px dashed #bae6fd", textAlign:"center", animation:"sa-slide .25s ease", marginBottom:16 }}>
            <span style={{ fontSize:28, display:"block", marginBottom:10 }}>📍</span>
            <p style={{ fontSize:13, fontWeight:600, color:"#374151", margin:"0 0 6px" }}>Sélectionnez d'abord une <span style={{ color:"#38bdf8" }}>région</span></p>
            <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>Utilisez le panneau Personnaliser ci-dessus</p>
          </div>
        )}
        {perso === "district" && selRegion > 0 && selDistrict === 0 && !loadingAnnuel && !loadingCentres && (
          <div style={{ padding:"32px 20px", borderRadius:16, border:"2px dashed #fed7aa", textAlign:"center", animation:"sa-slide .25s ease", marginBottom:16 }}>
            <span style={{ fontSize:28, display:"block", marginBottom:10 }}>🗺️</span>
            <p style={{ fontSize:13, fontWeight:600, color:"#374151", margin:"0 0 6px" }}>Région : <span style={{ color:"#38bdf8" }}>{regions.find(r => r.id === selRegion)?.label}</span></p>
            <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>Sélectionnez maintenant un <span style={{ color:"#fb923c", fontWeight:600 }}>district</span></p>
          </div>
        )}
        {perso === "region" && selRegion > 0 && selDistrict === 0 && !loadingAnnuel && (
          <div style={{ padding:"32px 20px", borderRadius:16, border:"2px dashed #fed7aa", textAlign:"center", animation:"sa-slide .25s ease", marginBottom:16 }}>
            <span style={{ fontSize:28, display:"block", marginBottom:10 }}>🗺️</span>
            <p style={{ fontSize:13, fontWeight:600, color:"#374151", margin:"0 0 6px" }}>Région sélectionnée : <span style={{ color:"#38bdf8" }}>{regions.find(r => r.id === selRegion)?.label}</span></p>
            <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>Sélectionnez maintenant un <span style={{ color:"#fb923c", fontWeight:600 }}>district</span> pour afficher le tableau</p>
          </div>
        )}

        {/* ══ TABLEAU STATISTIQUE ANNUEL ══ */}
        {!showGraphique && (loadingAnnuel || rowsAnnuel.length > 0 || errorAnnuel) && (
          <div style={{ animation:"sa-slide .3s ease" }}>

            {/* ── Titre du tableau ── */}
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14, flexWrap:"wrap" }}>
              <div style={{ width:3, height:22, borderRadius:3, background:"linear-gradient(180deg,#22c55e,#16a34a)", flexShrink:0 }}/>
              <span style={{ fontSize:16 }}>📊</span>
              <h3 style={{ fontFamily:"'Syne',sans-serif", fontSize:16, fontWeight:800, margin:0, color:"#111827" }}>
                {isPlage ? "Tableau Statistique — Plage "
                  : modeAffichage === "district" ? "Tableau Statistique — District "
                  : modeAffichage === "region"   ? "Tableau Statistique par District — "
                  : "Tableau Statistique par Région — "}
                <span style={{ color:"#16a34a" }}>{labelPeriode}</span>
                {labelPerso && <span style={{ color:"#fb923c", fontSize:13 }}>{labelPerso}</span>}
              </h3>
              {loadingAnnuel && <Spin c="#22c55e" s={16}/>}

              {/* ── Puces à droite ── */}
              {!loadingAnnuel && rowsAnnuel.length > 0 && (
                <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>

                  {/* Puce plage */}
                  {isPlage && (
                    <span style={{ fontSize:10, padding:"3px 10px", borderRadius:50,
                      background:"rgba(251,146,60,0.1)", color:"#fb923c",
                      border:"1px solid rgba(251,146,60,0.3)",
                      fontFamily: FONT_NUM, fontWeight:700, letterSpacing:"0.04em" }}>
                      📅 Plage filtrée
                    </span>
                  )}

                  {/* Puce district */}
                  {perso === "district" && selDistrict > 0 && (
                    <span style={{ fontSize:10, padding:"3px 10px", borderRadius:50,
                      background:"rgba(251,146,60,0.1)", color:"#fb923c",
                      border:"1px solid rgba(251,146,60,0.3)",
                      fontFamily: FONT_NUM, fontWeight:700, letterSpacing:"0.04em" }}>
                      🗺️ {districts.find(d => d.id === selDistrict)?.label ?? "District"}
                    </span>
                  )}

                  {/* Puce région */}
                  {perso === "region" && selRegion > 0 && (
                    <span style={{ fontSize:10, padding:"3px 10px", borderRadius:50,
                      background:"rgba(56,189,248,0.1)", color:"#38bdf8",
                      border:"1px solid rgba(56,189,248,0.3)",
                      fontFamily: FONT_NUM, fontWeight:700, letterSpacing:"0.04em" }}>
                      📍 {regions.find(r => r.id === selRegion)?.label ?? "Région"}
                    </span>
                  )}

                  {/* Puce nombre de districts (existante) — ✅ FONT_NUM ajoutée */}
                  <span style={{ fontSize:10, padding:"3px 10px", borderRadius:50,
                    background:"rgba(34,197,94,0.1)", color:"#16a34a",
                    border:"1px solid rgba(34,197,94,0.25)",
                    fontFamily: FONT_NUM, fontWeight:700, letterSpacing:"0.04em" }}>
                    {rowsAnnuel.length} district{rowsAnnuel.length > 1 ? "s" : ""}
                  </span>

                  {/* ✅ MODIFICATION 2 — Nouvelle puce Total Abonnés — dégradé orange */}
                  <span style={{
                    display:       "inline-flex",
                    alignItems:    "center",
                    gap:           5,
                    fontSize:      10,
                    padding:       "3px 12px",
                    borderRadius:  50,
                    fontWeight:    700,
                    fontFamily:    FONT_NUM,
                    letterSpacing: "0.04em",
                    color:         "#fff",
                    background:    "linear-gradient(135deg, #fb923c 0%, #f59e0b 100%)",
                    boxShadow:     "0 2px 8px rgba(251,146,60,0.38)",
                    flexShrink:    0,
                  }}>
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink:0 }}>
                      <path strokeLinecap="round" strokeLinejoin="round"
                        d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"/>
                    </svg>
                    Total Abonnés : {totalAbonnesTableau.toLocaleString("fr-FR")}
                  </span>

                </div>
              )}
            </div>

            {/* Erreur */}
            {errorAnnuel && (
              <div style={{ padding:"12px 16px", borderRadius:12, background:"rgba(248,113,113,0.07)", border:"1px solid rgba(248,113,113,0.25)", display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                <span style={{ fontSize:14 }}>⚠️</span>
                <p style={{ fontSize:12, color:"#f87171", margin:0, fontWeight:600 }}>{errorAnnuel}</p>
                <button type="button" onClick={fetchAnnuel}
                  style={{ marginLeft:"auto", padding:"5px 12px", borderRadius:8, fontSize:11, fontWeight:700, background:"rgba(248,113,113,0.1)", color:"#f87171", border:"1px solid rgba(248,113,113,0.25)", cursor:"pointer" }}>
                  Réessayer
                </button>
              </div>
            )}

            {/* Skeleton */}
            {loadingAnnuel && (
              <div style={{ borderRadius:14, overflow:"hidden", border:"1px solid #e5e7eb" }}>
                {[1,2,3,4,5].map(n => (
                  <div key={n} style={{ display:"flex", gap:6, padding:"12px 16px", borderBottom:"1px solid #f3f4f6", background: n%2===0 ? "#f9fffe" : "#fff" }}>
                    <div style={{ height:18, width:140, borderRadius:6, background:"rgba(34,197,94,0.1)", animation:"sa-sk 1.3s ease infinite" }}/>
                    {Array.from({length:13}).map((_,i) => (
                      <div key={i} style={{ height:18, flex:1, borderRadius:6, background:"rgba(34,197,94,0.07)", animation:"sa-sk 1.3s ease infinite", animationDelay:`${i*0.05}s` }}/>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {/* Tableau */}
            {!loadingAnnuel && rowsAnnuel.length > 0 && (
              <div className="stat-table-wrap" style={{ border:"1px solid #d1fae5", borderRadius:14, boxShadow:"0 2px 12px rgba(34,197,94,0.08)" }}>
                <table style={{ borderCollapse:"collapse", width:"100%", minWidth:1200 }}>
                  <thead>
                    <tr style={{ background:"linear-gradient(135deg,#15803d,#16a34a)", color:"#fff" }}>
                      <th style={{ padding:"13px 16px", fontSize:9, fontWeight:700, letterSpacing:"0.1em", textTransform:"uppercase", textAlign:"left", whiteSpace:"nowrap",
                        borderRight:"1px solid rgba(255,255,255,0.15)", position:"sticky", left:0, background:"linear-gradient(135deg,#15803d,#16a34a)", zIndex:2, minWidth:160 }}>
                        {modeAffichage === "global" ? "Région" : "District"}
                      </th>
                      {COLS.map((col, i) => (
                        <th key={col.key} style={{ padding:"13px 8px", fontSize:9, fontWeight:700, letterSpacing:"0.08em", textTransform:"uppercase", whiteSpace:"pre-line", textAlign:"center", lineHeight:1.4,
                          borderRight: i < COLS.length-1 ? "1px solid rgba(255,255,255,0.12)" : "none", minWidth:90 }}>
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rowsAnnuel.map((row, ri) => (
                      <React.Fragment key={row.district_id}>
                        <tr style={{ borderBottom:"1px solid #f0fdf4", background: ri%2===0 ? "#fff" : "#f9fffe", transition:"background .12s" }}
                          onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "rgba(34,197,94,0.04)"; }}
                          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ri%2===0 ? "#fff" : "#f9fffe"; }}>
                          <td style={{ padding:"10px 14px", fontSize:12, fontWeight:700, color:"#111827", borderRight:"1px solid #e5e7eb", whiteSpace:"nowrap", position:"sticky", left:0, background: ri%2===0 ? "#fff" : "#f9fffe", zIndex:1 }}>
                            <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                              <div style={{ width:6, height:6, borderRadius:"50%", background:"#22c55e", flexShrink:0, marginTop: perso === "region" && selRegion > 0 ? 2 : 0 }}/>
                              <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                                <span>{row.district}</span>
                                {modeAffichage === "region" && row.region_label && (
                                  <span style={{ fontSize:9, fontWeight:600, color:"#38bdf8", letterSpacing:"0.06em", textTransform:"uppercase", display:"flex", alignItems:"center", gap:3 }}>
                                    <span>📍</span>{row.region_label}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          {COLS.map((col, ci) => (
                            <td key={col.key} style={{ padding:"7px 6px", textAlign:"center", borderRight: ci < COLS.length-1 ? "1px solid #f0fdf4" : "none" }}>
                              <ValCard v={row[col.key] as number} tip={col.tip}/>
                            </td>
                          ))}
                        </tr>

                        {/* Mini-tableau centres */}
                        {(modeAffichage as string) === "district" && (
                          <tr>
                            <td colSpan={COLS.length + 1} style={{ padding:"0 0 8px 32px", background:"#f8faff" }}>
                              {loadingCentres ? (
                                <div style={{ padding:"12px 16px", display:"flex", alignItems:"center", gap:8 }}>
                                  <div style={{ width:14, height:14, borderRadius:"50%", border:"2px solid #fb923c44", borderTopColor:"#fb923c", animation:"sa-spin .7s linear infinite" }}/>
                                  <span style={{ fontSize:11, color:"#9ca3af" }}>Chargement des centres…</span>
                                </div>
                              ) : centresDetail.length === 0 ? (
                                <div style={{ padding:"10px 16px", fontSize:11, color:"#9ca3af", fontStyle:"italic" }}>Aucun centre pour ce district</div>
                              ) : (
                                <div style={{ overflowX:"auto", borderRadius:10, border:"1px solid #fed7aa", margin:"4px 8px 4px 0" }}>
                                  <table style={{ borderCollapse:"collapse", width:"100%", minWidth:900 }}>
                                    <thead>
                                      <tr style={{ background:"linear-gradient(135deg,#fb923c,#f59e0b)", color:"#fff" }}>
                                        <th style={{ padding:"8px 12px", fontSize:8, fontWeight:700, textAlign:"left", whiteSpace:"nowrap", letterSpacing:"0.08em", minWidth:140, position:"sticky", left:0, background:"linear-gradient(135deg,#fb923c,#f59e0b)", zIndex:2 }}>CENTRE</th>
                                        {COLS_CENTRE.map((col, i) => (
                                          <th key={col.key} style={{ padding:"8px 6px", fontSize:8, fontWeight:700, textAlign:"center", whiteSpace:"pre-line", letterSpacing:"0.06em", lineHeight:1.3,
                                            borderRight: i < COLS_CENTRE.length-1 ? "1px solid rgba(255,255,255,0.15)" : "none", minWidth:72 }}>
                                            {col.label}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {centresDetail.map((ctr, ci) => (
                                        <tr key={ctr.centre_id} style={{ borderBottom:"1px solid #fff7ed", background: ci%2===0 ? "#fff" : "#fffbf5", transition:"background .1s" }}
                                          onMouseEnter={e => (e.currentTarget as HTMLElement).style.background="rgba(251,146,60,0.05)"}
                                          onMouseLeave={e => (e.currentTarget as HTMLElement).style.background=ci%2===0?"#fff":"#fffbf5"}>
                                          <td style={{ padding:"7px 12px", fontSize:11, fontWeight:700, color:"#92400e", whiteSpace:"nowrap", position:"sticky", left:0, background: ci%2===0?"#fff":"#fffbf5", zIndex:1, borderRight:"1px solid #fed7aa" }}>
                                            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                                              <div style={{ width:5, height:5, borderRadius:"50%", background:"#fb923c", flexShrink:0 }}/>
                                              {ctr.centre}
                                            </div>
                                          </td>
                                          {COLS_CENTRE.map((col, ki) => (
                                            <td key={col.key} style={{ padding:"5px 4px", textAlign:"center", borderRight: ki < COLS_CENTRE.length-1 ? "1px solid #fff7ed" : "none" }}>
                                              <div style={{ display:"inline-flex", alignItems:"center", justifyContent:"center", minWidth:44, padding:"3px 8px", borderRadius:8, cursor:"default", border:"1px solid rgba(251,146,60,0.3)", background:"rgba(251,146,60,0.05)" }}>
                                                {/* ✅ FONT_NUM dans le mini-tableau centres */}
                                                <span style={{ fontSize:11, fontWeight:700, color:"#b45309", fontFamily: FONT_NUM, letterSpacing:"0.04em" }}>
                                                  {(ctr[col.key] as number).toLocaleString("fr-FR")}
                                                </span>
                                              </div>
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}

                    {/* Ligne TOTAL */}
                    {totalAnnuel && (
                      <tr style={{ background:"linear-gradient(135deg,#f0fdf4,#dcfce7)", borderTop:"2px solid #22c55e" }}>
                        <td style={{ padding:"12px 14px", borderRight:"1px solid rgba(34,197,94,0.3)", whiteSpace:"nowrap", position:"sticky", left:0, background:"linear-gradient(135deg,#f0fdf4,#dcfce7)", zIndex:1 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                            <span style={{ fontSize:15, fontWeight:800, color:"#15803d", fontFamily:"'Syne',sans-serif" }}>∑</span>
                            <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                              <span style={{ fontSize:12, fontWeight:800, color:"#15803d", fontFamily:"'Syne',sans-serif" }}>
                                {perso === "district" && selDistrict > 0 ? districts.find(d => d.id === selDistrict)?.label ?? "TOTAL"
                                  : perso === "region" && selRegion > 0   ? districts.find(d => d.id === selDistrict)?.label ?? "TOTAL"
                                  : "TOTAL GÉNÉRAL"}
                              </span>
                              {perso === "region" && selRegion > 0 && (
                                <span style={{ fontSize:9, fontWeight:600, color:"#38bdf8", letterSpacing:"0.06em", textTransform:"uppercase", display:"flex", alignItems:"center", gap:3 }}>
                                  <span>📍</span>{regions.find(r => r.id === selRegion)?.label ?? ""}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        {COLS.map((col, ci) => (
                          <td key={col.key} style={{ padding:"7px 6px", textAlign:"center", borderRight: ci < COLS.length-1 ? "1px solid rgba(34,197,94,0.2)" : "none" }}>
                            <ValCard v={totalAnnuel[col.key] as number} bold tip={col.tip}/>
                          </td>
                        ))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Aucune donnée */}
            {!loadingAnnuel && !errorAnnuel && rowsAnnuel.length === 0 && (
              <div style={{ padding:"40px 20px", borderRadius:16, border:"2px dashed #d1fae5", textAlign:"center" }}>
                <span style={{ fontSize:28, display:"block", marginBottom:8 }}>📭</span>
                <p style={{ fontSize:13, color:"#374151", fontWeight:600, margin:"0 0 6px" }}>Aucune donnée trouvée</p>
                <p style={{ fontSize:11, color:"#9ca3af", margin:0 }}>
                  {perso === "district" && selDistrict > 0
                    ? `Le district "${districts.find(d => d.id === selDistrict)?.label}" n'a pas de données pour ${labelPeriode}`
                    : perso === "region" && selRegion > 0 && selDistrict === 0
                    ? "Sélectionnez un district pour afficher les statistiques"
                    : perso === "region" && selRegion > 0 && selDistrict > 0
                    ? `Le district "${districts.find(d => d.id === selDistrict)?.label}" (${regions.find(r => r.id === selRegion)?.label}) n'a pas de données pour ${labelPeriode}`
                    : perso !== null && selRegion === 0
                    ? "Sélectionnez d'abord une région"
                    : `Aucun district actif pour ${labelPeriode}`}
                </p>
              </div>
            )}

          </div>
        )}

      </div>
    </>
  );
}