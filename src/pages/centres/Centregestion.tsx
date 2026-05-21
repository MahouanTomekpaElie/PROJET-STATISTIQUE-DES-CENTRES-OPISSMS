// src/pages/centres/CentreGestion.tsx
// Gestion des centres — CRUD complet, design Command Center cohérent avec Entreprises.tsx
// • Bouton "Nouveau Centre" redirige vers /dashboard/centres/ajouter
// • Modale Edit enrichie : hiérarchie géo complète + GPS dynamique par niveau

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

const EP     = "centres/affiche_centres.php";
const EP_GEO = "centres/ajouter_centre.php";
// ✅ AJOUT : endpoint désaffectation pour suppression en cascade
const EP_AFF = "affectations/affectations.php";

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

// ── Interfaces ────────────────────────────────────────────────────────────────
interface Centre {
  id: number; nom: string; responsable: string; contact: string;
  lat: string; lon: string; nature_id: number; nature_label: string;
  reabonnement_sms: number; id_district: number; district: string;
  id_region: number; region: string; nb_entreprises: number; has_gps: boolean;
}
interface CentreDetail extends Centre {
  region_lat:      string; region_lon:   string;
  district_lat:    string; district_lon: string;
  id_ville:        number; ville:        string; ville_lat:    string; ville_lon:    string;
  id_region_ville: number;
  id_commune:      number; commune:      string; commune_lat:  string; commune_lon:  string;
  id_quartier:     number; quartier:     string; quartier_lat: string; quartier_lon: string;
  entreprises:     EntrepriseAff[];
}
interface EntrepriseAff {
  affectation_id: number; id_entreprise: number; nom_entreprise: string;
  login: string; role: string; date_affectation: string;
}
interface Stat {
  total: number; avec_gps: number; affectes: number; districts_couverts: number;
  natures: { id: number; label: string; nb: number }[];
  top_districts: { NOMDIST: string; nb: number }[];
}
interface District { id: number; label: string; region: string; }
interface Pagination { total: number; limit: number; offset: number; pages: number; }
interface GeoRow { id: number; nom: string; lat: string; lon: string; }
interface GeoLevel {
  list: GeoRow[]; sel: GeoRow | null; loading: boolean;
  open: boolean; lat: string; lon: string; gpsing: boolean;
}

const PER = 12;
const mkGeo = (): GeoLevel => ({ list:[], sel:null, loading:false, open:false, lat:"", lon:"", gpsing:false });

const GR = [
  "linear-gradient(135deg,#fb923c,#f59e0b)",
  "linear-gradient(135deg,#34d399,#059669)",
  "linear-gradient(135deg,#38bdf8,#3b82f6)",
  "linear-gradient(135deg,#e879f9,#8b5cf6)",
  "linear-gradient(135deg,#f472b6,#ec4899)",
  "linear-gradient(135deg,#facc15,#f97316)",
  "linear-gradient(135deg,#2dd4bf,#06b6d4)",
  "linear-gradient(135deg,#818cf8,#6366f1)",
];
//const AC = ["#fb923c","#34d399","#38bdf8","#e879f9","#f472b6","#facc15","#2dd4bf","#818cf8"];
const gOf = (id: number) => GR[id % GR.length];
//const aOf = (id: number) => AC[id % AC.length];

const NATURE_COLOR: Record<number, string> = { 1:"#34d399", 2:"#fbbf24", 3:"#f472b6", 4:"#818cf8" };
const NATURE_BG:    Record<number, string> = {
  1:"rgba(52,211,153,0.12)", 2:"rgba(251,191,36,0.12)",
  3:"rgba(244,114,182,0.12)", 4:"rgba(129,140,248,0.12)",
};

const NATURE_OPTS = [
  { v:1, l:"Public",     e:"🏛️" },
  { v:2, l:"Semi-privé", e:"🏢" },
  { v:3, l:"Privé",      e:"🏠" },
  { v:4, l:"École",      e:"🎓" },
] as const;

const GEO_LEVELS = [
  { key:"region",   label:"Région",   color:"#fb923c", req:true  },
  { key:"district", label:"District", color:"#fbbf24", req:true  },
  { key:"ville",    label:"Ville",    color:"#38bdf8", req:false },
  { key:"commune",  label:"Commune",  color:"#34d399", req:false },
  { key:"quartier", label:"Quartier", color:"#e879f9", req:false },
] as const;

const fd = (r?: string | null) => {
  if (!r || r.startsWith("0000")) return null;
  const d = new Date(r);
  return isNaN(d.getTime()) ? null : d.toLocaleDateString("fr-FR",{ day:"2-digit", month:"short", year:"numeric" });
};

const EMPTY_FORM = {
  nom:"", responsable:"", contact:"", lat:"0", lon:"0",
  id_district:0, nature_id:1, reabonnement_sms:false,
};

// ════════════════════════════════════════════════════════════════════════════
// Sous-composants
// ════════════════════════════════════════════════════════════════════════════
const Spin = ({ c="#fff", s=14 }: { c?: string; s?: number }) => (
  <div style={{ width:s, height:s, borderRadius:"50%", border:`2px solid ${c}25`, borderTopColor:c, animation:"cg-spin 0.7s linear infinite", flexShrink:0 }} />
);

function AN({ v }: { v: number }) {
  const [n, sn] = useState(0); const p = useRef(0);
  useEffect(() => {
    const a = p.current, b = v; if (a === b) return;
    const t0 = performance.now();
    const tick = (now: number) => {
      const pct = Math.min((now-t0)/700, 1), e = 1-Math.pow(1-pct, 3);
      sn(Math.round(a+(b-a)*e));
      if (pct < 1) requestAnimationFrame(tick); else p.current = b;
    };
    requestAnimationFrame(tick);
  }, [v]);
  return <>{n}</>;
}

function Toast({ msg, type, onClose }: { msg:string; type:"ok"|"err"; onClose:()=>void }) {
  useEffect(() => { const t = setTimeout(onClose, 3800); return () => clearTimeout(t); }, [onClose]);
  const ok = type === "ok";
  return (
    <div style={{ position:"fixed", bottom:24, right:24, zIndex:300, display:"flex", alignItems:"center", gap:12, padding:"14px 20px", borderRadius:16, fontSize:13, fontWeight:600, background:ok?"rgba(5,18,12,0.97)":"rgba(18,5,5,0.97)", border:`1px solid ${ok?"rgba(52,211,153,0.35)":"rgba(248,113,113,0.35)"}`, color:ok?"#34d399":"#f87171", backdropFilter:"blur(20px)", boxShadow:`0 8px 32px ${ok?"rgba(52,211,153,0.12)":"rgba(248,113,113,0.12)"}`, animation:"cg-toast 0.3s ease" }}>
      <div style={{ width:22, height:22, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, fontWeight:900, flexShrink:0, background:ok?"rgba(52,211,153,0.15)":"rgba(248,113,113,0.15)" }}>{ok?"✓":"✕"}</div>
      {msg}
      <button type="button" onClick={onClose} style={{ opacity:.3, cursor:"pointer", marginLeft:6, fontSize:18, lineHeight:1, background:"none", border:"none", color:"inherit" }}>×</button>
    </div>
  );
}

function Modal({ children, onClose, w=520 }: { children:React.ReactNode; onClose:()=>void; w?:number }) {
  return (
    <div style={{ position:"fixed", inset:0, zIndex:100, display:"flex", alignItems:"center", justifyContent:"center", padding:16, background:"rgba(255,255,255,0.08)", backdropFilter:"blur(6px)", animation:"cg-fade 0.18s ease" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={{ width:"100%", maxWidth:w, animation:"cg-modal 0.22s cubic-bezier(0.16,1,0.3,1)" }}>
        {children}
      </div>
    </div>
  );
}

const BOX = { background:"rgba(8,16,38,0.99)", border:"1px solid rgba(255,255,255,0.07)", borderRadius:20, overflow:"hidden", boxShadow:"0 24px 64px rgba(0,0,0,0.7)" } as const;

const InpStyle = (err?: boolean, accent = "rgba(255,255,255,0.08)") => ({
  width:"100%", padding:"10px 16px", borderRadius:12, fontSize:13,
  background:"rgba(255,255,255,0.04)", border:`1px solid ${err?"rgba(248,113,113,0.5)":accent}`,
  color:"#fff", outline:"none", fontFamily:"'DM Sans',sans-serif",
  transition:"border-color 0.2s,background 0.2s", boxSizing:"border-box" as const,
});

const SelStyle = {
  width:"100%", padding:"10px 16px", borderRadius:12, fontSize:13,
  background:"#fff", border:"1px solid #ddd",
  color:"#333", outline:"none", cursor:"pointer", fontFamily:"'DM Sans',sans-serif",
  boxShadow:"0 1px 3px rgba(0,0,0,0.05)",
};

function GeoDropdown({ list, sel, loading, open, accent, placeholder, onToggle, onPick, onClose }: {
  list:GeoRow[]; sel:GeoRow|null; loading:boolean; open:boolean;
  accent:string; placeholder:string;
  onToggle:()=>void; onPick:(r:GeoRow)=>void; onClose:()=>void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const panRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top:number; left:number; width:number }|null>(null);
  const [q, setQ]     = useState("");
  const filtered = (list ?? []).filter(r => r != null && typeof r.nom === 'string' && r.nom.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    if (open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top:r.bottom+window.scrollY+4, left:r.left+window.scrollX, width:r.width });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (btnRef.current?.contains(e.target as Node)) return;
      if (panRef.current?.contains(e.target as Node)) return;
      onClose();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onClose]);

  const panel = pos && open ? createPortal(
    <div ref={panRef} style={{ position:"absolute", top:pos.top, left:pos.left, width:pos.width, zIndex:999999, borderRadius:12, overflow:"hidden", background:"#0d1829", border:`1px solid ${accent}`, boxShadow:`0 16px 48px #000, 0 0 0 1px ${accent}60`, animation:"cg-drop .15s ease", fontFamily:"'DM Sans',sans-serif" }}>
      <div style={{ padding:"8px 10px", borderBottom:`1px solid ${accent}30`, background:"#131e30" }}>
        <div style={{ display:"flex", alignItems:"center", gap:7, background:"#1c2940", borderRadius:8, padding:"6px 10px" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#ffffff44" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Rechercher…" style={{ background:"transparent", border:"none", outline:"none", color:"#fff", fontSize:12, flex:1, caretColor:accent }}/>
          {q && <button type="button" onClick={()=>setQ("")} style={{ background:"none", border:"none", color:"#ffffff44", cursor:"pointer", fontSize:14, lineHeight:1, padding:0 }}>×</button>}
        </div>
      </div>
      <div style={{ maxHeight:200, overflowY:"auto", background:"#0d1829" }}>
        {filtered.length === 0
          ? <p style={{ padding:"16px", textAlign:"center", fontSize:11, color:"#ffffff33", fontStyle:"italic" }}>Aucun résultat</p>
          : filtered.map((r, i) => {
            const isSel = sel?.id === r.id;
            return (
              <div key={r.id} onClick={() => { onPick(r); setQ(""); }}
                style={{ padding:"9px 14px", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"space-between", background:isSel?`${accent}22`:"#0d1829", borderBottom:i<filtered.length-1?"1px solid #ffffff08":"none" }}
                onMouseEnter={e => { if (!isSel)(e.currentTarget as HTMLElement).style.background="#ffffff0f"; }}
                onMouseLeave={e => { if (!isSel)(e.currentTarget as HTMLElement).style.background="#0d1829"; }}>
                <div>
                  <p style={{ fontSize:12, color:isSel?"#fff":"#ffffffcc", fontWeight:isSel?600:400 }}>{r.nom}</p>
                  {r.lat && r.lat!=="0" && r.lon && r.lon!=="0" && (
                    <p style={{ fontSize:9, fontFamily:"'JetBrains Mono',monospace", color:`${accent}88`, marginTop:2 }}>
                      {parseFloat(r.lat).toFixed(4)}, {parseFloat(r.lon).toFixed(4)}
                    </p>
                  )}
                </div>
                {isSel && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="2.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
              </div>
            );
          })}
      </div>
      <div style={{ padding:"5px 12px", borderTop:`1px solid ${accent}20`, background:"#131e30" }}>
        <span style={{ fontSize:9, fontFamily:"'JetBrains Mono',monospace", color:"#ffffff22" }}>{filtered.length} résultat{filtered.length!==1?"s":""}</span>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <div style={{ position:"relative" }}>
      <button ref={btnRef} type="button" onClick={onToggle}
        style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", borderRadius:12, fontSize:13, textAlign:"left", cursor:loading?"wait":"pointer", background:sel?`${accent}12`:"rgba(255,255,255,0.04)", border:`1px solid ${sel?`${accent}40`:"rgba(255,255,255,0.09)"}`, color:sel?"#fff":"rgba(255,255,255,0.38)", transition:"all .18s", fontFamily:"'DM Sans',sans-serif" }}>
        <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", flex:1, fontWeight:sel?600:400 }}>
          {loading ? "Chargement…" : sel ? sel.nom : placeholder}
        </span>
        {loading
          ? <Spin c={accent} s={12}/>
          : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={sel?accent:"rgba(255,255,255,0.3)"} strokeWidth="2.5" style={{ transform:open?"rotate(180deg)":"none", transition:"transform .18s", flexShrink:0 }}>
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>}
      </button>
      {panel}
    </div>
  );
}

function GpsRow({ lat, lon, accent, gpsing, onChange, onGps }: {
  lat:string; lon:string; accent:string; gpsing:boolean;
  onChange:(lat:string, lon:string)=>void; onGps:()=>void;
}) {
  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:8, marginTop:8 }}>
      {[
        { v:lat, ph:"Latitude",  prefix:"LAT", cb:(val:string)=>onChange(val,lon) },
        { v:lon, ph:"Longitude", prefix:"LON", cb:(val:string)=>onChange(lat,val) },
      ].map(f => (
        <div key={f.prefix} style={{ position:"relative" }}>
          <span style={{ position:"absolute", left:9, top:"50%", transform:"translateY(-50%)", fontSize:8, fontFamily:"'JetBrains Mono',monospace", color:"rgba(255,255,255,0.2)", pointerEvents:"none" }}>{f.prefix}</span>
          <input value={f.v} placeholder={f.ph} onChange={e => f.cb(e.target.value)}
            style={{ width:"100%", padding:"8px 8px 8px 30px", borderRadius:9, fontSize:11, background:"rgba(255,255,255,0.04)", border:`1px solid ${accent}28`, color:"#fff", outline:"none", fontFamily:"'JetBrains Mono',monospace", boxSizing:"border-box" as const }}
            onFocus={e => { e.target.style.borderColor=`${accent}60`; }}
            onBlur={e  => { e.target.style.borderColor=`${accent}28`; }}/>
        </div>
      ))}
      <button type="button" onClick={onGps} disabled={gpsing}
        style={{ height:36, padding:"0 11px", borderRadius:9, display:"flex", alignItems:"center", gap:5, fontSize:10, fontWeight:700, cursor:gpsing?"wait":"pointer", background:gpsing?"rgba(255,255,255,0.04)":`${accent}18`, border:`1px solid ${accent}${gpsing?"18":"40"}`, color:gpsing?"rgba(255,255,255,0.3)":accent, transition:"all .18s", whiteSpace:"nowrap", flexShrink:0 }}>
        {gpsing ? <Spin c={accent} s={11}/> : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round"/></svg>}
        {gpsing ? "…" : "GPS"}
      </button>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Composant principal
// ════════════════════════════════════════════════════════════════════════════
export default function CentreGestion() {
  const navigate = useNavigate();

  const [rows,      setRows]      = useState<Centre[]>([]);
  const [pag,       setPag]       = useState<Pagination>({ total:0, limit:PER, offset:0, pages:1 });
  const [stats,     setStats]     = useState<Stat|null>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [page,      setPage]      = useState(1);
  const [search,    setSearch]    = useState("");
  const [sfocus,    setSfocus]    = useState(false);
  const [filterDist,setFDist]     = useState(0);
  const [filterNat, setFNat]      = useState(0);
  const [hrow,      setHrow]      = useState<number|null>(null);
  const [toast,     setToast]     = useState<{ msg:string; type:"ok"|"err" }|null>(null);

  const T = useCallback((msg:string, type:"ok"|"err"="ok") => setToast({ msg, type }), []);

  const [mVoir,  setMVoir]  = useState<CentreDetail|null>(null);
  const [mVoirL, setMVoirL] = useState(false);
  const [mEdit,  setMEdit]  = useState<Centre|null>(null);
  const [mEditL, setMEditL] = useState(false);
  const [mDel,   setMDel]   = useState<Centre|null>(null);

  const [form,   setForm]   = useState({ ...EMPTY_FORM });
  const [ferr,   setFerr]   = useState<Record<string,string>>({});
  const [saving, setSaving] = useState(false);
  const [deling, setDeling] = useState(false);

  const [gRegion,   setGRegion]   = useState<GeoLevel>(mkGeo());
  const [gDistrict, setGDistrict] = useState<GeoLevel>(mkGeo());
  const [gVille,    setGVille]    = useState<GeoLevel>(mkGeo());
  const [gCommune,  setGCommune]  = useState<GeoLevel>(mkGeo());
  const [gQuartier, setGQuartier] = useState<GeoLevel>(mkGeo());
  const [centreGps, setCentreGps] = useState(false);

  const gSetters = [setGRegion,setGDistrict,setGVille,setGCommune,setGQuartier] as const;

  const gResetFrom = useCallback((from:number) => {
    for (let i=from; i<gSetters.length; i++) gSetters[i](mkGeo());
  }, []);

  const gGps = (set: React.Dispatch<React.SetStateAction<GeoLevel>>) => {
    if (!navigator.geolocation) return;
    set(p => ({...p, gpsing:true}));
    navigator.geolocation.getCurrentPosition(
      pos => set(p => ({...p, lat:pos.coords.latitude.toFixed(6), lon:pos.coords.longitude.toFixed(6), gpsing:false})),
      ()  => set(p => ({...p, lat:"6.820553", lon:"-5.285659", gpsing:false})),
      { enableHighAccuracy:true, timeout:9000, maximumAge:0 }
    );
  };

  const gpsForCentre = () => {
    if (!navigator.geolocation || centreGps) return;
    setCentreGps(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setForm(p=>({...p, lat:pos.coords.latitude.toFixed(6), lon:pos.coords.longitude.toFixed(6)})); setCentreGps(false); },
      ()  => { setForm(p=>({...p, lat:"6.820553", lon:"-5.285659"})); setCentreGps(false); T("Centroid Côte d'Ivoire appliqué","err"); },
      { enableHighAccuracy:true, timeout:9000, maximumAge:0 }
    );
  };

  const normalise = (r: any): GeoRow => {
    if (r == null) return { id: 0, nom: "", lat: "", lon: "" };
    return {
      id:  Number(r.id  ?? r.ID  ?? 0),
      nom: String(r.nom ?? r.label ?? r.NOMREG ?? r.NOMDIST ?? r.VILLE ?? r.COMMUNE ?? r.QUARTIER ?? ""),
      lat: String(r.lat ?? r.LAT ?? ""),
      lon: String(r.lon ?? r.LON ?? ""),
    };
  };

  const pickRegion = (r: GeoRow) => {
    setGRegion(p=>({...p, sel:r, open:false, lat:r.lat||"", lon:r.lon||""}));
    setForm(p=>({...p, id_district:0}));
    gResetFrom(1);
    setGDistrict(p=>({...p, loading:true}));
    apiFetch<{districts:GeoRow[]}>(`${EP_GEO}?action=districts&region_id=${r.id}`)
      .then(d => setGDistrict(p=>({...p, list:(d.districts??[]).map(normalise), loading:false})))
      .catch(()=> setGDistrict(p=>({...p, loading:false})));
    apiFetch<{villes:GeoRow[]}>(`${EP_GEO}?action=villes&region_id=${r.id}`)
      .then(d => setGVille(p=>({...p, list:(d.villes??[]).map(normalise), loading:false})))
      .catch(()=> setGVille(p=>({...p, list:[], loading:false})));
  };

  const pickDistrict = (r: GeoRow) => {
    setGDistrict(p=>({...p, sel:r, open:false, lat:r.lat||"", lon:r.lon||""}));
    setForm(p=>({...p, id_district:r.id}));
    gResetFrom(3);
  };

  const pickVille = (r: GeoRow) => {
    setGVille(p=>({...p, sel:r, open:false, lat:r.lat||"", lon:r.lon||""}));
    gResetFrom(3);
    setGCommune(p=>({...p, loading:true}));
    apiFetch<{communes:GeoRow[]}>(`${EP_GEO}?action=communes&ville_id=${r.id}`)
      .then(d => setGCommune(p=>({...p, list:(d.communes??[]).map(normalise), loading:false})))
      .catch(()=> setGCommune(p=>({...p, list:[], loading:false})));
  };

  const pickCommune = (r: GeoRow) => {
    setGCommune(p=>({...p, sel:r, open:false, lat:r.lat||"", lon:r.lon||""}));
    setGQuartier({...mkGeo(), loading:true});
    apiFetch<{quartiers:GeoRow[]}>(`${EP_GEO}?action=quartiers&commune_id=${r.id}`)
      .then(d => setGQuartier(p=>({...p, list:(d.quartiers??[]).map(normalise), loading:false})))
      .catch(()=> setGQuartier(p=>({...p, list:[], loading:false})));
  };

  const pickQuartier = (r: GeoRow) => {
    setGQuartier(p=>({...p, sel:r, open:false, lat:r.lat||"", lon:r.lon||""}));
  };

  const cc = (v: string) => (!v || v === "0" || v === "0.000000" || v === "0.00") ? "" : v;

  const openVoir = async (c: Centre) => {
    setMVoirL(true); setMVoir(null);
    try {
      const d = await apiFetch<CentreDetail>(`${EP}?id=${c.id}`);
      setMVoir(d);
    } catch (err:any) { T(err.message,"err"); }
    finally { setMVoirL(false); }
  };

  const openEdit = async (c: Centre) => {
    setMEditL(true); setFerr({}); gResetFrom(0); setCentreGps(false);
    try {
      const raw = await apiFetch<CentreDetail>(`${EP}?id=${c.id}`);
      const detail: CentreDetail = {
        ...raw,
        id: Number(raw.id), id_district: Number(raw.id_district),
        id_region: Number(raw.id_region), id_region_ville: Number((raw as any).id_region_ville ?? 0),
        id_ville: Number(raw.id_ville), id_commune: Number(raw.id_commune),
        id_quartier: Number(raw.id_quartier), nature_id: Number(raw.nature_id),
        reabonnement_sms: Number(raw.reabonnement_sms),
      };
      const regionIdForVilles = detail.id_region_ville > 0 ? detail.id_region_ville : detail.id_region;
      const [regData, distData, villeData] = await Promise.all([
        apiFetch<{regions:GeoRow[]}>(`${EP_GEO}?action=regions`),
        detail.id_region > 0 ? apiFetch<{districts:GeoRow[]}>(`${EP_GEO}?action=districts&region_id=${detail.id_region}`) : Promise.resolve({ districts: [] as GeoRow[] }),
        regionIdForVilles > 0 ? apiFetch<{villes:GeoRow[]}>(`${EP_GEO}?action=villes&region_id=${regionIdForVilles}`) : Promise.resolve({ villes: [] as GeoRow[] }),
      ]);
      const regions   = (regData.regions    ?? []).filter(Boolean).map(normalise);
      const dists     = (distData.districts ?? []).filter(Boolean).map(normalise);
      const villes    = (villeData.villes   ?? []).filter(Boolean).map(normalise);
      const foundReg   = regions.find(r => r.id === detail.id_region)   ?? null;
      const foundDist  = dists.find(r   => r.id === detail.id_district) ?? null;
      const foundVille = detail.id_ville > 0 ? villes.find(v => v.id === detail.id_ville) ?? null : null;
      let communes: GeoRow[] = [];
      if (detail.id_ville > 0) {
        try { const d = await apiFetch<{communes:GeoRow[]}>(`${EP_GEO}?action=communes&ville_id=${detail.id_ville}`); communes = (d.communes ?? []).filter(Boolean).map(normalise); } catch(_) {}
      }
      const foundCom = detail.id_commune > 0 ? communes.find(co => co.id === detail.id_commune) ?? null : null;
      let quartiers: GeoRow[] = [];
      if (detail.id_commune > 0) {
        try { const d = await apiFetch<{quartiers:GeoRow[]}>(`${EP_GEO}?action=quartiers&commune_id=${detail.id_commune}`); quartiers = (d.quartiers ?? []).filter(Boolean).map(normalise); } catch(_) {}
      }
      const foundQt = detail.id_quartier > 0 ? quartiers.find(q => q.id === detail.id_quartier) ?? null : null;
      setForm({ nom:detail.nom||"", responsable:detail.responsable||"", contact:detail.contact||"", lat:cc(detail.lat), lon:cc(detail.lon), id_district:detail.id_district, nature_id:detail.nature_id||1, reabonnement_sms:detail.reabonnement_sms===1 });
      setGRegion({   list:regions,   sel:foundReg,   loading:false, open:false, gpsing:false, lat:cc(detail.region_lat),   lon:cc(detail.region_lon)   });
      setGDistrict({ list:dists,     sel:foundDist,  loading:false, open:false, gpsing:false, lat:cc(detail.district_lat), lon:cc(detail.district_lon) });
      setGVille({    list:villes,    sel:foundVille, loading:false, open:false, gpsing:false, lat:foundVille?cc(detail.ville_lat):"",   lon:foundVille?cc(detail.ville_lon):"" });
      setGCommune({  list:communes,  sel:foundCom,   loading:false, open:false, gpsing:false, lat:foundCom?cc(detail.commune_lat):"",   lon:foundCom?cc(detail.commune_lon):"" });
      setGQuartier({ list:quartiers, sel:foundQt,    loading:false, open:false, gpsing:false, lat:foundQt?cc(detail.quartier_lat):"",   lon:foundQt?cc(detail.quartier_lon):"" });
      setMEdit(c);
    } catch (err:any) { T("Erreur chargement : " + err.message, "err"); }
    finally { setMEditL(false); }
  };

  const fetchRows = useCallback(async (p=1, q="", dist=0, nat=0) => {
    setLoading(true);
    try {
      const ps = new URLSearchParams({ limit:String(PER), offset:String((p-1)*PER), ...(q.trim()?{search:q.trim()}:{}), ...(dist>0?{district:String(dist)}:{}), ...(nat>0?{nature:String(nat)}:{}) });
      const d = await apiFetch<{ centres:Centre[]; pagination:Pagination }>(`${EP}?${ps}`);
      setRows(d.centres); setPag(d.pagination);
    } catch (err:any) { T(err.message??"Erreur","err"); }
    finally { setLoading(false); }
  }, [T]);

  useEffect(() => {
    fetchRows(1,"",0,0);
    apiFetch<Stat>(`${EP}?action=stats`).then(setStats).catch(()=>{});
    apiFetch<{districts:District[]}>(`${EP}?action=districts`).then(d=>setDistricts(d.districts)).catch(()=>{});
  }, []);

  useEffect(() => { fetchRows(page, search, filterDist, filterNat); }, [page]);
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchRows(1, search, filterDist, filterNat); }, 400);
    return () => clearTimeout(t);
  }, [search, filterDist, filterNat]);

  const saveEdit = async () => {
    if (!mEdit) return;
    const err: Record<string,string> = {};
    if (!form.nom.trim()) err.nom = "Obligatoire";
    if (form.id_district <= 0) err.id_district = "Choisir un district";
    setFerr(err); if (Object.keys(err).length) return;
    setSaving(true);
    try {
      await apiFetch(`${EP}?id=${mEdit.id}`, { method:"PUT", body:JSON.stringify({ nom:form.nom.trim(), responsable:form.responsable, contact:form.contact, lat:form.lat, lon:form.lon, id_district:form.id_district, nature_id:form.nature_id, reabonnement_sms:form.reabonnement_sms }) });
      const geoUpdates: Promise<unknown>[] = [
        gRegion.sel   && (gRegion.lat   || gRegion.lon)   ? apiFetch(`${EP_GEO}?action=update_geo&type=region&id=${gRegion.sel.id}`,     { method:"PUT", body:JSON.stringify({ lat:gRegion.lat,   lon:gRegion.lon   }) }).catch(()=>{}) : null,
        gDistrict.sel && (gDistrict.lat || gDistrict.lon) ? apiFetch(`${EP_GEO}?action=update_geo&type=district&id=${gDistrict.sel.id}`, { method:"PUT", body:JSON.stringify({ lat:gDistrict.lat, lon:gDistrict.lon }) }).catch(()=>{}) : null,
        gVille.sel    && (gVille.lat    || gVille.lon)    ? apiFetch(`${EP_GEO}?action=update_geo&type=ville&id=${gVille.sel.id}`,       { method:"PUT", body:JSON.stringify({ lat:gVille.lat,    lon:gVille.lon    }) }).catch(()=>{}) : null,
        gCommune.sel  && (gCommune.lat  || gCommune.lon)  ? apiFetch(`${EP_GEO}?action=update_geo&type=commune&id=${gCommune.sel.id}`,   { method:"PUT", body:JSON.stringify({ lat:gCommune.lat,  lon:gCommune.lon  }) }).catch(()=>{}) : null,
        gQuartier.sel && (gQuartier.lat || gQuartier.lon) ? apiFetch(`${EP_GEO}?action=update_geo&type=quartier&id=${gQuartier.sel.id}`, { method:"PUT", body:JSON.stringify({ lat:gQuartier.lat, lon:gQuartier.lon }) }).catch(()=>{}) : null,
      ].filter(Boolean) as Promise<unknown>[];
      await Promise.all(geoUpdates);
      T("Centre mis à jour ✓"); setMEdit(null);
      fetchRows(page, search, filterDist, filterNat);
      apiFetch<Stat>(`${EP}?action=stats`).then(setStats).catch(()=>{});
    } catch (err:any) { T(err.message,"err"); }
    finally { setSaving(false); }
  };

  // ✅ FIX : Suppression cascade — désaffecte d'abord toutes les entreprises, puis supprime le centre
  const doDelete = async () => {
    if (!mDel) return;
    setDeling(true);
    try {
      // Étape 1 : récupérer les affectations et les supprimer une par une (silencieux)
      if (mDel.nb_entreprises > 0) {
        try {
          const detail = await apiFetch<CentreDetail>(`${EP}?id=${mDel.id}`);
          await Promise.all(
            detail.entreprises.map(e =>
              apiFetch(`${EP_AFF}?id=${e.affectation_id}`, { method: "DELETE" }).catch(() => {})
            )
          );
        } catch (_) {
          // si le détail échoue, on tente quand même la suppression du centre
        }
      }
      // Étape 2 : supprimer le centre maintenant que les affectations sont parties
      await apiFetch(`${EP}?id=${mDel.id}`, { method: "DELETE" });
      T(`«${mDel.nom}» supprimé ✓`);
      setMDel(null);
      const np = page > 1 && rows.length === 1 ? page - 1 : page;
      setPage(np);
      fetchRows(np, search, filterDist, filterNat);
      apiFetch<Stat>(`${EP}?action=stats`).then(setStats).catch(()=>{});
    } catch (err:any) { T(err.message, "err"); }
    finally { setDeling(false); }
  };

  const goTo = (p:number) => { if (p>=1&&p<=pag.pages) setPage(p); };

  const STATS = [
    { l:"Total",        s:"centres",          v:stats?.total??0,              c:"#fb923c", i:"🏥" },
    { l:"Géolocalisés", s:"avec GPS",         v:stats?.avec_gps??0,           c:"#34d399", i:"📍" },
    { l:"Affectés",     s:"avec entreprise",  v:stats?.affectes??0,           c:"#38bdf8", i:"🔗" },
    { l:"Districts",    s:"couverts",         v:stats?.districts_couverts??0, c:"#e879f9", i:"🗺️" },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        .CG { font-family: 'DM Sans', sans-serif; }
        @keyframes cg-spin  { to { transform: rotate(360deg) } }
        @keyframes cg-fade  { from { opacity: 0 } to { opacity: 1 } }
        @keyframes cg-modal { from { opacity: 0; transform: translateY(16px) } to { opacity: 1; transform: translateY(0) } }
        @keyframes cg-up    { from { opacity: 0; transform: translateY(14px) } to { opacity: 1; transform: translateY(0) } }
        @keyframes cg-toast { from { opacity: 0; transform: translateY(10px) scale(0.97) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @keyframes cg-sk    { 0%,100% { opacity: .35 } 50% { opacity: .7 } }
        @keyframes cg-pulse { 0% { opacity: .25; transform: scaleY(.7) } 100% { opacity: .9; transform: scaleY(1) } }
        @keyframes cg-radar { 0% { transform: scale(1); opacity: .18 } 70% { transform: scale(1.9); opacity: 0 } 100% { transform: scale(1.9); opacity: 0 } }
        @keyframes cg-drop  { from { opacity: 0; transform: translateY(-8px) } to { opacity: 1; transform: none } }
        .CG-row  { transition: background .12s ease; }
        .CG-row:hover { background: rgba(251,146,60,0.06) !important; }
        .CG-btn  { width: 32px; height: 32px; border-radius: 9px; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: all .2s cubic-bezier(.34,1.56,.64,1); }
        .CG-btn:hover { transform: scale(1.12) translateY(-1px); }
        .CG-sk   { border-radius: 8px; animation: cg-sk 1.3s ease infinite; background: rgba(255,255,255,0.06); }
        .CG-card { transition: all .2s ease; } .CG-card:hover { transform: translateY(-2px); }
        .cg-inp:focus { background: rgba(255,255,255,0.06) !important; }
        .cg-search::placeholder { color: #999 !important; opacity: 1; }
        .cg-search { cursor: text; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(251,146,60,0.2); border-radius: 4px; }
      `}</style>

      <div className="CG" style={{ animation:"cg-up .35s ease both", minHeight:"100vh", background:"#ffffff", border:"1px solid #e5e7eb", padding:"28px 24px", borderRadius:8 }}>
        {toast && <Toast msg={toast.msg} type={toast.type} onClose={()=>setToast(null)}/>}
        {(mVoirL || mEditL) && (
          <div style={{ position:"fixed", inset:0, zIndex:99, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(255,255,255,0.08)", backdropFilter:"blur(4px)" }}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:14 }}>
              <Spin c="#fb923c" s={36}/>
              <p style={{ fontSize:11, color:"rgba(255,255,255,0.35)", fontFamily:"'JetBrains Mono',monospace", letterSpacing:"0.08em" }}>
                {mEditL ? "Chargement des données…" : "Chargement du détail…"}
              </p>
            </div>
          </div>
        )}

        {/* ── Header ── */}
        <div style={{ display:"flex", flexWrap:"wrap", alignItems:"flex-start", justifyContent:"space-between", gap:16, marginBottom:28 }}>
          <div>
            <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:4 }}>
              <div style={{ width:3, height:34, borderRadius:4, background:"linear-gradient(180deg,#fb923c,#f59e0b,transparent)", flexShrink:0 }}/>
              <h2 style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:800, margin:0, background:"linear-gradient(90deg,#2ECC71 30%,#fb923c,#facc15)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent" }}>
                Gestion des Centres
              </h2>
            </div>
            <p style={{ fontSize:12, color:"#999", marginLeft:15, fontFamily:"'JetBrains Mono',monospace" }}>
              {pag.total} C E N T R E{pag.total>1?" S":""} · O P I S M S · C Ô T E D ' I V O I R E
            </p>
          </div>
          <button type="button" onClick={()=>navigate("/dashboard/centres/ajouter")}
            style={{ display:"flex", alignItems:"center", gap:10, padding:"11px 22px", borderRadius:50, fontSize:13, fontWeight:700, background:"linear-gradient(135deg,#ea580c,#fb923c)", color:"#fff", border:"none", cursor:"pointer", boxShadow:"0 4px 20px rgba(251,146,60,0.35)", transition:"all .2s", flexShrink:0 }}
            onMouseEnter={e=>(e.currentTarget as HTMLElement).style.transform="translateY(-2px)"}
            onMouseLeave={e=>(e.currentTarget as HTMLElement).style.transform="translateY(0)"}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 4.5v15m7.5-7.5h-15" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Nouveau Centre
          </button>
        </div>

        {/* ── Stat cards ── */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
          {STATS.map((s,i) => {
            const DC = "#fb923c";
            return (
            <div key={s.l} className="CG-card rounded-2xl p-5 flex items-center gap-4 relative overflow-hidden"
              style={{ background:"#fff", border:"1px solid #e5e5e5", animation:`cg-up 0.4s ease ${i*.07}s both`, boxShadow:"0 1px 4px rgba(0,0,0,0.06)", cursor:"pointer" }}
              onMouseEnter={e=>{
                const el=e.currentTarget as HTMLElement; const HC="#34d399";
                el.style.background=`${HC}12`; el.style.borderColor=`${HC}50`;
                (el.querySelector('.cs-num')  as HTMLElement|null)?.style.setProperty('color',HC);
                (el.querySelector('.cs-radar') as HTMLElement|null)?.style.setProperty('border-color',HC);
                (el.querySelector('.cs-icon')  as HTMLElement|null)?.style.setProperty('background',`${HC}20`);
                (el.querySelector('.cs-icon')  as HTMLElement|null)?.style.setProperty('border-color',`${HC}50`);
                el.querySelectorAll('.cs-bar').forEach((b:any)=>b.style.setProperty('background',HC));
              }}
              onMouseLeave={e=>{
                const el=e.currentTarget as HTMLElement;
                el.style.background="#fff"; el.style.borderColor="#e5e5e5";
                (el.querySelector('.cs-num')  as HTMLElement|null)?.style.setProperty('color',DC);
                (el.querySelector('.cs-radar') as HTMLElement|null)?.style.setProperty('border-color',DC);
                (el.querySelector('.cs-icon')  as HTMLElement|null)?.style.setProperty('background',`${DC}15`);
                (el.querySelector('.cs-icon')  as HTMLElement|null)?.style.setProperty('border-color',`${DC}35`);
                el.querySelectorAll('.cs-bar').forEach((b:any)=>b.style.setProperty('background',DC));
              }}>
              <div style={{ position:"absolute", top:-24, right:-24, width:90, height:90, borderRadius:"50%", background:`${DC}15`, filter:"blur(28px)", pointerEvents:"none" }}/>
              <div className="flex-shrink-0 relative flex items-center justify-center" style={{ width:52, height:52 }}>
                <span className="cs-radar absolute rounded-full" style={{ inset:0, border:`1.5px solid ${DC}`, opacity:.22, animation:`cg-radar 2.5s ease-out ${i*.3}s infinite`, transition:"border-color .25s" }}/>
                <div className="cs-icon relative z-10 w-11 h-11 rounded-xl flex items-center justify-center text-lg" style={{ background:`${DC}15`, border:`1px solid ${DC}35`, transition:"all .25s" }}>{s.i}</div>
              </div>
              <div className="relative z-10 min-w-0 flex-1">
                <p className="cs-num" style={{ fontFamily:"'Syne',sans-serif", fontSize:26, fontWeight:800, color:DC, lineHeight:1, marginBottom:2, transition:"color .25s" }}><AN v={s.v}/></p>
                <p className="text-xs font-semibold leading-tight" style={{color:"#222"}}>{s.l}</p>
                <p className="text-[10px] mt-0.5" style={{ fontFamily:"'JetBrains Mono',monospace", color:"#aaa" }}>{s.s}</p>
              </div>
              <div className="ml-auto flex items-end gap-0.5 flex-shrink-0" style={{ height:28 }}>
                {[.35,.55,.75,1,.65,.4].map((h,j)=>(
                  <div key={j} className="cs-bar" style={{ width:3, height:`${h*100}%`, background:DC, opacity:.22+h*.55, borderRadius:2, animation:`cg-pulse 1.8s ease ${j*.15+j*.1}s infinite alternate`, transition:"background .25s" }}/>
                ))}
              </div>
            </div>
            );
          })}
        </div>

        {/* ── Filtres ── */}
        <div style={{ display:"flex", flexWrap:"wrap", gap:10, marginBottom:16, alignItems:"center" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 16px", borderRadius:50, flex:1, minWidth:200, maxWidth:380, background:sfocus?"rgba(251,146,60,0.06)":"#eeeeee", border:sfocus?"1px solid rgba(251,146,60,0.55)":"1px solid #ddd", transition:"all .2s", boxShadow:"0 1px 3px rgba(0,0,0,0.05)", cursor:"text" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={sfocus?"#fb923c":"#aaa"} strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input type="text" placeholder="Rechercher nom, responsable, district…" value={search}
              onChange={e=>setSearch(e.target.value)} onFocus={()=>setSfocus(true)} onBlur={()=>setSfocus(false)}
              className="cg-search"
              style={{ background:"transparent", border:"none", outline:"none", color:"#222", fontSize:12, flex:1, fontFamily:"'DM Sans',sans-serif", caretColor:"#fb923c" }}/>
            {search && <button type="button" onClick={()=>setSearch("")} style={{ background:"none", border:"none", color:"#aaa", cursor:"pointer", fontSize:16, lineHeight:1, padding:0 }}>×</button>}
          </div>
          <select value={filterNat} onChange={e=>{setFNat(+e.target.value);setPage(1);}}
            style={{ ...SelStyle, width:"auto", minWidth:140, borderRadius:50, padding:"9px 16px", fontSize:12 }}>
            <option value={0}>Toutes natures</option>
            <option value={1}>🏛️ Public</option><option value={2}>🏢 Semi-privé</option>
            <option value={3}>🏠 Privé</option><option value={4}>🎓 École</option>
          </select>
          <select value={filterDist} onChange={e=>{setFDist(+e.target.value);setPage(1);}}
            style={{ ...SelStyle, width:"auto", minWidth:160, borderRadius:50, padding:"9px 16px", fontSize:12 }}>
            <option value={0}>Tous les districts</option>
            {districts.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
          {(search||filterDist>0||filterNat>0) && (
            <button type="button" onClick={()=>{setSearch("");setFDist(0);setFNat(0);setPage(1);}}
              style={{ padding:"9px 16px", borderRadius:50, fontSize:12, fontWeight:600, background:"rgba(248,113,113,0.1)", color:"#f87171", border:"1px solid rgba(248,113,113,0.22)", cursor:"pointer" }}>
              ✕ Réinitialiser
            </button>
          )}
          <div style={{ marginLeft:"auto", fontSize:11, color:"#aaa", fontFamily:"'JetBrains Mono',monospace", flexShrink:0 }}>
            {pag.total} résultat{pag.total>1?"s":""}
          </div>
        </div>

        {/* ── Tableau ── */}
        <div style={{ borderRadius:20, overflow:"hidden", marginBottom:20, border:"1px solid #e0e0e0", background:"#fff", boxShadow:"0 2px 8px rgba(0,0,0,0.06)" }}>
          <div style={{ display:"grid", gridTemplateColumns:"2fr 1.5fr 1.2fr 1fr 1fr 1.6fr", gap:"0 20px", padding:"13px 24px", background:"#1F6F8B", color:"rgba(255,255,255,0.8)", fontSize:10, fontWeight:700, letterSpacing:"0.12em", textTransform:"uppercase", borderBottom:"1px solid #1a6070" }}>
            <span>Centre</span><span>District · Région</span><span>Responsable</span><span>Nature</span><span>Entreprises</span><span style={{ textAlign:"right" }}>Actions</span>
          </div>
          {loading ? Array.from({length:8}).map((_,i)=>(
            <div key={i} style={{ display:"grid", gridTemplateColumns:"2fr 1.5fr 1.2fr 1fr 1fr 1.6fr", gap:"0 20px", padding:"14px 24px", alignItems:"center", borderBottom:"1px solid #f3f3f3" }}>
              <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                <div className="CG-sk" style={{ width:36, height:36, borderRadius:10, flexShrink:0, animationDelay:`${i*.07}s` }}/>
                <div style={{ flex:1, display:"flex", flexDirection:"column", gap:6 }}>
                  <div className="CG-sk" style={{ height:12, width:"60%", animationDelay:`${i*.07}s` }}/>
                  <div className="CG-sk" style={{ height:10, width:"36%", animationDelay:`${i*.09}s` }}/>
                </div>
              </div>
              {[50,55,38,24,80].map((w,j)=><div key={j} className="CG-sk" style={{ height:12, width:`${w}%`, animationDelay:`${(i+j)*.05}s` }}/>)}
            </div>
          )) : rows.length===0 ? (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"72px 20px", gap:16, animation:"cg-up .35s ease" }}>
              <div style={{ width:60, height:60, borderRadius:16, display:"flex", alignItems:"center", justifyContent:"center", fontSize:28, background:"#f5f5f5", border:"1px solid #e5e5e5" }}>🏥</div>
              <div style={{ textAlign:"center" }}>
                <p style={{ fontSize:13, fontWeight:600, color:"#333", marginBottom:4 }}>Aucun centre trouvé</p>
                <p style={{ fontSize:12, color:"#aaa" }}>{search?`Aucun résultat pour «${search}»`:"Table vide"}</p>
              </div>
              {(search||filterDist||filterNat) && (
                <button type="button" onClick={()=>{setSearch("");setFDist(0);setFNat(0);}}
                  style={{ padding:"7px 16px", borderRadius:50, fontSize:12, fontWeight:600, background:"rgba(251,146,60,0.1)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.22)", cursor:"pointer" }}>
                  Effacer les filtres
                </button>
              )}
            </div>
          ) : rows.map((c,i)=>(
            <div key={c.id} className="CG-row"
              style={{ display:"grid", gridTemplateColumns:"2fr 1.5fr 1.2fr 1fr 1fr 1.6fr", gap:"0 20px", padding:"13px 24px", alignItems:"center", background:hrow===c.id?"rgba(251,146,60,0.07)":i%2===0?"#fff":"#fafafa", borderBottom:"1px solid #f0f0f0", animation:`cg-up .28s ease ${i*.032}s both`, cursor:"pointer" }}
              onMouseEnter={()=>setHrow(c.id)} onMouseLeave={()=>setHrow(null)}>
              <div style={{ display:"flex", alignItems:"center", gap:12, minWidth:0 }}>
                <div style={{ width:36, height:36, borderRadius:10, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:900, color:"#fff", flexShrink:0, background:"linear-gradient(135deg,#38bdf8,#3b82f6)", boxShadow:"0 2px 8px rgba(56,189,248,0.3)" }}>
                  {(c.nom||"?")[0].toUpperCase()}
                </div>
                <div style={{ minWidth:0 }}>
                  <p style={{ fontSize:13, fontWeight:600, color:"#222", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.nom}</p>
                  <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:2 }}>
                    <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:9, color:"#bbb" }}>#{c.id}</span>
                    {c.has_gps&&<span style={{ fontSize:9, padding:"1px 5px", borderRadius:4, background:"rgba(52,211,153,0.12)", color:"#34d399", border:"1px solid rgba(52,211,153,0.2)", fontWeight:700 }}>GPS</span>}
                    {c.reabonnement_sms===1&&<span style={{ fontSize:9, padding:"1px 5px", borderRadius:4, background:"rgba(251,146,60,0.12)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.2)", fontWeight:700 }}>SMS</span>}
                  </div>
                </div>
              </div>
              <div style={{ minWidth:0 }}>
                <p style={{ fontSize:12, color:"#444", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.district}</p>
                <p style={{ fontSize:10, color:"#bbb", fontFamily:"'JetBrains Mono',monospace", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", marginTop:1 }}>{c.region}</p>
              </div>
              <p style={{ fontSize:12, color:c.responsable?"#555":"#ccc", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", fontStyle:c.responsable?"normal":"italic" }}>{c.responsable||"—"}</p>
              <span style={{ display:"inline-flex", alignItems:"center", gap:5, fontSize:11, padding:"3px 10px", borderRadius:6, fontWeight:600, background:NATURE_BG[c.nature_id]??NATURE_BG[1], color:NATURE_COLOR[c.nature_id]??NATURE_COLOR[1], border:`1px solid ${(NATURE_COLOR[c.nature_id]??"#34d399")}28`, whiteSpace:"nowrap" }}>
                {c.nature_label}
              </span>
              <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minWidth:28, height:28, borderRadius:8, background:"#f0f0f0", border:"1px solid #d4d4d4", boxShadow:"inset 0 1px 2px rgba(0,0,0,0.06)" }}>
                  <span style={{ fontSize:13, fontWeight:800, fontFamily:"'Syne',sans-serif", color:c.nb_entreprises>0?"#555":"#bbb", lineHeight:1 }}>{c.nb_entreprises}</span>
                </div>
                {c.nb_entreprises>0&&<span style={{ fontSize:10, color:"#333", fontWeight:500 }}>affectée{c.nb_entreprises>1?"s":""}</span>}
              </div>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"flex-end", gap:6 }}>
                <button type="button" className="CG-btn" onClick={()=>openVoir(c)} title="Voir"
                  style={{ color:"#38bdf8", background:"rgba(56,189,248,0.12)", border:"1px solid rgba(56,189,248,0.22)" }}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background="rgba(56,189,248,0.25)";(e.currentTarget as HTMLElement).style.boxShadow="0 3px 10px rgba(56,189,248,0.2)";}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background="rgba(56,189,248,0.12)";(e.currentTarget as HTMLElement).style.boxShadow="none";}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" strokeLinecap="round" strokeLinejoin="round"/><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button type="button" className="CG-btn" onClick={()=>openEdit(c)} title="Modifier"
                  style={{ color:"#fb923c", background:"rgba(251,146,60,0.12)", border:"1px solid rgba(251,146,60,0.22)" }}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background="rgba(251,146,60,0.25)";(e.currentTarget as HTMLElement).style.boxShadow="0 3px 10px rgba(251,146,60,0.2)";}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background="rgba(251,146,60,0.12)";(e.currentTarget as HTMLElement).style.boxShadow="none";}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z" strokeLinecap="round" strokeLinejoin="round"/><path d="M19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
                <button type="button" className="CG-btn" onClick={()=>setMDel(c)} title="Supprimer"
                  style={{ color:"#f87171", background:"rgba(248,113,113,0.10)", border:"1px solid rgba(248,113,113,0.22)" }}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background="rgba(248,113,113,0.22)";(e.currentTarget as HTMLElement).style.boxShadow="0 3px 10px rgba(248,113,113,0.2)";}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background="rgba(248,113,113,0.10)";(e.currentTarget as HTMLElement).style.boxShadow="none";}}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ── Pagination ── */}
        {pag.pages>1&&(
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:12, marginBottom:20 }}>
            <p style={{ fontSize:11, color:"#aaa", fontFamily:"'JetBrains Mono',monospace" }}>Page {page}/{pag.pages} · {pag.total} centres</p>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              <button type="button" onClick={()=>goTo(page-1)} disabled={page===1} style={{ padding:"7px 14px", borderRadius:10, fontSize:12, fontWeight:600, background:"#fff", color:page===1?"#ccc":"#555", border:"1px solid #e0e0e0", cursor:page===1?"not-allowed":"pointer" }}>← Préc.</button>
              {Array.from({length:Math.min(pag.pages,7)},(_,i)=>{
                const n=pag.pages<=7?i+1:page<=4?i+1:page>=pag.pages-3?pag.pages-6+i:page-3+i;
                return <button key={n} type="button" onClick={()=>goTo(n)} style={{ width:34, height:34, borderRadius:10, fontSize:12, fontWeight:700, background:n===page?"linear-gradient(135deg,#ea580c,#fb923c)":"#fff", color:n===page?"#fff":"#666", border:n===page?"none":"1px solid #e0e0e0", cursor:"pointer", boxShadow:n===page?"0 3px 10px rgba(251,146,60,0.35)":"none" }}>{n}</button>;
              })}
              <button type="button" onClick={()=>goTo(page+1)} disabled={page===pag.pages} style={{ padding:"7px 14px", borderRadius:10, fontSize:12, fontWeight:600, background:"#fff", color:page===pag.pages?"#4B5563":"#555", border:"1px solid #e0e0e0", cursor:page===pag.pages?"not-allowed":"pointer" }}>Suiv. →</button>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════
            MODALE VOIR
        ══════════════════════════════════════════════════════ */}
        {mVoir&&(
          <Modal onClose={()=>setMVoir(null)} w={600}>
            <div style={{ ...BOX, display:"flex", flexDirection:"column", maxHeight:"90vh" }}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 24px", background:"#1F6F8B", borderBottom:"1px solid rgba(251,146,60,0.09)", flexShrink:0 }}>
                <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                  <div style={{ width:44, height:44, borderRadius:12, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:900, color:"#fff", flexShrink:0, background:gOf(mVoir.id) }}>{(mVoir.nom||"?")[0].toUpperCase()}</div>
                  <div>
                    <p style={{ fontSize:14, fontWeight:700, color:"#fff" }}>{mVoir.nom}</p>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:3 }}>
                      <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:"#fb923c" }}>#{mVoir.id}</span>
                      <span style={{ fontSize:10, padding:"2px 8px", borderRadius:6, background:NATURE_BG[mVoir.nature_id], color:NATURE_COLOR[mVoir.nature_id], border:`1px solid ${NATURE_COLOR[mVoir.nature_id]}28`, fontWeight:700 }}>{mVoir.nature_label}</span>
                      {mVoir.has_gps&&<span style={{ fontSize:10, padding:"2px 8px", borderRadius:6, background:"rgba(52,211,153,0.12)", color:"#34d399", border:"1px solid rgba(52,211,153,0.2)", fontWeight:700 }}>📍 GPS</span>}
                    </div>
                  </div>
                </div>
                <button type="button" onClick={()=>setMVoir(null)} style={{ width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(255,255,255,0.05)", border:"none", color:"rgba(255,255,255,0.4)", cursor:"pointer", fontSize:18 }}>×</button>
              </div>
              <div style={{ overflowY:"auto", flex:1, padding:"22px 24px", display:"flex", flexDirection:"column", gap:20 }}>
                {(()=>{
                  const clv=(x:string)=>(!x||x==="0"||x==="0.000000"||x==="0.00")?"":x;
                  const fmt=(la:string,lo:string)=>{const a=clv(la),b=clv(lo);return(a&&b)?`${parseFloat(a).toFixed(6)}, ${parseFloat(b).toFixed(6)}`:null;};
                  const levels=[
                    {l:"Région",  v:mVoir.region,  c:"#fb923c",req:true, coords:fmt(mVoir.region_lat,  mVoir.region_lon)  },
                    {l:"District",v:mVoir.district,c:"#fbbf24",req:true, coords:fmt(mVoir.district_lat,mVoir.district_lon)},
                    {l:"Ville",   v:mVoir.ville,   c:"#38bdf8",req:false,coords:fmt(mVoir.ville_lat,   mVoir.ville_lon)   },
                    {l:"Commune", v:mVoir.commune, c:"#34d399",req:false,coords:fmt(mVoir.commune_lat, mVoir.commune_lon) },
                    {l:"Quartier",v:mVoir.quartier,c:"#e879f9",req:false,coords:fmt(mVoir.quartier_lat,mVoir.quartier_lon)},
                  ];
                  return(
                    <div style={{ padding:"16px 18px", borderRadius:14, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)" }}>
                      <p style={{ fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.35)", marginBottom:14 }}>🗺️ Hiérarchie Géographique</p>
                      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                        {levels.map((f,fi)=>{
                          const hasVal=!!f.v;
                          if(!f.req&&!hasVal&&!f.coords)return(
                            <div key={f.l} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"8px 12px", borderRadius:9, background:"rgba(255,255,255,0.018)", border:"1px dashed rgba(255,255,255,0.07)", opacity:.55 }}>
                              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                                <span style={{ fontSize:8, padding:"1px 5px", borderRadius:3, background:`${f.c}18`, color:f.c, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.1em" }}>{f.l}</span>
                                <p style={{ fontSize:11, color:"rgba(255,255,255,0.25)", fontStyle:"italic" }}>Non renseigné</p>
                              </div>
                              <p style={{ fontSize:9, fontFamily:"'JetBrains Mono',monospace", color:"rgba(255,255,255,0.15)" }}>—, —</p>
                            </div>
                          );
                          return(
                            <div key={f.l}>
                              {fi>0&&<div style={{ height:1, background:"rgba(255,255,255,0.04)", margin:"2px 0" }}/>}
                              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"10px 14px", borderRadius:10, background:`${f.c}${hasVal?"0b":"06"}`, border:`1px solid ${f.c}${hasVal?"25":"12"}` }}>
                                <div>
                                  <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:3 }}>
                                    <p style={{ fontSize:10, color:f.c, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.08em" }}>{f.l}</p>
                                    {f.req&&<span style={{ fontSize:9, color:"#f87171", fontWeight:700 }}>*</span>}
                                  </div>
                                  <p style={{ fontSize:13, color:hasVal?"#fff":"rgba(255,255,255,0.25)", fontWeight:hasVal?600:400, fontStyle:hasVal?"normal":"italic" }}>{f.v||"Non renseigné"}</p>
                                </div>
                                <div style={{ textAlign:"right" }}>
                                  <p style={{ fontSize:9, color:"rgba(255,255,255,0.25)", fontFamily:"'JetBrains Mono',monospace", marginBottom:3 }}>GPS</p>
                                  {f.coords?(<div style={{ display:"flex", alignItems:"center", gap:4, justifyContent:"flex-end" }}><span style={{ fontSize:9 }}>📍</span><p style={{ fontSize:10, fontFamily:"'JetBrains Mono',monospace", color:`${f.c}dd` }}>{f.coords}</p></div>):(<p style={{ fontSize:10, fontFamily:"'JetBrains Mono',monospace", color:"rgba(255,255,255,0.18)" }}>—, —</p>)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
                <div style={{ padding:"16px 18px", borderRadius:14, background:"rgba(251,146,60,0.04)", border:"1px solid rgba(251,146,60,0.18)" }}>
                  <p style={{ fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.35)", marginBottom:14 }}>🏥 Identification du Centre</p>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                    <div>
                      <p style={{ fontSize:10, color:"rgba(255,255,255,0.3)", fontFamily:"'JetBrains Mono',monospace", marginBottom:4 }}>Nom du Centre</p>
                      <p style={{ fontSize:15, color:"#fff", fontWeight:700 }}>{mVoir.nom}</p>
                      <span style={{ fontSize:10, padding:"2px 8px", borderRadius:6, background:NATURE_BG[mVoir.nature_id], color:NATURE_COLOR[mVoir.nature_id], border:`1px solid ${NATURE_COLOR[mVoir.nature_id]}28`, fontWeight:700, display:"inline-block", marginTop:6 }}>{mVoir.nature_label}</span>
                    </div>
                    <div style={{ textAlign:"right" }}>
                      <p style={{ fontSize:9, color:"rgba(255,255,255,0.25)", fontFamily:"'JetBrains Mono',monospace", marginBottom:4 }}>GPS Centre</p>
                      {mVoir.has_gps?(<div style={{ display:"flex", alignItems:"center", gap:5, justifyContent:"flex-end" }}><span style={{ fontSize:10 }}>📍</span><span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:"#34d399" }}>{parseFloat(mVoir.lat).toFixed(6)}, {parseFloat(mVoir.lon).toFixed(6)}</span></div>):(<p style={{ fontSize:10, fontFamily:"'JetBrains Mono',monospace", color:"rgba(255,255,255,0.18)" }}>—, —</p>)}
                    </div>
                  </div>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12 }}>
                  {[{l:"Responsable",v:mVoir.responsable,c:"#38bdf8",i:"👤"},{l:"Contact",v:mVoir.contact,c:"#e879f9",i:"📞"}].map(f=>(
                    <div key={f.l} style={{ padding:"12px 16px", borderRadius:12, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.06)" }}>
                      <p style={{ fontSize:10, color:"rgba(255,255,255,0.3)", textTransform:"uppercase", letterSpacing:"0.08em", fontWeight:700, marginBottom:6 }}>{f.i} {f.l}</p>
                      <p style={{ fontSize:12, color:f.v?"#fff":"rgba(255,255,255,0.2)", fontStyle:f.v?"normal":"italic" }}>{f.v||"Non renseigné"}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
                    <p style={{ fontSize:10, letterSpacing:"0.1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.35)" }}>Entreprises affectées</p>
                    <span style={{ fontSize:11, padding:"2px 10px", borderRadius:50, background:"rgba(251,146,60,0.12)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.25)", fontWeight:700 }}>{mVoir.nb_entreprises}</span>
                  </div>
                  {mVoir.entreprises.length===0?(
                    <div style={{ padding:"24px", borderRadius:12, border:"1px dashed rgba(255,255,255,0.08)", textAlign:"center" }}>
                      <p style={{ fontSize:12, color:"rgba(255,255,255,0.2)", fontStyle:"italic" }}>Aucune entreprise affectée</p>
                    </div>
                  ):(
                    <div style={{ display:"flex", flexDirection:"column", gap:8, maxHeight:200, overflowY:"auto" }}>
                      {mVoir.entreprises.map(e=>(
                        <div key={e.affectation_id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.025)", border:"1px solid rgba(255,255,255,0.06)" }}>
                          <div style={{ width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:900, color:"#fff", flexShrink:0, background:gOf(e.id_entreprise) }}>{(e.nom_entreprise||"?")[0].toUpperCase()}</div>
                          <div style={{ flex:1, minWidth:0 }}>
                            <p style={{ fontSize:12, fontWeight:600, color:"#fff", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{e.nom_entreprise}</p>
                            <p style={{ fontSize:10, color:"rgba(255,255,255,0.3)", fontFamily:"'JetBrains Mono',monospace" }}>{e.login}</p>
                          </div>
                          {e.date_affectation&&<span style={{ fontSize:10, color:"rgba(255,255,255,0.25)", flexShrink:0 }}>{fd(e.date_affectation)}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ padding:"14px 24px", display:"flex", justifyContent:"flex-end", gap:10, borderTop:"1px solid rgba(255,255,255,0.05)", background:"rgba(0,0,0,0.15)", flexShrink:0 }}>
                <button type="button" onClick={()=>{setMVoir(null);openEdit(mVoir as unknown as Centre);}} style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 20px", borderRadius:50, fontSize:12, fontWeight:700, background:"rgba(251,146,60,0.1)", color:"#fb923c", border:"1px solid rgba(251,146,60,0.25)", cursor:"pointer" }}>✏️ Modifier</button>
                <button type="button" onClick={()=>setMVoir(null)} style={{ padding:"9px 20px", borderRadius:50, fontSize:12, fontWeight:600, background:"rgba(255,255,255,0.05)", color:"rgba(255,255,255,0.55)", border:"1px solid rgba(255,255,255,0.08)", cursor:"pointer" }}>Fermer</button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══════════════════════════════════════════════════════
            MODALE ÉDITION
        ══════════════════════════════════════════════════════ */}
        {mEdit&&(
          <Modal onClose={()=>setMEdit(null)} w={600}>
            <div style={{ ...BOX, display:"flex", flexDirection:"column", maxHeight:"93vh" }}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 24px", background:"#1F6F8B", borderBottom:"1px solid rgba(251,146,60,0.09)", flexShrink:0 }}>
                <div style={{ display:"flex", alignItems:"center", gap:14 }}>
                  <div style={{ width:44, height:44, borderRadius:12, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:900, color:"#fff", background:gOf(mEdit.id) }}>{(mEdit.nom||"?")[0].toUpperCase()}</div>
                  <div>
                    <p style={{ fontSize:14, fontWeight:700, color:"#fff" }}>Modifier le Centre</p>
                    <span style={{ fontFamily:"'JetBrains Mono',monospace", fontSize:10, color:"#fb923c" }}>ID #{mEdit.id} · {mEdit.district}</span>
                  </div>
                </div>
                <button type="button" onClick={()=>setMEdit(null)} style={{ width:32, height:32, borderRadius:8, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(255,255,255,0.05)", border:"none", color:"rgba(255,255,255,0.4)", cursor:"pointer", fontSize:18 }}>×</button>
              </div>
              <div style={{ overflowY:"auto", flex:1, padding:"20px 24px", display:"flex", flexDirection:"column", gap:18 }}>
                <div style={{ padding:"16px", borderRadius:14, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.07)" }}>
                  <p style={{ fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.35)", marginBottom:16 }}>🗺️ Hiérarchie Géographique</p>
                  <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
                    {(()=>{ const lv=GEO_LEVELS[0]; return (<div><label style={{ display:"block", fontSize:10, letterSpacing:".08em", textTransform:"uppercase", fontWeight:700, color:lv.color, marginBottom:6 }}>{lv.label} <span style={{ color:"#f87171" }}>*</span></label><GeoDropdown list={gRegion.list} sel={gRegion.sel} loading={gRegion.loading} open={gRegion.open} accent={lv.color} placeholder="Sélectionner une région" onToggle={()=>setGRegion(p=>({...p,open:!p.open}))} onPick={pickRegion} onClose={()=>setGRegion(p=>({...p,open:false}))}/><GpsRow lat={gRegion.lat} lon={gRegion.lon} accent={lv.color} gpsing={gRegion.gpsing} onChange={(la,lo)=>setGRegion(p=>({...p,lat:la,lon:lo}))} onGps={()=>gGps(setGRegion)}/></div>);})()}
                    <div style={{ height:1, background:"rgba(255,255,255,0.05)", margin:"0 -4px" }}/>
                    {(()=>{ const lv=GEO_LEVELS[1]; return (<div><label style={{ display:"block", fontSize:10, letterSpacing:".08em", textTransform:"uppercase", fontWeight:700, color:lv.color, marginBottom:6 }}>{lv.label} <span style={{ color:"#f87171" }}>*</span></label><GeoDropdown list={gDistrict.list} sel={gDistrict.sel} loading={gDistrict.loading} open={gDistrict.open} accent={lv.color} placeholder={gRegion.sel?"Sélectionner un district":"— choisir une région d'abord —"} onToggle={()=>{ if(gRegion.sel) setGDistrict(p=>({...p,open:!p.open})); }} onPick={pickDistrict} onClose={()=>setGDistrict(p=>({...p,open:false}))}/>{ferr.id_district&&<p style={{ fontSize:10, color:"#f87171", marginTop:4 }}>⚠ {ferr.id_district}</p>}<GpsRow lat={gDistrict.lat} lon={gDistrict.lon} accent={lv.color} gpsing={gDistrict.gpsing} onChange={(la,lo)=>setGDistrict(p=>({...p,lat:la,lon:lo}))} onGps={()=>gGps(setGDistrict)}/></div>);})()}
                    <div style={{ height:1, background:"rgba(255,255,255,0.05)", margin:"0 -4px" }}/>
                    {(()=>{ const lv=GEO_LEVELS[2]; return (<div><div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><label style={{ fontSize:10, letterSpacing:".08em", textTransform:"uppercase", fontWeight:700, color:lv.color }}>{lv.label}</label><span style={{ fontSize:9, padding:"1px 6px", borderRadius:4, background:"rgba(255,255,255,0.06)", color:"rgba(255,255,255,0.3)", fontFamily:"'JetBrains Mono',monospace" }}>optionnel</span></div><GeoDropdown list={gVille.list} sel={gVille.sel} loading={gVille.loading} open={gVille.open} accent={lv.color} placeholder={gRegion.sel?`${(gVille.list??[]).length} ville${(gVille.list??[]).length!==1?"s":""} disponible${(gVille.list??[]).length!==1?"s":""}…`:"— choisir une région d'abord —"} onToggle={()=>{ if((gVille.list??[]).length>0) setGVille(p=>({...p,open:!p.open})); }} onPick={pickVille} onClose={()=>setGVille(p=>({...p,open:false}))}/><GpsRow lat={gVille.lat} lon={gVille.lon} accent={lv.color} gpsing={gVille.gpsing} onChange={(la,lo)=>setGVille(p=>({...p,lat:la,lon:lo}))} onGps={()=>gGps(setGVille)}/></div>);})()}
                    <div style={{ height:1, background:"rgba(255,255,255,0.05)", margin:"0 -4px" }}/>
                    {(()=>{ const lv=GEO_LEVELS[3]; return (<div><div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><label style={{ fontSize:10, letterSpacing:".08em", textTransform:"uppercase", fontWeight:700, color:lv.color }}>{lv.label}</label><span style={{ fontSize:9, padding:"1px 6px", borderRadius:4, background:"rgba(255,255,255,0.06)", color:"rgba(255,255,255,0.3)", fontFamily:"'JetBrains Mono',monospace" }}>optionnel</span></div><GeoDropdown list={gCommune.list} sel={gCommune.sel} loading={gCommune.loading} open={gCommune.open} accent={lv.color} placeholder={gVille.sel?`${(gCommune.list??[]).length} commune${(gCommune.list??[]).length!==1?"s":""} disponible${(gCommune.list??[]).length!==1?"s":""}…`:"— choisir une ville d'abord —"} onToggle={()=>{ if((gCommune.list??[]).length>0) setGCommune(p=>({...p,open:!p.open})); }} onPick={pickCommune} onClose={()=>setGCommune(p=>({...p,open:false}))}/><GpsRow lat={gCommune.lat} lon={gCommune.lon} accent={lv.color} gpsing={gCommune.gpsing} onChange={(la,lo)=>setGCommune(p=>({...p,lat:la,lon:lo}))} onGps={()=>gGps(setGCommune)}/></div>);})()}
                    <div style={{ height:1, background:"rgba(255,255,255,0.05)", margin:"0 -4px" }}/>
                    {(()=>{ const lv=GEO_LEVELS[4]; return (<div><div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:6 }}><label style={{ fontSize:10, letterSpacing:".08em", textTransform:"uppercase", fontWeight:700, color:lv.color }}>{lv.label}</label><span style={{ fontSize:9, padding:"1px 6px", borderRadius:4, background:"rgba(255,255,255,0.06)", color:"rgba(255,255,255,0.3)", fontFamily:"'JetBrains Mono',monospace" }}>optionnel</span></div><GeoDropdown list={gQuartier.list} sel={gQuartier.sel} loading={gQuartier.loading} open={gQuartier.open} accent={lv.color} placeholder={gCommune.sel?`${(gQuartier.list??[]).length} quartier${(gQuartier.list??[]).length!==1?"s":""} disponible${(gQuartier.list??[]).length!==1?"s":""}…`:"— choisir une commune d'abord —"} onToggle={()=>{ if((gQuartier.list??[]).length>0) setGQuartier(p=>({...p,open:!p.open})); }} onPick={pickQuartier} onClose={()=>setGQuartier(p=>({...p,open:false}))}/><GpsRow lat={gQuartier.lat} lon={gQuartier.lon} accent={lv.color} gpsing={gQuartier.gpsing} onChange={(la,lo)=>setGQuartier(p=>({...p,lat:la,lon:lo}))} onGps={()=>gGps(setGQuartier)}/></div>);})()}
                  </div>
                </div>
                <div style={{ padding:"16px", borderRadius:14, background:"rgba(251,146,60,0.03)", border:"1px solid rgba(251,146,60,0.15)" }}>
                  <p style={{ fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.35)", marginBottom:14 }}>🏥 Identification du Centre</p>
                  <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                    <div>
                      <label style={{ display:"block", fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.38)", marginBottom:8 }}>Nom du centre <span style={{ color:"#f87171" }}>*</span></label>
                      <input value={form.nom} placeholder="Ex : CSU ADJAMÉ NORD" onChange={e=>setForm(p=>({...p,nom:e.target.value}))} style={InpStyle(!!ferr.nom,"rgba(251,146,60,0.3)")} className="cg-inp" onFocus={e=>{e.target.style.borderColor="rgba(251,146,60,0.65)";e.target.style.background="rgba(255,255,255,0.06)";}} onBlur={e=>{e.target.style.borderColor=ferr.nom?"rgba(248,113,113,0.5)":"rgba(251,146,60,0.3)";e.target.style.background="rgba(255,255,255,0.04)";}}/>
                      {ferr.nom&&<p style={{ fontSize:10, color:"#f87171", marginTop:4 }}>⚠ {ferr.nom}</p>}
                    </div>
                    <div>
                      <label style={{ display:"block", fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.38)", marginBottom:4 }}>📍 Coordonnées GPS <span style={{ color:"rgba(255,255,255,0.22)", textTransform:"none", letterSpacing:"normal", fontWeight:400, fontSize:10, marginLeft:8 }}>optionnel</span></label>
                      <GpsRow lat={form.lat} lon={form.lon} accent="#fb923c" gpsing={centreGps} onChange={(la,lo)=>setForm(p=>({...p,lat:la,lon:lo}))} onGps={gpsForCentre}/>
                    </div>
                  </div>
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
                  {([{k:"responsable" as const,l:"👤 Responsable",ph:"Nom du responsable"},{k:"contact" as const,l:"📞 Contact",ph:"Téléphone ou email"}]).map(f=>(
                    <div key={f.k}>
                      <label style={{ display:"block", fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.38)", marginBottom:8 }}>{f.l}</label>
                      <input value={form[f.k]} placeholder={f.ph} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))} style={InpStyle()} className="cg-inp" onFocus={e=>{e.target.style.borderColor="rgba(251,146,60,0.5)";e.target.style.background="rgba(255,255,255,0.06)";}} onBlur={e=>{e.target.style.borderColor="rgba(255,255,255,0.08)";e.target.style.background="rgba(255,255,255,0.04)";}}/>
                    </div>
                  ))}
                </div>
                <div>
                  <label style={{ display:"block", fontSize:10, letterSpacing:".1em", textTransform:"uppercase", fontWeight:700, color:"rgba(255,255,255,0.38)", marginBottom:10 }}>Nature du centre</label>
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
                    {NATURE_OPTS.map(n=>{const sel=form.nature_id===n.v;const nc=NATURE_COLOR[n.v];return(<div key={n.v} onClick={()=>setForm(p=>({...p,nature_id:n.v}))} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:6, padding:"11px 6px", borderRadius:12, cursor:"pointer", background:sel?NATURE_BG[n.v]:"rgba(255,255,255,0.025)", border:`1px solid ${sel?`${nc}42`:"rgba(255,255,255,0.07)"}`, transition:"all .15s", transform:sel?"translateY(-1px)":"none" }}><span style={{ fontSize:16 }}>{n.e}</span><span style={{ fontSize:10, fontWeight:sel?700:400, color:sel?nc:"rgba(255,255,255,0.4)" }}>{n.l}</span></div>);})}
                  </div>
                </div>
                <div onClick={()=>setForm(p=>({...p,reabonnement_sms:!p.reabonnement_sms}))} style={{ display:"flex", alignItems:"center", gap:12, padding:"12px 16px", borderRadius:12, cursor:"pointer", transition:"all .15s", background:form.reabonnement_sms?"rgba(52,211,153,0.06)":"rgba(255,255,255,0.02)", border:`1px solid ${form.reabonnement_sms?"rgba(52,211,153,0.25)":"rgba(255,255,255,0.07)"}` }}>
                  <div style={{ width:18, height:18, borderRadius:6, flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center", background:form.reabonnement_sms?"#34d399":"rgba(255,255,255,0.05)", border:form.reabonnement_sms?"none":"1px solid rgba(255,255,255,0.18)", transition:"all .15s" }}>
                    {form.reabonnement_sms&&<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0a1628" strokeWidth="3.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                  </div>
                  <div>
                    <p style={{ fontSize:12, color:form.reabonnement_sms?"#34d399":"rgba(255,255,255,0.55)", fontWeight:form.reabonnement_sms?600:400, userSelect:"none" }}>Réabonnement SMS activé</p>
                    <p style={{ fontSize:10, color:"rgba(255,255,255,0.22)", marginTop:2, fontFamily:"'JetBrains Mono',monospace" }}>REABONNEMENT_SMS = <span style={{ color:form.reabonnement_sms?"#34d399":"#f87171", fontWeight:700 }}>{form.reabonnement_sms?"1":"0"}</span></p>
                  </div>
                </div>
              </div>
              <div style={{ padding:"14px 24px", display:"flex", justifyContent:"flex-end", gap:10, borderTop:"1px solid rgba(255,255,255,0.05)", background:"rgba(0,0,0,0.15)", flexShrink:0 }}>
                <button type="button" onClick={()=>setMEdit(null)} style={{ padding:"10px 20px", borderRadius:50, fontSize:12, fontWeight:600, background:"rgba(255,255,255,0.05)", color:"rgba(255,255,255,0.55)", border:"1px solid rgba(255,255,255,0.08)", cursor:"pointer" }}>Annuler</button>
                <button type="button" onClick={saveEdit} disabled={saving} style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 24px", borderRadius:50, fontSize:12, fontWeight:700, background:"linear-gradient(135deg,#ea580c,#fb923c)", color:"#fff", border:"none", cursor:saving?"not-allowed":"pointer", opacity:saving?.7:1, boxShadow:"0 4px 14px rgba(251,146,60,0.28)" }}>
                  {saving&&<Spin s={12}/>}Enregistrer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══════════════════════════════════════════════════════
            ✅ MODALE SUPPRESSION — désaffectation automatique en cascade
        ══════════════════════════════════════════════════════ */}
        {mDel&&(
          <Modal onClose={()=>setMDel(null)} w={420}>
            <div style={BOX}>
              <div style={{ padding:"16px 24px", background:"#1F6F8B", borderBottom:"1px solid rgba(248,113,113,0.09)" }}>
                <p style={{ fontSize:14, fontWeight:700, color:"#fff" }}>Confirmer la suppression</p>
              </div>
              <div style={{ padding:"32px 24px", textAlign:"center" }}>
                <div style={{ width:60, height:60, borderRadius:16, display:"flex", alignItems:"center", justifyContent:"center", fontSize:26, margin:"0 auto 16px", background:"rgba(248,113,113,0.1)", border:"1px solid rgba(248,113,113,0.2)" }}>🗑️</div>
                <p style={{ fontSize:13, fontWeight:600, color:"#fff", marginBottom:8 }}>Supprimer ce centre ?</p>
                <div style={{ display:"inline-block", padding:"6px 18px", borderRadius:10, fontWeight:700, fontSize:13, color:"#f87171", background:"rgba(248,113,113,0.1)", border:"1px solid rgba(248,113,113,0.2)", marginBottom:16 }}>{mDel.nom}</div>

                {/* ✅ FIX : avertissement informatif si des entreprises sont affectées */}
                {mDel.nb_entreprises > 0 ? (
                  <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:10, background:"rgba(251,191,36,0.07)", border:"1px solid rgba(251,191,36,0.28)", textAlign:"left" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" style={{ flexShrink:0 }}>
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinejoin="round"/>
                      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                    <p style={{ fontSize:11, color:"#fbbf24", lineHeight:1.5 }}>
                      <strong>{mDel.nb_entreprises} entreprise{mDel.nb_entreprises > 1 ? "s affectées" : " affectée"}</strong> — les affectations seront automatiquement supprimées avant la suppression du centre.
                    </p>
                  </div>
                ) : (
                  <p style={{ fontSize:11, color:"rgba(255,255,255,0.3)", padding:"10px 16px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)" }}>
                    Aucune entreprise affectée à ce centre.
                  </p>
                )}
              </div>
              <div style={{ padding:"14px 24px", display:"flex", gap:10, borderTop:"1px solid rgba(255,255,255,0.05)" }}>
                <button type="button" onClick={()=>setMDel(null)} style={{ flex:1, padding:"10px", borderRadius:50, fontSize:12, fontWeight:600, background:"rgba(255,255,255,0.05)", color:"rgba(255,255,255,0.55)", border:"1px solid rgba(255,255,255,0.08)", cursor:"pointer" }}>Annuler</button>
                <button type="button" onClick={doDelete} disabled={deling}
                  style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"10px", borderRadius:50, fontSize:12, fontWeight:700, background:"linear-gradient(135deg,#dc2626,#f87171)", color:"#fff", border:"none", cursor:deling?"not-allowed":"pointer", opacity:deling?.7:1 }}>
                  {deling
                    ? <><Spin s={12}/>{mDel.nb_entreprises > 0 ? "Désaffectation…" : "Suppression…"}</>
                    : "Supprimer"
                  }
                </button>
              </div>
            </div>
          </Modal>
        )}

      </div>
    </>
  );
}