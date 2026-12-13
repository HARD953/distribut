/**
 * Navigation du dashboard : SOURCE UNIQUE des rubriques, de leur ordre, de leur nom et de leur explication.
 * Le menu, le titre et le sous-titre de chaque écran, la recherche et la liste des modules de « Comptes & accès »
 * en découlent : renommer ici renomme partout.
 *
 * Un écran a une seule place. Les écrans proches sont des onglets d'un même écran (`parent`) : Retours dans
 * Commandes clients, Caisse des vendeurs-livreurs dans Encaissements, Ventes dans Commerciaux, Audits dans Présence en rayon,
 * Pushcarts dans Points de vente, Lots et Inventaires dans Stock & produits. Ils gardent leur droit d'accès et leur
 * identifiant (les liens internes y mènent directement). Le bandeau de chaque écran reprend son nom (navKicker).
 *
 * Vocabulaire : celui des équipes commerciales et trade marketing (FMCG) — « point de vente », « commercial »,
 * « encaissement », « présence en rayon », « tournée », « campagne »… plutôt que des termes techniques.
 */
import {
  ArrowRightLeft, BadgePercent, BarChart3, Bike, Briefcase, Building2, ClipboardList, CreditCard, Crosshair,
  Home, Landmark, MapPin, Megaphone, Network, Package, PackageSearch, Plug, Receipt, RotateCcw, Settings,
  ShoppingCart, Sparkles, Store, Target, TrendingUp, Truck, UserCog, PackageCheck, CalendarClock, FileText, Wallet,
  ClipboardCheck, PackagePlus, type LucideIcon,
} from "lucide-react";

/** Droits d'accès aux rubriques — mêmes noms que Role.MENU_PERMISSIONS côté Django (ne pas renommer). */
export const MENU_PERMISSIONS = [
  "tableau", "distributeurs", "commerciaux", "prospects", "inventaire", "commande",
  "utilisateur", "analytique", "configuration", "positions",
  "dashboard_analytique", "intelligence", "activations", "paiements", "financement",
  "conformite", "api", "disponibilite", "ciblage", "clients", "marche",
] as const;
export type MenuPermission = (typeof MENU_PERMISSIONS)[number];

/** Ce que l'offre de l'établissement ouvre (renvoyé par /me/). */
export type OfferRight = "network" | "points_of_sale" | "pushcarts" | "app_orders";

/** Ce que représente le compte connecté (renvoyé par /me/, mêmes règles que l'accueil). */
export type AccountKind = "equipe" | "etablissement" | "distributeur_principal" | "distributeur_secondaire" | "boutique" | "autre";

const DISTRIBUTOR_SCREENS = [
  "dashboard", "objectifs", "produits", "rapports", "commandes", "retours", "prix", "paiements", "caisse", "factures",
  "financement", "vendeurs-ambulants", "ventes-terrain", "ciblage", "points-vente", "pushcarts", "reseau", "transferts",
  "stocks", "inventaires", "lots", "livraisons",
];

/**
 * Écrans du métier des comptes de terrain, en plus des droits de leur rôle :
 *   - point de vente : commander, recevoir, payer, son stock ;
 *   - distributeur secondaire : vendre aux points de vente avec ses vendeurs-livreurs, recevoir les transferts, livrer ;
 *   - distributeur principal : la même chose, plus les achats au fabricant et le réassort de ses secondaires.
 * Équipe LanfiaLink, établissement et autres comptes : tous les écrans que leur rôle ouvre.
 */
export const KIND_SCREENS: Partial<Record<AccountKind, string[]>> = {
  boutique: ["dashboard", "commandes", "retours", "factures", "paiements", "financement", "stocks"],
  distributeur_secondaire: DISTRIBUTOR_SCREENS,
  distributeur_principal: [...DISTRIBUTOR_SCREENS, "achats"],
};

export const kindAllows = (kind: AccountKind | undefined, id: string) => !kind || !KIND_SCREENS[kind] || KIND_SCREENS[kind]!.includes(id);

export interface NavSection { id: string; label: string }
export interface NavItem {
  id: string;            // identifiant de l'écran (ne pas renommer : utilisé par les liens internes)
  label: string;         // nom dans le menu = titre de l'écran
  hint: string;          // à quoi sert l'écran, en une phrase (sous-titre, info-bulle, recherche)
  icon: LucideIcon;
  perm: MenuPermission;  // droit qui ouvre l'écran
  section: string;
  offer?: OfferRight;    // écran ouvert seulement si l'offre de l'établissement le permet
  parent?: string;       // onglet de cet écran plutôt qu'une entrée du menu
}

/**
 * Ordre des rubriques : le circuit d'une commande d'abord (commander, livrer, encaisser), puis les équipes qui font
 * vendre, le marché, le stock et le réseau, et l'administration. Un nom dit ce qu'on y fait, sans jargon.
 */
export const NAV_SECTIONS: NavSection[] = [
  { id: "pilotage", label: "Pilotage" },
  { id: "commandes", label: "Commandes & livraisons" },
  { id: "argent", label: "Encaissements & factures" },
  { id: "terrain", label: "Vendeurs-livreurs & terrain" },
  { id: "marche", label: "Points de vente" },
  { id: "stock", label: "Stock & réseau" },
  { id: "admin", label: "Administration" },
];

export const NAV_ITEMS: NavItem[] = [
  // ── Pilotage : comprendre où on en est
  { id: "dashboard", section: "pilotage", icon: Home, perm: "tableau",
    label: "Vue d'ensemble", hint: "Les chiffres clés de votre activité : ventes, commandes, stocks et alertes du moment" },
  { id: "objectifs", section: "pilotage", icon: Target, perm: "analytique",
    label: "Objectifs & performance", hint: "Objectifs du mois, indicateurs du métier, classement et commissions des vendeurs-livreurs" },
  { id: "produits", section: "pilotage", icon: PackageCheck, perm: "analytique",
    label: "Performance produits", hint: "Ventes, présence en rayon, prix constaté, lancement et jours de stock de chaque produit" },
  { id: "rapports", section: "pilotage", icon: BarChart3, perm: "analytique",
    label: "Rapports de performance", hint: "Ventes de la période comparées à la précédente, ventilées par produit, zone, distributeur, commercial et client" },
  { id: "intelligence", section: "pilotage", icon: Sparkles, perm: "intelligence",
    label: "Recommandations IA", hint: "Suggestions automatiques : où vendre, quoi pousser, quels risques surveiller" },

  // ── Commandes & livraisons : le circuit de la marchandise, de la commande à la réception
  { id: "commandes", section: "commandes", icon: ShoppingCart, perm: "commande",
    label: "Commandes clients", hint: "Commandes des points de vente et des secondaires : valider, confier à un vendeur-livreur ou mettre en tournée, suivre jusqu'à la réception" },
  { id: "retours", section: "commandes", icon: RotateCcw, perm: "commande", parent: "commandes",
    label: "Retours clients", hint: "Casse, périmés et erreurs de livraison : avoir et stock corrigés à l'acceptation" },
  { id: "livraisons", section: "commandes", icon: Truck, perm: "commande",
    label: "Livraisons & véhicules", hint: "Achats, transferts et commandes à livrer : tournées des vendeurs-livreurs, véhicules et leur capacité, bons de livraison et preuves de livraison" },
  { id: "transferts", section: "commandes", icon: ArrowRightLeft, perm: "distributeurs",
    label: "Transferts entre dépôts", hint: "Réassort du distributeur principal vers ses secondaires : propositions, envois, quantités reçues" },
  { id: "achats", section: "commandes", icon: PackagePlus, perm: "inventaire",
    label: "Achats au fabricant", hint: "Bons de commande du dépôt au fabricant, quantités suggérées, réception avec lots et dates limites" },

  // ── Encaissements & factures : l'argent qui rentre
  { id: "paiements", section: "argent", icon: CreditCard, perm: "paiements",
    label: "Encaissements", hint: "Paiements Mobile Money et espèces rapprochés des commandes, reste à encaisser par client" },
  { id: "caisse", section: "argent", icon: Wallet, perm: "paiements", parent: "paiements",
    label: "Caisse des vendeurs-livreurs", hint: "Espèces encaissées sur le terrain et pas encore remises au dépôt, remises et écarts" },
  { id: "factures", section: "argent", icon: FileText, perm: "commande",
    label: "Factures & avoirs", hint: "Factures émises à la livraison, avoirs des retours, TVA et export pour le comptable" },
  { id: "financement", section: "argent", icon: Landmark, perm: "financement",
    label: "Crédit & financement", hint: "Crédit boutique et dossiers de financement des commerçants auprès des partenaires" },

  // ── Vendeurs-livreurs & terrain : faire vendre et faire voir les produits
  { id: "vendeurs-ambulants", section: "terrain", icon: Bike, perm: "commerciaux",
    label: "Vendeurs-livreurs", hint: "Vos vendeurs-livreurs : comptes, zones, stock confié et camion, ventes et livraisons de chacun" },
  { id: "ventes-terrain", section: "terrain", icon: Receipt, perm: "prospects", parent: "vendeurs-ambulants",
    label: "Ventes des vendeurs-livreurs", hint: "Ce que chaque vendeur-livreur a vendu, à quel point de vente, et depuis quel distributeur" },
  { id: "ciblage", section: "terrain", icon: Crosshair, perm: "ciblage",
    label: "Plan de visites", hint: "Choisir les points de vente à visiter, repérer les zones peu couvertes, organiser les visites des vendeurs-livreurs" },
  { id: "activations", section: "terrain", icon: Megaphone, perm: "activations",
    label: "Campagnes trade marketing", hint: "Branding, animations et mises en avant : missions, preuves photo, résultats" },
  { id: "disponibilite", section: "terrain", icon: PackageSearch, perm: "disponibilite",
    label: "Présence en rayon", hint: "Vos produits sont-ils en rayon ? Disponibilité, ruptures, prix et concurrence relevés chez les détaillants" },
  { id: "audit", section: "terrain", icon: ClipboardList, perm: "disponibilite", parent: "disponibilite",
    label: "Audits magasins", hint: "Visites d'audit planifiées sur un panel de boutiques, contrôle des relevés, rapport client" },

  // ── Points de vente : le marché et sa connaissance
  { id: "points-vente", section: "marche", icon: Store, perm: "marche", offer: "points_of_sale",
    label: "Points de vente", hint: "Boutiques, superettes et grossistes : fiche, photos, position GPS, statut" },
  { id: "pushcarts", section: "marche", icon: Truck, perm: "marche", offer: "pushcarts", parent: "points-vente",
    label: "Pushcarts", hint: "Vendeurs ambulants rattachés à un distributeur : base, stock et ventes" },
  { id: "analyse-pdv", section: "marche", icon: TrendingUp, perm: "dashboard_analytique", offer: "points_of_sale",
    label: "Analyse des points de vente", hint: "Potentiel, scores, ciblage business et Merchant Graph (fiabilité des fiches, doublons, visites)" },

  // ── Stock & réseau : ce qu'on a, à quel prix, et qui le distribue
  { id: "stocks", section: "stock", icon: Package, perm: "inventaire",
    label: "Stock & produits", hint: "Catalogue produits, niveaux de stock, entrées, sorties et alertes de rupture" },
  { id: "inventaires", section: "stock", icon: ClipboardCheck, perm: "inventaire", parent: "stocks",
    label: "Inventaires", hint: "Comptage physique du dépôt, écarts valorisés et stock corrigé" },
  { id: "lots", section: "stock", icon: CalendarClock, perm: "inventaire", parent: "stocks",
    label: "Lots & dates limites", hint: "Lots reçus, dates limites, lot à vendre en premier et valeur à risque" },
  { id: "prix", section: "stock", icon: BadgePercent, perm: "inventaire",
    label: "Prix & promotions", hint: "Tarifs par type de client, remises, paliers et produits offerts, appliqués aux commandes" },
  { id: "reseau", section: "stock", icon: Network, perm: "distributeurs",
    label: "Distributeurs", hint: "Distributeur principal et secondaires : fiches, zones, points de vente servis, classement, comptes" },

  // ── Administration
  { id: "clients", section: "admin", icon: Briefcase, perm: "clients",
    label: "Établissements", hint: "Entreprises clientes : offre souscrite, distributeurs rattachés, contrats en cours" },
  { id: "comptes", section: "admin", icon: UserCog, perm: "utilisateur",
    label: "Comptes & accès", hint: "Créer les comptes, choisir ce que chacun voit et peut faire, journal des connexions" },
  { id: "positions", section: "admin", icon: MapPin, perm: "positions",
    label: "Zones géographiques", hint: "Districts, communes et quartiers utilisés dans toute la plateforme" },
  { id: "conformite", section: "admin", icon: Building2, perm: "conformite",
    label: "Autorisations & taxes", hint: "Autorisations d'affichage et taxes liées au branding et aux campagnes" },
  { id: "api", section: "admin", icon: Plug, perm: "api",
    label: "Intégrations", hint: "Connecter vos logiciels (ERP, comptabilité) à LanfiaLink par API" },
  { id: "parametres", section: "admin", icon: Settings, perm: "configuration",
    label: "Paramètres", hint: "Réglages généraux de la plateforme" },
];

export const navItem = (id: string) => NAV_ITEMS.find((i) => i.id === id);

/** Fil d'Ariane du bandeau d'un écran : « Rubrique · Écran », ou « Écran parent · Onglet » pour un onglet. */
export const navKicker = (id: string) => {
  const item = navItem(id);
  if (!item) return "";
  const head = item.parent ? navItem(item.parent)?.label : NAV_SECTIONS.find((s) => s.id === item.section)?.label;
  return [head, item.label].filter(Boolean).join(" · ");
};

/** Écran du menu qui contient cet écran (lui-même s'il n'est pas un onglet). */
export const topId = (id: string) => navItem(id)?.parent ?? id;

/** Recherche d'une rubrique par son nom ou ce qu'elle permet (« rupture » → Présence en rayon). */
export const searchNav = <T extends NavItem>(items: T[], query: string): T | undefined => {
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const q = norm(query.trim());
  if (!q) return undefined;
  return items.find((i) => norm(i.label).includes(q)) ?? items.find((i) => norm(i.hint).includes(q));
};

/**
 * Modules de droits pour « Comptes & accès » : un module par droit, nommé d'après TOUS les écrans qu'il ouvre
 * (« Stock & produits · Prix & promotions »), rangé dans la rubrique de son premier écran.
 */
export const RIGHTS_GROUPS: { title: string; items: { key: MenuPermission; label: string }[] }[] = (() => {
  const labels = new globalThis.Map<MenuPermission, string[]>();
  const home = new globalThis.Map<MenuPermission, string>();
  NAV_ITEMS.forEach((i) => {
    labels.set(i.perm, [...(labels.get(i.perm) ?? []), i.label]);
    if (!home.has(i.perm)) home.set(i.perm, i.section);
  });
  return NAV_SECTIONS.map((sec) => ({
    title: sec.label,
    items: [...home].filter(([, s]) => s === sec.id).map(([key]) => ({ key, label: labels.get(key)!.join(" · ") })),
  }));
})();
