// src/pages/centres/CentreAjouter.tsx
// Ajout d'un centre — design adapté fond blanc, structuré en 2 sections claires

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import React from "react";

const API_BASE =
  (import.meta.env.VITE_API_BASE as string) ??
  "https://opisms.com/stat/backend/api/";

const EP = "centres/ajouter_centre.php";

async function apiFetch<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) },
  });
  const json = await res.json();
  if (!res.ok || !json.success) throw new Error(json.message ?? `HTTP ${res.status}`);
  return json.data as T;
}

interface GeoRow { id: number; nom: string; lat: string; lon: string; }
interface LevelState {
  list: GeoRow[]; sel: GeoRow | null; loading: boolean;
  lat: string; lon: string; gpsing: boolean; open: boolean; q: string;
}

const LEVELS = [
  { key: "region",   label: "Région",   color: "#fb923c", req: true  },
  { key: "district", label: "District", color: "#f59e0b", req: true  },
  { key: "ville",    label: "Ville",    color: "#3b82f6", req: true  },
  { key: "commune",  label: "Commune",  color: "#10b981", req: false },
  { key: "quartier", label: "Quartier", color: "#8b5cf6", req: false },
] as const;

// ── Vraies icônes SVG par niveau: const LEVEL_ICONS: Record<string, (c: string) => JSX.Element> ──────────────────────────────────────────
const LEVEL_ICONS: Record<string, (c: string) => React.ReactNode> = {
  region: (c) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8">
      <path d="M3 6l9-4 9 4v12l-9 4-9-4V6z" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M12 2v20M3 6l9 4 9-4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ),
  district: (c) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8">
      <path d="M9 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M15 20h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4" strokeLinecap="round" strokeLinejoin="round"/>
      <rect x="9" y="4" width="6" height="16" rx="1"/>
    </svg>
  ),
  ville: (c) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8">
      <path d="M3 21h18M3 21V7l9-4 9 4v14" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 21V11h6v10" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M12 7v.01" strokeLinecap="round"/>
    </svg>
  ),
  commune: (c) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 22V12h6v10" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  ),
  quartier: (c) => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8">
      <circle cx="12" cy="12" r="3"/>
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round"/>
      <path d="M4.93 4.93l2.12 2.12M16.95 16.95l2.12 2.12M4.93 19.07l2.12-2.12M16.95 7.05l2.12-2.12" strokeLinecap="round"/>
    </svg>
  ),
};

type Setter = React.Dispatch<React.SetStateAction<LevelState>>;

const EMPTY: LevelState = { list: [], sel: null, loading: false, lat: "", lon: "", gpsing: false, open: false, q: "" };

const NATURE_OPTS = [
  { v: 1, l: "Public",     e: "🏛️", c: "#10b981", bg: "#f0fdf4", border: "#a7f3d0" },
  { v: 2, l: "Semi-privé", e: "🏢", c: "#f59e0b", bg: "#fffbeb", border: "#fde68a" },
  { v: 3, l: "Privé",      e: "🏠", c: "#ec4899", bg: "#fdf2f8", border: "#fbcfe8" },
  { v: 4, l: "École",      e: "🎓", c: "#8b5cf6", bg: "#f5f3ff", border: "#ddd6fe" },
] as const;

const hasCoords = (lat: string, lon: string) => !!lat && !!lon && lat !== "0" && lon !== "0";
const upd = (set: Setter, patch: Partial<LevelState>) => set(p => ({ ...p, ...patch }));

const Spin = ({ c = "#fb923c", s = 14 }: { c?: string; s?: number }) => (
  <div style={{ width: s, height: s, borderRadius: "50%", border: `2px solid ${c}30`, borderTopColor: c, animation: "ca-spin .7s linear infinite", flexShrink: 0 }} />
);

function Toast({ msg, type, onClose }: { msg: string; type: "ok" | "err"; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 4000); return () => clearTimeout(t); }, [onClose]);
  const ok = type === "ok";
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 400, display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", borderRadius: 16, fontSize: 13, fontWeight: 600, animation: "ca-toast .3s ease", background: "#fff", border: `1px solid ${ok ? "#fb923c40" : "#f8717140"}`, color: ok ? "#fb923c" : "#ef4444", boxShadow: `0 8px 32px ${ok ? "rgba(251,146,60,0.15)" : "rgba(239,68,68,0.12)"}` }}>
      <div style={{ width: 22, height: 22, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900, background: ok ? "#fff7ed" : "#fef2f2", border: `1px solid ${ok ? "#fb923c30" : "#f8717130"}` }}>{ok ? "✓" : "✕"}</div>
      {msg}
      <button type="button" onClick={onClose} style={{ opacity: .35, cursor: "pointer", marginLeft: 6, fontSize: 18, lineHeight: 1, background: "none", border: "none", color: "inherit" }}>×</button>
    </div>
  );
}

function GpsFields({ lat, lon, accent, gpsing, onChange, onGps }: { lat: string; lon: string; accent: string; gpsing: boolean; onChange: (lat: string, lon: string) => void; onGps: () => void; }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, alignItems: "end", marginTop: 10 }}>
      {[
        { v: lat, ph: "6.8273",  lbl: "Latitude",  pfx: "LAT", cb: (val: string) => onChange(val, lon) },
        { v: lon, ph: "-5.2893", lbl: "Longitude", pfx: "LON", cb: (val: string) => onChange(lat, val) },
      ].map(f => (
        <div key={f.pfx}>
          <label style={{ display: "block", fontSize: 9, letterSpacing: ".1em", textTransform: "uppercase" as const, fontWeight: 700, color: "#9ca3af", marginBottom: 5 }}>{f.lbl}</label>
          <div style={{ position: "relative" }}>
            <span style={{ position: "absolute", left: 9, top: "50%", transform: "translateY(-50%)", fontSize: 8, fontFamily: "'JetBrains Mono',monospace", color: "#d1d5db", pointerEvents: "none" }}>{f.pfx}</span>
            <input type="text" value={f.v} placeholder={f.ph} onChange={e => f.cb(e.target.value)}
              style={{ width: "100%", padding: "8px 8px 8px 28px", borderRadius: 9, fontSize: 11, background: "#fff", border: `1px solid ${accent}30`, color: "#374151", outline: "none", fontFamily: "'JetBrains Mono',monospace", boxSizing: "border-box" as const, transition: "all .2s" }}
              onFocus={e => { e.target.style.borderColor = `${accent}70`; e.target.style.boxShadow = `0 0 0 3px ${accent}15`; }}
              onBlur={e => { e.target.style.borderColor = `${accent}30`; e.target.style.boxShadow = "none"; }} />
          </div>
        </div>
      ))}
      <button type="button" onClick={onGps} disabled={gpsing}
        style={{ height: 36, padding: "0 12px", borderRadius: 9, display: "flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 700, cursor: gpsing ? "wait" : "pointer", background: gpsing ? "#f3f4f6" : `${accent}12`, border: `1px solid ${gpsing ? "#e5e7eb" : `${accent}35`}`, color: gpsing ? "#9ca3af" : accent, transition: "all .2s", whiteSpace: "nowrap" as const, flexShrink: 0 }}>
        {gpsing ? <Spin c={accent} s={12} /> : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" /></svg>}
        {gpsing ? "…" : "GPS"}
      </button>
    </div>
  );
}

function GeoDropdown({ list, sel, loading, q, open, accent, placeholder, onToggle, onQ, onPick }: { list: GeoRow[]; sel: GeoRow | null; loading: boolean; q: string; open: boolean; accent: string; placeholder: string; onToggle: () => void; onQ: (v: string) => void; onPick: (r: GeoRow) => void; }) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const filtered = list.filter(r => r.nom.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    if (open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + window.scrollY + 4, left: r.left + window.scrollX, width: r.width });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (btnRef.current?.contains(e.target as Node)) return;
      if (panelRef.current?.contains(e.target as Node)) return;
      onToggle();
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open, onToggle]);

  const panel = pos && open ? createPortal(
    <div ref={panelRef} style={{ position: "absolute", top: pos.top, left: pos.left, width: pos.width, zIndex: 999999, borderRadius: 12, overflow: "hidden", background: "#fff", border: `1px solid ${accent}40`, boxShadow: `0 16px 40px rgba(0,0,0,0.12), 0 0 0 1px ${accent}15`, animation: "ca-drop .15s ease", fontFamily: "'DM Sans',sans-serif" }}>
      <div style={{ padding: "8px 10px", borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, background: "#fff", borderRadius: 8, padding: "6px 10px", border: "1px solid #e5e7eb" }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
          <input autoFocus value={q} onChange={e => onQ(e.target.value)} placeholder="Rechercher..." style={{ background: "transparent", border: "none", outline: "none", color: "#374151", fontSize: 12, flex: 1, caretColor: accent }} />
          {q && <button type="button" onClick={() => onQ("")} style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 15, lineHeight: 1, padding: 0 }}>×</button>}
        </div>
      </div>
      <div style={{ maxHeight: 240, overflowY: "auto", background: "#fff" }}>
        {filtered.length === 0
          ? <p style={{ padding: "20px", textAlign: "center", fontSize: 12, color: "#9ca3af", fontStyle: "italic" }}>Aucun résultat</p>
          : filtered.map((r, i) => {
            const isSel = sel?.id === r.id;
            return (
              <div key={r.id} onClick={() => onPick(r)}
                style={{ padding: "10px 14px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", background: isSel ? `${accent}10` : "#fff", borderBottom: i < filtered.length - 1 ? "1px solid #f3f4f6" : "none" }}
                onMouseEnter={e => { if (!isSel) (e.currentTarget as HTMLElement).style.background = "#f9fafb"; }}
                onMouseLeave={e => { if (!isSel) (e.currentTarget as HTMLElement).style.background = "#fff"; }}>
                <div>
                  <p style={{ fontSize: 13, color: isSel ? accent : "#1f2937", fontWeight: isSel ? 700 : 400 }}>{r.nom}</p>
                  {hasCoords(r.lat, r.lon) && <p style={{ fontSize: 9, fontFamily: "'JetBrains Mono',monospace", color: "#9ca3af", marginTop: 1 }}>{parseFloat(r.lat).toFixed(4)}, {parseFloat(r.lon).toFixed(4)}</p>}
                </div>
                {isSel && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={accent} strokeWidth="2.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </div>
            );
          })}
      </div>
      <div style={{ padding: "6px 14px", borderTop: "1px solid #f3f4f6", background: "#fafafa", display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontSize: 9, fontFamily: "'JetBrains Mono',monospace", color: "#d1d5db" }}>{filtered.length} résultat{filtered.length !== 1 ? "s" : ""}</span>
        {q && <span style={{ fontSize: 9, color: accent, fontFamily: "'JetBrains Mono',monospace" }}>«{q}»</span>}
      </div>
    </div>, document.body) : null;

  return (
    <div style={{ position: "relative" }}>
      <button ref={btnRef} type="button" onClick={onToggle}
        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 10, fontSize: 13, fontWeight: sel ? 600 : 400, textAlign: "left" as const, cursor: loading ? "wait" : "pointer", background: sel ? `${accent}08` : "#fff", border: `1px solid ${sel ? `${accent}40` : "#d1d5db"}`, color: sel ? "#1f2937" : "#9ca3af", transition: "all .18s", fontFamily: "'DM Sans',sans-serif", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }}>
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{loading ? "Chargement..." : sel ? sel.nom : placeholder}</span>
        {loading ? <Spin c={accent} s={13} /> : <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={sel ? accent : "#d1d5db"} strokeWidth="2.5" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .18s", flexShrink: 0 }}><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </button>
      {panel}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
export default function CentreAjouter() {
  const [region,   setRegion]   = useState<LevelState>({ ...EMPTY });
  const [district, setDistrict] = useState<LevelState>({ ...EMPTY });
  const [ville,    setVille]    = useState<LevelState>({ ...EMPTY });
  const [commune,  setCommune]  = useState<LevelState>({ ...EMPTY });
  const [quartier, setQuartier] = useState<LevelState>({ ...EMPTY });

  const [cNom,    setCNom]     = useState("");
  const [cResp,   setCResp]    = useState("");
  const [cContact,setCContact] = useState("");
  const [cLat,    setCLat]     = useState("");
  const [cLon,    setCLon]     = useState("");
  const [cNature, setCNature]  = useState(1);
  const [cReabo,  setCReabo]   = useState(false);
  const [cGpsing, setCGpsing]  = useState(false);
  const [cErr,    setCErr]     = useState("");
  const [saving,  setSaving]   = useState(false);
  const [toast,   setToast]    = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [created, setCreated]  = useState<{ id: number; nom: string } | null>(null);

  const T = useCallback((msg: string, type: "ok" | "err" = "ok") => setToast({ msg, type }), []);
  const setters = [setRegion, setDistrict, setVille, setCommune, setQuartier] as const;
  const states  = [region, district, ville, commune, quartier];

  const resetFrom = useCallback((fromIdx: number) => {
    for (let i = fromIdx; i < setters.length; i++) setters[i]({ ...EMPTY });
  }, []);

  const geolocate = useCallback((set: Setter) => {
    if (!navigator.geolocation) { T("Géolocalisation non disponible.", "err"); return; }
    upd(set, { gpsing: true });
    navigator.geolocation.getCurrentPosition(
      pos => upd(set, { lat: pos.coords.latitude.toFixed(6), lon: pos.coords.longitude.toFixed(6), gpsing: false }),
      () => { upd(set, { lat: "6.820553", lon: "-5.285659", gpsing: false }); T("Centroid Côte d'Ivoire appliqué", "err"); },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
    );
  }, [T]);

  const geolocateCentre = useCallback(() => {
    if (!navigator.geolocation) { T("Géolocalisation non disponible.", "err"); return; }
    setCGpsing(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setCLat(pos.coords.latitude.toFixed(6)); setCLon(pos.coords.longitude.toFixed(6)); setCGpsing(false); },
      () => { setCLat("6.820553"); setCLon("-5.285659"); setCGpsing(false); T("Centroid Côte d'Ivoire appliqué", "err"); },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 0 }
    );
  }, [T]);

  useEffect(() => {
    upd(setRegion, { loading: true });
    apiFetch<{ regions: GeoRow[] }>(`${EP}?action=regions`)
      .then(d => upd(setRegion, { list: d.regions, loading: false }))
      .catch(() => upd(setRegion, { loading: false }));
  }, []);

  const pickRegion = useCallback((r: GeoRow) => {
    upd(setRegion, { sel: r, open: false, q: "", lat: r.lat || "", lon: r.lon || "" });
    resetFrom(1);
    upd(setDistrict, { loading: true });
    apiFetch<{ districts: GeoRow[] }>(`${EP}?action=districts&region_id=${r.id}`).then(d => upd(setDistrict, { list: d.districts, loading: false })).catch(() => upd(setDistrict, { loading: false }));
    upd(setVille, { loading: true });
    apiFetch<{ villes: GeoRow[] }>(`${EP}?action=villes&region_id=${r.id}`).then(d => upd(setVille, { list: d.villes, loading: false })).catch(() => upd(setVille, { list: [], loading: false }));
  }, [resetFrom]);

  const pickDistrict = useCallback((r: GeoRow) => {
    upd(setDistrict, { sel: r, open: false, q: "", lat: r.lat || "", lon: r.lon || "" });
    resetFrom(3);
  }, [resetFrom]);

  const pickVille = useCallback((r: GeoRow) => {
    upd(setVille, { sel: r, open: false, q: "", lat: r.lat || "", lon: r.lon || "" });
    resetFrom(3);
    upd(setCommune, { loading: true });
    apiFetch<{ communes: GeoRow[] }>(`${EP}?action=communes&ville_id=${r.id}`).then(d => upd(setCommune, { list: d.communes, loading: false })).catch(() => upd(setCommune, { list: [], loading: false }));
  }, [resetFrom]);

  const pickCommune = useCallback((r: GeoRow) => {
    upd(setCommune, { sel: r, open: false, q: "", lat: r.lat || "", lon: r.lon || "" });
    resetFrom(4);
    upd(setQuartier, { loading: true });
    apiFetch<{ quartiers: GeoRow[] }>(`${EP}?action=quartiers&commune_id=${r.id}`).then(d => upd(setQuartier, { list: d.quartiers, loading: false })).catch(() => upd(setQuartier, { list: [], loading: false }));
  }, [resetFrom]);

  const pickQuartier = useCallback((r: GeoRow) => { upd(setQuartier, { sel: r, open: false, q: "", lat: r.lat || "", lon: r.lon || "" }); }, []);
  const pickers = [pickRegion, pickDistrict, pickVille, pickCommune, pickQuartier] as const;

  const [adding, setAdding] = useState<Record<number, { nom: string; lat: string; lon: string; saving: boolean; err: string }>>({});
  const startAdd  = (idx: number) => setAdding(p => ({ ...p, [idx]: { nom: "", lat: "", lon: "", saving: false, err: "" } }));
  const cancelAdd = (idx: number) => setAdding(p => { const n = { ...p }; delete n[idx]; return n; });
  const updAdd    = (idx: number, patch: Partial<{ nom: string; lat: string; lon: string; saving: boolean; err: string }>) => setAdding(p => ({ ...p, [idx]: { ...p[idx], ...patch } }));

  const gpsAdd = (idx: number) => {
    if (!navigator.geolocation) { updAdd(idx, { err: "GPS non disponible" }); return; }
    navigator.geolocation.getCurrentPosition(
      pos => updAdd(idx, { lat: pos.coords.latitude.toFixed(6), lon: pos.coords.longitude.toFixed(6) }),
      () => { updAdd(idx, { lat: "6.820553", lon: "-5.285659" }); T("Centroid Côte d'Ivoire appliqué", "err"); },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  const createGeo = async (idx: number) => {
    const f = adding[idx]; if (!f) return;
    if (f.nom.trim().length < 2) { updAdd(idx, { err: "Nom trop court (min. 2 car.)" }); return; }
    updAdd(idx, { saving: true, err: "" });
    const actions    = ["region", "district", "ville", "commune", "quartier"];
    const parentKeys = [null, "region_id", "region_id", "ville_id", "commune_id"];
    const parentIds  = [0, region.sel?.id ?? 0, region.sel?.id ?? 0, ville.sel?.id ?? 0, commune.sel?.id ?? 0];
    const body: Record<string, unknown> = { nom: f.nom.trim(), lat: f.lat || "0", lon: f.lon || "0" };
    if (idx > 0) body[parentKeys[idx]!] = parentIds[idx];
    try {
      const d = await apiFetch<{ id: number; nom: string; lat: string; lon: string }>(`${EP}?action=${actions[idx]}`, { method: "POST", body: JSON.stringify(body) });
      const newRow: GeoRow = { id: d.id, nom: d.nom, lat: d.lat || "", lon: d.lon || "" };
      upd(setters[idx], { list: [...states[idx].list, newRow].sort((a, b) => a.nom.localeCompare(b.nom)) });
      cancelAdd(idx);
      T(`${LEVELS[idx].label} «${d.nom}» créé(e) avec succès`);
      (pickers[idx] as (r: GeoRow) => void)(newRow);
    } catch (e: any) { updAdd(idx, { saving: false, err: e.message ?? "Erreur" }); }
  };

  const filled     = states.filter(s => s.sel !== null).length;
  const pct        = Math.round((filled / 5) * 100);
  const canSubmit  = !!district.sel && cNom.trim().length >= 2;

  const submit = async () => {
    if (!canSubmit || saving) return;
    if (cNom.trim().length < 2) { setCErr("Le nom du centre doit faire au moins 2 caractères."); return; }
    setCErr(""); setSaving(true);
    try {
      const d = await apiFetch<{ id: number }>(`${EP}?action=centre`, {
        method: "POST",
        body: JSON.stringify({ nom: cNom.trim(), id_district: district.sel!.id, responsable: cResp.trim(), contact: cContact.trim(), lat: cLat || "0", lon: cLon || "0", nature_id: cNature, reabonnement_sms: cReabo, id_commune: commune.sel?.id ?? null }),
      });
      setCreated({ id: d.id, nom: cNom.trim() });
      T(`Centre «${cNom.trim()}» créé · ID #${d.id}`);
    } catch (e: any) { T(e.message ?? "Erreur lors de la création.", "err"); }
    finally { setSaving(false); }
  };

  const reset = () => {
    setters.forEach(s => s({ ...EMPTY }));
    setCNom(""); setCResp(""); setCContact(""); setCLat(""); setCLon(""); setCNature(1); setCReabo(false); setCreated(null); setCErr("");
    upd(setRegion, { loading: true });
    apiFetch<{ regions: GeoRow[] }>(`${EP}?action=regions`).then(d => upd(setRegion, { list: d.regions, loading: false })).catch(() => upd(setRegion, { loading: false }));
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Syne:wght@700;800&family=JetBrains+Mono:wght@400;500&display=swap');
        .CA { font-family: 'DM Sans', sans-serif; }
        @keyframes ca-spin  { to { transform: rotate(360deg) } }
        @keyframes ca-up    { from { opacity: 0; transform: translateY(12px) } to { opacity: 1; transform: translateY(0) } }
        @keyframes ca-toast { from { opacity: 0; transform: translateY(8px) scale(.97) } to { opacity: 1; transform: none } }
        @keyframes ca-drop  { from { opacity: 0; transform: translateY(-6px) } to { opacity: 1; transform: none } }
        @keyframes ca-pop   { from { opacity: 0; transform: scale(.96) } to { opacity: 1; transform: scale(1) } }
        @keyframes ca-radar { 0% { transform: scale(1); opacity: .2 } 70% { transform: scale(1.9); opacity: 0 } 100% { transform: scale(1.9); opacity: 0 } }
        .ca-geo-card { transition: box-shadow .2s, border-color .2s; }
        .ca-geo-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.09) !important; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 4px; }
      `}</style>

      <div className="CA" style={{ animation: "ca-up .3s ease both", background: "#ffffff", border: "1px solid #e5e7eb", padding: "28px 24px", borderRadius: 8, minHeight: "100vh" }}>
        {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}

        {/* ── Header ─── */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 28 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
              <div style={{ width: 4, height: 36, borderRadius: 4, background: "linear-gradient(180deg,#fb923c,#fbbf24,#fb923c10)", flexShrink: 0 }} />
              <h2 style={{ fontFamily: "'Syne',sans-serif", fontSize: 24, fontWeight: 800, margin: 0, background: "linear-gradient(90deg,#1f2937 30%,#fb923c 70%,#f59e0b)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                Ajouter un Centre
              </h2>
            </div>
            <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 10, color: "#9ca3af", marginLeft: 16, letterSpacing: ".08em" }}>
              O P I S M S · C Ô T E &nbsp;D ' I V O I R E
            </p>
          </div>

          {/* Progression */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 200, padding: "12px 16px", borderRadius: 12, background: "#fff", border: "1px solid #e5e7eb", boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 10, fontFamily: "'JetBrains Mono',monospace", color: "#9ca3af", letterSpacing: ".06em" }}>PROGRESSION</span>
              <span style={{ fontSize: 12, fontWeight: 800, fontFamily: "'Syne',sans-serif", color: filled === 5 ? "#10b981" : "#fb923c" }}>{pct}%</span>
            </div>
            <div style={{ height: 6, borderRadius: 4, background: "#e5e7eb", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 4, transition: "width .45s cubic-bezier(.34,1.56,.64,1)", width: `${pct}%`, background: "linear-gradient(90deg,#fb923c,#fbbf24,#10b981)" }} />
            </div>
            <div style={{ display: "flex", gap: 3 }}>
              {LEVELS.map((lv, i) => (
                <div key={lv.key} title={lv.label} style={{ flex: 1, height: 3, borderRadius: 2, transition: "background .3s", background: states[i].sel ? lv.color : "#e5e7eb" }} />
              ))}
            </div>
          </div>
        </div>

        {/* ── Succès ─── */}
        {created && (
          <div style={{ padding: "40px 28px", borderRadius: 20, textAlign: "center", background: "linear-gradient(135deg,#f0fdf4,#ecfdf5)", border: "1px solid #a7f3d0", animation: "ca-pop .35s ease", marginBottom: 24, boxShadow: "0 4px 20px rgba(16,185,129,0.1)" }}>
            <div style={{ fontSize: 52, marginBottom: 16 }}>🎉</div>
            <p style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, color: "#064e3b", marginBottom: 8 }}>Centre créé avec succès !</p>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "8px 20px", borderRadius: 12, background: "#fff", border: "1px solid #a7f3d0", marginBottom: 12, boxShadow: "0 2px 8px rgba(16,185,129,0.08)" }}>
              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: "#10b981", fontWeight: 700 }}>#{created.id}</span>
              <span style={{ fontSize: 13, color: "#1f2937", fontWeight: 700 }}>{created.nom}</span>
            </div>
            <p style={{ fontSize: 12, color: "#6b7280", marginBottom: 24 }}>{district.sel?.nom} · {region.sel?.nom}</p>
            <button type="button" onClick={reset} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "12px 28px", borderRadius: 50, fontSize: 13, fontWeight: 700, fontFamily: "'Syne',sans-serif", background: "linear-gradient(135deg,#ea580c,#fb923c)", color: "#fff", border: "none", cursor: "pointer", boxShadow: "0 6px 20px rgba(251,146,60,0.3)" }}>
              + Ajouter un autre centre
            </button>
          </div>
        )}

        {!created && (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

            {/* ══ SECTION 1 : HIÉRARCHIE GÉOGRAPHIQUE ══ */}
            <div style={{ borderRadius: 16, background: "#fff", border: "1px solid #dde1ea", overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.07)" }}>
              {/* En-tête section */}
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e8eaf0", background: "linear-gradient(135deg,#fff7ed,#fef3e2)", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg,#fb923c,#f59e0b)", boxShadow: "0 3px 10px rgba(251,146,60,0.3)", flexShrink: 0 }}>
                  {/* Icône carte / globe professionnel */}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: "'Syne',sans-serif", fontSize: 13, fontWeight: 800, color: "#1f2937", letterSpacing: ".04em" }}>Hiérarchie Géographique</p>
                  <p style={{ fontSize: 10, color: "#9ca3af", fontFamily: "'JetBrains Mono',monospace" }}>Région → District → Ville → Commune → Quartier</p>
                </div>
                {/* Indicateurs niveaux */}
                <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
                  {LEVELS.map((lv, i) => (
                    <div key={lv.key} title={lv.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: states[i].sel ? lv.color : "#d1d5db", transition: "all .3s", boxShadow: states[i].sel ? `0 0 0 2px ${lv.color}25` : "none" }} />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8, background: "#f7f8fa" }}>
                {LEVELS.map((lv, idx) => {
                  const ss       = states[idx];
                  const setter   = setters[idx];
                  const picker   = pickers[idx];
                  const ac       = lv.color;
                  const isActive = idx === 0 ? true : states[idx - 1].sel !== null;
                  const isDone   = ss.sel !== null;
                  const LvIcon   = LEVEL_ICONS[lv.key];

                  return (
                    <div key={lv.key} className="ca-geo-card"
                      style={{
                        borderRadius: 12,
                        background: isDone ? `${ac}0a` : isActive ? "#fff" : "#fafafa",
                        border: `1px solid ${isDone ? `${ac}35` : isActive ? "#d1d5db" : "#e5e7eb"}`,
                        opacity: isActive ? 1 : 0.45,
                        animation: `ca-up .28s ease ${idx * .055}s both`,
                        overflow: "visible",
                        position: "relative",
                        boxShadow: isDone ? `0 2px 8px ${ac}12` : isActive ? "0 1px 4px rgba(0,0,0,0.05)" : "none",
                      }}>

                      {idx < LEVELS.length - 1 && (
                        <div style={{ position: "absolute", bottom: -9, left: 22, width: 2, height: 9, zIndex: 2, background: isDone ? `linear-gradient(${ac},${LEVELS[idx + 1].color}60)` : "#d1d5db", transition: "background .35s", borderRadius: 2 }} />
                      )}

                      <div style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: isActive && !isDone ? 10 : 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
                            {/* Icône SVG du niveau */}
                            <div style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", background: isDone ? `${ac}15` : isActive ? `${ac}08` : "#f3f4f6", border: `1px solid ${isDone ? `${ac}35` : isActive ? `${ac}20` : "#e5e7eb"}`, transition: "all .2s" }}>
                              {isDone && <span style={{ position: "absolute", inset: 0, borderRadius: 10, border: `1.5px solid ${ac}`, opacity: .2, animation: "ca-radar 2.8s ease-out infinite" }} />}
                              {isDone
                                ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={ac} strokeWidth="2.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                : LvIcon(isActive ? ac : "#9ca3af")
                              }
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase" as const, color: isDone ? ac : isActive ? "#374151" : "#9ca3af" }}>{lv.label}</span>
                                {!lv.req && <span style={{ fontSize: 9, padding: "1px 6px", borderRadius: 4, background: "#f3f4f6", color: "#9ca3af", fontFamily: "'JetBrains Mono',monospace", border: "1px solid #e5e7eb" }}>optionnel</span>}
                              </div>
                              {isDone && <p style={{ fontSize: 12, color: "#1f2937", fontWeight: 600, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ss.sel!.nom}</p>}
                            </div>
                          </div>

                          {isDone && hasCoords(ss.lat, ss.lon) && (
                            <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 6, background: `${ac}10`, border: `1px solid ${ac}25`, flexShrink: 0 }}>
                              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke={ac} strokeWidth="2.5"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round"/></svg>
                              <span style={{ fontSize: 9, fontFamily: "'JetBrains Mono',monospace", color: ac, fontWeight: 700 }}>{parseFloat(ss.lat).toFixed(3)}</span>
                            </div>
                          )}

                          {isDone && (
                            <button type="button" title="Modifier"
                              onClick={() => { upd(setter, { sel: null, lat: "", lon: "", open: false, q: "" }); resetFrom(idx + 1); }}
                              style={{ width: 28, height: 28, borderRadius: 8, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#f3f4f6", border: "1px solid #e5e7eb", color: "#9ca3af", cursor: "pointer", transition: "all .15s" }}
                              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = "#fee2e2"; (e.currentTarget as HTMLElement).style.color = "#ef4444"; (e.currentTarget as HTMLElement).style.borderColor = "#fca5a5"; }}
                              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = "#f3f4f6"; (e.currentTarget as HTMLElement).style.color = "#9ca3af"; (e.currentTarget as HTMLElement).style.borderColor = "#e5e7eb"; }}>
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 12h18M3 6h18M3 18h18" strokeLinecap="round"/></svg>
                            </button>
                          )}
                        </div>

                        {isActive && (
                          <>
                            {!isDone && !adding[idx] && (
                              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                <GeoDropdown list={ss.list} sel={ss.sel} loading={ss.loading} q={ss.q} open={ss.open} accent={ac}
                                  placeholder={`Sélectionner ${lv.label === "Région" ? "une région" : lv.label === "District" ? "un district" : lv.label === "Ville" ? "une ville" : lv.label === "Commune" ? "une commune" : "un quartier"}…`}
                                  onToggle={() => upd(setter, { open: !ss.open })} onQ={q => upd(setter, { q })} onPick={picker as (r: GeoRow) => void} />
                                {!ss.loading && (
                                  <button type="button" onClick={() => startAdd(idx)}
                                    style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "7px 12px", borderRadius: 8, fontSize: 11, fontWeight: 600, cursor: "pointer", background: ss.list.length === 0 ? `${ac}08` : "transparent", border: `1px dashed ${ss.list.length === 0 ? `${ac}45` : "#d1d5db"}`, color: ss.list.length === 0 ? ac : "#9ca3af", transition: "all .15s", width: "100%" }}
                                    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = `${ac}10`; (e.currentTarget as HTMLElement).style.borderColor = `${ac}55`; (e.currentTarget as HTMLElement).style.color = ac; }}
                                    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ss.list.length === 0 ? `${ac}08` : "transparent"; (e.currentTarget as HTMLElement).style.borderColor = ss.list.length === 0 ? `${ac}45` : "#d1d5db"; (e.currentTarget as HTMLElement).style.color = ss.list.length === 0 ? ac : "#9ca3af"; }}>
                                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
                                    {ss.list.length === 0 ? `Aucune ${lv.label.toLowerCase()} · Créer maintenant` : `Ajouter une nouvelle ${lv.label.toLowerCase()}`}
                                  </button>
                                )}
                              </div>
                            )}

                            {!isDone && adding[idx] && (
                              <div style={{ borderRadius: 10, padding: "14px", background: `${ac}06`, border: `1px solid ${ac}22`, animation: "ca-up .2s ease both" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                                    <div style={{ width: 20, height: 20, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", background: `${ac}15`, border: `1px solid ${ac}30` }}>
                                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke={ac} strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
                                    </div>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: ac, fontFamily: "'Syne',sans-serif" }}>Nouvelle {lv.label}</span>
                                  </div>
                                  <button type="button" onClick={() => cancelAdd(idx)} style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: "2px 4px" }}>×</button>
                                </div>
                                <input autoFocus value={adding[idx].nom}
                                  placeholder={`Nom de la ${lv.label.toLowerCase()}`}
                                  onChange={e => updAdd(idx, { nom: e.target.value, err: "" })}
                                  onKeyDown={e => { if (e.key === "Enter") createGeo(idx); }}
                                  style={{ width: "100%", padding: "9px 12px", borderRadius: 9, fontSize: 13, background: "#fff", border: `1px solid ${adding[idx].err ? "#fca5a5" : `${ac}35`}`, color: "#1f2937", outline: "none", fontFamily: "'DM Sans',sans-serif", boxSizing: "border-box" as const, marginBottom: 8, boxShadow: "0 1px 2px rgba(0,0,0,0.04)" }} />
                                {adding[idx].err && <p style={{ fontSize: 10, color: "#ef4444", marginBottom: 8 }}>⚠ {adding[idx].err}</p>}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, marginBottom: 10 }}>
                                  <input value={adding[idx].lat} placeholder="Latitude" onChange={e => updAdd(idx, { lat: e.target.value })} style={{ padding: "7px 10px", borderRadius: 8, fontSize: 11, background: "#f9fafb", border: `1px solid ${ac}25`, color: "#374151", outline: "none", fontFamily: "'JetBrains Mono',monospace", boxSizing: "border-box" as const }} />
                                  <input value={adding[idx].lon} placeholder="Longitude" onChange={e => updAdd(idx, { lon: e.target.value })} style={{ padding: "7px 10px", borderRadius: 8, fontSize: 11, background: "#f9fafb", border: `1px solid ${ac}25`, color: "#374151", outline: "none", fontFamily: "'JetBrains Mono',monospace", boxSizing: "border-box" as const }} />
                                  <button type="button" onClick={() => gpsAdd(idx)} style={{ height: 32, padding: "0 10px", borderRadius: 8, display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 700, cursor: "pointer", background: `${ac}10`, border: `1px solid ${ac}30`, color: ac }}>
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" /></svg>GPS
                                  </button>
                                </div>
                                <div style={{ display: "flex", gap: 7 }}>
                                  <button type="button" onClick={() => cancelAdd(idx)} style={{ flex: 1, padding: "8px", borderRadius: 8, fontSize: 11, fontWeight: 600, background: "#f3f4f6", border: "1px solid #e5e7eb", color: "#6b7280", cursor: "pointer" }}>Annuler</button>
                                  <button type="button" onClick={() => createGeo(idx)} disabled={adding[idx].saving || adding[idx].nom.trim().length < 2}
                                    style={{ flex: 2, padding: "8px", borderRadius: 8, fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: adding[idx].saving || adding[idx].nom.trim().length < 2 ? "not-allowed" : "pointer", opacity: adding[idx].nom.trim().length < 2 ? .45 : 1, background: `linear-gradient(135deg,${ac},${ac}cc)`, border: "none", color: "#fff", fontFamily: "'Syne',sans-serif" }}>
                                    {adding[idx].saving ? <><Spin c="#fff" s={11} /> Création…</> : <>✓ Créer</>}
                                  </button>
                                </div>
                              </div>
                            )}

                            {isDone && (
                              <GpsFields lat={ss.lat} lon={ss.lon} accent={ac} gpsing={ss.gpsing}
                                onChange={(lat, lon) => upd(setter, { lat, lon })}
                                onGps={() => geolocate(setter)} />
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ══ SECTION 2 : INFORMATIONS DU CENTRE ══ */}
            <div style={{ borderRadius: 16, background: "#fff", border: `1px solid ${district.sel ? "#bfdbfe" : "#dde1ea"}`, overflow: "hidden", boxShadow: "0 2px 8px rgba(0,0,0,0.07)", opacity: district.sel ? 1 : 0.45, transition: "all .3s", animation: "ca-up .32s ease .32s both" }}>
              <div style={{ padding: "16px 20px", borderBottom: "1px solid #e8eaf0", background: district.sel ? "linear-gradient(135deg,#eff6ff,#e8f0fe)" : "#f0f2f5", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 38, height: 38, borderRadius: 11, display: "flex", alignItems: "center", justifyContent: "center", background: district.sel ? "linear-gradient(135deg,#3b82f6,#60a5fa)" : "#d1d5db", boxShadow: district.sel ? "0 3px 10px rgba(59,130,246,0.28)" : "none", transition: "all .3s", flexShrink: 0 }}>
                  {/* Icône hôpital / centre médical */}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M9 22V12h6v10" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M12 7v4M10 9h4" strokeLinecap="round"/>
                  </svg>
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontFamily: "'Syne',sans-serif", fontSize: 13, fontWeight: 800, color: district.sel ? "#1f2937" : "#9ca3af", letterSpacing: ".04em" }}>Informations du Centre</p>
                  <p style={{ fontSize: 10, color: "#9ca3af", fontFamily: "'JetBrains Mono',monospace" }}>
                    {district.sel ? `${district.sel.nom} · ${region.sel?.nom}` : "Sélectionnez d'abord Région + District"}
                  </p>
                </div>
                {district.sel && (
                  <div style={{ display: "flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 8, background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    <span style={{ fontSize: 10, color: "#3b82f6", fontWeight: 700, fontFamily: "'JetBrains Mono',monospace" }}>PRÊT</span>
                  </div>
                )}
              </div>

              {district.sel && (
                <div style={{ padding: "20px", background: "#f7f8fa" }}>
                  {/* Fil d'Ariane */}
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5, padding: "10px 14px", borderRadius: 10, background: "#fff", border: "1px solid #e5e7eb", marginBottom: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
                    {[
                      { l: "Région",   v: region.sel?.nom,   c: LEVELS[0].color },
                      { l: "District", v: district.sel?.nom, c: LEVELS[1].color },
                      ...(ville.sel    ? [{ l: "Ville",    v: ville.sel.nom,    c: LEVELS[2].color }] : []),
                      ...(commune.sel  ? [{ l: "Commune",  v: commune.sel.nom,  c: LEVELS[3].color }] : []),
                      ...(quartier.sel ? [{ l: "Quartier", v: quartier.sel.nom, c: LEVELS[4].color }] : []),
                    ].map((b, i, arr) => (
                      <div key={b.l} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                        <div>
                          <span style={{ fontSize: 11, fontWeight: 700, color: b.c }}>{b.v}</span>
                          <span style={{ fontSize: 9, color: "#9ca3af", fontFamily: "'JetBrains Mono',monospace", marginLeft: 3 }}>{b.l}</span>
                        </div>
                        {i < arr.length - 1 && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>}
                      </div>
                    ))}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Nom */}
                    <div>
                      <label style={{ display: "block", fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase" as const, fontWeight: 700, color: "#6b7280", marginBottom: 7 }}>
                        Nom du centre <span style={{ color: "#ef4444" }}>*</span>
                      </label>
                      <input value={cNom} placeholder="Ex : CSU ADJAMÉ NORD"
                        onChange={e => { setCNom(e.target.value); if (cErr) setCErr(""); }}
                        style={{ width: "100%", padding: "11px 14px", borderRadius: 10, fontSize: 13, fontWeight: cNom ? 600 : 400, background: "#fff", border: `1px solid ${cErr ? "#fca5a5" : "#d1d5db"}`, color: "#1f2937", outline: "none", fontFamily: "'DM Sans',sans-serif", boxSizing: "border-box" as const, transition: "all .2s", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}
                        onFocus={e => { e.target.style.borderColor = "#93c5fd"; e.target.style.boxShadow = "0 0 0 3px #dbeafe"; }}
                        onBlur={e => { e.target.style.borderColor = cErr ? "#fca5a5" : "#d1d5db"; e.target.style.boxShadow = "0 1px 3px rgba(0,0,0,0.05)"; }} />
                      {cErr && <p style={{ fontSize: 10, color: "#ef4444", marginTop: 4 }}>⚠ {cErr}</p>}
                    </div>

                    {/* Responsable + Contact */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                      {[
                        { k: "resp", v: cResp, sv: setCResp, lbl: "Responsable", ph: "Nom du responsable", icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" strokeLinecap="round"/></svg> },
                        { k: "contact", v: cContact, sv: setCContact, lbl: "Contact", ph: "Téléphone / Email", icon: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.22h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9.91a16 16 0 0 0 6.15 6.15l1.77-1.84a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" strokeLinecap="round" strokeLinejoin="round"/></svg> },
                      ].map(f => (
                        <div key={f.k}>
                          <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase" as const, fontWeight: 700, color: "#6b7280", marginBottom: 7 }}>{f.icon}{f.lbl}</label>
                          <input value={f.v} placeholder={f.ph} onChange={e => f.sv(e.target.value)}
                            style={{ width: "100%", padding: "11px 14px", borderRadius: 10, fontSize: 13, background: "#fff", border: "1px solid #d1d5db", color: "#1f2937", outline: "none", fontFamily: "'DM Sans',sans-serif", boxSizing: "border-box" as const, transition: "all .2s", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}
                            onFocus={e => { e.target.style.borderColor = "#93c5fd"; e.target.style.boxShadow = "0 0 0 3px #dbeafe"; }}
                            onBlur={e => { e.target.style.borderColor = "#d1d5db"; e.target.style.boxShadow = "0 1px 3px rgba(0,0,0,0.05)"; }} />
                        </div>
                      ))}
                    </div>

                    {/* Nature */}
                    <div>
                      <label style={{ display: "block", fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase" as const, fontWeight: 700, color: "#6b7280", marginBottom: 10 }}>Nature du centre</label>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8 }}>
                        {NATURE_OPTS.map(n => {
                          const sel = cNature === n.v;
                          return (
                            <div key={n.v} onClick={() => setCNature(n.v)}
                              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "12px 8px", borderRadius: 12, cursor: "pointer", background: sel ? n.bg : "#fff", border: `1.5px solid ${sel ? n.border : "#e5e7eb"}`, transition: "all .15s", transform: sel ? "translateY(-2px)" : "none", boxShadow: sel ? `0 3px 10px ${n.c}18` : "0 1px 2px rgba(0,0,0,0.04)" }}>
                              <span style={{ fontSize: 20 }}>{n.e}</span>
                              <span style={{ fontSize: 10, fontWeight: sel ? 700 : 400, color: sel ? n.c : "#9ca3af" }}>{n.l}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* GPS Centre */}
                    <div style={{ padding: "14px", borderRadius: 10, background: "#fff", border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase" as const, fontWeight: 700, color: "#6b7280", marginBottom: 2 }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round"/></svg>
                        Coordonnées GPS <span style={{ color: "#9ca3af", textTransform: "none" as const, letterSpacing: "normal", fontWeight: 400, fontSize: 10 }}>— optionnel</span>
                      </label>
                      <GpsFields lat={cLat} lon={cLon} accent="#3b82f6" gpsing={cGpsing} onChange={(l, o) => { setCLat(l); setCLon(o); }} onGps={geolocateCentre} />
                    </div>

                    {/* Réabonnement SMS */}
                    <div onClick={() => setCReabo(v => !v)}
                      style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10, cursor: "pointer", transition: "all .15s", background: cReabo ? "#f0fdf4" : "#fff", border: `1px solid ${cReabo ? "#a7f3d0" : "#e5e7eb"}`, boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
                      <div style={{ width: 18, height: 18, borderRadius: 5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: cReabo ? "#10b981" : "#fff", border: cReabo ? "none" : "1.5px solid #d1d5db", transition: "all .15s" }}>
                        {cReabo && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3"><path d="m4.5 12.75 6 6 9-13.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                      </div>
                      <div>
                        <p style={{ fontSize: 12, color: cReabo ? "#059669" : "#374151", fontWeight: cReabo ? 600 : 400, userSelect: "none" as const }}>Réabonnement SMS activé</p>
                        <p style={{ fontSize: 10, color: "#9ca3af", marginTop: 1, fontFamily: "'JetBrains Mono',monospace" }}>
                          REABONNEMENT_SMS = <span style={{ color: cReabo ? "#10b981" : "#f87171", fontWeight: 700 }}>{cReabo ? "1" : "0"}</span>
                        </p>
                      </div>
                    </div>

                    {/* Bouton créer */}
                    <button type="button" onClick={submit} disabled={!canSubmit || saving}
                      style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, width: "100%", padding: "14px", borderRadius: 12, fontSize: 14, fontWeight: 700, fontFamily: "'Syne',sans-serif", letterSpacing: ".03em", cursor: (!canSubmit || saving) ? "not-allowed" : "pointer", opacity: (!canSubmit || saving) ? .5 : 1, background: canSubmit ? "linear-gradient(135deg,#ea580c,#fb923c)" : "#e5e7eb", color: canSubmit ? "#fff" : "#9ca3af", border: "none", boxShadow: canSubmit ? "0 6px 20px rgba(251,146,60,0.28)" : "none", transition: "all .25s" }}>
                      {saving ? <><Spin c="#fff" s={16} /> Création en cours…</> : <>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 4.5v15m7.5-7.5h-15" strokeLinecap="round" strokeLinejoin="round" /></svg>
                        Créer le Centre
                      </>}
                    </button>

                    {!canSubmit && (
                      <p style={{ fontSize: 11, textAlign: "center", color: "#9ca3af", fontFamily: "'JetBrains Mono',monospace" }}>
                        {!district.sel ? "⚠ District obligatoire" : "⚠ Nom du centre requis (min. 2 car.)"}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>
        )}
      </div>
    </>
  );
}