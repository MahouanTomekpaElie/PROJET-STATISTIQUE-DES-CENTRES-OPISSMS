// src/pages/Accueil.tsx
// Dashboard principal OPISMS — Command Center + système de 4 thèmes dynamiques

import { useState, useEffect, useCallback, useRef } from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

// ── Hook responsive ───────────────────────────────────────────────────────────
function useWindowWidth() {
  const [w, setW] = useState(() => typeof window !== "undefined" ? window.innerWidth : 1280);
  useEffect(() => {
    const handler = () => setW(window.innerWidth);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return w;
}
const EP = "dashboard/StatAccueil.php";

async function apiFetch<T>(path: string): Promise<T> {
  const res  = await fetch(`${API_BASE}${path}`);
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

interface DashData {
  kpis: {
    total_centres: number; total_entreprises: number; total_affectations: number;
    centres_affectes: number; taux_affectation: number;
    centres_avec_gps: number; taux_gps: number;
    entreprises_affectees: number; entreprises_sans_aff: number;
    aff_actives: number; aff_inactives: number; centres_sms: number;
  };
  geo: {
    total_regions: number; total_districts: number; total_villes: number;
    total_communes: number; total_quartiers: number;
    regions_couvertes: number; districts_couverts: number;
    taux_regions: number; taux_districts: number;
    couverture_regions: { region: string; nb_centres: number; nb_districts: number; nb_entreprises: number }[];
  };
  centres: {
    par_nature: { nature_id: number; label: string; nb: number }[];
    par_district: { district: string; region: string; nb: number }[];
    par_region: { region: string; nb: number }[];
  };
  entreprises: { par_role: { role: string; nb: number }[]; ce_mois: number; evolution_pct: number; };
  affectations: { ce_mois: number; evolution_pct: number; top_centres: { nom: string; nb_entreprises: number }[]; };
  evolution: { labels: string[]; entreprises: number[]; affectations: number[]; centres: number[]; cumul_entreprises: number[]; cumul_affectations: number[]; };
  recents: {
    entreprises: { nom: string; login: string; date: string }[];
    affectations: { entreprise: string; centre: string; date: string; statut: number }[];
  };
  meta: { generated_at: string };
}

const fmtDate = (d: string) => { if (!d || d.startsWith("0000")) return "—"; const dt = new Date(d); return isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"}); };
const fmtMois = (m: string) => { const [y,mo]=m.split("-"); return (["Jan","Fév","Mar","Avr","Mai","Jun","Jul","Aoû","Sep","Oct","Nov","Déc"][parseInt(mo)-1]??mo)+" "+y.slice(2); };
const pct = (a: number, b: number) => b > 0 ? Math.round(a/b*100) : 0;
const NATURE_C = ["#34d399","#fbbf24","#f472b6","#818cf8"];
const ROLE_C   = ["#38bdf8","#fb923c","#34d399","#e879f9","#facc15","#f87171"];

// ── Micro-composants ──────────────────────────────────────────────────────────
const Spin = ({s=32,c="#34d399"}:{s?:number;c?:string}) => <div style={{width:s,height:s,borderRadius:"50%",border:`2.5px solid ${c}22`,borderTopColor:c,animation:"ac-spin .7s linear infinite"}}/>;

function Counter({to,duration=900}:{to:number;duration?:number}) {
  const [v,setV]=useState(0); const prev=useRef(0);
  useEffect(()=>{ const from=prev.current; if(from===to)return; const t0=performance.now(); const tick=(now:number)=>{ const p=Math.min((now-t0)/duration,1),e=1-Math.pow(1-p,3); setV(Math.round(from+(to-from)*e)); if(p<1)requestAnimationFrame(tick);else prev.current=to; }; requestAnimationFrame(tick); },[to]);
  return <>{v.toLocaleString("fr-FR")}</>;
}

function Bar({value,color,delay=0,height=6}:{value:number;color:string;delay?:number;height?:number}) {
  const [w,setW]=useState(0);
  useEffect(()=>{ const t=setTimeout(()=>setW(value),100+delay); return()=>clearTimeout(t); },[value,color]);
  return <div style={{height,background:"rgba(15,23,42,0.08)",borderRadius:height,overflow:"hidden"}}><div style={{height:"100%",width:`${w}%`,background:color,borderRadius:height,transition:"width 1.1s cubic-bezier(0.16,1,0.3,1)",boxShadow:`0 0 8px ${color}60`}}/></div>;
}

function Sparkline({data,color,h=48,w=140}:{data:number[];color:string;h?:number;w?:number}) {
  if(!data.length)return null;
  const max=Math.max(...data,1);
  const pts=data.map((v,i)=>({x:(i/(data.length-1||1))*w,y:h-(v/max)*(h-4)}));
  const path=pts.map((p,i)=>i===0?`M${p.x},${p.y}`:`L${p.x},${p.y}`).join(" ");
  const gid=`sp${color.replace(/[^a-z0-9]/gi,"")}`;
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{overflow:"visible"}}><defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity="0.8"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs><path d={`${path} L${w},${h} L0,${h} Z`} fill={`url(#${gid})`} opacity={0.18}/><path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>{pts.map((p,i)=>i===pts.length-1&&<circle key={i} cx={p.x} cy={p.y} r={3} fill={color} stroke="#000" strokeWidth={1.5}/>)}</svg>;
}

function BarChart({labels,values,color,h=80}:{labels:string[];values:number[];color:string;h?:number}) {
  const max=Math.max(...values,1);
  return <div style={{display:"flex",alignItems:"flex-end",gap:4,height:h,paddingTop:8}}>{values.map((v,i)=><div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4,height:"100%",justifyContent:"flex-end"}}><span style={{fontSize:9,color:"rgba(128,128,128,0.6)",fontFamily:"'JetBrains Mono',monospace",lineHeight:1}}>{v>0?v:""}</span><div style={{width:"100%",borderRadius:"3px 3px 0 0",height:`${Math.max((v/max)*100,v>0?4:0)}%`,transition:`height 1s cubic-bezier(0.16,1,0.3,1) ${i*80}ms`,background:`linear-gradient(180deg,${color},${color}88)`}}/><span style={{fontSize:8,color:"rgba(128,128,128,0.5)",fontFamily:"'JetBrains Mono',monospace",lineHeight:1,textAlign:"center",whiteSpace:"nowrap"}}>{labels[i]}</span></div>)}</div>;
}

function Donut({segments,size=80,hole}:{segments:{value:number;color:string;label:string}[];size?:number;hole:string}) {
  const total=segments.reduce((s,x)=>s+x.value,0)||1;
  const r=(size-16)/2,cx=size/2,cy=size/2; let off=-90;
  const arcs=segments.map(seg=>{const angle=(seg.value/total)*360,start=off;off+=angle;const s={x:cx+r*Math.cos((start*Math.PI)/180),y:cy+r*Math.sin((start*Math.PI)/180)},e={x:cx+r*Math.cos(((start+angle)*Math.PI)/180),y:cy+r*Math.sin(((start+angle)*Math.PI)/180)};return{...seg,d:`M${cx},${cy} L${s.x},${s.y} A${r},${r},0,${angle>180?1:0},1,${e.x},${e.y} Z`};});
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>{arcs.map((a,i)=><path key={i} d={a.d} fill={a.color} opacity={0.85}/>)}<circle cx={cx} cy={cy} r={r*0.6} fill={hole}/></svg>;
}

function Evo({pct:p}:{pct:number}) {
  const up=p>=0;
  return <div style={{display:"inline-flex",alignItems:"center",gap:4,padding:"2px 8px",borderRadius:50,fontSize:10,fontWeight:700,background:up?"rgba(52,211,153,0.12)":"rgba(248,113,113,0.12)",color:up?"#34d399":"#f87171",border:`1px solid ${up?"rgba(52,211,153,0.25)":"rgba(248,113,113,0.25)"}`}}><span style={{fontSize:9}}>{up?"▲":"▼"}</span>{Math.abs(p)}% <span style={{fontWeight:400,opacity:.7}}>vs mois préc.</span></div>;
}

// ════════════════════════════════════════════════════════════════════════════
export default function Accueil() {
  const [data,    setData]    = useState<DashData|null>(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string|null>(null);
  const [time,    setTime]    = useState(new Date());
  const vw = useWindowWidth();
  const isMobile  = vw < 640;   // < 640px  : 1 colonne
  const isTablet  = vw < 1024;  // 640-1024 : 2 colonnes max
  // ≥ 1024   : layout complet
  //const isDesktop = vw >= 1024; 

  // Helpers grilles réactives
  //const cols1    = "1fr";
  const cols2    = isMobile ? "1fr" : "1fr 1fr";
  const cols4    = isMobile ? "1fr 1fr" : "repeat(4,1fr)";
  const cols3    = isMobile ? "1fr" : "repeat(3,1fr)";
  const colsEvo  = isMobile ? "1fr" : (isTablet ? "1fr" : "1.6fr 1fr");
  const padding  = isMobile ? "16px" : "28px 24px";
  const secPad   = isMobile ? "16px" : "24px";

  useEffect(()=>{ const t=setInterval(()=>setTime(new Date()),1000); return()=>clearInterval(t); },[]);
  const load = useCallback(async()=>{ setLoading(true);setError(null); try{setData(await apiFetch<DashData>(EP));}catch(e:any){setError(e.message);}finally{setLoading(false);} },[]);
  useEffect(()=>{load();},[]);

  // ── Thème Blanc (fixe) ────────────────────────────────────────────────────
  const TH = {
    pageBg:"transparent", gridColor:"#6b7280", gridOp:.06,
    glow:["rgba(99,102,241,0.06)","rgba(14,165,233,0.05)","rgba(139,92,246,0.04)"],
    titleGrad:"linear-gradient(90deg,#1e293b 0%,#6366f1 55%,#8b5cf6 100%)",
    accentBar:"linear-gradient(180deg,#374151,#6366f1,transparent)",
    clock:{bg:"rgba(99,102,241,0.07)",border:"rgba(99,102,241,0.2)",color:"#6366f1"},
    cardBg:"#ffffff", cardBorder:"#e5e7eb",
    sectionBg:"#ffffff",
    txtPrimary:"#0f172a", txtSub:"rgba(15,23,42,0.5)", txtMuted:"rgba(15,23,42,0.65)",
    donutHole:"#ffffff", scrollThumb:"rgba(99,102,241,0.25)",
    refreshHover:"rgba(99,102,241,0.08)", refreshC:"#6366f1",
    SEC:{ centres:{c:"#6366f1",b:"#6366f1"}, entreprises:{c:"#0ea5e9",b:"#0ea5e9"}, affectations:{c:"#10b981",b:"#10b981"}, geo:{c:"#8b5cf6",b:"#8b5cf6"}, evolution:{c:"#f59e0b",b:"#f59e0b"}, districts:{c:"#f59e0b",b:"#f59e0b"}, regions:{c:"#6366f1",b:"#6366f1"}, recent:{c:"#f59e0b",b:"#f59e0b"} },
    kpiC:["#6366f1","#0ea5e9","#10b981","#8b5cf6"], metricC:["#6366f1","#0ea5e9","#8b5cf6"],
  };
  const SEC = TH.SEC;

  if (loading) return <div style={{minHeight:"100vh",background:"#eef0f6",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:20,fontFamily:"'DM Sans',sans-serif"}}><Spin s={48} c="#6366f1"/><p style={{color:"rgba(0,0,0,0.35)",fontSize:12,fontFamily:"'JetBrains Mono',monospace",letterSpacing:"0.12em"}}>CHARGEMENT DES DONNÉES · OPISMS</p></div>;
  if (error)   return <div style={{minHeight:"100vh",background:"#eef0f6",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,fontFamily:"'DM Sans',sans-serif"}}><div style={{fontSize:36}}>⚠️</div><p style={{color:"#f87171",fontSize:13}}>{error}</p><button onClick={load} style={{padding:"8px 20px",borderRadius:50,background:"rgba(248,113,113,0.1)",color:"#f87171",border:"1px solid rgba(248,113,113,0.3)",cursor:"pointer",fontSize:12}}>Réessayer</button></div>;
  if (!data) return null;
  const D = data;

  const card  = (ex:object={})=>({ background:"#ffffff", border:"1px solid #e5e7eb", borderRadius:20, padding:"20px 22px", boxShadow:"0 2px 12px rgba(0,0,0,0.06)", ...ex });
  const secBx = (borderColor:string,ex:object={})=>({ background:"#ffffff", border:"1px solid #e5e7eb", borderRadius:isMobile?16:24, padding:secPad, boxShadow:"0 4px 24px rgba(0,0,0,0.07)", borderTop:`3px solid ${borderColor}`, overflow:"hidden", ...ex });
  const secHdr = (title:string, icon:string, ac:string) => {
    const negM = isMobile ? "-16px" : "-24px";
    return (
      <div style={{
        position:"relative",
        margin:`${negM} ${negM} 24px`,
        padding: secPad,
        borderRadius:`${isMobile?16:24}px ${isMobile?16:24}px 0 0`,
        overflow:"hidden",
        background:`${ac}07`,
        borderBottom:`1px solid ${ac}20`,
      }}>
        {/* Grille carreaux — visible uniquement dans l'en-tête */}
        <div style={{
          position:"absolute",inset:0,
          backgroundImage:`linear-gradient(rgba(0,0,0,0.045) 1px, transparent 1px),linear-gradient(90deg,rgba(0,0,0,0.045) 1px, transparent 1px)`,
          backgroundSize:"22px 22px",
          pointerEvents:"none",
        }}/>
        <div style={{position:"relative",zIndex:1,display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:40,height:40,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,background:"#ffffff",border:`1.5px solid ${ac}35`,boxShadow:`0 2px 10px ${ac}25`,flexShrink:0}}>{icon}</div>
          <div>
            <h3 style={{fontFamily:"'Syne',sans-serif",fontSize:15,fontWeight:800,color:TH.txtPrimary,margin:0,letterSpacing:"-0.01em"}}>{title}</h3>
            <div style={{width:28,height:2,background:`linear-gradient(90deg,${ac},transparent)`,borderRadius:2,marginTop:3}}/>
          </div>
        </div>
      </div>
    );
  };
  const kpiBox=(label:string,value:number,sub:string,color:string,icon:string,sparkData?:number[],delay=0)=>(
    <div style={{...card({padding:"18px 20px",animation:`ac-up .5s ease ${delay}s both`,position:"relative",overflow:"hidden",cursor:"pointer",transition:"all .2s"})}}
      onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.borderColor=`${color}40`;(e.currentTarget as HTMLElement).style.background=`${color}06`;(e.currentTarget as HTMLElement).style.transform="translateY(-2px)";(e.currentTarget as HTMLElement).style.boxShadow=`0 8px 24px ${color}20`;}}
      onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.borderColor="#e5e7eb";(e.currentTarget as HTMLElement).style.background="#ffffff";(e.currentTarget as HTMLElement).style.transform="translateY(0)";(e.currentTarget as HTMLElement).style.boxShadow="0 2px 12px rgba(0,0,0,0.06)";}}>  
      <div style={{position:"absolute",top:-20,right:-20,width:80,height:80,borderRadius:"50%",background:`${color}12`,filter:"blur(24px)",pointerEvents:"none"}}/>
      <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",gap:8}}>
        <div style={{flex:1}}>
          <div style={{fontSize:11,color:TH.txtMuted,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:8}}>{label}</div>
          <div style={{fontFamily:"'Syne',sans-serif",fontSize:28,fontWeight:800,color,lineHeight:1,marginBottom:4}}><Counter to={value}/></div>
          <div style={{fontSize:10,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace"}}>{sub}</div>
        </div>
        <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:8}}>
          <div style={{fontSize:20}}>{icon}</div>
          {sparkData&&sparkData.length>1&&!isMobile&&<Sparkline data={sparkData} color={color} w={80} h={32}/>}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        .AC{font-family:'DM Sans',sans-serif;}
        @keyframes ac-spin{to{transform:rotate(360deg)}}
        @keyframes ac-up{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}

        .ac-title{
          font-family:'Syne',sans-serif !important;
          font-size:30px !important;
          font-weight:800 !important;
          margin:0 !important;
          letter-spacing:-0.02em !important;
          background:linear-gradient(90deg,#1e293b 0%,#6366f1 55%,#8b5cf6 100%) !important;
          -webkit-background-clip:text !important;
          -webkit-text-fill-color:transparent !important;
          background-clip:text !important;
          color:transparent !important;
          display:inline-block;
        }
        /* Curseur doigt sur toutes les surfaces interactives */
        [data-card]{cursor:pointer;transition:transform .15s ease,box-shadow .15s ease;}
        [data-card]:hover{transform:translateY(-2px);}
        ::-webkit-scrollbar{width:4px;height:4px;}
        /* ── RESPONSIVE ─────────────────────────────── */
        @media(max-width:639px){
          .ac-title{ font-size:22px !important; }
          .ac-header{ flex-direction:column !important; align-items:flex-start !important; gap:12px !important; }
          .ac-clock{ display:none !important; }
          .ac-kpi-num{ font-size:22px !important; }
          .ac-section-inner-grid{ grid-template-columns:1fr 1fr !important; }
          .ac-hide-mobile{ display:none !important; }
          .ac-evo-grid{ grid-template-columns:1fr !important; }
        }
        @media(min-width:640px) and (max-width:1023px){
          .ac-title{ font-size:26px !important; }
          .ac-clock-date{ display:none !important; }
        }
        @media(min-width:1024px){
          .ac-clock{ display:flex !important; }
        }
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:rgba(99,102,241,0.3);border-radius:4px;}
      `}</style>

      <div className="AC" style={{minHeight:"100%",background:"#ffffff",border:"1px solid #e5e7eb",borderRadius:8,padding:0,position:"relative",overflow:"hidden"}}>

        {/* Fond */}
        <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:0}}>
          <div style={{position:"absolute",top:-200,left:-200,width:600,height:600,borderRadius:"50%",background:`radial-gradient(circle,${TH.glow[0]} 0%,transparent 70%)`,transition:"background .5s"}}/>
          <div style={{position:"absolute",bottom:-200,right:-200,width:500,height:500,borderRadius:"50%",background:`radial-gradient(circle,${TH.glow[1]} 0%,transparent 70%)`,transition:"background .5s"}}/>
          <div style={{position:"absolute",top:"40%",left:"60%",width:300,height:300,borderRadius:"50%",background:`radial-gradient(circle,${TH.glow[2]} 0%,transparent 70%)`,transition:"background .5s"}}/>

        </div>

        <div style={{position:"relative",zIndex:1,maxWidth:1400,margin:"0 auto",padding:padding,transition:"padding .3s"}}>

          {/* ── HEADER ── */}
          <div className="ac-header" style={{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:16,marginBottom:20,animation:"ac-up .4s ease both"}}>
            <div>
              <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                <div style={{width:3,height:38,borderRadius:3,background:TH.accentBar,transition:"background .5s"}}/>
                <div>
                  <h1 className="ac-title">Tableau de Bord</h1>
                  <p style={{fontSize:11,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace",margin:"2px 0 0 2px",letterSpacing:"0.1em"}}>O P I S M S · C Ô T E D ' I V O I R E</p>
                </div>
              </div>
            </div>
            <div className="ac-clock" style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{padding:"10px 18px",borderRadius:14,background:TH.clock.bg,border:`1px solid ${TH.clock.border}`,textAlign:"right",transition:"all .4s"}}>
                <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:20,fontWeight:500,color:TH.clock.color,lineHeight:1,letterSpacing:"0.04em",transition:"color .4s"}}>{time.toLocaleTimeString("fr-FR")}</div>
                <div className="ac-clock-date" style={{fontSize:10,color:TH.txtSub,marginTop:2}}>{time.toLocaleDateString("fr-FR",{weekday:"long",day:"2-digit",month:"long",year:"numeric"})}</div>
              </div>
              <button onClick={load} title="Actualiser"
                style={{width:42,height:42,borderRadius:12,display:"flex",alignItems:"center",justifyContent:"center",background:TH.cardBg,border:`1px solid ${TH.cardBorder}`,cursor:"pointer",color:TH.txtSub,fontSize:18,transition:"all .2s"}}
                onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background="rgba(99,102,241,0.1)";(e.currentTarget as HTMLElement).style.color="#6366f1";}}
                onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background="#ffffff";(e.currentTarget as HTMLElement).style.color="rgba(0,0,0,0.35)";}}>↺</button>
            </div>
          </div>



          {/* KPI HERO */}
          <div style={{display:"grid",gridTemplateColumns:cols4,gap:isMobile?10:14,marginBottom:28}}>
            {[
              {label:"Centres",           value:D.kpis.total_centres,     sub:"enregistrés",  icon:"🏥",spark:D.evolution.centres},
              {label:"Entreprises",        value:D.kpis.total_entreprises, sub:"utilisateurs", icon:"🏢",spark:D.evolution.cumul_entreprises},
              {label:"Affectations",       value:D.kpis.aff_actives,       sub:"actives",      icon:"🔗",spark:D.evolution.cumul_affectations},
              {label:"Districts couverts", value:D.geo.districts_couverts, sub:`sur ${D.geo.total_districts}`,icon:"🗺️",spark:[]},
            ].map((k,i)=>kpiBox(k.label,k.value,k.sub,TH.kpiC[i],k.icon,k.spark,i*.07))}
          </div>

          {/* MÉTRIQUES */}
          <div style={{display:"grid",gridTemplateColumns:cols3,gap:isMobile?10:14,marginBottom:36}}>
            {[
              {label:"Taux d'affectation centres",value:D.kpis.taux_affectation},
              {label:"Centres géolocalisés GPS",  value:D.kpis.taux_gps},
              {label:"Districts couverts",        value:D.geo.taux_districts},
            ].map((m,i)=>(
              <div key={i} style={{...card({padding:"16px 20px",animation:`ac-up .5s ease ${.28+i*.07}s both`,background:"#ffffff"})}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                  <span style={{fontSize:11,color:TH.txtMuted,fontWeight:600}}>{m.label}</span>
                  <span style={{fontFamily:"'Syne',sans-serif",fontSize:18,fontWeight:800,color:TH.metricC[i]}}>{m.value}%</span>
                </div>
                <Bar value={m.value} color={TH.metricC[i]} delay={i*100}/>
              </div>
            ))}
          </div>

          {/* ROW 1 */}
          <div style={{display:"grid",gridTemplateColumns:cols2,gap:isMobile?14:20,marginBottom:20}}>
            {/* CENTRES */}
            <div style={{...secBx(SEC.centres.b,{animation:"ac-up .5s ease .1s both"})}}>
              {secHdr("Centres","🏥",SEC.centres.c)}
              <div className="ac-section-inner-grid" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:20}}>
                {[{l:"Total",v:D.kpis.total_centres,c:TH.kpiC[0],i:"🏥"},{l:"Affectés",v:D.kpis.centres_affectes,c:TH.kpiC[1],i:"🔗"},{l:"GPS",v:D.kpis.centres_avec_gps,c:TH.kpiC[2],i:"📍"},{l:"SMS",v:D.kpis.centres_sms,c:TH.kpiC[3],i:"📱"}].map((s,i)=>(
                  <div key={i} data-card="" style={{background:TH.cardBg,border:`2px solid ${s.c}`,borderRadius:14,padding:"14px 16px",display:"flex",alignItems:"center",gap:12,transition:"all .2s",boxShadow:"0 2px 10px rgba(0,0,0,0.08)"}}>
                    <div style={{width:36,height:36,borderRadius:10,background:`${s.c}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>{s.i}</div>
                    <div><div style={{fontFamily:"'Syne',sans-serif",fontSize:20,fontWeight:800,color:s.c,lineHeight:1}}><Counter to={s.v}/></div><div style={{fontSize:10,color:TH.txtMuted,marginTop:2}}>{s.l}</div></div>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",alignItems:"center",gap:20}}>
                {!isMobile&&<Donut size={90} hole={TH.donutHole} segments={D.centres.par_nature.map((n,i)=>({value:n.nb,color:NATURE_C[i%4],label:n.label}))}/>}
                <div style={{flex:1,display:"flex",flexDirection:"column",gap:7}}>
                  {D.centres.par_nature.map((n,i)=>(
                    <div key={i}><div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:11,color:NATURE_C[i%4],fontWeight:600}}>{n.label}</span><span style={{fontSize:11,color:TH.txtMuted,fontFamily:"'JetBrains Mono',monospace"}}>{n.nb} <span style={{opacity:.5}}>({pct(n.nb,D.kpis.total_centres)}%)</span></span></div><Bar value={pct(n.nb,D.kpis.total_centres)} color={NATURE_C[i%4]} delay={i*80} height={4}/></div>
                  ))}
                </div>
              </div>
            </div>
            {/* ENTREPRISES */}
            <div style={{...secBx(SEC.entreprises.b,{animation:"ac-up .5s ease .17s both"})}}>
              {secHdr("Entreprises","🏢",SEC.entreprises.c)}
              <div className="ac-section-inner-grid" style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:20}}>
                {[{l:"Total",v:D.kpis.total_entreprises,c:TH.kpiC[0],i:"🏢"},{l:"Affectées",v:D.kpis.entreprises_affectees,c:TH.kpiC[1],i:"✅"},{l:"Sans centre",v:D.kpis.entreprises_sans_aff,c:TH.kpiC[2],i:"⏳"},{l:"Ce mois",v:D.entreprises.ce_mois,c:TH.kpiC[3],i:"✨"}].map((s,i)=>(
                  <div key={i} data-card="" style={{background:TH.cardBg,border:`2px solid ${s.c}`,borderRadius:14,padding:"14px 16px",display:"flex",alignItems:"center",gap:12,transition:"all .2s",boxShadow:"0 2px 10px rgba(0,0,0,0.08)"}}>
                    <div style={{width:36,height:36,borderRadius:10,background:`${s.c}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>{s.i}</div>
                    <div><div style={{fontFamily:"'Syne',sans-serif",fontSize:20,fontWeight:800,color:s.c,lineHeight:1}}><Counter to={s.v}/></div><div style={{fontSize:10,color:TH.txtMuted,marginTop:2}}>{s.l}</div></div>
                  </div>
                ))}
              </div>
              <div style={{marginBottom:12}}><Evo pct={D.entreprises.evolution_pct}/></div>
              <div style={{display:"flex",flexDirection:"column",gap:7}}>
                {D.entreprises.par_role.slice(0,4).map((r,i)=>(
                  <div key={i}><div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}><span style={{fontSize:11,color:ROLE_C[i%6],fontWeight:600}}>{r.role||"—"}</span><span style={{fontSize:11,color:TH.txtMuted,fontFamily:"'JetBrains Mono',monospace"}}>{r.nb}</span></div><Bar value={pct(r.nb,D.kpis.total_entreprises)} color={ROLE_C[i%6]} delay={i*80} height={4}/></div>
                ))}
              </div>
            </div>
          </div>

          {/* ROW 2 */}
          <div style={{display:"grid",gridTemplateColumns:cols2,gap:isMobile?14:20,marginBottom:20}}>
            {/* AFFECTATIONS */}
            <div style={{...secBx(SEC.affectations.b,{animation:"ac-up .5s ease .24s both"})}}>
              {secHdr("Affectations","🔗",SEC.affectations.c)}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:20}}>
                {[{l:"Actives",v:D.kpis.aff_actives,c:"#34d399"},{l:"Inactives",v:D.kpis.aff_inactives,c:"#f87171"},{l:"Ce mois",v:D.affectations.ce_mois,c:SEC.affectations.c}].map((s,i)=>(
                  <div key={i} data-card="" style={{background:TH.cardBg,border:`2px solid ${s.c}`,borderRadius:12,padding:"12px 14px",textAlign:"center",transition:"all .2s",boxShadow:"0 2px 10px rgba(0,0,0,0.08)"}}>
                    <div style={{fontFamily:"'Syne',sans-serif",fontSize:22,fontWeight:800,color:s.c}}><Counter to={s.v}/></div>
                    <div style={{fontSize:10,color:TH.txtMuted,marginTop:3}}>{s.l}</div>
                  </div>
                ))}
              </div>
              <div style={{marginBottom:16}}><Evo pct={D.affectations.evolution_pct}/></div>
              <p style={{fontSize:10,color:TH.txtSub,textTransform:"uppercase",letterSpacing:"0.1em",fontWeight:700,marginBottom:10}}>Top centres</p>
              <div style={{display:"flex",flexDirection:"column",gap:8,maxHeight:180,overflowY:"auto"}}>
                {D.affectations.top_centres.map((t,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10}}>
                    <div style={{width:20,height:20,borderRadius:6,background:`${SEC.affectations.c}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800,color:SEC.affectations.c,flexShrink:0}}>{i+1}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:11,color:TH.txtPrimary,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.nom}</div>
                      <Bar value={pct(t.nb_entreprises,D.affectations.top_centres[0]?.nb_entreprises||1)} color={SEC.affectations.c} height={3} delay={i*50}/>
                    </div>
                    <div style={{fontFamily:"'JetBrains Mono',monospace",fontSize:11,color:SEC.affectations.c,fontWeight:700,flexShrink:0}}>{t.nb_entreprises}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* GÉOGRAPHIE */}
            <div style={{...secBx(SEC.geo.b,{animation:"ac-up .5s ease .31s both"})}}>
              {secHdr("Géographie","🗺️",SEC.geo.c)}
              <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:20}}>
                {[
                  {l:"Régions",  total:D.geo.total_regions,  couverts:D.geo.regions_couvertes,  taux:D.geo.taux_regions,  c:"#fb923c"},
                  {l:"Districts",total:D.geo.total_districts,couverts:D.geo.districts_couverts, taux:D.geo.taux_districts,c:"#fbbf24"},
                  {l:"Villes",   total:D.geo.total_villes,   couverts:D.geo.total_villes,       taux:100,                 c:"#38bdf8"},
                  {l:"Communes", total:D.geo.total_communes, couverts:D.geo.total_communes,     taux:100,                 c:"#34d399"},
                  {l:"Quartiers",total:D.geo.total_quartiers,couverts:D.geo.total_quartiers,    taux:100,                 c:"#e879f9"},
                ].map((g,i)=>(
                  <div key={i}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:3}}><span style={{fontSize:11,color:g.c,fontWeight:600}}>{g.l}</span><div style={{display:"flex",gap:8,alignItems:"center"}}><span style={{fontSize:10,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace"}}>{g.couverts}/{g.total}</span><span style={{fontSize:10,color:g.c,fontWeight:700,fontFamily:"'JetBrains Mono',monospace"}}>{g.taux}%</span></div></div><Bar value={g.taux} color={g.c} delay={i*70} height={5}/></div>
                ))}
              </div>
              <p style={{fontSize:10,color:TH.txtSub,textTransform:"uppercase",letterSpacing:"0.1em",fontWeight:700,marginBottom:10}}>Couverture par région</p>
              <div style={{display:"flex",flexDirection:"column",gap:7,maxHeight:150,overflowY:"auto"}}>
                {D.geo.couverture_regions.slice(0,6).map((r,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10}}>
                    <div style={{width:6,height:6,borderRadius:"50%",background:SEC.geo.c,flexShrink:0}}/>
                    <span style={{flex:1,fontSize:11,color:TH.txtPrimary,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.region??"—"}</span>
                    <span style={{fontSize:10,fontFamily:"'JetBrains Mono',monospace",color:"#fb923c"}}>{r.nb_centres} ctrs</span>
                    <span style={{fontSize:10,fontFamily:"'JetBrains Mono',monospace",color:"#34d399"}}>{r.nb_entreprises} ent.</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ROW 3 */}
          <div style={{display:"grid",gridTemplateColumns:colsEvo,gap:isMobile?14:20,marginBottom:20}}>
            {/* ÉVOLUTION */}
            <div style={{...secBx(SEC.evolution.b,{animation:"ac-up .5s ease .38s both"})}}>
              {secHdr("Évolution mensuelle","📈",SEC.evolution.c)}
              <div style={{display:"flex",gap:16,marginBottom:20}}>
                {[{l:"Entreprises",c:"#34d399"},{l:"Affectations",c:"#38bdf8"},{l:"Centres",c:"#fb923c"}].map((s,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:10,height:3,borderRadius:2,background:s.c}}/><span style={{fontSize:10,color:TH.txtMuted}}>{s.l}</span></div>
                ))}
              </div>
              <div style={{height:160,display:"flex",alignItems:"flex-end",gap:6,paddingBottom:24,position:"relative"}}>
                {[0,25,50,75,100].map(p=>(
                  <div key={p} style={{position:"absolute",left:0,right:0,bottom:`${p/100*136+24}px`,height:1,background:"rgba(0,0,0,0.05)",zIndex:0}}>
                    <span style={{position:"absolute",left:0,top:-8,fontSize:8,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace"}}>{p}%</span>
                  </div>
                ))}
                {D.evolution.labels.map((lbl,i)=>{
                  const max=Math.max(...D.evolution.entreprises,...D.evolution.affectations,...D.evolution.centres,1);
                  return (
                    <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2,height:"100%",justifyContent:"flex-end",position:"relative",zIndex:1}}>
                      <div style={{display:"flex",gap:2,alignItems:"flex-end",height:136,width:"100%"}}>
                        {[{v:D.evolution.entreprises[i],c:"#34d399"},{v:D.evolution.affectations[i],c:"#38bdf8"},{v:D.evolution.centres[i],c:"#fb923c"}].map((s,j)=><div key={j} title={`${s.v}`} style={{flex:1,borderRadius:"3px 3px 0 0",background:`linear-gradient(180deg,${s.c},${s.c}66)`,height:Math.max((s.v/max)*136,s.v>0?3:0),transition:`height 1.1s cubic-bezier(0.16,1,0.3,1) ${(i*3+j)*60}ms`,boxShadow:s.v>0?`0 0 6px ${s.c}40`:""}}/>)}
                      </div>
                      <span style={{fontSize:8,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace",textAlign:"center",whiteSpace:"nowrap"}}>{fmtMois(lbl)}</span>
                    </div>
                  );
                })}
              </div>
              <div className="ac-evo-grid" style={{display:"grid",gridTemplateColumns:isMobile?"1fr":"1fr 1fr",gap:12,marginTop:8}}>
                {[{l:"Cumul Entreprises",data:D.evolution.cumul_entreprises,c:"#34d399"},{l:"Cumul Affectations",data:D.evolution.cumul_affectations,c:"#38bdf8"}].map((s,i)=>(
                  <div key={i} style={{background:"#f9fafb",border:"1px solid #e5e7eb",borderRadius:12,padding:"12px 14px",boxShadow:"0 1px 4px rgba(0,0,0,0.05)"}}>
                    <div style={{fontSize:10,color:TH.txtSub,marginBottom:8}}>{s.l}</div>
                    <Sparkline data={s.data} color={s.c} w={120} h={36}/>
                    <div style={{fontFamily:"'Syne',sans-serif",fontSize:16,fontWeight:800,color:s.c,marginTop:4}}>{(s.data[s.data.length-1]??0).toLocaleString("fr-FR")}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* ACTIVITÉ RÉCENTE */}
            <div style={{...secBx(SEC.recent.b,{animation:"ac-up .5s ease .45s both"})}}>
              {secHdr("Activité récente","⚡",SEC.recent.c)}
              <p style={{fontSize:10,color:TH.txtSub,textTransform:"uppercase",letterSpacing:"0.1em",fontWeight:700,marginBottom:10}}>Dernières entreprises</p>
              <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:20}}>
                {D.recents.entreprises.slice(0,4).map((e,i)=>(
                  <div key={i} data-card="" style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:12,background:"#f9fafb",border:"1px solid #e5e7eb",transition:"all .2s",boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
                    <div style={{width:30,height:30,borderRadius:8,background:`${SEC.entreprises.c}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,color:SEC.entreprises.c,flexShrink:0}}>{(e.nom||"?")[0].toUpperCase()}</div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:11,fontWeight:600,color:TH.txtPrimary,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.nom}</div><div style={{fontSize:9,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace"}}>{e.login}</div></div>
                    <div style={{fontSize:9,color:TH.txtSub,flexShrink:0,textAlign:"right"}}>{fmtDate(e.date)}</div>
                  </div>
                ))}
              </div>
              <p style={{fontSize:10,color:TH.txtSub,textTransform:"uppercase",letterSpacing:"0.1em",fontWeight:700,marginBottom:10}}>Dernières affectations</p>
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {D.recents.affectations.slice(0,4).map((a,i)=>(
                  <div key={i} data-card="" style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:12,background:"#f9fafb",border:"1px solid #e5e7eb",transition:"all .2s",boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
                    <div style={{width:6,height:6,borderRadius:"50%",background:a.statut?"#34d399":"#f87171",flexShrink:0,boxShadow:`0 0 6px ${a.statut?"#34d399":"#f87171"}80`}}/>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:11,fontWeight:600,color:TH.txtPrimary,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{a.entreprise}</div><div style={{fontSize:9,color:SEC.affectations.c,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>→ {a.centre}</div></div>
                    <div style={{fontSize:9,color:TH.txtSub,flexShrink:0,textAlign:"right"}}>{fmtDate(a.date)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ROW 4 */}
          <div style={{display:"grid",gridTemplateColumns:cols2,gap:isMobile?14:20,marginBottom:20}}>
            {/* TOP DISTRICTS */}
            <div style={{...secBx(SEC.districts.b,{animation:"ac-up .5s ease .52s both"})}}>
              {secHdr("Top Districts","📊",SEC.districts.c)}
              <div style={{display:"flex",flexDirection:"column",gap:10}}>
                {D.centres.par_district.slice(0,8).map((d,i)=>{
                  const max=D.centres.par_district[0]?.nb||1;
                  return (
                    <div key={i} style={{display:"flex",alignItems:"center",gap:12}}>
                      <div style={{width:22,height:22,borderRadius:7,background:`${SEC.districts.c}30`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800,color:SEC.districts.c,flexShrink:0}}>{i+1}</div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                          <span style={{fontSize:11,color:TH.txtPrimary,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"60%"}}>{d.district??"—"}</span>
                          <span style={{fontSize:10,color:TH.txtSub,flexShrink:0}}>{d.region??"—"}</span>
                        </div>
                        <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{flex:1}}><Bar value={pct(d.nb,max)} color={SEC.districts.c} delay={i*50} height={4}/></div><span style={{fontSize:10,fontFamily:"'JetBrains Mono',monospace",color:SEC.districts.c,fontWeight:700,flexShrink:0}}>{d.nb}</span></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {/* CENTRES PAR RÉGION */}
            <div style={{...secBx(SEC.regions.b,{animation:"ac-up .5s ease .59s both"})}}>
              {secHdr("Centres par Région","🌍",SEC.regions.c)}
              <BarChart labels={D.centres.par_region.map(r=>(r.region??"—").split(" ")[0])} values={D.centres.par_region.map(r=>r.nb)} color={SEC.regions.c} h={110}/>
              <div style={{display:"flex",flexDirection:"column",gap:6,marginTop:12}}>
                {D.centres.par_region.slice(0,4).map((r,i)=>(
                  <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span style={{fontSize:11,color:TH.txtPrimary,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"70%"}}>{r.region??"—"}</span>
                    <span style={{fontSize:11,fontFamily:"'JetBrains Mono',monospace",color:SEC.regions.c,fontWeight:700}}>{r.nb}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div style={{textAlign:"center",padding:"20px 0 8px",animation:"ac-up .5s ease .6s both"}}>
            <p style={{fontSize:10,color:TH.txtSub,fontFamily:"'JetBrains Mono',monospace",letterSpacing:"0.1em"}}>
              OPISMS · DONNÉES ACTUALISÉES LE {D.meta.generated_at} · CÔTE D'IVOIRE
            </p>
          </div>
        </div>
      </div>
    </>
  );
}