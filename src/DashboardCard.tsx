{/* fichier DashboardCard.tsx — Design v4 (Light / White / Gray Borders) */}
import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";
import logo from "./assets/logo.png";

const NAV_LINKS = [
  {
    id: "accueil",
    label: "Accueil",
    path: "/dashboard",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
      </svg>
    ),
  },
  {
    id: "entreprises",
    label: "Gest. Entreprises",
    path: "/dashboard/entreprises",
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
      </svg>
    ),
  },
  {
    id: "centres",
    label: "Gest. Centres",
    path: null,
    icon: (
      <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M12 3.75h4.5A2.25 2.25 0 0 1 18.75 6v3H12V3.75Z" />
      </svg>
    ),
    children: [
      {
        id: "centres-ajouter",
        label: "Ajouter",
        path: "/dashboard/centres/ajouter",
        icon: (
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        ),
      },
      {
        id: "centres-liste",
        label: "Centres",
        path: "/dashboard/centres/gestion",
        icon: (
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
          </svg>
        ),
      },
      {
        id: "stats-structures-centres",
        label: "Stats Abonnements",
        path: "/dashboard/centres/stat-structures",
        icon: (
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" />
          </svg>
        ),
      },
    ],
  },
];

// ─── Palette accent par menu (couleurs vibrantes sur fond clair) ─────────────
const MENU_ACCENT: Record<string, { color: string; light: string; gradient: string; border: string }> = {
  accueil:     { color: "#0891b2", light: "#ecfeff", gradient: "linear-gradient(135deg, #0891b2, #22d3ee)", border: "#a5f3fc" },
  entreprises: { color: "#7c3aed", light: "#f5f3ff", gradient: "linear-gradient(135deg, #7c3aed, #a78bfa)", border: "#ddd6fe" },
  centres:     { color: "#059669", light: "#ecfdf5", gradient: "linear-gradient(135deg, #059669, #34d399)", border: "#a7f3d0" },
};

const NOTIFICATIONS = [
  { id: 1, text: "Nouvelle entreprise enregistrée",     time: "Il y a 5 min", unread: true  },
  { id: 2, text: "Partenariat confirmé avec TechGroup", time: "Il y a 1h",    unread: true  },
  { id: 3, text: "Rapport mensuel disponible",          time: "Il y a 3h",    unread: false },
];

export default function DashboardCard() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) navigate("/");
  }, [navigate]);

  const [openMenus,         setOpenMenus]         = useState<Record<string, boolean>>({});
  const [sidebarCollapsed,  setSidebarCollapsed]  = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileOpen,       setProfileOpen]       = useState(false);
  const [notifOpen,         setNotifOpen]         = useState(false);
  const [searchValue,       setSearchValue]       = useState("");
  const [mounted,           setMounted]           = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef   = useRef<HTMLDivElement>(null);

  useEffect(() => { setTimeout(() => setMounted(true), 50); }, []);

  const isLinkActive = (link: typeof NAV_LINKS[0]) => {
    if (link.path === "/dashboard") return location.pathname === "/dashboard";
    if (link.path) return location.pathname.startsWith(link.path);
    if (link.children) return link.children.some((c) => location.pathname.startsWith(c.path));
    return false;
  };

  const activeLabel =
    NAV_LINKS.find((l) =>
      l.path && (l.path === "/dashboard"
        ? location.pathname === "/dashboard"
        : location.pathname.startsWith(l.path))
    )?.label ||
    NAV_LINKS.flatMap((l) => l.children || []).find((c) => location.pathname.startsWith(c.path))?.label ||
    "Accueil";

  const activeAccent = (() => {
    const active = NAV_LINKS.find((l) => isLinkActive(l));
    return MENU_ACCENT[active?.id ?? "accueil"];
  })();

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) { setSidebarCollapsed(true); setMobileSidebarOpen(false); }
      else setSidebarCollapsed(false);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current  && !notifRef.current.contains(e.target as Node))  setNotifOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const auto: Record<string, boolean> = {};
    NAV_LINKS.forEach(link => {
      if (link.children && link.children.some(c => location.pathname.startsWith(c.path))) {
        auto[link.id] = true;
      }
    });
    setOpenMenus(prev => ({ ...prev, ...auto }));
  }, [location.pathname]);

  const toggleMenu = (id: string) =>
    setOpenMenus(prev => ({ ...prev, [id]: !prev[id] }));

  const unreadCount = NOTIFICATIONS.filter((n) => n.unread).length;

  // ─── SIDEBAR ──────────────────────────────────────────────────────────────
  const SidebarContent = ({ mobile = false }: { mobile?: boolean }) => (
    <>
      {/* Logo */}
      <div
        className="flex items-center gap-3 px-4 py-5 flex-shrink-0"
        style={{ borderBottom: "1px solid #e5e7eb" }}
      >
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden"
          style={{
            background: "#ffffff",
            border: "2.5px solid #d1d5db",
            boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
          }}
        >
          <img src={logo} alt="Logo OPISMS" className="w-9 h-9 object-contain" />
        </div>
        {(!sidebarCollapsed || mobile) && (
          <div>
            <p style={{ color: "#111827", fontSize: "13px", fontWeight: 700, letterSpacing: "0.1em" }}>OPISMS</p>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#0891b2" }} />
              <p style={{ color: "#9ca3af", fontSize: "9px", letterSpacing: "0.18em", fontWeight: 600 }}>GESTIONNAIRE</p>
            </div>
          </div>
        )}
        {mobile && (
          <button
            type="button"
            className="ml-auto"
            style={{ color: "#9ca3af", cursor: "pointer" }}
            onClick={() => setMobileSidebarOpen(false)}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Label section */}
      {(!sidebarCollapsed || mobile) && (
        <div className="px-4 pt-5 pb-1">
          <span style={{ color: "#9ca3af", fontSize: "10px", letterSpacing: "0.18em", fontWeight: 800, fontFamily: "Inter, system-ui, sans-serif", textTransform: "uppercase" }}>
            Navigation
          </span>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {NAV_LINKS.map((link, idx) => {
          const isActive    = isLinkActive(link);
          const hasChildren = !!link.children?.length;
          const isOpen      = openMenus[link.id] ?? false;
          const showLabel   = !sidebarCollapsed || mobile;
          const accent      = MENU_ACCENT[link.id] ?? MENU_ACCENT.accueil;

          return (
            <div
              key={link.id}
              style={{ animation: mounted ? `navItemIn 0.35s ease ${idx * 0.07}s both` : "none" }}
            >
              <button
                type="button"
                onClick={() => {
                  if (hasChildren) toggleMenu(link.id);
                  else if (link.path) { navigate(link.path); if (mobile) setMobileSidebarOpen(false); }
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 relative"
                style={{
                  cursor: "pointer",
                  background: isActive ? accent.light : "transparent",
                  border: isActive ? `1px solid ${accent.border}` : "1px solid transparent",
                  color: isActive ? accent.color : "#6b7280",
                  justifyContent: showLabel ? "flex-start" : "center",
                  boxShadow: isActive ? `0 2px 8px ${accent.border}80` : "none",
                }}
                onMouseEnter={(e) => {
                  if (isActive) return;
                  (e.currentTarget as HTMLElement).style.background = "#f9fafb";
                  (e.currentTarget as HTMLElement).style.color = "#374151";
                  (e.currentTarget as HTMLElement).style.border = "1px solid #e5e7eb";
                }}
                onMouseLeave={(e) => {
                  if (isActive) return;
                  (e.currentTarget as HTMLElement).style.background = "transparent";
                  (e.currentTarget as HTMLElement).style.color = "#6b7280";
                  (e.currentTarget as HTMLElement).style.border = "1px solid transparent";
                }}
                title={!showLabel ? link.label : undefined}
              >
                {/* Barre active à gauche */}
                {isActive && showLabel && (
                  <span
                    className="absolute left-0 w-0.5 h-6 rounded-r-full"
                    style={{ background: accent.gradient }}
                  />
                )}
                <span
                  className="flex-shrink-0"
                  style={{ color: isActive ? accent.color : "#9ca3af" }}
                >
                  {link.icon}
                </span>
                {showLabel && (
                  <span className="flex-1 text-left truncate font-medium" style={{ fontSize: "12px", letterSpacing: "0.01em" }}>
                    {link.label}
                  </span>
                )}
                {showLabel && hasChildren && (
                  <svg
                    className="w-3 h-3 flex-shrink-0 transition-transform duration-300"
                    style={{
                      transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                      color: "#d1d5db",
                    }}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                  </svg>
                )}
              </button>

              {/* Sous-menu */}
              {hasChildren && isOpen && showLabel && (
                <div
                  className="ml-3 mt-1 mb-1 space-y-0.5"
                  style={{
                    borderLeft: `2px solid ${accent.border}`,
                    paddingLeft: "12px",
                    animation: "submenuIn 0.2s ease",
                  }}
                >
                  {link.children!.map((child) => {
                    const childActive =
                      location.pathname === child.path ||
                      (child.path !== "/dashboard/centres" && location.pathname.startsWith(child.path));
                    return (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => { navigate(child.path); if (mobile) setMobileSidebarOpen(false); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all duration-150"
                        style={{
                          cursor: "pointer",
                          fontSize: "11px",
                          color: childActive ? accent.color : "#9ca3af",
                          background: childActive ? accent.light : "transparent",
                          border: childActive ? `1px solid ${accent.border}` : "1px solid transparent",
                          fontWeight: childActive ? 600 : 400,
                        }}
                        onMouseEnter={(e) => {
                          if (childActive) return;
                          (e.currentTarget as HTMLElement).style.background = "#f9fafb";
                          (e.currentTarget as HTMLElement).style.color = "#374151";
                        }}
                        onMouseLeave={(e) => {
                          if (childActive) return;
                          (e.currentTarget as HTMLElement).style.background = "transparent";
                          (e.currentTarget as HTMLElement).style.color = "#9ca3af";
                        }}
                      >
                        {(child as any).icon ? (
                          <span style={{ color: childActive ? accent.color : "#d1d5db" }}>
                            {(child as any).icon}
                          </span>
                        ) : (
                          <span
                            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                            style={{ background: childActive ? accent.color : "#d1d5db" }}
                          />
                        )}
                        {child.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bouton réduire */}
      {!mobile && (
        <div className="flex-shrink-0 p-3" style={{ borderTop: "1px solid #e5e7eb" }}>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl transition-all duration-200"
            style={{
              cursor: "pointer",
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              color: "#9ca3af",
            }}
            onMouseEnter={(e) => {
              (e.currentTarget as HTMLElement).style.background = "#f0f9ff";
              (e.currentTarget as HTMLElement).style.color = "#0891b2";
              (e.currentTarget as HTMLElement).style.border = "1px solid #a5f3fc";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLElement).style.background = "#f9fafb";
              (e.currentTarget as HTMLElement).style.color = "#9ca3af";
              (e.currentTarget as HTMLElement).style.border = "1px solid #e5e7eb";
            }}
          >
            <svg
              className="w-4 h-4 transition-transform duration-300"
              style={{ transform: sidebarCollapsed ? "rotate(180deg)" : "rotate(0deg)" }}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
            {!sidebarCollapsed && (
              <span style={{ fontSize: "10px", letterSpacing: "0.12em", fontWeight: 600 }}>RÉDUIRE</span>
            )}
          </button>
        </div>
      )}
    </>
  );

  // ─── RENDER ───────────────────────────────────────────────────────────────
  return (
    <div
      className="fixed inset-0 flex overflow-hidden"
      style={{ fontFamily: "'Inter', system-ui, sans-serif", background: "#f3f4f6" }}
    >

      {/* ── SIDEBAR DESKTOP ── */}
      <aside
        className="hidden md:flex flex-col flex-shrink-0 transition-all duration-300 overflow-hidden relative"
        style={{
          width: sidebarCollapsed ? "68px" : "248px",
          background: "#ffffff",
          borderRight: "1px solid #e5e7eb",
          boxShadow: "4px 0 20px rgba(0,0,0,0.06)",
        }}
      >
        {/* Carreaux sidebar */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "linear-gradient(rgba(0,0,0,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.028) 1px, transparent 1px)",
            backgroundSize: "28px 28px",
            zIndex: 0,
          }}
        />
        <div className="relative flex flex-col h-full" style={{ zIndex: 1 }}>
          <SidebarContent />
        </div>
      </aside>

      {/* ── SIDEBAR MOBILE ── */}
      {mobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0"
            style={{ background: "rgba(0,0,0,0.35)", backdropFilter: "blur(4px)" }}
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div
            className="relative flex flex-col w-72 h-full z-10 overflow-hidden"
            style={{
              background: "#ffffff",
              borderRight: "1px solid #e5e7eb",
              boxShadow: "8px 0 40px rgba(0,0,0,0.12)",
              animation: "slideIn 0.25s cubic-bezier(0.34,1.56,0.64,1)",
            }}
          >
            {/* Carreaux sidebar mobile */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: "linear-gradient(rgba(0,0,0,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.028) 1px, transparent 1px)",
                backgroundSize: "28px 28px",
                zIndex: 0,
              }}
            />
            <div className="relative flex flex-col h-full" style={{ zIndex: 1 }}>
              <SidebarContent mobile />
            </div>
          </div>
        </div>
      )}

      {/* ── MAIN ── */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* ── NAVBAR ── */}
        <header
          className="flex items-center gap-2 sm:gap-4 px-3 sm:px-6 py-3 flex-shrink-0 relative"
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e5e7eb",
            boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
          }}
        >
          {/* Carreaux navbar */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage: "linear-gradient(rgba(0,0,0,0.028) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.028) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
              zIndex: 0,
            }}
          />
          {/* Ligne accent haut de la navbar (couleur de la page active) */}
          <div
            className="absolute top-0 left-0 right-0 h-0.5 transition-all duration-500"
            style={{ background: activeAccent.gradient, zIndex: 2 }}
          />

          {/* Burger mobile */}
          <button
            type="button"
            className="md:hidden flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200"
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
              color: "#9ca3af",
              cursor: "pointer",
            }}
            onClick={() => setMobileSidebarOpen(true)}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>

          {/* Barre de recherche */}
          <div
            className="flex items-center gap-2 px-3 sm:px-4 py-2 rounded-full flex-1 min-w-0 max-w-xs sm:max-w-sm"
            style={{
              background: "#f9fafb",
              border: "1px solid #e5e7eb",
            }}
          >
            <svg
              className="w-3.5 h-3.5 flex-shrink-0"
              style={{ color: "#d1d5db" }}
              fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
            </svg>
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="flex-1 bg-transparent min-w-0"
              style={{ color: "#374151", fontSize: "13px", outline: "none", boxShadow: "none", caretColor: "#374151" }}
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => setSearchValue("")}
                style={{ color: "#d1d5db", cursor: "pointer", flexShrink: 0 }}
              >
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>

          <div className="flex-1" />

          {/* Notifications */}
          <div className="relative flex-shrink-0" ref={notifRef}>
            <button
              type="button"
              onClick={() => { setNotifOpen(!notifOpen); setProfileOpen(false); }}
              className="relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200"
              style={{
                cursor: "pointer",
                background: notifOpen ? "#f0f9ff" : "#f9fafb",
                border: notifOpen ? "1px solid #a5f3fc" : "1px solid #e5e7eb",
                color: notifOpen ? "#0891b2" : "#9ca3af",
                boxShadow: notifOpen ? "0 2px 8px rgba(8,145,178,0.12)" : "none",
              }}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
              </svg>
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center font-bold"
                  style={{
                    fontSize: "9px",
                    background: "linear-gradient(135deg, #f59e0b, #ef4444)",
                    color: "white",
                    boxShadow: "0 2px 6px rgba(239,68,68,0.4)",
                    animation: "pulseNotif 2s infinite",
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="absolute right-0 top-12 w-72 sm:w-80 rounded-2xl overflow-hidden z-50"
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  boxShadow: "0 20px 48px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.06)",
                  animation: "fadeDown 0.2s cubic-bezier(0.34,1.56,0.64,1)",
                }}
              >
                <div
                  className="px-4 py-3 flex items-center justify-between"
                  style={{ borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full" style={{ background: "#0891b2" }} />
                    <span style={{ fontSize: "12px", fontWeight: 700, color: "#111827", letterSpacing: "0.04em" }}>
                      Notifications
                    </span>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full font-semibold"
                    style={{
                      fontSize: "10px",
                      background: "rgba(245,158,11,0.1)",
                      color: "#d97706",
                      border: "1px solid #fde68a",
                    }}
                  >
                    {unreadCount} nouvelles
                  </span>
                </div>
                {NOTIFICATIONS.map((n, i) => (
                  <div
                    key={n.id}
                    className="px-4 py-3 flex items-start gap-3 transition-all duration-150"
                    style={{
                      borderBottom: "1px solid #f3f4f6",
                      background: n.unread ? "#f0f9ff" : "#ffffff",
                      cursor: "pointer",
                      animation: `fadeUp 0.22s ease ${i * 0.06}s both`,
                    }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "#f9fafb")}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = n.unread ? "#f0f9ff" : "#ffffff")}
                  >
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5"
                      style={{ background: n.unread ? "#0891b2" : "#d1d5db" }}
                    />
                    <div className="flex-1 min-w-0">
                      <p style={{ fontSize: "12px", color: "#374151", lineHeight: 1.5 }}>{n.text}</p>
                      <p style={{ fontSize: "10px", color: "#9ca3af", marginTop: "2px" }}>{n.time}</p>
                    </div>
                  </div>
                ))}
                <div className="px-4 py-3 text-center" style={{ background: "#fafafa" }}>
                  <button
                    type="button"
                    style={{ fontSize: "11px", color: "#0891b2", cursor: "pointer", letterSpacing: "0.06em", fontWeight: 600 }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "#0e7490")}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "#0891b2")}
                  >
                    Voir toutes les notifications →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Profil */}
          <div className="relative flex-shrink-0" ref={profileRef}>
            <button
              type="button"
              onClick={() => { setProfileOpen(!profileOpen); setNotifOpen(false); }}
              className="flex items-center gap-2 px-2 sm:px-3 py-1.5 rounded-full transition-all duration-200"
              style={{
                cursor: "pointer",
                background: profileOpen ? "#f5f3ff" : "#f9fafb",
                border: profileOpen ? "1px solid #ddd6fe" : "1px solid #e5e7eb",
                boxShadow: profileOpen ? "0 2px 8px rgba(124,58,237,0.1)" : "none",
              }}
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center font-bold flex-shrink-0"
                style={{
                  fontSize: "11px",
                  background: "linear-gradient(135deg, #7c3aed, #a78bfa)",
                  color: "white",
                  boxShadow: "0 2px 6px rgba(124,58,237,0.3)",
                }}
              >
                AD
              </div>
              <div className="text-left hidden sm:block">
                <p style={{ fontSize: "12px", fontWeight: 600, color: "#111827", lineHeight: 1 }}>Admin</p>
                <p style={{ fontSize: "10px", color: "#7c3aed", lineHeight: 1, marginTop: "2px" }}>Super Admin</p>
              </div>
              <svg
                className="w-3 h-3 transition-transform duration-200 flex-shrink-0"
                style={{ transform: profileOpen ? "rotate(180deg)" : "rotate(0deg)", color: "#d1d5db" }}
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </button>

            {profileOpen && (
              <div
                className="absolute right-0 top-12 w-60 rounded-2xl overflow-hidden z-50"
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  boxShadow: "0 20px 48px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.06)",
                  animation: "fadeDown 0.22s cubic-bezier(0.34,1.56,0.64,1)",
                }}
              >
                <div
                  className="px-4 py-4 flex items-center gap-3"
                  style={{ borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center font-bold flex-shrink-0"
                    style={{
                      fontSize: "13px",
                      background: "linear-gradient(135deg, #7c3aed, #a78bfa)",
                      color: "white",
                      boxShadow: "0 4px 14px rgba(124,58,237,0.35)",
                    }}
                  >
                    AD
                  </div>
                  <div className="min-w-0">
                    <p style={{ fontSize: "12px", fontWeight: 700, color: "#111827" }} className="truncate">Admin Dupont</p>
                    <p style={{ fontSize: "10px", color: "#9ca3af" }} className="truncate">admin@opisms.ci</p>
                    <span
                      className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full"
                      style={{
                        fontSize: "9px",
                        background: "#f5f3ff",
                        color: "#7c3aed",
                        border: "1px solid #ddd6fe",
                        fontWeight: 600,
                      }}
                    >
                      <span className="w-1 h-1 rounded-full" style={{ background: "#7c3aed" }} />
                      Super Admin
                    </span>
                  </div>
                </div>

                {[
                  {
                    label: "Mon profil", color: "#7c3aed", bg: "#f5f3ff",
                    icon: (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z" />
                      </svg>
                    ),
                  },
                  {
                    label: "Mes recommandations", color: "#d97706", bg: "#fffbeb",
                    icon: (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                      </svg>
                    ),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all duration-150"
                    style={{
                      fontSize: "12px",
                      color: "#6b7280",
                      cursor: "pointer",
                      borderBottom: "1px solid #f3f4f6",
                    }}
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = item.bg;
                      (e.currentTarget as HTMLElement).style.color = item.color;
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "transparent";
                      (e.currentTarget as HTMLElement).style.color = "#6b7280";
                    }}
                  >
                    <span style={{ color: item.color }}>{item.icon}</span>
                    {item.label}
                  </button>
                ))}

                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-4 py-3 text-left transition-all duration-150"
                  style={{ fontSize: "12px", color: "#ef4444", cursor: "pointer" }}
                  onClick={() => {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                    navigate("/");
                  }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "#fef2f2";
                    (e.currentTarget as HTMLElement).style.color = "#dc2626";
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.background = "transparent";
                    (e.currentTarget as HTMLElement).style.color = "#ef4444";
                  }}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9" />
                  </svg>
                  Déconnexion
                </button>
              </div>
            )}
          </div>
        </header>

        {/* ── CONTENU PRINCIPAL ── */}
        <main
          className="flex-1 overflow-y-auto"
          style={{ background: "transparent" }}
        >
          <div className="p-4 sm:p-6 max-w-screen-2xl mx-auto">

            {/* Fil d'ariane */}
            <div
              className="flex items-center gap-2 mb-5 sm:mb-6 px-3 py-2 rounded-xl w-fit"
              style={{
                background: "#ffffff",
                border: "1px solid #e5e7eb",
                boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
              }}
            >
              <svg className="w-3 h-3" style={{ color: "#d1d5db" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
              </svg>
              <span style={{ fontSize: "11px", color: "#9ca3af" }}>Dashboard</span>
              <svg className="w-3 h-3" style={{ color: "#e5e7eb" }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
              </svg>
              <span
                className="px-2 py-0.5 rounded-md font-semibold"
                style={{
                  fontSize: "11px",
                  color: activeAccent.color,
                  background: activeAccent.light,
                  border: `1px solid ${activeAccent.border}`,
                }}
              >
                {activeLabel}
              </span>
            </div>

            <Outlet />
          </div>
        </main>
      </div>

      {/* ── STYLES GLOBAUX ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

        @keyframes fadeUp    { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeDown  { from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideIn   { from{transform:translateX(-100%)} to{transform:translateX(0)} }
        @keyframes submenuIn { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes navItemIn { from{opacity:0;transform:translateX(-10px)} to{opacity:1;transform:translateX(0)} }
        @keyframes pulseNotif {
          0%,100% { box-shadow: 0 2px 6px rgba(239,68,68,0.4); }
          50%      { box-shadow: 0 2px 12px rgba(239,68,68,0.7); }
        }

        input::placeholder { color: #d1d5db; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: #f3f4f6; }
        ::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}