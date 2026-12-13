"use client";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin, Package, ShoppingCart, Users, BarChart3, Menu, Bell, Search, LogOut, Plus, AlertTriangle, Clock,
  CheckCircle, ChevronsUpDown, UserRound, Bike, X, Activity, Sparkles, Building2,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { apiService } from "./ApiService";
import { card, Tabs } from "./ui/kit";
import StockManagement from "./StockManagement";
import OrderManagement from "./OrderManagement";
import PointsVenteManagement from "./PointsVenteManagement";
import ParametresManagement from "./ParametresManagement";
import LocalisationManagement from "./LocalisationManagement";
import LanfiaLinkDashboard from "./LanfiaLinkDashboard";
import ReseauManagement from "./ReseauManagement";
import TransfertsManagement from "./TransfertsManagement";
import VentesTerrainManagement from "./VentesTerrainManagement";
import ComptesAccesManagement from "./ComptesAccesManagement";
import HomeOverview from "./HomeOverview";
import CommerciauxManagement from "./CommerciauxManagement";
import { RightsProvider, rightsFrom } from "./ui/rights";
import { BrandMark, useBranding, type Branding } from "./ui/Branding";
import { MENU_PERMISSIONS, NAV_ITEMS, NAV_SECTIONS, kindAllows, navItem, searchNav, topId, type AccountKind, type MenuPermission,
  type OfferRight } from "./ui/navigation";

import ActivationManagement from "./Activationmanagement";
import FinancementHub from "./FinancementHub";
import PaiementsManagement from "./Paiementsmanagement";
import DisponibiliteManagement from "./DisponibiliteManagement";
import AuditManagement from "./AuditManagement";
import CiblageManagement from "./CiblageManagement";
import ObjectifsManagement from "./ObjectifsManagement";
import PrixPromotionsManagement from "./PrixPromotionsManagement";
import RetoursManagement from "./RetoursManagement";
import ProduitsManagement from "./ProduitsManagement";
import RapportsManagement from "./RapportsManagement";
import LotsManagement from "./LotsManagement";
import FacturesManagement from "./FacturesManagement";
import CaisseManagement from "./CaisseManagement";
import LivraisonsManagement from "./LivraisonsManagement";
import AchatsManagement from "./AchatsManagement";
import InventairesManagement from "./InventairesManagement";
import ClientsManagement from "./ClientsManagement";
import ConformiteManagement from "./ConformiteManagement";
import ApiIntegrations from "./ApiIntegrations";
import { AgentsRecommendations, AiRecommendationsPanel, PilotagePanel } from "./IntelligencePanels";
import { useIsDesktop } from "@/hooks/use-mobile";
import { PosAvatar } from "./ui/PosPhoto";


/* ────────────────────────────────────────────────────────────────────────
   ÉTAPE 1 DE LA REFONTE — "Fondation & Intelligence"
   Cette version ajoute, sans rien retirer de l'existant :
   1. Un panneau de santé du Merchant Graph (fraîcheur, géoprécision,
      doublons, preuve) — cf. document stratégique LanfiaLink 2027, p.12.
   2. Un Agent Hub visuel reprenant les 7 agents de l'architecture cible
      (Scout, Territory, Trade, Merchant Copilot, Finance, Compliance,
      Revenue) — cf. document p.8-9. Tant que le backend ne renvoie pas
      encore ces données, l'UI affiche un état "à configurer" honnête
      plutôt que des chiffres inventés.
   3. Un nouvel onglet "Intelligence IA" qui regroupe ces deux blocs et
      une zone Next-Best-Outlet (encore vide, à connecter au scoring).
   Rien ici ne remplace le Merchant ID / journal d'événements côté
   backend — c'est la vraie priorité absolue (doc p.9-10) — mais cette
   V1 donne à l'équipe et aux clients une preuve visuelle immédiate de
   la direction produit, sans attendre que tout soit câblé.

   ÉTAPE 2 DE LA REFONTE — "Catalogue d'offres"
   Le document stratégique (section 5, p.8-9) définit huit offres
   commerciales construites sur le même Merchant Graph : Intelligence,
   Activate, Route, Connect, Pay, Finance, API, Compliance. Trois
   existaient déjà dans la navigation sous d'autres noms (Intelligence,
   Vendeurs-livreurs ≈ Route, Commandes ≈ Connect). Cette étape ajoute les
   cinq offres manquantes comme sections dédiées (Activations,
   Paiements, Financement, Conformité & Branding, API & Intégrations),
   chacune avec un état honnête "en cours de câblage" décrivant les
   livrables et KPI cibles du document plutôt que des données fictives,
   et un panneau "Catalogue d'offres" dans l'onglet Intelligence IA qui
   relie chaque offre à sa section et à son statut réel.
   ──────────────────────────────────────────────────────────────────── */

/* ─── Types ──────────────────────────────────────────────── */
export interface Notification {
  id: number; type: string; kind?: string; message: string;
  created_at: string; is_read: boolean;
}

/** Libellé et écran où agir pour chaque notification : cliquer la notification y mène (boucle alerte → action). */
const NOTIF_LABEL: Record<string, string> = {
  stock_alert: "Stock", order_update: "Commande", promotion: "Promotion", dispute: "Retour client", general: "Information",
};
const notificationTarget = (n: Notification): string | null => {
  if (n.kind === "order_update") return "commandes";
  if (n.kind === "dispute") return "retours";
  if (n.kind === "stock_alert") return "stocks";
  if (n.kind === "promotion") return "prix";
  if (/tournée|livraison/i.test(n.message)) return "livraisons";
  if (/mission|campagne/i.test(n.message)) return "activations";
  if (/commande/i.test(n.message)) return "commandes";
  return null;
};
export interface StatItem {
  icon: string; title: string; value: string;
  change: string; color: string; unit?: string;
}
export interface ActivityItem {
  icon: string; action: string; user: string; time: string; color: string;
}
export interface AlertItem {
  icon: string; type: string; message: string;
  priority: "high" | "medium" | "low";
}
export interface POSData {
  pos_id: number | null; pos_name: string;
  stats: StatItem[]; recent_activities: ActivityItem[]; alerts: AlertItem[];
}

export interface DashboardData {
  cumulative: POSData; pos_data: POSData[];
}


/** Superutilisateur : tout est ouvert. Sinon : uniquement les droits cochés sur le rôle. */
function permissionsFrom(
  role: Partial<Record<MenuPermission, boolean>> | null,
  isSuperuser: boolean
): Record<MenuPermission, boolean> {
  return Object.fromEntries(
    MENU_PERMISSIONS.map((p) => [p, isSuperuser || Boolean(role?.[p])])
  ) as Record<MenuPermission, boolean>;
}


export interface User {
  id: string; username?: string; email?: string;
  offer?: Record<OfferRight, boolean>;
  account_kind?: AccountKind;
  establishments?: { id: number; name: string; offer: string; offer_label: string }[];
  branding?: Branding | null;
  first_name?: string; last_name?: string; is_superuser?: boolean;
  profile?: {
    role: {
      id: number; name: string; description: string; color: string;
      permissions: Array<{ id: number; name: string; category: string; description: string }>;
      users: number; tableau: boolean; distributeurs: boolean;
      commerciaux: boolean; prospects: boolean; inventaire: boolean;
      commande: boolean; utilisateur: boolean; analytique: boolean;
      geolocalisation: boolean; configuration: boolean;
      positions: boolean; dashboard_analytique: boolean;
      intelligence: boolean;
      /* Nouvelles offres du catalogue (doc p.8-9) — voir ÉTAPE 2 ci-dessus. */
      activations: boolean; paiements: boolean; financement: boolean;
      disponibilite?: boolean; ciblage?: boolean; qualite?: boolean; clients?: boolean;
      conformite: boolean; api: boolean;
    };
    phone?: string; location?: string; points_of_sale?: string[];
  };
}

/* ─── Icon map ───────────────────────────────────────────── */
const iconComponents: Record<string, React.ComponentType<any>> = {
  MapPin, ShoppingCart, Users, AlertTriangle, CheckCircle, UserRound, Bike,
};

/** « Total Général » (renvoyé par le serveur) = l'ensemble des points de vente du compte. */
const posLabel = (name?: string) => (name === "Total Général" ? "Tous mes points de vente" : name);

/* ─── Animations CSS globales ────────────────────────────── */
const globalStyles = `
  @keyframes fadeInUp {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes slideInLeft {
    from { opacity: 0; transform: translateX(-8px); }
    to   { opacity: 1; transform: translateX(0); }
  }
  @keyframes countUp {
    from { opacity: 0; transform: translateY(4px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes ping {
    0%,100% { opacity: 0.4; transform: scale(1); }
    50%      { opacity: 0.9; transform: scale(1.08); }
  }
  @keyframes shimmer {
    0%   { transform: translateX(-100%); }
    100% { transform: translateX(100%); }
  }
  @keyframes pulse-dot {
    0%,100% { transform: scale(1); opacity: 1; }
    50%      { transform: scale(1.4); opacity: 0.6; }
  }
  .stat-card-animated {
    animation: fadeInUp 0.4s ease both;
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  }
  .stat-card-animated:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(13,27,42,0.10);
    border-color: rgba(26,143,209,0.35) !important;
  }
  .stat-underline {
    height: 2px;
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 0.3s ease;
    border-radius: 0 0 2px 2px;
  }
  .stat-card-animated:hover .stat-underline { transform: scaleX(1); }
  .activity-row-anim {
    animation: fadeInUp 0.35s ease both;
    transition: background 0.15s, transform 0.15s;
    border-radius: 10px;
  }
  .activity-row-anim:hover {
    background: #EBF4FB;
    transform: translateX(3px);
  }
  .notif-row-anim {
    transition: background 0.15s ease;
  }
  .notif-row-anim:hover {
    background: #EBF4FB;
  }
  .alert-item-anim {
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .alert-item-anim:hover {
    transform: translateX(3px);
    box-shadow: 0 2px 12px rgba(13,27,42,0.07);
  }
  .action-btn-anim {
    transition: transform 0.15s ease, opacity 0.15s ease, box-shadow 0.15s ease;
  }
  .action-btn-anim:hover {
    transform: translateY(-2px);
    opacity: 0.92;
    box-shadow: 0 6px 20px rgba(13,27,42,0.18);
  }
  .action-btn-anim:active { transform: scale(0.97); }
  .banner-anim {
    transition: transform 0.2s ease;
  }
  .banner-anim:hover { transform: translateY(-1px); }
  .nav-item-anim {
    transition: all 0.15s ease;
  }
  .nav-item-anim:hover:not(.active) {
    background: rgba(26,143,209,0.08) !important;
    transform: translateX(2px);
  }
  .nav-item-anim:focus-visible,
  .icon-btn-anim:focus-visible,
  .text-btn-anim:focus-visible {
    outline: 2px solid var(--lf-blue,#1A8FD1);
    outline-offset: 2px;
  }
  .notif-dot-pulse {
    animation: pulse-dot 1.8s ease-in-out infinite;
  }
  .panel-card {
    transition: box-shadow 0.2s ease;
  }
  .panel-card:hover {
    box-shadow: 0 4px 20px rgba(13,27,42,0.06);
  }
  .agent-card-anim {
    animation: fadeInUp 0.35s ease both;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .agent-card-anim:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(13,27,42,0.08);
  }
  .quality-chip-anim {
    animation: fadeInUp 0.3s ease both;
    transition: transform 0.15s ease;
  }
  .quality-chip-anim:hover { transform: translateY(-1px); }
`;

/* ─── Tech stripe ────────────────────────────────────────── */
const TechStripe = ({ height = 4 }: { height?: number }) => (
  <div style={{
    height,
    background: "linear-gradient(90deg,var(--lf-blue-d,#0D6FAB) 0%,var(--lf-blue,#1A8FD1) 30%,var(--lf-blue-l,#4FB3E8) 55%,var(--lf-blue,#1A8FD1) 75%,var(--lf-blue-d,#0D6FAB) 100%)",
    flexShrink: 0,
  }} />
);



/* ─── Skeleton block (used while a section has no data yet) ─ */

/* ─── Empty state (générique, ton neutre, invite à agir) ─── */
const EmptyState = ({ icon: Icon, title, description }: { icon: React.ComponentType<any>; title: string; description: string }) => (
  <div className="py-8 text-center">
    <Icon size={28} style={{ color: "#B8D4E8", margin: "0 auto 10px" }} />
    <p style={{ fontSize: 13, fontWeight: 600, color: "#2A4A62", marginBottom: 4 }}>{title}</p>
    <p style={{ fontSize: 12, color: "#5A7A92", maxWidth: 320, margin: "0 auto" }}>{description}</p>
  </div>
);

/* ─── Main component ─────────────────────────────────────── */
const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    cumulative: { pos_id: null, pos_name: "Total Général", stats: [], recent_activities: [], alerts: [] },
    pos_data: [],
  });
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { logout } = useAuth();
  const router = useRouter();
  const [selectedPOS, setSelectedPOS] = useState<POSData | null>(null);
  const [posDropdownOpen, setPosDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  useBranding(currentUser?.branding);
  const [searchQuery, setSearchQuery] = useState("");
  // Aucun onglet n'est visible tant que les droits du rôle ne sont pas chargés depuis /me/.
  const [userPermissions, setUserPermissions] = useState<Record<MenuPermission, boolean>>(
    () => permissionsFrom(null, false)
  );

  /* ── Fetch current user ──
     Routed through apiService (like every other call in this file) instead of a
     hardcoded production URL, so the same build works against local/staging APIs. */
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const token = localStorage.getItem("access");
        if (!token) return;
        const res = await apiService.get("/me/");
        if (res.ok) {
          const raw = await res.json();
          const data: User = Array.isArray(raw) ? raw[0] : raw;
          setCurrentUser(data);
          setUserPermissions(permissionsFrom(data.profile?.role ?? null, Boolean(data.is_superuser)));
        }
      } catch { /* silent */ }
    };
    fetchCurrentUser();
    // Droits modifiés dans « Comptes & accès » : pris en compte au retour sur l'onglet et chaque minute, sans reconnexion
    const onFocus = () => { if (document.visibilityState === "visible") fetchCurrentUser(); };
    document.addEventListener("visibilitychange", onFocus);
    const timer = window.setInterval(fetchCurrentUser, 60_000);
    return () => { document.removeEventListener("visibilitychange", onFocus); window.clearInterval(timer); };
  }, []);

  /* ── Fetch dashboard ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const check = async () => {
      const token = localStorage.getItem("access");
      if (!token) { router.push("/login"); return; }
      try {
        const res = await apiService.get("/dashboard/");
        if (res.status === 401) { logout(); router.push("/login"); return; }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setError(body.error ?? "Impossible de charger le tableau de bord.");
          setIsLoading(false);
          return;
        }
        const data: DashboardData = await res.json();
        setDashboardData(data);
        setSelectedPOS(data.cumulative);
        setIsLoading(false);
      } catch {
        // Serveur injoignable : on reste connecté et on l'indique (la session n'est pas en cause).
        setError("Serveur injoignable. Vérifiez votre connexion puis actualisez la page.");
        setIsLoading(false);
      }
    };
    check();
  }, [router, logout]);

  /* ── Fetch notifications ── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const fetchNotifications = async () => {
      const token = localStorage.getItem("access");
      if (!token) return;
      try {
        const res = await apiService.get("/notifications/");
        if (!res.ok) { if (res.status === 401) { logout(); router.push("/login"); } return; }
        const data: Notification[] = await res.json();
        setNotifications(
          data.map((n) => ({ ...n, kind: n.type, type: NOTIF_LABEL[n.type] ?? "Information" }))
        );
      } catch { setError("Erreur notifications"); }
    };
    fetchNotifications();
  }, [router, logout]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  /* ── Close dropdowns on outside click / Escape ──
     Both dropdowns are marked with data-*-panel / data-*-toggle attributes on
     their JSX below, so this works regardless of where in the tree they render
     (desktop dropdown vs. the separate mobile full-screen panel). */
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        notificationsOpen &&
        !target.closest("[data-notif-panel]") &&
        !target.closest("[data-notif-toggle]")
      ) {
        setNotificationsOpen(false);
      }
      if (
        posDropdownOpen &&
        !target.closest("[data-pos-panel]") &&
        !target.closest("[data-pos-toggle]")
      ) {
        setPosDropdownOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNotificationsOpen(false);
        setPosDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notificationsOpen, posDropdownOpen]);

  const formatAgo = (date: Date) => {
    const diff = Math.floor((Date.now() - date.getTime()) / 60000);
    if (diff < 60) return `${diff}min`;
    const h = Math.floor(diff / 60);
    return h < 24 ? `${h}h` : `${Math.floor(h / 24)}j`;
  };

  const handleLogout = () => { logout(); router.push("/login"); };

  /* ── Notification actions ──
     These call apiService.post/.patch on best-guess REST endpoints. Point them
     at whatever your backend actually exposes for "mark as read" — the local
     state update happens optimistically either way so the UI never feels dead. */
  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    const previous = notifications;
    setNotifications((ns) => ns.map((n) => ({ ...n, is_read: true })));
    try {
      const res = await apiService.post("/notifications/mark-all-read/", {});
      if (!res.ok) throw new Error();
    } catch {
      setNotifications(previous);
      setError("Impossible de marquer les notifications comme lues");
    }
  };

  const handleNotificationClick = async (n: Notification) => {
    const target = notificationTarget(n);
    if (target && menuItems.some((m) => m.id === target)) {
      setActiveTab(target); setNotificationsOpen(false); setMobileMenuOpen(false);
    }
    if (n.is_read) return;
    setNotifications((ns) => ns.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    try {
      await apiService.patch(`/notifications/${n.id}/`, { is_read: true });
    } catch { /* best-effort, keep the optimistic local state */ }
  };

  const getCurrentData = (): POSData =>
    (!selectedPOS || selectedPOS.pos_id === null)
      ? dashboardData.cumulative
      : dashboardData.pos_data.find((p) => p.pos_id === selectedPOS.pos_id) ?? dashboardData.cumulative;

  const getInitials = () => {
    if (currentUser?.first_name && currentUser?.last_name)
      return `${currentUser.first_name[0]}${currentUser.last_name[0]}`.toUpperCase();
    if (currentUser?.username) return currentUser.username.slice(0, 2).toUpperCase();
    return "AU";
  };
  const getDisplayName = () =>
    (currentUser?.first_name && currentUser?.last_name)
      ? `${currentUser.first_name} ${currentUser.last_name}`
      : currentUser?.username ?? "Utilisateur";
  const getRole = () => currentUser?.profile?.role?.name ?? "Utilisateur";
  const isSuperUser = Boolean(currentUser?.is_superuser) || currentUser?.profile?.role?.name === "SuperU";
  const isDesktop = useIsDesktop();
  const getLocation = () => currentUser?.profile?.location ?? "Non spécifié";
  const getPOS = () => currentUser?.profile?.points_of_sale ?? [];

  /* ─── Menu items ────────────────────────────────────────── */
  /* Menu, titres et sous-titres : ui/navigation.ts (source unique). `offer` : écran ouvert seulement si
     l'offre de l'établissement le permet (base PDV, pushcarts). */
  const allItems = NAV_ITEMS;
  const SECTIONS = NAV_SECTIONS;
  // Droits d'action par module (créer, modifier, supprimer, exporter), même règle que le serveur
  const can = rightsFrom(currentUser?.profile?.role as Record<string, any> | undefined, isSuperUser);
  const offerAllows = (right?: OfferRight) => !right || !currentUser?.offer || isSuperUser || currentUser.offer[right];
  // Droits du rôle, offre de l'établissement, et métier du compte (un point de vente ne voit pas les écrans du dépôt)
  const menuItems = allItems.filter((i) => userPermissions[i.perm] && offerAllows(i.offer)
    && (isSuperUser || kindAllows(currentUser?.account_kind, i.id)));
  // Un onglet (`parent`) s'affiche dans son écran ; si cet écran n'est pas ouvert au compte, il reste seul dans le menu.
  const topOf = (id: string) => { const p = topId(id); return menuItems.some((m) => m.id === p) ? p : id; };
  const bySection = (s: string) => menuItems.filter((i) => i.section === s && topOf(i.id) === i.id);

  /* Quick search: jump to the first matching section on Enter. */
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const match = searchNav(menuItems, searchQuery);
    if (match) {
      setActiveTab(match.id);
      setSearchQuery("");
    }
  };

  /* ─── Sidebar nav item ──────────────────────────────────── */
  const NavItem = ({ item, collapsed }: { item: (typeof allItems)[number]; collapsed: boolean }) => {
    const active = topOf(activeTab) === item.id;
    return (
      <button
        onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
        title={collapsed ? `${item.label} — ${item.hint}` : item.hint}
        aria-current={active ? "page" : undefined}
        className="nav-item-anim group relative w-full flex items-center gap-2.5 text-sm"
        style={{
          padding: "9px 10px",
          justifyContent: collapsed ? "center" : "flex-start",
          borderRadius: 8,
          /* Actif : fond bleu, texte blanc. Inactif : texte gris foncé lisible sur fond blanc */
          background: active ? "var(--lf-blue,#1A8FD1)" : "transparent",
          color: active ? "#FFFFFF" : "#3A5A72",
          border: "none",
          cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        <item.icon size={15} style={{ flexShrink: 0, opacity: active ? 1 : 0.85 }} />
        {!collapsed && (
          <span className="truncate" style={{ fontSize: 12, fontWeight: active ? 600 : 500 }}>
            {item.label}
          </span>
        )}
        {active && !collapsed && (
          <span style={{
            marginLeft: "auto", width: 5, height: 5, borderRadius: "50%",
            background: "rgba(255,255,255,0.8)", flexShrink: 0,
          }} />
        )}
        {collapsed && (
          <div className="absolute left-full ml-2.5 px-2 py-1 rounded-lg whitespace-nowrap z-50
            opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity"
            style={{ background: "#0D1B2A", color: "#E8F4FB", fontSize: 12 }}>
            {item.label}
          </div>
        )}
      </button>
    );
  };

  /* ─── Section header ─────────────────────────────────────── */
  const SectionLabel = ({ label, collapsed }: { label: string; collapsed: boolean }) =>
    collapsed ? <div style={{ height: 8 }} /> : (
      <p style={{
        fontSize: 10, color: "var(--lf-blue,#1A8FD1)", textTransform: "uppercase",
        letterSpacing: "0.12em", padding: "12px 8px 4px", fontWeight: 700,
      }}>
        {label}
      </p>
    );

  /* ─── Sidebar ────────────────────────────────────────────── */
  const SidebarContent = ({ collapsed }: { collapsed: boolean }) => (
    <>
      <TechStripe height={4} />
      <div className="relative overflow-hidden flex-1 flex flex-col" style={{ background: "#FFFFFF" }}>
        {/* Logo */}
        <div className="relative z-10 flex items-center border-b px-4 py-4"
          style={{
            gap: collapsed ? 0 : 10,
            justifyContent: collapsed ? "center" : "flex-start",
            borderColor: "var(--lf-line-l,#D4E4F0)",
          }}>
          <BrandMark branding={currentUser?.branding} collapsed={collapsed} />
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={collapsed ? "Étendre le menu" : "Réduire le menu"}
            className="hidden lg:flex items-center justify-center rounded-lg transition-colors icon-btn-anim"
            style={{
              padding: "4px", background: "transparent", border: "none", cursor: "pointer",
              color: "#5A8AAA", flexShrink: 0,
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(26,143,209,0.08)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
            <Menu size={14} />
          </button>
        </div>

        {/* Nav */}
        <nav className="relative z-10 flex-1 overflow-y-auto p-2" style={{
          scrollbarWidth: "thin", scrollbarColor: "rgba(26,143,209,0.25) transparent",
        }}>
          {SECTIONS.filter((sec) => bySection(sec.id).length).map((sec) => (
            <React.Fragment key={sec.id}>
              <SectionLabel label={sec.label} collapsed={collapsed} />
              {bySection(sec.id).map((i) => <NavItem key={i.id} item={i} collapsed={collapsed} />)}
            </React.Fragment>
          ))}
        </nav>

        {/* User */}
        <div className="relative z-10 p-2.5" style={{ borderTop: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
          <div className="flex items-center rounded-lg p-2" style={{
            gap: collapsed ? 0 : 8,
            justifyContent: collapsed ? "center" : "flex-start",
            background: "var(--lf-pale,#EDF5FA)",
          }}>
            <div style={{
              width: 30, height: 30, borderRadius: 8,
              background: "linear-gradient(135deg,var(--lf-blue,#1A8FD1),var(--lf-blue-d,#0D6FAB))",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#FFFFFF", fontSize: 11, fontWeight: 700, flexShrink: 0,
            }}>
              {getInitials()}
            </div>
            {!collapsed && (
              <>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    color: "#0A1E2E", fontSize: 12, fontWeight: 600,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}>{getDisplayName()}</p>
                  <p style={{ color: "var(--lf-blue,#1A8FD1)", fontSize: 11, marginTop: 1, fontWeight: 500 }}>{getRole()}</p>
                </div>
                <button onClick={handleLogout} title="Déconnexion" aria-label="Déconnexion"
                  className="rounded-lg transition-colors icon-btn-anim"
                  style={{ padding: 5, background: "transparent", border: "none", cursor: "pointer", color: "#5A8AAA", flexShrink: 0 }}
                  onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(26,143,209,0.10)")}
                  onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}>
                  <LogOut size={13} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <div style={{
        height: 3,
        background: "linear-gradient(90deg,var(--lf-blue-d,#0D6FAB) 0%,var(--lf-blue,#1A8FD1) 40%,var(--lf-blue-l,#4FB3E8) 70%,var(--lf-blue-d,#0D6FAB) 100%)",
        flexShrink: 0,
      }} />
    </>
  );

  /* ─── Onglet Intelligence IA ─────────────────────────────── */
  const IntelligenceContent = () => (
    <div className="space-y-4">
      <div className="rounded-2xl p-5" style={{ background: "var(--lf-banner,#0D4E7A)" }}>
        <div className="flex items-center gap-2 mb-1.5">
          <Sparkles size={16} style={{ color: "var(--lf-blue-l,#4FB3E8)" }} />
          <span style={{ color: "rgba(200,230,248,0.9)", fontSize: 12, fontWeight: 600 }}>Pilotage · Recommandations IA</span>
        </div>
        <p style={{ color: "#FFFFFF", fontSize: 16, fontWeight: 700, lineHeight: 1.4 }}>
          Ce que l'IA vous recommande, calculé sur vos données réelles
        </p>
        <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, marginTop: 6, maxWidth: 560 }}>
          L'analyste IA priorise chaque nuit les constats des agents (zones blanches, prochains points de vente, réassort,
          financement, conformité) : vous validez, puis vous agissez. Indicateurs de pilotage en bas de page. La fiabilité des fiches se suit dans Analyse des points de vente › Merchant Graph.
        </p>
      </div>

      <AiRecommendationsPanel onOpen={setActiveTab} canOpen={(tab) => menuItems.some((m) => m.id === tab)} />
      <AgentsRecommendations onOpen={setActiveTab} canOpen={(tab) => menuItems.some((m) => m.id === tab)} />
      <PilotagePanel />
    </div>
  );

  /* ─── Dashboard content ──────────────────────────────────── */
  const DashboardContent = () => {
    const data = getCurrentData();
    const quickActions = [
      { icon: Plus,         label: "Nouveau distributeur", bg: "var(--lf-banner,#0D4E7A)", tab: "reseau" },
      { icon: Package,      label: "Gérer le stock",       bg: "var(--lf-blue,#1A8FD1)", tab: "stocks" },
      { icon: ShoppingCart, label: "Nouvelle commande",    bg: "#0A7EA4", tab: "commandes" },
      { icon: BarChart3,    label: "Voir les rapports",    bg: "#2E4DB0", tab: "rapports" },
    ].filter((a) => menuItems.some((m) => m.id === a.tab)).map((a) => ({ ...a, onClick: () => setActiveTab(a.tab) }));

    return (
      <div className="space-y-4">
        {error && (
          <div className="flex items-center gap-3 p-4 rounded-xl"
            style={{ background: "#FEF0ED", border: "0.5px solid #F5C4B3", color: "#9A2D10", fontSize: 13 }}>
            <AlertTriangle size={16} className="flex-shrink-0" />
            <span style={{ flex: 1 }}>{error}</span>
            <button onClick={() => setError(null)} aria-label="Fermer" className="icon-btn-anim"
              style={{ background: "none", border: "none", cursor: "pointer", color: "#9A2D10", padding: 2 }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* Welcome banner */}
        <div className="relative overflow-hidden rounded-2xl p-5 banner-anim" style={{ background: "var(--lf-banner,#0D4E7A)" }}>
          <div className="absolute top-0 left-0 right-0" style={{
            height: 3,
            background: "linear-gradient(90deg,var(--lf-blue-d,#0D6FAB) 0%,var(--lf-blue,#1A8FD1) 35%,var(--lf-blue-l,#4FB3E8) 65%,var(--lf-blue,#1A8FD1) 85%,var(--lf-blue-d,#0D6FAB) 100%)",
          }} />
          <svg aria-hidden className="absolute right-0 top-0 w-36 h-36 pointer-events-none"
            viewBox="0 0 144 144" style={{ opacity: 0.12 }} xmlns="http://www.w3.org/2000/svg">
            <circle cx="144" cy="0" r="100" fill="none" stroke="var(--lf-blue-l,#4FB3E8)" strokeWidth="1.5" />
            <circle cx="144" cy="0" r="65"  fill="none" stroke="var(--lf-blue-l,#4FB3E8)" strokeWidth="1"   />
            <circle cx="144" cy="0" r="32"  fill="none" stroke="var(--lf-blue-l,#4FB3E8)" strokeWidth="0.8" />
            <line x1="144" y1="0" x2="0" y2="144" stroke="var(--lf-blue-l,#4FB3E8)" strokeWidth="0.7" />
            <line x1="144" y1="0" x2="40" y2="144" stroke="var(--lf-blue-l,#4FB3E8)" strokeWidth="0.5" />
          </svg>
          <div className="relative flex items-start justify-between gap-4 pt-1">
            <div>
              <p style={{ color: "rgba(200,230,248,0.90)", fontSize: 12, marginBottom: 4, fontWeight: 500 }}>
                Bienvenue de retour
              </p>
              <h1 style={{ color: "#FFFFFF", fontSize: 22, fontWeight: 700 }}>{getDisplayName()} 👋</h1>
              <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, marginTop: 5 }}>
                {selectedPOS?.pos_name === "Total Général"
                  ? "Vue d'ensemble de toute votre activité"
                  : `Point de vente : ${selectedPOS?.pos_name}`}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {[
                  { icon: <UserRound size={11} />, label: getRole(),       color: "rgba(79,179,232,0.30)", text: "#D6EFFC" },
                  { icon: <MapPin size={11} />,    label: getLocation(),   color: "rgba(79,179,232,0.18)", text: "#C8E8F8" },
                  // Établissement(s) du compte et leur offre ; sinon les points rattachés au compte
                  ...(currentUser?.establishments?.length
                    ? currentUser.establishments.map((e) => ({ icon: <Building2 size={11} />, label: `${e.name} · ${e.offer_label.split(" — ")[0]}`, color: "rgba(79,179,232,0.18)", text: "#C8E8F8" }))
                    : getPOS().length
                      ? [{ icon: <Package size={11} />, label: `${getPOS().length} point(s) rattaché(s)`, color: "rgba(79,179,232,0.18)", text: "#C8E8F8" }]
                      : []),
                ].map((t, i) => (
                  <span key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full"
                    style={{ background: t.color, color: t.text, fontSize: 12, fontWeight: 500 }}>
                    {t.icon}{t.label}
                  </span>
                ))}
              </div>
            </div>
            <div style={{
              width: 46, height: 46, borderRadius: 11, flexShrink: 0,
              background: "rgba(255,255,255,0.20)",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: "#FFFFFF", fontSize: 16, fontWeight: 700,
              border: "1.5px solid rgba(255,255,255,0.30)",
            }}>
              {getInitials()}
            </div>
          </div>
        </div>

        {/* Indicateurs du compte connecté, selon ce qu'il est et selon son offre */}
        <HomeOverview onOpen={setActiveTab} canOpen={(tab) => menuItems.some((m) => m.id === tab)} />

        {/* Quick actions */}
        {quickActions.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {quickActions.map((a, i) => (
              <button key={i} onClick={a.onClick}
                className="action-btn-anim p-4 flex flex-col items-start gap-2.5"
                style={{ ...card, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 9, background: `${a.bg}1A`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                  <a.icon size={16} color={a.bg} />
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#0A1E2E", lineHeight: 1.3 }}>{a.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Bottom panels */}
        <div className="grid lg:grid-cols-2 gap-3">
          {/* Activities */}
          <div className="panel-card rounded-2xl p-4" style={card}>
            <div className="flex items-center justify-between mb-4 pb-3" style={{ borderBottom: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
              <div className="flex items-center gap-2">
                <Activity size={14} style={{ color: "var(--lf-blue,#1A8FD1)" }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0A1E30" }}>Activités récentes</span>
              </div>
            </div>
            <div className="space-y-1">
              {data.recent_activities.length > 0 ? data.recent_activities.map((a, i) => {
                const Icon = iconComponents[a.icon] ?? CheckCircle;
                return (
                  <div key={i}
                    className="activity-row-anim flex items-center gap-3 px-3 py-2.5"
                    style={{ animationDelay: `${i * 0.06}s` }}
                  >
                    <div style={{
                      width: 32, height: 32, borderRadius: 8, background: "var(--lf-tint,#D6EAF6)",
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                      <Icon size={14} style={{ color: "var(--lf-blue-d,#0D6FAB)" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{
                        fontSize: 12, fontWeight: 600, color: "#0A1E2E",
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                      }}>{a.action}</p>
                      <p style={{
                        fontSize: 11, color: "#1478B0", fontWeight: 500,
                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        marginTop: 2,
                      }}>{a.user}</p>
                    </div>
                    <span style={{
                      fontSize: 11, color: "#5A7A92", flexShrink: 0,
                      display: "flex", alignItems: "center", gap: 3, fontWeight: 500,
                    }}>
                      <Clock size={10} />{a.time}
                    </span>
                  </div>
                );
              }) : (
                <EmptyState icon={Activity} title="Aucune activité récente" description="Les visites, commandes et mises à jour de fiches apparaîtront ici." />
              )}
            </div>
          </div>

          {/* Alerts */}
          <div className="panel-card rounded-2xl p-4" style={card}>
            <div className="flex items-center justify-between mb-4 pb-3" style={{ borderBottom: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
              <div className="flex items-center gap-2">
                <Bell size={14} style={{ color: "var(--lf-blue,#1A8FD1)" }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0A1E30" }}>Alertes importantes</span>
              </div>
            </div>
            <div className="space-y-2">
              {data.alerts.length > 0 ? data.alerts.map((a, i) => {
                const Icon = iconComponents[a.icon] ?? AlertTriangle;
                const styles = {
                  high:   { bar: "#B03318", bg: "#FEF0ED", icon: "#B03318", badge: "#FCD9D0", badgeText: "#8A2410", label: "Urgent",  typeColor: "#B03318" },
                  medium: { bar: "var(--lf-blue,#1A8FD1)", bg: "var(--lf-tint,#D6EAF6)", icon: "var(--lf-ink,#0A5A8A)", badge: "#B8D9EE", badgeText: "#083A60", label: "Moyen",   typeColor: "var(--lf-ink,#0A5A8A)" },
                  low:    { bar: "#0A7EA4", bg: "#E3F5F0", icon: "#0A6A88", badge: "#A4E0D0", badgeText: "#044A3A", label: "Info",    typeColor: "#0A6A88" },
                }[a.priority];
                return (
                  <div key={i}
                    className="alert-item-anim flex gap-3 items-start rounded-xl p-3 relative overflow-hidden"
                    style={{ background: styles.bg }}
                  >
                    <div className="absolute left-0 top-0 bottom-0" style={{ width: 3, background: styles.bar, borderRadius: 0 }} />
                    <Icon size={14} style={{ color: styles.icon, flexShrink: 0, marginTop: 1 }} />
                    <div style={{ flex: 1, minWidth: 0, paddingLeft: 2 }}>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span style={{ fontSize: 12, fontWeight: 700, color: styles.typeColor }}>{a.type}</span>
                        <span style={{
                          fontSize: 10, padding: "2px 7px", borderRadius: 4, fontWeight: 700,
                          background: styles.badge, color: styles.badgeText,
                        }}>{styles.label}</span>
                      </div>
                      <p style={{ fontSize: 11, color: "#2E4E66", lineHeight: 1.55, marginTop: 2 }}>{a.message}</p>
                    </div>
                  </div>
                );
              }) : (
                <EmptyState icon={CheckCircle} title="Aucune alerte pour le moment" description="Les ruptures de stock, litiges et anomalies détectées apparaîtront ici." />
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ─── Render active tab ──────────────────────────────────── */
  const renderContent = () => {
    const item = menuItems.find((i) => i.id === activeTab);
    if (!item && activeTab !== "dashboard") {
      return (
        <div className="rounded-2xl p-12 text-center" style={card}>
          <AlertTriangle size={28} style={{ color: "#B8D4E8", margin: "0 auto 12px" }} />
          <h3 style={{ fontSize: 15, fontWeight: 600, color: "#0A1E30", marginBottom: 8 }}>Accès non autorisé</h3>
          <p style={{ fontSize: 13, color: "#4A6B85", marginBottom: 20 }}>
            Vous n'avez pas la permission d'accéder à cette section.
          </p>
          <button onClick={() => setActiveTab("dashboard")}
            className="px-5 py-2.5 rounded-xl font-semibold transition-colors"
            style={{ background: "var(--lf-blue,#1A8FD1)", color: "#FFFFFF", border: "none", cursor: "pointer", fontSize: 13 }}>
            Retour au tableau de bord
          </button>
        </div>
      );
    }
    // Écran du menu + ses onglets (écrans rattachés par `parent` dans ui/navigation.ts) ouverts à ce compte
    const top = topOf(activeTab);
    const tabs = menuItems.filter((i) => i.id === top || i.parent === top);
    if (tabs.length < 2) return screen(activeTab);
    return (
      <div className="space-y-4">
        <Tabs value={activeTab} onChange={setActiveTab}
          items={tabs.map((i) => ({ value: i.id, label: i.label, icon: i.icon }))} />
        {screen(activeTab)}
      </div>
    );
  };

  const screen = (id: string) => {
    switch (id) {
      case "dashboard":          return <DashboardContent />;
      case "intelligence":       return userPermissions.intelligence         ? <IntelligenceContent /> : null;
      case "reseau":             return userPermissions.distributeurs        ? <ReseauManagement /> : null;
      case "transferts":         return userPermissions.distributeurs        ? <TransfertsManagement /> : null;
      case "points-vente":       return userPermissions.marche               ? <PointsVenteManagement key="boutiques" kind="boutiques" /> : null;
      case "pushcarts":          return userPermissions.marche               ? <PointsVenteManagement key="pushcarts" kind="pushcarts" /> : null;
      case "analyse-pdv":        return userPermissions.dashboard_analytique ? <LanfiaLinkDashboard /> : null;
      case "ventes-terrain":     return userPermissions.prospects            ? <VentesTerrainManagement /> : null;
      case "comptes":            return userPermissions.utilisateur          ? <ComptesAccesManagement isSuperUser={isSuperUser} /> : null;
      case "stocks":             return userPermissions.inventaire            ? React.createElement(StockManagement as any,         { selectedPOS }) : null;
      case "commandes":          return userPermissions.commande              ? React.createElement(OrderManagement as any,         { selectedPOS }) : null;
      case "vendeurs-ambulants": return userPermissions.commerciaux           ? <CommerciauxManagement onOpenTab={(tab) => menuItems.some((m) => m.id === tab) && setActiveTab(tab)} /> : null;
      case "parametres":         return userPermissions.configuration         ? <ParametresManagement /> : null;
      case "positions":          return userPermissions.positions             ? <LocalisationManagement /> : null;
      /* Nouvelles offres du catalogue — chacune à câbler au fur et à mesure. */
      case "financement":        return userPermissions.financement           ? <FinancementHub /> : null;
      case "activations":        return userPermissions.activations           ? <ActivationManagement /> : null;
      case "paiements":          return userPermissions.paiements             ? <PaiementsManagement /> : null;
      case "conformite":         return userPermissions.conformite            ? <ConformiteManagement /> : null;
      case "api":                return userPermissions.api                   ? <ApiIntegrations isSuperUser={isSuperUser} /> : null;
      case "disponibilite":      return userPermissions.disponibilite         ? <DisponibiliteManagement /> : null;
      case "audit":              return userPermissions.disponibilite         ? <AuditManagement /> : null;
      case "ciblage":            return userPermissions.ciblage               ? <CiblageManagement /> : null;
      case "clients":            return userPermissions.clients               ? <ClientsManagement isSuperUser={isSuperUser} /> : null;
      case "objectifs":          return userPermissions.analytique            ? <ObjectifsManagement /> : null;
      case "prix":               return userPermissions.inventaire            ? <PrixPromotionsManagement /> : null;
      case "retours":            return userPermissions.commande              ? <RetoursManagement /> : null;
      case "produits":           return userPermissions.analytique            ? <ProduitsManagement /> : null;
      case "rapports":           return userPermissions.analytique            ? <RapportsManagement onOpen={(tab) => menuItems.some((m) => m.id === tab) && setActiveTab(tab)} /> : null;
      case "lots":               return userPermissions.inventaire            ? <LotsManagement /> : null;
      case "factures":           return userPermissions.commande              ? <FacturesManagement /> : null;
      case "caisse":             return userPermissions.paiements             ? <CaisseManagement /> : null;
      case "livraisons":         return userPermissions.commande              ? <LivraisonsManagement /> : null;
      case "achats":             return userPermissions.inventaire            ? <AchatsManagement /> : null;
      case "inventaires":        return userPermissions.inventaire            ? <InventairesManagement /> : null;
      default: return null;
    }
  };

  /* ─── Loading screen ─────────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--lf-pale,#EDF5FA)" }}>
        <div className="flex flex-col items-center gap-5">
          <div className="relative">
            <div style={{
              width: 60, height: 60, borderRadius: 14,
              background: "linear-gradient(135deg,var(--lf-blue,#1A8FD1),var(--lf-blue-d,#0D6FAB))",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <span style={{ color: "#FFFFFF", fontWeight: 700, fontSize: 18 }}>LL</span>
            </div>
            <div style={{
              position: "absolute", inset: -4, border: "2px solid rgba(26,143,209,0.30)",
              borderRadius: 18, animation: "ping 1.2s ease-in-out infinite",
            }} />
          </div>
          <div className="text-center">
            <p style={{ color: "var(--lf-ink,#0A5A8A)", fontWeight: 700, fontSize: 15 }}>Chargement en cours</p>
            <p style={{ color: "#4A6B85", fontSize: 13, marginTop: 4 }}>LanfiaLink Admin</p>
          </div>
        </div>
        <style>{`@keyframes ping{0%,100%{opacity:0.4;transform:scale(1)}50%{opacity:0.9;transform:scale(1.08)}}`}</style>
      </div>
    );
  }

  const collapsed = !sidebarOpen;

  return (
    <div className="min-h-screen" style={{ background: "#EBF4FB", fontFamily: "inherit" }}>
      <style>{globalStyles}</style>

      {/* ── Mobile header ───────────────────────────────────── */}
      <div className="lg:hidden flex items-center justify-between px-4 py-3 sticky top-0 z-50"
        style={{ background: "#fff", borderBottom: "0.5px solid var(--lf-line,#C0D4E6)" }}>
        <div className="flex items-center gap-3">
          <button onClick={() => setMobileMenuOpen(true)} aria-label="Ouvrir le menu"
            style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
            <Menu size={20} style={{ color: "#2A4A62" }} />
          </button>
          <div className="flex items-center gap-2" style={{ maxWidth: 170 }}>
            <BrandMark branding={currentUser?.branding} size={28} compact />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            data-notif-toggle
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            aria-label="Notifications"
            aria-haspopup="true"
            aria-expanded={notificationsOpen}
            className="relative" style={{ background: "none", border: "none", cursor: "pointer", padding: 6 }}>
            <Bell size={18} style={{ color: "#2A4A62" }} />
            {unreadCount > 0 && (
              <span className="notif-dot-pulse absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center font-bold"
                style={{ background: "#C04020", color: "#fff", fontSize: 9 }}>{unreadCount}</span>
            )}
          </button>
          <div style={{
            width: 30, height: 30, borderRadius: 8,
            background: "linear-gradient(135deg,var(--lf-blue,#1A8FD1),var(--lf-blue-d,#0D6FAB))",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "#FFFFFF", fontSize: 11, fontWeight: 700,
          }}>{getInitials()}</div>
        </div>
      </div>

      {/* ── Mobile sidebar overlay ───────────────────────────── */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu de navigation">
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.40)" }}
            onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex flex-col" style={{ width: 240, background: "#FFFFFF", height: "100%" }}>
            <div className="flex items-center justify-between px-4 py-4"
              style={{ borderBottom: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
              <div className="flex items-center gap-2.5" style={{ flex: 1, minWidth: 0 }}>
                <BrandMark branding={currentUser?.branding} size={30} />
              </div>
              <button onClick={() => setMobileMenuOpen(false)} aria-label="Fermer le menu"
                style={{ background: "none", border: "none", cursor: "pointer", color: "#5A8AAA", padding: 4 }}>
                <X size={16} />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-2">
              {SECTIONS.filter((sec) => bySection(sec.id).length).map((sec) => (
                <React.Fragment key={sec.id}>
                  <SectionLabel label={sec.label} collapsed={false} />
                  {bySection(sec.id).map((i) => <NavItem key={i.id} item={i} collapsed={false} />)}
                </React.Fragment>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* ── Desktop sidebar ──────────────────────────────────── */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col transition-all duration-300"
        style={{
          width: collapsed ? 60 : 236,
          background: "#FFFFFF",
          borderRight: "0.5px solid var(--lf-line-l,#D4E4F0)",
          boxShadow: "2px 0 12px rgba(13,80,140,0.06)",
        }}>
        <SidebarContent collapsed={collapsed} />
      </aside>

      {/* ── Main ─────────────────────────────────────────────── */}
      <div className="transition-all duration-300">
        <div className="hidden lg:block" style={{ marginLeft: collapsed ? 60 : 236 }}>
          {/* Top bar */}
          <header className="flex items-center justify-between px-6 sticky top-0 z-30"
            style={{ height: 58, background: "#fff", borderBottom: "0.5px solid var(--lf-line,#C0D4E6)" }}>
            <div>
              <p style={{ fontSize: 15, fontWeight: 700, color: "#0A1E2E" }}>
                {navItem(topOf(activeTab))?.label ?? "Vue d'ensemble"}
              </p>
              <p style={{ fontSize: 12, color: "var(--lf-blue,#1A8FD1)", marginTop: 1, fontWeight: 500 }}>
                {navItem(topOf(activeTab))?.hint}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {/* POS selector */}
              {userPermissions.distributeurs && (
                <div className="relative">
                  <button
                    data-pos-toggle
                    onClick={() => setPosDropdownOpen(!posDropdownOpen)}
                    aria-label="Sélectionner un point de vente"
                    aria-haspopup="true"
                    aria-expanded={posDropdownOpen}
                    className="flex items-center gap-1.5 transition-colors"
                    style={{
                      padding: "7px 12px", border: "0.5px solid var(--lf-line,#C0D4E6)", borderRadius: 8,
                      background: "var(--lf-pale,#EDF5FA)", color: "var(--lf-ink,#0A5A8A)", cursor: "pointer",
                      fontFamily: "inherit", fontWeight: 600, fontSize: 12,
                    }}>
                    <MapPin size={12} style={{ color: "var(--lf-blue,#1A8FD1)" }} />
                    <span style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {posLabel(selectedPOS?.pos_name) ?? "Sélectionner"}
                    </span>
                    <ChevronsUpDown size={12} style={{ color: "#5A8AAA" }} />
                  </button>
                  {posDropdownOpen && (
                    <div data-pos-panel className="absolute right-0 mt-1.5 rounded-2xl overflow-hidden z-20"
                      style={{
                        width: 220, background: "#fff", border: "0.5px solid var(--lf-line,#C0D4E6)",
                        boxShadow: "0 8px 24px rgba(13,27,42,0.12)",
                      }}>
                      <div className="p-1.5 max-h-56 overflow-y-auto">
                        {[dashboardData.cumulative, ...dashboardData.pos_data].map((p) => (
                          <button key={p.pos_id ?? "cum"} onClick={() => { setSelectedPOS(p); setPosDropdownOpen(false); }}
                            className="w-full text-left flex items-center gap-2 rounded-xl transition-colors"
                            style={{
                              padding: "8px 10px",
                              background: selectedPOS?.pos_id === p.pos_id ? "var(--lf-tint,#D6EAF6)" : "transparent",
                              color: selectedPOS?.pos_id === p.pos_id ? "var(--lf-ink,#0A5A8A)" : "#2A4A62",
                              fontWeight: selectedPOS?.pos_id === p.pos_id ? 700 : 500,
                              border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 12,
                            }}>
                            {p.pos_id === null
                              ? <MapPin size={11} style={{ color: selectedPOS?.pos_id === p.pos_id ? "var(--lf-blue,#1A8FD1)" : "#6A9AB8" }} />
                              : <PosAvatar id={p.pos_id} name={p.pos_name} size={22} />}
                            {posLabel(p.pos_name)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Search */}
              <div className="hidden md:flex items-center gap-2 px-3"
                style={{ height: 36, border: "0.5px solid var(--lf-line,#C0D4E6)", borderRadius: 8, background: "var(--lf-pale,#EDF5FA)" }}>
                <Search size={13} style={{ color: "#5A8AAA" }} />
                <input
                  type="text"
                  placeholder="Rechercher…"
                  aria-label="Rechercher dans le menu"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  style={{
                    border: "none", background: "transparent", fontSize: 13, width: 140,
                    color: "#0A1E2E", outline: "none", fontFamily: "inherit",
                  }} />
              </div>

              {/* Notifications */}
              <div className="relative">
                <button
                  data-notif-toggle
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  aria-label="Notifications"
                  aria-haspopup="true"
                  aria-expanded={notificationsOpen}
                  style={{
                    width: 36, height: 36, borderRadius: 8, border: "0.5px solid var(--lf-line,#C0D4E6)",
                    background: "var(--lf-pale,#EDF5FA)", display: "flex", alignItems: "center", justifyContent: "center",
                    cursor: "pointer", position: "relative",
                  }}>
                  <Bell size={15} style={{ color: "#2A4A62" }} />
                  {unreadCount > 0 && (
                    <span className="notif-dot-pulse" style={{
                      position: "absolute", top: 4, right: 4, width: 8, height: 8,
                      borderRadius: "50%", background: "#C04020", border: "1.5px solid var(--lf-pale,#EDF5FA)",
                    }} />
                  )}
                </button>
                {notificationsOpen && (
                  <div data-notif-panel className="absolute right-0 mt-1.5 rounded-2xl overflow-hidden z-20"
                    style={{
                      width: 300, background: "#fff", border: "0.5px solid var(--lf-line,#C0D4E6)",
                      boxShadow: "0 8px 24px rgba(13,27,42,0.12)",
                    }}>
                    <div className="flex items-center justify-between px-4 py-3"
                      style={{ borderBottom: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: "#0A1E2E" }}>Notifications</span>
                      <button onClick={handleMarkAllRead} disabled={unreadCount === 0} aria-label="Marquer tout comme lu"
                        style={{
                          fontSize: 12, color: unreadCount === 0 ? "#9AB4C6" : "var(--lf-blue,#1A8FD1)", background: "none",
                          border: "none", cursor: unreadCount === 0 ? "default" : "pointer", fontWeight: 600,
                        }}>
                        Tout lire
                      </button>
                    </div>
                    <div style={{ maxHeight: 300, overflowY: "auto" }}>
                      {notifications.length > 0 ? notifications.map((n) => (
                        <div key={n.id} className="notif-row-anim px-4 py-3"
                          role="button" tabIndex={0}
                          onClick={() => handleNotificationClick(n)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleNotificationClick(n); }}
                          style={{
                            borderBottom: "0.5px solid #EBF4FB",
                            background: n.is_read ? "transparent" : "rgba(26,143,209,0.05)",
                            cursor: !n.is_read || notificationTarget(n) ? "pointer" : "default",
                          }}>
                          <div className="flex justify-between gap-2 mb-0.5">
                            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--lf-ink,#0A5A8A)" }}>{n.type}</span>
                            <span style={{ fontSize: 11, color: "#5A7A92", flexShrink: 0, display: "flex", alignItems: "center", gap: 3 }}>
                              <Clock size={10} />{formatAgo(new Date(n.created_at))}
                            </span>
                          </div>
                          <p style={{ fontSize: 12, color: "#2A4A62", lineHeight: 1.5, marginTop: 2 }}>{n.message}</p>
                          {!n.is_read && (
                            <div className="notif-dot-pulse" style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--lf-blue,#1A8FD1)", marginTop: 6 }} />
                          )}
                        </div>
                      )) : (
                        <div className="py-8 text-center">
                          <p style={{ fontSize: 13, color: "#4A6B85" }}>Aucune notification</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* User */}
              <div className="flex items-center gap-2.5 pl-3" style={{ borderLeft: "0.5px solid var(--lf-line,#C0D4E6)" }}>
                <div className="text-right hidden sm:block">
                  <p style={{ fontSize: 12, fontWeight: 700, color: "#0A1E2E" }}>{getDisplayName()}</p>
                  <p style={{ fontSize: 11, color: "var(--lf-blue,#1A8FD1)", marginTop: 1, fontWeight: 600 }}>{getRole()}</p>
                </div>
                <div style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: "linear-gradient(135deg,var(--lf-blue,#1A8FD1),var(--lf-blue-d,#0D6FAB))",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#FFFFFF", fontSize: 11, fontWeight: 700,
                }}>{getInitials()}</div>
                <button onClick={handleLogout} title="Déconnexion" aria-label="Déconnexion"
                  style={{ padding: 5, background: "none", border: "none", cursor: "pointer", borderRadius: 6 }}>
                  <LogOut size={14} style={{ color: "#5A7A92" }} />
                </button>
              </div>
            </div>
          </header>

          {/* Blue accent under topbar */}
          <div style={{ height: 2, background: "linear-gradient(90deg,var(--lf-pale,#EDF5FA) 0%,var(--lf-blue,#1A8FD1) 30%,var(--lf-blue-l,#4FB3E8) 60%,var(--lf-pale,#EDF5FA) 100%)" }} />

          <main className="p-5 max-w-screen-2xl mx-auto">
            <RightsProvider can={can}>{isDesktop && renderContent()}</RightsProvider>
          </main>
        </div>

        {/* Mobile main — un seul rendu à la fois, sinon chaque écran charge ses données deux fois */}
        <div className="lg:hidden pt-2 px-4 pb-6"><RightsProvider can={can}>{!isDesktop && renderContent()}</RightsProvider></div>
      </div>

      {/* Mobile notifications panel */}
      {notificationsOpen && (
        <div className="lg:hidden fixed inset-0 z-50" onClick={() => setNotificationsOpen(false)} role="dialog" aria-modal="true" aria-label="Notifications">
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.35)" }} />
          <div data-notif-panel className="absolute right-0 top-0 h-full flex flex-col"
            style={{ width: 300, background: "#fff" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-4"
              style={{ borderBottom: "0.5px solid var(--lf-line-l,#D4E4F0)" }}>
              <span style={{ fontWeight: 700, color: "#0A1E2E", fontSize: 15 }}>Notifications</span>
              <div className="flex items-center gap-3">
                <button onClick={handleMarkAllRead} disabled={unreadCount === 0} aria-label="Marquer tout comme lu"
                  style={{
                    fontSize: 12, color: unreadCount === 0 ? "#9AB4C6" : "var(--lf-blue,#1A8FD1)", background: "none",
                    border: "none", cursor: unreadCount === 0 ? "default" : "pointer", fontWeight: 600,
                  }}>
                  Tout lire
                </button>
                <button onClick={() => setNotificationsOpen(false)} aria-label="Fermer le menu"
                  style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}>
                  <X size={16} style={{ color: "#2A4A62" }} />
                </button>
              </div>
            </div>
            <div style={{ flex: 1, overflowY: "auto" }}>
              {notifications.length > 0 ? notifications.map((n) => (
                <div key={n.id} className="notif-row-anim px-4 py-3"
                  role="button" tabIndex={0}
                  onClick={() => handleNotificationClick(n)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") handleNotificationClick(n); }}
                  style={{
                    borderBottom: "0.5px solid #EBF4FB",
                    background: n.is_read ? "transparent" : "rgba(26,143,209,0.05)",
                    cursor: !n.is_read || notificationTarget(n) ? "pointer" : "default",
                  }}>
                  <div className="flex justify-between gap-2 mb-0.5">
                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--lf-ink,#0A5A8A)" }}>{n.type}</span>
                    <span style={{ fontSize: 11, color: "#5A7A92" }}>{formatAgo(new Date(n.created_at))}</span>
                  </div>
                  <p style={{ fontSize: 12, color: "#2A4A62", lineHeight: 1.5, marginTop: 2 }}>{n.message}</p>
                </div>
              )) : (
                <div className="py-8 text-center">
                  <p style={{ fontSize: 13, color: "#4A6B85" }}>Aucune notification</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
 