// src/pages/Entreprises.tsx
// VERSION SANS JWT — API : /entreprises/entreprises.php
// Améliorations : modale édition élargie, modale affectation refaite, animations pro

import { useState, useEffect, useCallback, useRef } from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

const EP = "entreprises/entreprises.php";
// ✅ AJOUT : endpoint désaffectation pour suppression en cascade
//const EP_AFF = "/affectations/affectations.php";

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

interface Entreprise {
  id: number; nom_ese: string; login: string;
  role: "1"|"2"|"3"; statut: number;
  DATECREATION: string; DATEACTIVATION?: string;
  nb_centres_affectes?: number; color: string;
}
interface CentreAffecte {
  affectation_id: number; id_centre: number;
  nom_centre: string; district: string; region: string; RESPONSABLE: string;
}
interface EntrepriseDetail extends Omit<Entreprise,"color"> {
  centres_affectes: CentreAffecte[]; nb_centres: number; color?: string;
}
interface Centre { id: number; label: string; district: string; region: string; deja_affecte?: boolean; }
interface Pagination { total: number; limit: number; offset: number; pages: number; }

const PER = 10;
const RL: Record<string,string> = { "1":"Admin général","2":"Admin central","3":"Consultation" };
const RC: Record<string,string> = { "1":"#e879f9","2":"#38bdf8","3":"#34d399" };
const RB: Record<string,string> = { "1":"rgba(232,121,249,0.12)","2":"rgba(56,189,248,0.12)","3":"rgba(52,211,153,0.12)" };
const GR = [
  "linear-gradient(135deg,#6366f1,#8b5cf6)","linear-gradient(135deg,#ec4899,#f43f5e)",
  "linear-gradient(135deg,#06b6d4,#3b82f6)","linear-gradient(135deg,#10b981,#059669)",
  "linear-gradient(135deg,#f59e0b,#ef4444)","linear-gradient(135deg,#8b5cf6,#06b6d4)",
  "linear-gradient(135deg,#f97316,#eab308)","linear-gradient(135deg,#14b8a6,#6366f1)",
];
const AC = ["#a78bfa","#60a5fa","#34d399","#f472b6","#fb923c","#facc15","#818cf8","#2dd4bf"];
const gOf = (id:number) => GR[id % GR.length];
const aOf = (id:number) => AC[id % AC.length];

const fd = (r?:string|null) => { if(!r||r.startsWith("0000"))return null; const d=new Date(r); return isNaN(d.getTime())?null:d.toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"}); };
const ft = (r?:string|null) => { if(!r||r.startsWith("0000"))return null; const d=new Date(r); return isNaN(d.getTime())?null:d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}); };
const ff = (r?:string|null) => { if(!r||r.startsWith("0000"))return null; const d=new Date(r); return isNaN(d.getTime())?null:d.toLocaleString("fr-FR",{day:"2-digit",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}); };

const Spin = ({c="#fff",s=14}:{c?:string;s?:number}) => (
  <div style={{width:s,height:s,borderRadius:"50%",border:`2px solid ${c}25`,borderTopColor:c,animation:"e-spin 0.7s linear infinite",flexShrink:0}}/>
);

function AN({v}:{v:number}) {
  const [n,sn]=useState(0); const p=useRef(0);
  useEffect(()=>{ const a=p.current,b=v; if(a===b)return; const t0=performance.now(); const tick=(now:number)=>{ const pct=Math.min((now-t0)/700,1),e=1-Math.pow(1-pct,3); sn(Math.round(a+(b-a)*e)); if(pct<1)requestAnimationFrame(tick); else p.current=b; }; requestAnimationFrame(tick); },[v]);
  return <>{n}</>;
}

function Toast({msg,type,onClose}:{msg:string;type:"ok"|"err";onClose:()=>void}) {
  useEffect(()=>{const t=setTimeout(onClose,3800);return()=>clearTimeout(t);},[onClose]);
  const ok=type==="ok";
  return (
    <div style={{position:"fixed",bottom:24,right:24,zIndex:300,display:"flex",alignItems:"center",gap:12,padding:"14px 20px",borderRadius:16,fontSize:13,fontWeight:600,background:ok?"rgba(5,18,12,0.97)":"rgba(18,5,5,0.97)",border:`1px solid ${ok?"rgba(52,211,153,0.35)":"rgba(248,113,113,0.35)"}`,color:ok?"#34d399":"#f87171",backdropFilter:"blur(20px)",boxShadow:`0 8px 32px ${ok?"rgba(52,211,153,0.12)":"rgba(248,113,113,0.12)"}`,animation:"e-toast 0.3s ease"}}>
      <div style={{width:22,height:22,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,flexShrink:0,background:ok?"rgba(52,211,153,0.15)":"rgba(248,113,113,0.15)"}}>{ok?"✓":"✕"}</div>
      {msg}
      <button type="button" onClick={onClose} style={{opacity:.3,cursor:"pointer",marginLeft:6,fontSize:18,lineHeight:1,background:"none",border:"none",color:"inherit"}}>×</button>
    </div>
  );
}

// ── Overlay modal propre (sans jeux de lumière)
function Modal({children,onClose,w=480}:{children:React.ReactNode;onClose:()=>void;w?:number}) {
  return (
    <div style={{position:"fixed",inset:0,zIndex:100,display:"flex",alignItems:"center",justifyContent:"center",padding:16,background:"rgba(255,255,255,0.07)",backdropFilter:"blur(6px)",animation:"e-fade 0.18s ease"}}
      onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
      <div style={{width:"100%",maxWidth:w,animation:"e-modal 0.22s cubic-bezier(0.16,1,0.3,1)"}}>
        {children}
      </div>
    </div>
  );
}

const BOX = {background:"rgba(8,16,38,0.99)",border:"none",borderRadius:20,overflow:"hidden",boxShadow:"0 24px 64px rgba(0,0,0,0.7)"} as const;

const InpStyle = (err?:boolean) => ({
  width:"100%", padding:"10px 16px", borderRadius:12, fontSize:13,
  background:"rgba(255,255,255,0.04)", border:`1px solid ${err?"rgba(248,113,113,0.5)":"rgba(255,255,255,0.08)"}`,
  color:"#fff", outline:"none", fontFamily:"'DM Sans',sans-serif",
  transition:"border-color 0.2s,background 0.2s", boxSizing:"border-box" as const,
});
const SelStyle = {
  width:"100%", padding:"10px 16px", borderRadius:12, fontSize:13,
  background:"rgba(8,16,40,0.9)", border:"1px solid rgba(255,255,255,0.08)",
  color:"#fff", outline:"none", cursor:"pointer", fontFamily:"'DM Sans',sans-serif",
};

// ════════════════════════════════════════════════════════════════════════════
export default function Entreprises() {

  const [rows,      setRows]      = useState<Entreprise[]>([]);
  const [pag,       setPag]       = useState<Pagination>({total:0,limit:PER,offset:0,pages:1});
  const [loading,   setLoading]   = useState(true);
  const [page,      setPage]      = useState(1);
  const [search,    setSearch]    = useState("");
  const [sfocus,    setSfocus]    = useState(false);
  const [hrow,      setHrow]      = useState<number|null>(null);
  const [toast,     setToast]     = useState<{msg:string;type:"ok"|"err"}|null>(null);
  const T = useCallback((msg:string,type:"ok"|"err"="ok")=>setToast({msg,type}),[]);

  const [mVoir,   setMVoir]   = useState<EntrepriseDetail|null>(null);
  const [mVoirL,  setMVoirL]  = useState(false);
  const [mEdit,   setMEdit]   = useState<Entreprise|null>(null);
  const [mDel,    setMDel]    = useState<Entreprise|null>(null);
  const [mAff,        setMAff]        = useState<Entreprise|null>(null);
  const [mNew,        setMNew]        = useState(false);
  const [mConfirmNew, setMConfirmNew] = useState(false);
  const [mConfirmAff, setMConfirmAff] = useState(false);

  const IE = {nom_ese:"",login:"",role:"3" as "1"|"2"|"3",statut:1,password:""};
  const IN = {nom_ese:"",login:"",password:"",confirmPassword:"",role:"3" as "1"|"2"|"3",statut:"1"};

  const [ef, setEf] = useState(IE);
  const [ee, setEe] = useState<Record<string,string>>({});
  const [nf, setNf] = useState(IN);
  const [ne, setNe] = useState<Record<string,string>>({});
  const [sp1,setSp1]=useState(false); const [sp2,setSp2]=useState(false);
  const [sav,setSav]=useState(false); const [del,setDel]=useState(false); const [aff,setAff]=useState(false);

  const [affEnt,    setAffEnt]    = useState<{id:number;nom_ese:string}|null>(null);
  const [affOp,     setAffOp]     = useState("Agent de saisie");
  const [centresAll,setCentresAll]= useState<Centre[]>([]);
  const [centresQ,  setCentresQ]  = useState("");
  const [selCtrs,   setSelCtrs]   = useState<number[]>([]);
  const [affErr,    setAffErr]    = useState<Record<string,string>>({});
  const [cLoad,     setCLoad]     = useState(false);

  // Stats globales
  const [totalAll,       setTotalAll]       = useState(0);
  const [totalActives,   setTotalActives]   = useState(0);
  const [totalInactives, setTotalInactives] = useState(0);

  const fetchRows = useCallback(async(p=1,q="")=>{
    setLoading(true);
    try {
      const ps=new URLSearchParams({limit:String(PER),offset:String((p-1)*PER),...(q.trim()?{search:q.trim()}:{})});
      const d=await apiFetch<{entreprises:Omit<Entreprise,"color">[];pagination:Pagination}>(`${EP}?${ps}`);
      setRows(d.entreprises.map(e=>({...e,color:aOf(e.id)})));
      setPag(d.pagination);
    } catch(err:any){T(err.message??"Erreur","err");}
    finally{setLoading(false);}
  },[T]);

  useEffect(()=>{fetchRows(page,search);},[page]);
  useEffect(()=>{const t=setTimeout(()=>{setPage(1);fetchRows(1,search);},400);return()=>clearTimeout(t);},[search]);

  // Chargement stats globales au montage
  useEffect(()=>{
    apiFetch<{entreprises:Omit<Entreprise,"color">[];pagination:Pagination}>(`${EP}?limit=9999&offset=0`)
      .then(d=>{
        setTotalAll(d.pagination.total);
        setTotalActives(d.entreprises.filter(e=>e.statut===1).length);
        setTotalInactives(d.entreprises.filter(e=>e.statut!==1).length);
      }).catch(()=>{});
  },[]);

  const openVoir=async(e:Entreprise)=>{
    setMVoirL(true);setMVoir(null);
    try{const d=await apiFetch<EntrepriseDetail>(`${EP}?id=${e.id}`);setMVoir({...d,color:aOf(d.id)});}
    catch(err:any){T(err.message,"err");}finally{setMVoirL(false);}
  };

  const openEdit=(e:Entreprise)=>{setEf({nom_ese:e.nom_ese,login:e.login,role:e.role,statut:e.statut,password:""});setEe({});setMEdit(e);};
  const saveEdit=async()=>{
    if(!mEdit)return;
    const err:Record<string,string>={};
    if(!ef.nom_ese.trim())err.nom_ese="Obligatoire";
    if(!ef.login.trim())err.login="Obligatoire";
    if(ef.password&&ef.password.length<6)err.password="Min. 6 caractères";
    setEe(err);if(Object.keys(err).length)return;
    const body:Record<string,unknown>={nom_ese:ef.nom_ese.trim(),login:ef.login.trim(),role:ef.role,statut:ef.statut};
    if(ef.password)body.password=ef.password;
    setSav(true);
    try{await apiFetch(`${EP}?id=${mEdit.id}`,{method:"PUT",body:JSON.stringify(body)});T("Entreprise mise à jour ✓");setMEdit(null);fetchRows(page,search);}
    catch(err:any){T(err.message,"err");}finally{setSav(false);}
  };

  const doDelete=async()=>{
    if(!mDel)return;setDel(true);
    try{await apiFetch(`${EP}?id=${mDel.id}`,{method:"DELETE"});T(`«${mDel.nom_ese}» supprimée ✓`);setMDel(null);const np=page>1&&rows.length===1?page-1:page;setPage(np);fetchRows(np,search);}
    catch(err:any){T(err.message,"err");}finally{setDel(false);}
  };

  const vNew=()=>{
    const err:Record<string,string>={};
    if(!nf.nom_ese.trim())err.nom_ese="Obligatoire";
    if(!nf.login.trim())err.login="Obligatoire";
    if(!nf.password)err.password="Obligatoire";
    else if(nf.password.length<6)err.password="Min. 6 caractères";
    if(nf.password!==nf.confirmPassword)err.confirmPassword="Différents";
    setNe(err);return Object.keys(err).length===0;
  };
  const requestSaveNew=()=>{ if(!vNew())return; setMConfirmNew(true); };
  const saveNew=async()=>{
    setMConfirmNew(false); setSav(true);
    try{await apiFetch(EP,{method:"POST",body:JSON.stringify({nom_ese:nf.nom_ese.trim(),login:nf.login.trim(),password:nf.password,role:nf.role,statut:parseInt(nf.statut,10)})});T("Entreprise créée ✓");setMNew(false);setNf(IN);setPage(1);fetchRows(1,search);}
    catch(err:any){T(err.message,"err");}finally{setSav(false);}
  };

  const openAff=async(e:Entreprise)=>{
    setMAff(e); setAffEnt(null); setSelCtrs([]); setAffErr({});
    setCentresQ(""); setAffOp("Agent de saisie"); setCentresAll([]);
    setCLoad(true);
    try {
      const [entData, centresData] = await Promise.all([
        apiFetch<EntrepriseDetail>(`${EP}?id=${e.id}`),
        apiFetch<{centres:Centre[]}>(`${EP}?action=centres_affectation&id_user=${e.id}`),
      ]);
      setAffEnt({ id: entData.id, nom_ese: entData.nom_ese });
      const tous = centresData.centres ?? [];
      setCentresAll(tous);
      setSelCtrs(tous.filter(c => c.deja_affecte).map(c => c.id));
    } catch(err:any){ T(err.message, "err"); }
    finally{ setCLoad(false); }
  };

  const requestDoAff=()=>{ setMConfirmAff(true); };
  const doAff=async()=>{
    setMConfirmAff(false); setAff(true);
    try {
      const r = await apiFetch<{affectes:number;reactives:number;desaffectes:number}>(
        `${EP}?action=sync_affectation`,
        { method:"POST", body: JSON.stringify({ id_user:mAff!.id, id_opperat_saisie:0, centres:selCtrs, statut:1 })}
      );
      const parts: string[] = [];
      if(r.affectes>0)    parts.push(`${r.affectes} affecté(s)`);
      if(r.reactives>0)   parts.push(`${r.reactives} réactivé(s)`);
      if(r.desaffectes>0) parts.push(`${r.desaffectes} désaffecté(s)`);
      T(parts.length > 0 ? parts.join(", ") + " ✓" : "Aucune modification");
      setMAff(null); fetchRows(page, search);
    } catch(err:any){ T(err.message,"err"); } finally{ setAff(false); }
  };

  const centresFilt = centresAll.filter(c=>
    c.label.toLowerCase().includes(centresQ.toLowerCase())||
    c.district.toLowerCase().includes(centresQ.toLowerCase())||
    c.region.toLowerCase().includes(centresQ.toLowerCase())
  );

  // Orange par défaut — couleur propre au hover (style CentreGestion)
  const DC = "#fb923c";
  const STATS=[
    {l:"Total Entreprises", s:"enregistrées",  v:totalAll,        c:"#38bdf8", i:"🏢"},
    {l:"Actives",           s:"en service",    v:totalActives,    c:"#34d399", i:"💎"},
    {l:"Inactives",         s:"à réactiver",   v:totalInactives,  c:"#f87171", i:"❌"},
    {l:"Total Actives",     s:"toutes pages",  v:totalActives,    c:"#e879f9", i:"🧩"},
  ];
  const goTo=(p:number)=>{if(p>=1&&p<=pag.pages)setPage(p);};

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        .E{font-family:'DM Sans',sans-serif;}
        @keyframes e-spin  {to{transform:rotate(360deg)}}
        @keyframes e-fade  {from{opacity:0}to{opacity:1}}
        @keyframes e-modal {from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes e-up    {from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        @keyframes e-toast {from{opacity:0;transform:translateY(10px) scale(0.97)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes e-sk    {0%,100%{opacity:.35}50%{opacity:.7}}
        @keyframes e-pulse {0%{opacity:.25;transform:scaleY(0.7)}100%{opacity:.9;transform:scaleY(1)}}
        @keyframes e-radar {0%{transform:scale(1);opacity:.18}70%{transform:scale(1.8);opacity:0}100%{transform:scale(1.8);opacity:0}}
        .E-row{transition:background .12s ease;cursor:pointer;}
        .E-row:hover{background:rgba(56,189,248,0.04)!important;}
        .E-btn{width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:all .18s cubic-bezier(.34,1.56,.64,1);background:none;border:none;}
        .E-btn:hover{transform:scale(1.14) translateY(-1px);}
        .E-sk{border-radius:8px;animation:e-sk 1.3s ease infinite;background:rgba(255,255,255,0.06);}
        .E-card{transition:all .2s ease;}.E-card:hover{transform:translateY(-2px);}
        .ent-card{transition:all .25s;cursor:pointer;}
        .E-srch::placeholder{color:rgba(255,255,255,0.35)!important;font-style:italic;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.09);border-radius:4px;}
        .E-inp:focus{background:rgba(255,255,255,0.07)!important;border-color:rgba(56,189,248,0.5)!important;}
        .E-inp-g:focus{background:rgba(255,255,255,0.07)!important;border-color:rgba(52,211,153,0.5)!important;}
        .E-inp-y:focus{background:rgba(255,255,255,0.07)!important;border-color:rgba(251,191,36,0.5)!important;}
        .E-chk-row{display:flex;align-items:flex-start;gap:12px;padding:10px 16px;cursor:pointer;transition:background .1s;}
        .E-chk-row:hover{background:rgba(255,255,255,0.03);}
        .E-chk-row.sel{background:rgba(251,191,36,0.06);}
      `}</style>

      <div className="E" style={{animation:"e-up .35s ease both", background:"#ffffff", border:"1px solid #e5e7eb", padding:"28px 24px", borderRadius:8}}>

        {toast&&<Toast msg={toast.msg} type={toast.type} onClose={()=>setToast(null)}/>}

      {/* ── Header ── */}
      <div style={{
        display:"flex",
        flexWrap:"wrap",
        alignItems:"flex-start",
        justifyContent:"space-between",
        gap:16,
        marginBottom:28
      }}>

        {/* ── TITRE ── */}
        <div>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:4}}>

            {/* Barre verticale */}
            <div style={{
              width:3,
              height:34,
              borderRadius:4,
              background:"linear-gradient(180deg,#34d399,#059669,transparent)", 
              flexShrink:0
            }}/>

            {/* Titre */}
            <h2 style={{
              fontFamily:"'Syne',sans-serif",
              fontSize:26,
              fontWeight:800,
              letterSpacing:"0.02em",
              background:"linear-gradient(90deg,#065f46 10%,#10b981 55%,#34d399 95%)", // 💚 gradient vert
              WebkitBackgroundClip:"text",
              WebkitTextFillColor:"transparent",
              margin:0
            }}>
              Nos Entreprises
            </h2>
          </div>

          {/* Stats */}
          <p style={{
            fontFamily:"'JetBrains Mono',monospace",
            fontSize:11,
            color:"#4B5563",
            marginLeft:15
          }}>
            <span style={{color:"#10b981"}}>{pag.total}</span> E N R E G I S T R E M E N T{pag.total!==1?" S":""} · 
            P A G E <span style={{color:"#10b981"}}>{page}</span>/{pag.pages||1}
          </p>
        </div>

        {/* ── ACTIONS ── */}
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>

          {/* 🔍 Recherche améliorée */}
          <div
            style={{
              display:"flex",
              alignItems:"center",
              gap:8,
              padding:"10px 16px",
              borderRadius:50,
              background: sfocus ? "rgba(16,185,129,0.10)" : "#f9fafb",
              border:`1px solid ${sfocus ? "rgba(16,185,129,0.5)" : "#e5e7eb"}`,
              transition:"all .25s",
              minWidth:240,
              cursor:"text",
              boxShadow: sfocus ? "0 4px 14px rgba(16,185,129,0.15)" : "none"
            }}
            onClick={e=>{
              (e.currentTarget.querySelector('input') as HTMLInputElement|null)?.focus();
            }}
          >

            {/* Icon */}
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke={sfocus ? "#10b981" : "#9ca3af"}
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8"/>
              <path d="m21 21-4.35-4.35"/>
            </svg>

            {/* Input */}
            <input
              type="text"
              placeholder="Rechercher une entreprise..."
              value={search}
              onChange={e=>setSearch(e.target.value)}
              onFocus={()=>setSfocus(true)}
              onBlur={()=>setSfocus(false)}
              style={{
                background:"transparent",
                border:"none",
                outline:"none",
                color:"#111827",
                fontSize:12,
                flex:1,
                minWidth:0,
                fontFamily:"'DM Sans',sans-serif",
                caretColor:"#10b981"
              }}
            />

            {/* Clear */}
            {search && (
              <button
                type="button"
                onClick={()=>setSearch("")}
                style={{
                  background:"none",
                  border:"none",
                  color:"#9ca3af",
                  cursor:"pointer",
                  fontSize:14
                }}
              >
                ×
              </button>
            )}
          </div>

          {/* Bouton */}
          <button
            type="button"
            onClick={()=>{
              setNf(IN);
              setNe({});
              setMNew(true);
            }}
            style={{
              display:"flex",
              alignItems:"center",
              gap:8,
              padding:"10px 20px",
              borderRadius:50,
              background:"linear-gradient(135deg,#34d399,#059669)", 
              color:"#fff",
              border:"none",
              cursor:"pointer",
              fontSize:12,
              fontWeight:700,
              letterSpacing:"0.04em",
              boxShadow:"0 4px 18px rgba(16,185,129,0.3)",
              transition:"all .2s",
              whiteSpace:"nowrap"
            }}
            onMouseEnter={e=>{
              const el = e.currentTarget as HTMLElement;
              el.style.transform="translateY(-2px)";
              el.style.boxShadow="0 8px 24px rgba(16,185,129,0.45)";
            }}
            onMouseLeave={e=>{
              const el = e.currentTarget as HTMLElement;
              el.style.transform="translateY(0)";
              el.style.boxShadow="0 4px 18px rgba(16,185,129,0.3)";
            }}
          >
            <span style={{fontSize:16,lineHeight:1}}>+</span>
            Nouvelle entreprise
          </button>

        </div>
      </div>

        {/* ── Stat cards — orange par défaut, couleur propre au hover ── */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
          {STATS.map((s,i)=>(
            <div key={s.l} className="ent-card rounded-2xl p-5 flex items-center gap-4 relative overflow-hidden"
              style={{background:`${DC}08`,border:`1px solid ${DC}28`,animation:`e-up 0.4s ease ${i*0.07}s both`}}
              onMouseEnter={e=>{
                const el=e.currentTarget as HTMLElement;
                el.style.background="#34d39910"; el.style.borderColor="#34d39945"; el.style.transform="translateY(-3px)"; el.style.boxShadow="0 8px 24px #34d39920";
                (el.querySelector('.sc-num')  as HTMLElement|null)?.style.setProperty('color',"#34d399");
                (el.querySelector('.sc-icon') as HTMLElement|null)?.style.setProperty('background',"#34d39918");
                (el.querySelector('.sc-icon') as HTMLElement|null)?.style.setProperty('border-color',"#34d39940");
                (el.querySelector('.sc-ring') as HTMLElement|null)?.style.setProperty('border-color',"#34d399");
                el.querySelectorAll('.sc-bar').forEach((b:any)=>b.style.setProperty('background',"#34d399"));
              }}
              onMouseLeave={e=>{
                const el=e.currentTarget as HTMLElement;
                el.style.background=`${DC}08`; el.style.borderColor=`${DC}28`; el.style.transform="none"; el.style.boxShadow="none";
                (el.querySelector('.sc-num')  as HTMLElement|null)?.style.setProperty('color',DC);
                (el.querySelector('.sc-icon') as HTMLElement|null)?.style.setProperty('background',`${DC}15`);
                (el.querySelector('.sc-icon') as HTMLElement|null)?.style.setProperty('border-color',`${DC}30`);
                (el.querySelector('.sc-ring') as HTMLElement|null)?.style.setProperty('border-color',DC);
                el.querySelectorAll('.sc-bar').forEach((b:any)=>b.style.setProperty('background',DC));
              }}>
              <div style={{position:"absolute",top:-24,right:-24,width:90,height:90,borderRadius:"50%",background:`${DC}14`,filter:"blur(28px)",pointerEvents:"none"}}/>
              <div className="flex-shrink-0 relative flex items-center justify-center" style={{width:52,height:52}}>
                <span className="sc-ring absolute rounded-full" style={{inset:0,border:`1.5px solid ${DC}`,opacity:.22,animation:`e-radar 2.5s ease-out ${i*0.3}s infinite`,transition:"border-color .25s"}}/>
                <div className="sc-icon relative z-10 w-11 h-11 rounded-xl flex items-center justify-center text-lg"
                  style={{background:`${DC}15`,border:`1px solid ${DC}30`,transition:"all .25s"}}>{s.i}</div>
              </div>
              <div className="relative z-10 min-w-0 flex-1">
                <p className="sc-num" style={{fontFamily:"'Syne',sans-serif",fontSize:26,fontWeight:800,color:DC,lineHeight:1,marginBottom:2,transition:"color .25s"}}><AN v={s.v}/></p>
                <p style={{fontSize:12,fontWeight:700,color:"#111",lineHeight:1.2}}>{s.l}</p>
                <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,marginTop:2,color:"#4B5563"}}>{s.s}</p>
              </div>
              <div className="ml-auto flex items-end gap-0.5 flex-shrink-0" style={{height:28}}>
                {[.35,.55,.75,1,.65,.4].map((h,j)=>(
                  <div key={j} className="sc-bar" style={{width:3,height:`${h*100}%`,background:DC,opacity:.2+h*.55,borderRadius:2,animation:`e-pulse 1.8s ease ${j*.15+j*.1}s infinite alternate`,transition:"background .25s"}}/>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* ── Tableau ── */}
        <div style={{borderRadius:20,overflow:"hidden",marginBottom:20,border:"1px solid rgba(255,255,255,0.06)",background:"linear-gradient(135deg,#f1f1f1,#ffffff)"}}>
          <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 1fr 0.8fr 2fr",padding:"12px 20px",background:"linear-gradient(135deg,#d97706,#fbbf24)",color:"rgba(255,255,255,0.8)",fontSize:10,fontWeight:700,letterSpacing:"0.12em",textTransform:"uppercase",borderBottom:"1px solid rgba(255,255,255,0.06)"}}>
            <span>Entreprise</span><span>Rôle</span><span>Création</span><span>Activation</span><span>Statut</span><span style={{textAlign:"right"}}>Actions</span>
          </div>
          {loading ? Array.from({length:6}).map((_,i)=>(
            <div key={i} style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 1fr 0.8fr 2fr",padding:"14px 20px",alignItems:"center",borderBottom:"1px solid rgba(255,255,255,0.03)"}}>
              <div style={{display:"flex",alignItems:"center",gap:12}}>
                <div className="E-sk" style={{width:36,height:36,borderRadius:10,flexShrink:0,animationDelay:`${i*.07}s`}}/>
                <div style={{flex:1,display:"flex",flexDirection:"column",gap:6}}>
                  <div className="E-sk" style={{height:12,width:"58%",animationDelay:`${i*.07}s`}}/>
                  <div className="E-sk" style={{height:10,width:"34%",animationDelay:`${i*.09}s`}}/>
                </div>
              </div>
              {[44,60,52,28,80].map((w,j)=><div key={j} className="E-sk" style={{height:12,width:`${w}%`,animationDelay:`${(i+j)*.05}s`}}/>)}
            </div>
          )) : rows.length===0 ? (
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"72px 20px",gap:16,animation:"e-up .35s ease"}}>
              <div style={{width:60,height:60,borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.06)"}}>🔍</div>
              <div style={{textAlign:"center"}}>
                <p style={{fontSize:13,fontWeight:600,color:"#fff",marginBottom:4}}>Aucune entreprise trouvée</p>
                <p style={{fontSize:12,color:"rgba(255,255,255,0.25)"}}>{search?`Aucun résultat pour «${search}»`:"Table vide"}</p>
              </div>
              {search&&<button type="button" onClick={()=>setSearch("")} style={{padding:"7px 16px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(56,189,248,0.1)",color:"#38bdf8",border:"1px solid rgba(56,189,248,0.22)",cursor:"pointer"}}>Effacer</button>}
            </div>
          ) : rows.map((e,i)=>(
            <div key={e.id} className="E-row" style={{display:"grid",gridTemplateColumns:"2fr 1fr 1.2fr 1fr 0.8fr 2fr",padding:"12px 20px",alignItems:"center",background:hrow===e.id?"rgba(56,189,248,0.04)":i%2===0?"rgba(255,255,255,0.014)":"transparent",borderBottom:"1px solid rgba(255,255,255,0.03)",animation:`e-up .28s ease ${i*.032}s both`}}
              onMouseEnter={()=>setHrow(e.id)} onMouseLeave={()=>setHrow(null)}>
              <div style={{display:"flex",alignItems:"center",gap:12,minWidth:0}}>
                <div style={{width:36,height:36,borderRadius:10,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,color:"#f1f1f1",background:"linear-gradient(135deg,#34d399,#059669)",boxShadow:hrow===e.id?`0 4px 14px ${e.color}35`:"none",transition:"box-shadow .2s"}}>
                  {e.nom_ese[0].toUpperCase()}
                </div>
                <div style={{minWidth:0,marginRight:6}}>
                  <p style={{fontSize:12,fontWeight:600,color:"#0a1628",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.nom_ese}</p>
                  <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"rgba(255,255,255,0.3)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                    @{e.login}{(e.nb_centres_affectes??0)>0&&<span style={{color:"#34d399"}}> · {e.nb_centres_affectes}c</span>}
                  </p>
                </div>
              </div>
              <span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:10,padding:"4px 10px",borderRadius:8,fontWeight:700,background:RB[e.role],color:"#4B5563",marginRight:20,border:`1px solid ${RC[e.role]}28`}}>{RL[e.role]}</span>
              <div>
                {fd(e.DATECREATION)?<><p style={{fontSize:12,color:"#0a1628",fontWeight:500}}>{fd(e.DATECREATION)}</p><p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"rgba(255,255,255,0.25)"}}>{ft(e.DATECREATION)}</p></>:<span style={{color:"rgba(255,255,255,0.15)"}}>—</span>}
              </div>
              <div>
                {fd(e.DATEACTIVATION)
                  ?<><p style={{fontSize:12,fontWeight:500,color:"#0a1628"}}>{fd(e.DATEACTIVATION)}</p><p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"#4B5563"}}>{ft(e.DATEACTIVATION)}</p></>
                  :<span style={{fontSize:10,padding:"3px 8px",borderRadius:6,background:"rgba(251,146,60,0.1)",color:"#fb923c",border:"1px solid rgba(251,146,60,0.18)",fontWeight:600}}>N/A</span>}
              </div>
              <span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:10,padding:"4px 10px",borderRadius:8,fontWeight:700,background:e.statut===1?"rgba(52,211,153,0.1)":"rgba(248,113,113,0.1)",color:e.statut===1?"#34d399":"#f87171",border:e.statut===1?"1px solid rgba(52,211,153,0.2)":"1px solid rgba(248,113,113,0.2)"}}>
                <span style={{width:6,height:6,borderRadius:"50%",background:"currentColor",...(e.statut===1?{animation:"e-pulse 2s ease infinite"}:{})}}/>
                {e.statut===1?"Actif":"Inactif"}
              </span>
              <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:6,flexWrap:"wrap"}}>
                {[
                  {title:"Voir",color:"#34d399",bg:"rgba(52,211,153,0.08)",bord:"rgba(52,211,153,0.2)",fn:()=>openVoir(e),icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" strokeLinecap="round" strokeLinejoin="round"/><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" strokeLinecap="round" strokeLinejoin="round"/></svg>},
                  {title:"Modifier",color:"#38bdf8",bg:"rgba(56,189,248,0.08)",bord:"rgba(56,189,248,0.2)",fn:()=>openEdit(e),icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" strokeLinecap="round" strokeLinejoin="round"/></svg>},
                  {title:"Supprimer",color:"#f87171",bg:"rgba(248,113,113,0.08)",bord:"rgba(248,113,113,0.2)",fn:()=>setMDel(e),icon:<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" strokeLinecap="round" strokeLinejoin="round"/></svg>},
                ].map(b=>(
                  <button key={b.title} type="button" title={b.title} className="E-btn" onClick={b.fn}
                    style={{color:b.color,background:b.bg,border:`1px solid ${b.bord}`}}
                    onMouseEnter={el=>{(el.currentTarget as HTMLElement).style.background=b.bg.replace("0.08","0.2");(el.currentTarget as HTMLElement).style.boxShadow=`0 4px 12px ${b.color}28`;}}
                    onMouseLeave={el=>{(el.currentTarget as HTMLElement).style.background=b.bg;(el.currentTarget as HTMLElement).style.boxShadow="none";}}>
                    {b.icon}
                  </button>
                ))}
                <button type="button" onClick={()=>openAff(e)}
                  style={{display:"flex",alignItems:"center",gap:6,padding:"5px 12px",borderRadius:8,fontSize:10,fontWeight:700,letterSpacing:"0.04em",background:"linear-gradient(135deg,#d97706,#fbbf24)",color:"rgba(255,255,255,0.8)",border:"none",cursor:"pointer",boxShadow:"0 2px 10px rgba(251,191,36,0.28)",transition:"all .18s",whiteSpace:"nowrap"}}
                  onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.transform="translateY(-1px)";(e.currentTarget as HTMLElement).style.boxShadow="0 6px 18px rgba(251,191,36,0.45)";}}
                  onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.transform="translateY(0)";(e.currentTarget as HTMLElement).style.boxShadow="0 2px 10px rgba(251,191,36,0.28)";}}>
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 4.5v15m7.5-7.5h-15" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  Centre
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ── Pagination ── */}
        {pag.total>0&&(
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
            <p style={{fontSize:11,color:"#aaa",fontFamily:"'JetBrains Mono',monospace"}}>
              Page {page}/{pag.pages} · {pag.total} entreprise(s)
            </p>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              <button type="button" onClick={()=>goTo(page-1)} disabled={page===1}
                style={{padding:"7px 14px",borderRadius:10,fontSize:12,fontWeight:600,background:"#fff",color:page===1?"#ccc":"#555",border:"1px solid #e0e0e0",cursor:page===1?"not-allowed":"pointer"}}>← Préc.</button>
              {Array.from({length:Math.min(pag.pages,7)},(_,i)=>{
                const n=pag.pages<=7?i+1:page<=4?i+1:page>=pag.pages-3?pag.pages-6+i:page-3+i;
                return <button key={n} type="button" onClick={()=>goTo(n)}
                  style={{width:34,height:34,borderRadius:10,fontSize:12,fontWeight:700,background:n===page?"linear-gradient(135deg,#1e40af,#38bdf8)":"#fff",color:n===page?"#fff":"#666",border:n===page?"none":"1px solid #e0e0e0",cursor:"pointer",boxShadow:n===page?"0 3px 10px rgba(56,189,248,0.35)":"none"}}>{n}</button>;
              })}
              <button type="button" onClick={()=>goTo(page+1)} disabled={page===pag.pages}
                style={{padding:"7px 14px",borderRadius:10,fontSize:12,fontWeight:600,background:"#fff",color:page===pag.pages?"#4B5563":"#555",border:"1px solid #e0e0e0",cursor:page===pag.pages?"not-allowed":"pointer"}}>Suiv. →</button>
            </div>
          </div>
        )}

        {/* ══ MODALE VOIR ══════════════════════════════════ */}
        {(mVoirL||mVoir)&&(
          <Modal onClose={()=>{setMVoir(null);setMVoirL(false);}} w={600}>
            <div style={{...BOX,display:"flex",flexDirection:"column",maxHeight:"88vh"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 24px",background:"linear-gradient(135deg,#34d399,#059669)",borderBottom:"1px solid rgba(52,211,153,0.09)",flexShrink:0}}>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  {mVoir&&<div style={{width:40,height:40,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15,fontWeight:900,color:"#fff",flexShrink:0,background:gOf(mVoir.id)}}>{mVoir.nom_ese[0].toUpperCase()}</div>}
                  <div>
                    <p style={{fontSize:14,fontWeight:700,color:"#fff"}}>{mVoir?.nom_ese??"Chargement..."}</p>
                    <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"rgba(255,255,255,0.3)"}}>{mVoir?`ID #${mVoir.id} · @${mVoir.login}`:"Récupération..."}</p>
                  </div>
                </div>
                <button type="button" onClick={()=>{setMVoir(null);setMVoirL(false);}} style={{width:32,height:32,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,0.05)",border:"none",color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:18}}>×</button>
              </div>
              {mVoirL?<div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:12,padding:"72px 0",color:"rgba(255,255,255,0.35)"}}><Spin c="#34d399" s={22}/><span style={{fontSize:13}}>Chargement...</span></div>
              :mVoir&&(
                <div style={{overflowY:"auto",flex:1,padding:"20px 24px",display:"flex",flexDirection:"column",gap:12}}>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    {[{label:"Nom entreprise",value:mVoir.nom_ese,icon:"🏢"},{label:"Login",value:`@${mVoir.login}`,icon:"👤"}].map(r=>(
                      <div key={r.label} style={{padding:"14px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)"}}>
                        <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",color:"rgba(255,255,255,0.22)",marginBottom:6}}>{r.icon} {r.label}</p>
                        <p style={{fontSize:13,fontWeight:600,color:"#fff",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.value}</p>
                      </div>
                    ))}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    <div style={{padding:"14px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)"}}>
                      <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",color:"rgba(255,255,255,0.22)",marginBottom:8}}>🔑 Rôle</p>
                      <span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:11,padding:"5px 12px",borderRadius:8,fontWeight:700,background:RB[mVoir.role],color:RC[mVoir.role],border:`1px solid ${RC[mVoir.role]}35`}}>{RL[mVoir.role]}</span>
                    </div>
                    <div style={{padding:"14px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)"}}>
                      <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",color:"rgba(255,255,255,0.22)",marginBottom:8}}>🔘 Statut</p>
                      <span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:11,padding:"5px 12px",borderRadius:8,fontWeight:700,background:mVoir.statut===1?"rgba(52,211,153,0.12)":"rgba(248,113,113,0.12)",color:mVoir.statut===1?"#34d399":"#f87171",border:mVoir.statut===1?"1px solid rgba(52,211,153,0.25)":"1px solid rgba(248,113,113,0.25)"}}>
                        <span style={{width:6,height:6,borderRadius:"50%",background:"currentColor",...(mVoir.statut===1?{animation:"e-pulse 2s ease infinite"}:{})}}/>
                        {mVoir.statut===1?"Actif":"Inactif"}
                      </span>
                    </div>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                    <div style={{padding:"14px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)"}}>
                      <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",color:"rgba(255,255,255,0.22)",marginBottom:6}}>📅 Création</p>
                      <p style={{fontSize:12,color:"#fff",fontWeight:500}}>{ff(mVoir.DATECREATION)??"—"}</p>
                    </div>
                    <div style={{padding:"14px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)"}}>
                      <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",color:"rgba(255,255,255,0.22)",marginBottom:6}}>✅ Activation</p>
                      {ff(mVoir.DATEACTIVATION)?<p style={{fontSize:12,fontWeight:500,color:"#34d399"}}>{ff(mVoir.DATEACTIVATION)}</p>:<span style={{fontSize:10,padding:"3px 8px",borderRadius:6,background:"rgba(251,146,60,0.1)",color:"#fb923c",border:"1px solid rgba(251,146,60,0.18)",fontWeight:600}}>Non activé</span>}
                    </div>
                  </div>
                  <div style={{borderRadius:12,overflow:"hidden",border:"1px solid rgba(255,255,255,0.06)"}}>
                    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 16px",background:"rgba(255,255,255,0.03)",borderBottom:mVoir.centres_affectes.length>0?"1px solid rgba(255,255,255,0.05)":"none"}}>
                      <p style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.3)"}}>🏥 Centres affectés</p>
                      <span style={{fontSize:10,padding:"2px 10px",borderRadius:50,fontWeight:700,background:"rgba(52,211,153,0.15)",color:"#34d399",border:"1px solid rgba(52,211,153,0.25)"}}>{mVoir.nb_centres}</span>
                    </div>
                    {mVoir.centres_affectes.length===0?<div style={{padding:"16px",textAlign:"center",fontSize:12,color:"rgba(255,255,255,0.2)"}}>Aucun centre affecté</div>:(
                      <div style={{maxHeight:160,overflowY:"auto"}}>
                        {mVoir.centres_affectes.map((c,idx)=>(
                          <div key={c.affectation_id} style={{display:"flex",alignItems:"flex-start",gap:10,padding:"10px 16px",borderBottom:idx<mVoir.centres_affectes.length-1?"1px solid rgba(255,255,255,0.03)":"none",transition:"background .1s"}}
                            onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background="rgba(52,211,153,0.04)"}
                            onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background="transparent"}>
                            <div style={{width:6,height:6,borderRadius:"50%",background:"#34d399",flexShrink:0,marginTop:5}}/>
                            <div style={{minWidth:0}}>
                              <p style={{fontSize:12,color:"#fff",fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.nom_centre}</p>
                              <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"rgba(255,255,255,0.3)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.district} · {c.region}{c.RESPONSABLE?` · ${c.RESPONSABLE}`:""}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div style={{padding:"14px 24px",display:"flex",justifyContent:"flex-end",borderTop:"1px solid rgba(255,255,255,0.05)",flexShrink:0}}>
                <button type="button" onClick={()=>{setMVoir(null);setMVoirL(false);}} style={{padding:"8px 22px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.06)",color:"rgba(255,255,255,0.6)",border:"1px solid rgba(255,255,255,0.09)",cursor:"pointer"}}>Fermer</button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ MODALE ÉDITER ════════════════════════════════ */}
        {mEdit&&(
          <Modal onClose={()=>setMEdit(null)} w={680}>
            <div style={BOX}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"18px 24px",background:"linear-gradient(135deg,#1e40af,#38bdf8)",borderBottom:"1px solid rgba(56,189,248,0.09)"}}>
                <div style={{display:"flex",alignItems:"center",gap:14}}>
                  <div style={{width:44,height:44,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:900,color:"#fff",flexShrink:0,background:gOf(mEdit.id),boxShadow:"0 4px 14px rgba(0,0,0,0.35)"}}>{mEdit.nom_ese[0].toUpperCase()}</div>
                  <div>
                    <p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Modifier l'entreprise</p>
                    <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"#38bdf8",marginTop:2}}>ID #{mEdit.id} · {mEdit.nom_ese}</p>
                  </div>
                </div>
                <button type="button" onClick={()=>setMEdit(null)} style={{width:32,height:32,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,0.05)",border:"none",color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:18}}>×</button>
              </div>
              <div style={{padding:"24px",display:"flex",flexDirection:"column",gap:18}}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  {([{k:"nom_ese" as const,l:"Nom de l'entreprise",ph:"Ex : OCI Solutions CI"},{k:"login" as const,l:"Login",ph:"Ex : admin_oci"}] as const).map(f=>(
                    <div key={f.k}>
                      <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>{f.l} <span style={{color:"#f87171"}}>*</span></label>
                      <input type="text" value={ef[f.k]} placeholder={f.ph} onChange={ev=>setEf(p=>({...p,[f.k]:ev.target.value}))}
                        className="E-inp" style={{...InpStyle(!!ee[f.k])}}
                        onFocus={ev=>ev.target.style.borderColor="rgba(56,189,248,0.5)"}
                        onBlur={ev=>ev.target.style.borderColor=ee[f.k]?"rgba(248,113,113,0.5)":"rgba(255,255,255,0.08)"}/>
                      {ee[f.k]&&<p style={{fontSize:10,color:"#f87171",marginTop:4}}>⚠ {ee[f.k]}</p>}
                    </div>
                  ))}
                </div>
                <div>
                  <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>Nouveau mot de passe <span style={{color:"rgba(255,255,255,0.2)",textTransform:"none",letterSpacing:"normal",fontWeight:400,fontSize:10}}>(laisser vide pour conserver)</span></label>
                  <input type="password" value={ef.password} placeholder="••••••••" onChange={ev=>setEf(p=>({...p,password:ev.target.value}))}
                    className="E-inp" style={{...InpStyle(!!ee.password)}}
                    onFocus={ev=>ev.target.style.borderColor="rgba(56,189,248,0.5)"}
                    onBlur={ev=>ev.target.style.borderColor=ee.password?"rgba(248,113,113,0.5)":"rgba(255,255,255,0.08)"}/>
                  {ee.password&&<p style={{fontSize:10,color:"#f87171",marginTop:4}}>⚠ {ee.password}</p>}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  <div>
                    <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>Rôle</label>
                    <select value={ef.role} onChange={ev=>setEf(p=>({...p,role:ev.target.value as "1"|"2"|"3"}))} style={SelStyle}>
                      <option value="1">Admin général</option><option value="2">Admin central</option><option value="3">Consultation</option>
                    </select>
                  </div>
                  <div>
                    <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>Statut</label>
                    <select value={ef.statut} onChange={ev=>setEf(p=>({...p,statut:parseInt(ev.target.value,10)}))} style={SelStyle}>
                      <option value={1}>Actif</option><option value={0}>Inactif</option>
                    </select>
                  </div>
                </div>
                <div style={{padding:"12px 16px",borderRadius:12,background:"rgba(56,189,248,0.04)",border:"1px solid rgba(56,189,248,0.1)"}}>
                  <p style={{fontSize:10,letterSpacing:"0.08em",textTransform:"uppercase",color:"rgba(255,255,255,0.3)",marginBottom:8,fontWeight:700}}>Aperçu</p>
                  <div style={{display:"flex",flexWrap:"wrap",gap:10}}>
                    {[{l:"Rôle",v:RL[ef.role],c:RC[ef.role]},{l:"Statut",v:ef.statut===1?"Actif":"Inactif",c:ef.statut===1?"#34d399":"#f87171"}].map(ap=>(
                      <div key={ap.l} style={{display:"flex",alignItems:"center",gap:6}}>
                        <span style={{fontSize:10,color:"rgba(255,255,255,0.35)"}}>{ap.l} :</span>
                        <span style={{fontSize:11,fontWeight:700,color:ap.c,padding:"2px 10px",borderRadius:6,background:`${ap.c}15`,border:`1px solid ${ap.c}28`}}>{ap.v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div style={{padding:"14px 24px",display:"flex",justifyContent:"flex-end",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)"}}>
                <button type="button" onClick={()=>setMEdit(null)} style={{padding:"9px 20px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Annuler</button>
                <button type="button" onClick={saveEdit} disabled={sav} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 22px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#1e40af,#38bdf8)",color:"#fff",border:"none",cursor:sav?"not-allowed":"pointer",opacity:sav?.7:1,boxShadow:"0 4px 14px rgba(56,189,248,0.28)"}}>
                  {sav&&<Spin s={12}/>}Enregistrer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ MODALE SUPPRIMER ═════════════════════════════ */}
        {mDel&&(
          <Modal onClose={()=>setMDel(null)} w={480}>
            <div style={BOX}>
              <div style={{padding:"16px 24px",background:"linear-gradient(135deg,#f87171,#dc2626)",borderBottom:"1px solid rgba(248,113,113,0.09)"}}><p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Confirmer la suppression</p></div>
              <div style={{padding:"32px 24px",textAlign:"center"}}>
                <div style={{width:60,height:60,borderRadius:16,display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,margin:"0 auto 16px",background:"rgba(248,113,113,0.1)",border:"1px solid rgba(248,113,113,0.2)"}}>🗑️</div>
                <p style={{fontSize:13,fontWeight:600,color:"#fff",marginBottom:8}}>Supprimer cette entreprise ?</p>
                <p style={{fontSize:12,color:"rgba(255,255,255,0.38)",marginBottom:12}}>Vous allez supprimer</p>
                <div style={{display:"inline-block",padding:"6px 18px",borderRadius:10,fontWeight:700,fontSize:13,color:"#f87171",background:"rgba(248,113,113,0.1)",border:"1px solid rgba(248,113,113,0.2)",marginBottom:16}}>{mDel.nom_ese}</div>
                <p style={{fontSize:11,color:"rgba(255,255,255,0.3)",padding:"10px 16px",borderRadius:10,background:"rgba(248,113,113,0.04)",border:"1px solid rgba(248,113,113,0.08)"}}>⚠️ Toutes les affectations de centres seront supprimées.</p>
              </div>
              <div style={{padding:"14px 24px",display:"flex",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)"}}>
                <button type="button" onClick={()=>setMDel(null)} style={{flex:1,padding:"10px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Annuler</button>
                <button type="button" onClick={doDelete} disabled={del} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"10px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#dc2626,#f87171)",color:"#fff",border:"none",cursor:del?"not-allowed":"pointer",opacity:del?.7:1}}>
                  {del&&<Spin s={12}/>}Supprimer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ MODALE AFFECTATION ═══════════════════════════ */}
        {mAff&&(
          <Modal onClose={()=>setMAff(null)} w={660}>
            <div style={{...BOX,display:"flex",flexDirection:"column",maxHeight:"90vh"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"18px 24px",background:"linear-gradient(135deg,#d97706,#fbbf24)",borderBottom:"1px solid rgba(251,191,36,0.09)",flexShrink:0}}>
                <div style={{display:"flex",alignItems:"center",gap:14}}>
                  <div style={{width:44,height:44,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:900,color:"#fff",flexShrink:0,background:gOf(mAff.id)}}>{mAff.nom_ese[0].toUpperCase()}</div>
                  <div>
                    <p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Affecter des Centres</p>
                    <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"#fff",marginTop:2}}>Affectation de centres à une entreprise</p>
                  </div>
                </div>
                <button type="button" onClick={()=>setMAff(null)} style={{width:32,height:32,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,0.05)",border:"none",color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:18}}>×</button>
              </div>
              <div style={{overflowY:"auto",flex:1,padding:"22px 24px",display:"flex",flexDirection:"column",gap:18}}>
                <div>
                  <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>Nom de l'entreprise <span style={{color:"#f87171"}}>*</span></label>
                  <div style={{position:"relative"}}>
                    <input readOnly value={cLoad?"Chargement...":(affEnt?.nom_ese??mAff.nom_ese)} style={{...InpStyle(),cursor:"default",color:cLoad?"rgba(255,255,255,0.35)":"#38bdf8",fontWeight:600,paddingRight:40}}/>
                    <div style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",display:"flex",alignItems:"center",gap:6}}>
                      {cLoad?<Spin c="#fbbf24" s={14}/>:<span style={{fontSize:10,padding:"2px 8px",borderRadius:6,background:"rgba(56,189,248,0.12)",color:"#38bdf8",border:"1px solid rgba(56,189,248,0.2)",fontWeight:600}}>ID #{mAff.id}</span>}
                    </div>
                  </div>
                </div>
                <div>
                  <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>Opérateur de saisie <span style={{color:"#f87171"}}>*</span> <span style={{color:"rgba(255,255,255,0.2)",textTransform:"none",letterSpacing:"normal",fontWeight:400,fontSize:10,marginLeft:6}}>(par défaut si non connecté)</span></label>
                  <input type="text" value={affOp} onChange={e=>setAffOp(e.target.value)}
                    className="E-inp-y" style={InpStyle()}
                    onFocus={ev=>ev.target.style.borderColor="rgba(251,191,36,0.5)"}
                    onBlur={ev=>ev.target.style.borderColor="rgba(255,255,255,0.08)"}/>
                </div>
                <div>
                  <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>
                    Centres disponibles <span style={{color:"#f87171"}}>*</span>
                    {selCtrs.length>0&&<span style={{marginLeft:8,padding:"2px 10px",borderRadius:50,fontSize:10,fontWeight:700,background:"rgba(251,191,36,0.15)",color:"#fbbf24",border:"1px solid rgba(251,191,36,0.3)"}}>{selCtrs.length} sélectionné{selCtrs.length>1?"s":""}</span>}
                  </label>
                  <div style={{display:"flex",alignItems:"center",gap:8,padding:"9px 14px",borderRadius:12,background:"rgba(255,255,255,0.04)",border:"1px solid rgba(255,255,255,0.08)",marginBottom:10}}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    <input type="text" placeholder="Rechercher par nom, district, région..." value={centresQ} onChange={e=>setCentresQ(e.target.value)}
                      style={{background:"transparent",border:"none",outline:"none",color:"rgba(255,255,255,0.85)",fontSize:12,flex:1,fontFamily:"'DM Sans',sans-serif",caretColor:"#fbbf24"}}/>
                    {centresQ&&<button type="button" onClick={()=>setCentresQ("")} style={{background:"none",border:"none",color:"rgba(255,255,255,0.3)",cursor:"pointer",fontSize:16,lineHeight:1,padding:0}}>×</button>}
                  </div>
                  <div style={{borderRadius:12,border:`1px solid ${affErr.centres?"rgba(248,113,113,0.4)":"rgba(255,255,255,0.08)"}`,overflow:"hidden",maxHeight:260,overflowY:"auto",background:"rgba(4,10,28,0.6)"}}>
                    {!cLoad && centresFilt.length > 0 && (
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 14px",background:"rgba(255,255,255,0.03)",borderBottom:"1px solid rgba(255,255,255,0.05)",position:"sticky",top:0,zIndex:1}}>
                        <span style={{fontSize:10,color:"rgba(255,255,255,0.35)",fontFamily:"'JetBrains Mono',monospace"}}>
                          {centresAll.length} centre{centresAll.length>1?"s":""} au total{centresQ && ` · ${centresFilt.length} affiché${centresFilt.length>1?"s":""}`}
                        </span>
                        <div style={{display:"flex",gap:8}}>
                          <button type="button" onClick={()=>setSelCtrs(prev=>{const filtIds=centresFilt.map(c=>c.id);const autres=prev.filter(id=>!filtIds.includes(id));return [...autres,...filtIds];})}
                            style={{fontSize:10,padding:"3px 10px",borderRadius:6,background:"rgba(251,191,36,0.12)",color:"#fbbf24",border:"1px solid rgba(251,191,36,0.25)",cursor:"pointer",fontWeight:600}}>Tout cocher</button>
                          <button type="button" onClick={()=>setSelCtrs(prev=>{const filtIds=centresFilt.map(c=>c.id);return prev.filter(id=>!filtIds.includes(id));})}
                            style={{fontSize:10,padding:"3px 10px",borderRadius:6,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.4)",border:"1px solid rgba(255,255,255,0.1)",cursor:"pointer",fontWeight:600}}>Tout décocher</button>
                        </div>
                      </div>
                    )}
                    {cLoad?(
                      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:10,padding:"36px 0",color:"rgba(255,255,255,0.35)"}}>
                        <Spin c="#fbbf24" s={20}/><span style={{fontSize:12}}>Chargement des centres...</span>
                      </div>
                    ):centresFilt.length===0?(
                      <div style={{textAlign:"center",padding:"32px",fontSize:12,color:"rgba(255,255,255,0.25)"}}>
                        {centresQ?"Aucun centre ne correspond à la recherche":"Aucun centre disponible"}
                      </div>
                    ):centresFilt.map((c,idx)=>{
                      const sel=selCtrs.includes(c.id);
                      const estDejaAff=!!c.deja_affecte;
                      return (
                        <div key={c.id} onClick={()=>setSelCtrs(p=>p.includes(c.id)?p.filter(x=>x!==c.id):[...p,c.id])}
                          style={{display:"flex",alignItems:"center",gap:12,padding:"10px 14px",cursor:"pointer",background:sel?"rgba(251,191,36,0.07)":"transparent",borderBottom:idx<centresFilt.length-1?"1px solid rgba(255,255,255,0.04)":"none",transition:"background .1s"}}
                          onMouseEnter={e=>{if(!sel)(e.currentTarget as HTMLElement).style.background="rgba(255,255,255,0.025)";}}
                          onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background=sel?"rgba(251,191,36,0.07)":"transparent";}}>
                          <div style={{width:18,height:18,borderRadius:5,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",transition:"all .15s",background:sel?"#fbbf24":"rgba(255,255,255,0.04)",border:sel?"none":`1px solid ${estDejaAff?"rgba(251,191,36,0.4)":"rgba(255,255,255,0.15)"}`}}>
                            {sel&&<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0a1628" strokeWidth="3.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                          </div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{display:"flex",alignItems:"center",gap:6}}>
                              <p style={{fontSize:12,color:sel?"#fff":"rgba(255,255,255,0.8)",fontWeight:sel?600:400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{c.label}</p>
                              {estDejaAff&&!sel&&<span style={{fontSize:9,padding:"1px 6px",borderRadius:4,background:"rgba(251,146,60,0.12)",color:"#fb923c",border:"1px solid rgba(251,146,60,0.2)",fontWeight:700,flexShrink:0}}>WAS</span>}
                              {estDejaAff&&sel&&<span style={{fontSize:9,padding:"1px 6px",borderRadius:4,background:"rgba(52,211,153,0.12)",color:"#34d399",border:"1px solid rgba(52,211,153,0.2)",fontWeight:700,flexShrink:0}}>ACTIF</span>}
                            </div>
                            <p style={{fontFamily:"'JetBrains Mono',monospace",fontSize:10,color:"rgba(255,255,255,0.28)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",marginTop:1}}>{c.district}{c.region?` · ${c.region}`:""}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {affErr.centres&&<p style={{fontSize:10,color:"#f87171",marginTop:6}}>⚠ {affErr.centres}</p>}
                </div>
                {selCtrs.length>0&&(
                  <div style={{padding:"12px 16px",borderRadius:12,background:"rgba(52,211,153,0.05)",border:"1px solid rgba(52,211,153,0.15)"}}>
                    <p style={{fontSize:10,letterSpacing:"0.08em",textTransform:"uppercase",fontWeight:700,color:"rgba(52,211,153,0.7)",marginBottom:8}}>Récapitulatif — {selCtrs.length} centre{selCtrs.length>1?"s":""}</p>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {selCtrs.map(id=>{const c=centresAll.find(x=>x.id===id);return c?<span key={id} style={{fontSize:10,padding:"3px 10px",borderRadius:6,background:"rgba(52,211,153,0.12)",color:"#34d399",border:"1px solid rgba(52,211,153,0.2)",fontWeight:500}}>{c.label}</span>:null;})}
                    </div>
                  </div>
                )}
              </div>
              <div style={{padding:"14px 24px",display:"flex",justifyContent:"flex-end",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)",background:"rgba(0,0,0,0.15)",flexShrink:0}}>
                <button type="button" onClick={()=>setMAff(null)} style={{padding:"10px 22px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Annuler</button>
                <button type="button" onClick={requestDoAff} disabled={aff} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 24px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#d97706,#fbbf24)",color:"#0a1628",border:"none",cursor:aff?"not-allowed":"pointer",opacity:aff?.7:1,boxShadow:"0 4px 14px rgba(251,191,36,0.28)"}}>
                  {aff&&<Spin c="#0a1628" s={12}/>}Affecter {selCtrs.length>0?`(${selCtrs.length})`:""}
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ MODALE NOUVELLE ENTREPRISE ═══════════════════ */}
        {mNew&&(
          <Modal onClose={()=>setMNew(false)} w={620}>
            <div style={{...BOX,display:"flex",flexDirection:"column",maxHeight:"92vh"}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"18px 24px",background:"linear-gradient(135deg,#1e40af,#38bdf8)",borderBottom:"1px solid rgba(52,211,153,0.09)",flexShrink:0}}>
                <div style={{display:"flex",alignItems:"center",gap:14}}>
                  <div style={{width:44,height:44,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(52,211,153,0.12)",border:"1px solid rgba(52,211,153,0.25)"}}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2"><path d="M12 4.5v15m7.5-7.5h-15" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </div>
                  <div>
                    <p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Nouvelle Entreprise</p>
                    <p style={{fontSize:11,color:"rgba(255,255,255,0.3)",marginTop:2}}>Les champs * sont obligatoires</p>
                  </div>
                </div>
                <button type="button" onClick={()=>setMNew(false)} style={{width:32,height:32,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,0.05)",border:"none",color:"rgba(255,255,255,0.4)",cursor:"pointer",fontSize:18}}>×</button>
              </div>
              <div style={{overflowY:"auto",flex:1,padding:"22px 24px",display:"flex",flexDirection:"column",gap:18}}>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  {([{k:"nom_ese" as const,l:"Nom de l'entreprise",ph:"Ex : OCI Solutions CI"},{k:"login" as const,l:"Login",ph:"Ex : admin_oci"}] as const).map(f=>(
                    <div key={f.k}>
                      <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>{f.l} <span style={{color:"#f87171"}}>*</span></label>
                      <input type="text" value={nf[f.k]} placeholder={f.ph} onChange={ev=>setNf(p=>({...p,[f.k]:ev.target.value}))}
                        className="E-inp-g" style={InpStyle(!!ne[f.k])}
                        onFocus={ev=>ev.target.style.borderColor="rgba(52,211,153,0.5)"}
                        onBlur={ev=>ev.target.style.borderColor=ne[f.k]?"rgba(248,113,113,0.5)":"rgba(255,255,255,0.08)"}/>
                      {ne[f.k]&&<p style={{fontSize:10,color:"#f87171",marginTop:4}}>⚠ {ne[f.k]}</p>}
                    </div>
                  ))}
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                  {(["password","confirmPassword"] as const).map(field=>(
                    <div key={field}>
                      <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:8}}>{field==="password"?"Mot de passe":"Confirmer"} <span style={{color:"#f87171"}}>*</span></label>
                      <div style={{position:"relative"}}>
                        <input type={(field==="password"?sp1:sp2)?"text":"password"} value={nf[field]} placeholder="••••••••" onChange={ev=>setNf(p=>({...p,[field]:ev.target.value}))}
                          className="E-inp-g" style={{...InpStyle(!!ne[field]),paddingRight:40}}
                          onFocus={ev=>ev.target.style.borderColor="rgba(52,211,153,0.5)"}
                          onBlur={ev=>ev.target.style.borderColor=ne[field]?"rgba(248,113,113,0.5)":"rgba(255,255,255,0.08)"}/>
                        <button type="button" onClick={()=>field==="password"?setSp1(v=>!v):setSp2(v=>!v)}
                          style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",background:"none",border:"none",color:"rgba(255,255,255,0.3)",cursor:"pointer"}}>
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" strokeLinecap="round" strokeLinejoin="round"/><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                      </div>
                      {ne[field]&&<p style={{fontSize:10,color:"#f87171",marginTop:4}}>⚠ {ne[field]}</p>}
                    </div>
                  ))}
                </div>
                <div>
                  <label style={{display:"block",fontSize:10,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,color:"rgba(255,255,255,0.38)",marginBottom:10}}>Rôle <span style={{color:"#f87171"}}>*</span></label>
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    {([{v:"1",l:"Admin général",d:"Accès complet",c:"#e879f9"},{v:"2",l:"Admin central",d:"Gestion centralisée",c:"#38bdf8"},{v:"3",l:"Consultation",d:"Lecture seule",c:"#34d399"}] as const).map(r=>(
                      <div key={r.v} onClick={()=>setNf(p=>({...p,role:r.v}))} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 16px",borderRadius:12,cursor:"pointer",background:nf.role===r.v?`${r.c}0e`:"rgba(255,255,255,0.025)",border:nf.role===r.v?`1px solid ${r.c}42`:"1px solid rgba(255,255,255,0.07)",transition:"all .15s",transform:nf.role===r.v?"translateX(4px)":"none"}}>
                        <div style={{width:16,height:16,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",border:`2px solid ${nf.role===r.v?r.c:"rgba(255,255,255,0.2)"}`}}>
                          {nf.role===r.v&&<div style={{width:8,height:8,borderRadius:"50%",background:r.c}}/>}
                        </div>
                        <div style={{flex:1}}>
                          <p style={{fontSize:12,fontWeight:700,color:"#fff"}}>{r.l}</p>
                          <p style={{fontSize:10,color:"rgba(255,255,255,0.3)"}}>{r.d}</p>
                        </div>
                        <span style={{fontSize:10,padding:"2px 10px",borderRadius:6,fontWeight:700,background:`${r.c}15`,color:r.c,border:`1px solid ${r.c}28`}}>{r.l}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                  {([{v:"1",l:"Actif",c:"#34d399"},{v:"0",l:"Inactif",c:"#f87171"}] as const).map(s=>(
                    <div key={s.v} onClick={()=>setNf(p=>({...p,statut:s.v}))} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 16px",borderRadius:12,cursor:"pointer",background:nf.statut===s.v?`${s.c}0e`:"rgba(255,255,255,0.025)",border:nf.statut===s.v?`1px solid ${s.c}42`:"1px solid rgba(255,255,255,0.07)",transition:"all .15s"}}>
                      <div style={{width:16,height:16,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",border:`2px solid ${nf.statut===s.v?s.c:"rgba(255,255,255,0.2)"}`}}>
                        {nf.statut===s.v&&<div style={{width:8,height:8,borderRadius:"50%",background:s.c}}/>}
                      </div>
                      <p style={{fontSize:12,fontWeight:700,color:"#fff"}}>{s.l}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{padding:"14px 24px",display:"flex",justifyContent:"flex-end",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)",background:"rgba(0,0,0,0.15)",flexShrink:0}}>
                <button type="button" onClick={()=>{setNf(IN);setNe({});}} style={{padding:"10px 20px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Réinitialiser</button>
                <button type="button" onClick={requestSaveNew} disabled={sav} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 24px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#1e40af,#34d399)",color:"#fff",border:"none",cursor:sav?"not-allowed":"pointer",opacity:sav?.7:1,boxShadow:"0 4px 14px rgba(52,211,153,0.25)"}}>
                  {sav&&<Spin s={12}/>}Enregistrer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ CONFIRMATION NOUVELLE ENTREPRISE ════════════ */}
        {mConfirmNew&&(
          <Modal onClose={()=>setMConfirmNew(false)} w={440}>
            <div style={{background:"rgba(8,16,38,0.99)",border:"none",borderRadius:20,overflow:"hidden",boxShadow:"0 24px 64px rgba(0,0,0,0.7)"}}>
              <div style={{padding:"18px 24px",background:"linear-gradient(135deg,#1e40af,#38bdf8)",borderBottom:"1px solid rgba(52,211,153,0.12)"}}><p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Confirmation de création</p></div>
              <div style={{padding:"32px 28px",textAlign:"center"}}>
                <div style={{width:64,height:64,borderRadius:18,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 18px",background:"rgba(52,211,153,0.1)",border:"1px solid rgba(52,211,153,0.25)"}}>✅</div>
                <p style={{fontSize:14,fontWeight:600,color:"#fff",marginBottom:10}}>Créer l'entreprise ?</p>
                <div style={{display:"inline-block",padding:"7px 20px",borderRadius:10,fontWeight:700,fontSize:13,color:"#34d399",background:"rgba(52,211,153,0.1)",border:"1px solid rgba(52,211,153,0.22)",marginBottom:16}}>{nf.nom_ese||"—"}</div>
                <div style={{display:"flex",flexDirection:"column",gap:6,padding:"12px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)",textAlign:"left"}}>
                  {[{l:"Login",v:`@${nf.login||"—"}`},{l:"Rôle",v:RL[nf.role]},{l:"Statut",v:nf.statut==="1"?"Actif":"Inactif"}].map(r=>(
                    <div key={r.l} style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                      <span style={{fontSize:11,color:"rgba(255,255,255,0.35)"}}>{r.l}</span>
                      <span style={{fontSize:11,fontWeight:600,color:"#fff"}}>{r.v}</span>
                    </div>
                  ))}
                </div>
                <p style={{fontSize:11,color:"rgba(255,255,255,0.28)",marginTop:14,lineHeight:1.5}}>En confirmant, vous certifiez que les informations sont exactes et acceptez les termes de confidentialité.</p>
              </div>
              <div style={{padding:"14px 24px",display:"flex",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)"}}>
                <button type="button" onClick={()=>setMConfirmNew(false)} style={{flex:1,padding:"11px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Annuler</button>
                <button type="button" onClick={saveNew} disabled={sav} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"11px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#1e40af,#34d399)",color:"#fff",border:"none",cursor:sav?"not-allowed":"pointer",opacity:sav?.7:1,boxShadow:"0 4px 14px rgba(52,211,153,0.25)"}}>
                  {sav&&<Spin s={12}/>}Confirmer &amp; Créer
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* ══ CONFIRMATION AFFECTATION ═════════════════════ */}
        {mConfirmAff&&(
          <Modal onClose={()=>setMConfirmAff(false)} w={440}>
            <div style={{background:"rgba(8,16,38,0.99)",border:"none",borderRadius:20,overflow:"hidden",boxShadow:"0 24px 64px rgba(0,0,0,0.7)"}}>
              <div style={{padding:"18px 24px",background:"linear-gradient(135deg,#1e40af,#38bdf8)",borderBottom:"1px solid rgba(251,191,36,0.12)"}}><p style={{fontSize:14,fontWeight:700,color:"#fff"}}>Confirmation d'affectation</p></div>
              <div style={{padding:"28px 28px",textAlign:"center"}}>
                <div style={{width:64,height:64,borderRadius:18,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,margin:"0 auto 18px",background:"rgba(251,191,36,0.1)",border:"1px solid rgba(251,191,36,0.25)"}}>🔗</div>
                <p style={{fontSize:14,fontWeight:600,color:"#fff",marginBottom:10}}>Valider l'affectation ?</p>
                {mAff&&<div style={{display:"inline-block",padding:"7px 20px",borderRadius:10,fontWeight:700,fontSize:13,color:"#fbbf24",background:"rgba(251,191,36,0.1)",border:"1px solid rgba(251,191,36,0.22)",marginBottom:14}}>{affEnt?.nom_ese??mAff.nom_ese}</div>}
                <div style={{display:"flex",flexDirection:"column",gap:8,padding:"12px 16px",borderRadius:12,background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.06)",textAlign:"left",marginBottom:14}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:11,color:"rgba(255,255,255,0.35)"}}>Centres sélectionnés</span>
                    <span style={{fontSize:13,fontWeight:800,color:"#fbbf24",fontFamily:"'Syne',sans-serif"}}>{selCtrs.length}</span>
                  </div>
                  {selCtrs.length>0&&(
                    <div style={{display:"flex",flexWrap:"wrap",gap:5,paddingTop:4,borderTop:"1px solid rgba(255,255,255,0.05)"}}>
                      {selCtrs.slice(0,6).map(id=>{const c=centresAll.find(x=>x.id===id);return c?<span key={id} style={{fontSize:9,padding:"2px 8px",borderRadius:5,background:"rgba(251,191,36,0.1)",color:"#fbbf24",border:"1px solid rgba(251,191,36,0.18)"}}>{c.label}</span>:null;})}
                      {selCtrs.length>6&&<span style={{fontSize:9,color:"rgba(255,255,255,0.3)",padding:"2px 6px"}}>+{selCtrs.length-6} autres</span>}
                    </div>
                  )}
                </div>
                <p style={{fontSize:11,color:"rgba(255,255,255,0.28)",lineHeight:1.5}}>Les centres déjà affectés non sélectionnés seront automatiquement désaffectés.</p>
              </div>
              <div style={{padding:"14px 24px",display:"flex",gap:10,borderTop:"1px solid rgba(255,255,255,0.05)"}}>
                <button type="button" onClick={()=>setMConfirmAff(false)} style={{flex:1,padding:"11px",borderRadius:50,fontSize:12,fontWeight:600,background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.55)",border:"1px solid rgba(255,255,255,0.08)",cursor:"pointer"}}>Annuler</button>
                <button type="button" onClick={doAff} disabled={aff} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,padding:"11px",borderRadius:50,fontSize:12,fontWeight:700,background:"linear-gradient(135deg,#d97706,#fbbf24)",color:"#0a1628",border:"none",cursor:aff?"not-allowed":"pointer",opacity:aff?.7:1,boxShadow:"0 4px 14px rgba(251,191,36,0.28)"}}>
                  {aff&&<Spin c="#0a1628" s={12}/>}Confirmer &amp; Affecter
                </button>
              </div>
            </div>
          </Modal>
        )}

      </div>
    </>
  );
}