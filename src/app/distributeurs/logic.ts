// Distributeurs (points de vente) : types, libellés et fonctions pures (sans React, testées par `npm test`).
// Filtres, tri, pagination et indicateurs sont calculés par le serveur (/points-of-vente/?page=, /overview/, /map/).
import { C, P } from "../ui/palette.ts";

/* ─── Opérateurs mobiles et nature du point (les logos et icônes sont dans parts.tsx) ─── */
export type OperatorKey = "orange" | "mtn" | "moov" | "wave";
export const OPERATORS: { key: OperatorKey; label: string; color: string; bg: string }[] = [
  { key: "orange", label: "Orange CI",   color: "#FF6600", bg: "#FFF3EC" },
  { key: "mtn",    label: "MTN CI",      color: "#B58A00", bg: "#FFFBE6" },
  { key: "moov",   label: "Moov Africa", color: "#0055B3", bg: "#EAF1FF" },
  { key: "wave",   label: "Wave",        color: "#0E9FC0", bg: "#E6F9FF" },
];
export type NatureKey = "distributeur_principal" | "distributeur_secondaire" | "pdv";
export const NATURES: { value: NatureKey; label: string; shortLabel: string; color: string; bg: string }[] = [
  { value: "distributeur_principal",  label: "Distributeur principal",  shortLabel: "Dist. principal",  color: P.indigo, bg: "#EEF0FF" },
  { value: "distributeur_secondaire", label: "Distributeur secondaire", shortLabel: "Dist. secondaire", color: P.teal,   bg: "#E6FBF8" },
  { value: "pdv",                     label: "PDV",                     shortLabel: "PDV",              color: P.orange, bg: "#FFF6E8" },
];
export const getNatureLabel = (n: string) => NATURES.find((x) => x.value === n)?.label || n || "—";

/* ─── Types ─────────────────────────────────────────────── */
export interface POSPhoto { id: number; image: string; thumbnail: string | null; type: string; caption: string; order: number; created_at: string; }

export interface PointOfSale {
  id: number; name: string; owner: string; phone: string; email: string;
  address: string; latitude: number | null; longitude: number | null;
  district: string; region: string; commune: string; quartier: string;
  type: string; status: string; nature: string;
  potentiel: string; potentiel_label: string;
  registration_date: string; turnover: string; monthly_turnover: string; monthly_orders: number;
  avatar: string | null;
  brander: boolean; marque_brander: string | null; branding_image: string | null;
  pushcart_type?: string; pushcart_base?: string; etat_branding?: string; etat_branding_label?: string;
  establishment?: number | null; establishment_name?: string | null; parent?: number | null; parent_name?: string | null;
  score_a: number; score_d: number; score_e: number; score_global: number;
  visibilite: number; accessibilite: number; affluence: number; digitalisation: number;
  moov: boolean; orange: boolean; mtn: boolean; wave: boolean;
  eligibilite_branding: boolean; eligibilite_exclusivite: boolean; eligibilite_activation: boolean;
  gps_valid: boolean; fiche_complete: boolean; grande_voie: boolean;
  nb_concurrents: string; classe_quartier: string; anciennete_annees: number; facade_metres: number;
  agent: string; agent_name: string; date_collecte: string | null;
  photos_count: number; photos?: POSPhoto[];
  created_at?: string; updated_at?: string;
}

/* Brouillon de formulaire (création ou modification) */
export type Draft = Partial<Omit<PointOfSale, "latitude" | "longitude">> & { latitude?: number | string | null; longitude?: number | string | null };

export interface PhotoUploadItem { id: string; file: File; preview: string; type: string; caption: string; }
export interface District { id: number; nom: string; villes_count: number; }
export interface Ville { id: number; nom: string; district: number; district_nom: string; quartiers_count: number; }
export interface Quartier { id: number; nom: string; ville: number; ville_nom: string; district_nom: string; }
export interface PhotosModalState { point: PointOfSale; existing: POSPhoto[]; items: PhotoUploadItem[]; loading: boolean; }

/* ─── Constantes métier ─────────────────────────────────── */
export const pointTypes = [
  { value: "boutique", label: "Boutique" }, { value: "supermarche", label: "Supermarché" },
  { value: "superette", label: "Supérette" }, { value: "epicerie", label: "Épicerie" },
  { value: "demi_grossiste", label: "Demi-Grossiste" }, { value: "grossiste", label: "Grossiste" },
  { value: "pushcart", label: "Pushcart (ambulant)" },
];
/* Pushcart : mêmes types que la collecte « Clients pushcart » de l'app Commerce */
export const pushcartTypes = [
  { value: "pushcart", label: "Pushcart" }, { value: "toptop", label: "TopTop" }, { value: "owner", label: "Owner" },
];
export const etatBrandingOptions = [
  { value: "", label: "—" }, { value: "bon", label: "Bon" }, { value: "moyen", label: "Moyen" }, { value: "mauvais", label: "Mauvais" },
];
export const statusOptions = [
  { value: "actif", label: "Actif", bg: C.greenBg, fg: C.greenTx, dot: P.green },
  { value: "suspendu", label: "Suspendu", bg: C.redBg, fg: C.redTx, dot: P.red },
  { value: "en_attente", label: "En attente", bg: C.amberBg, fg: C.amberTx, dot: P.orange },
];
export const potentielLabels: Record<string, string> = { standard: "Standard", developpement: "Développement", fort_potentiel: "Fort potentiel", premium: "Premium" };
export const nbConcurrentsOptions = [{ value: "aucun", label: "Aucun" }, { value: "un_deux", label: "1 à 2" }, { value: "trois_plus", label: "3 et +" }];
export const classeQuartierOptions = [{ value: "populaire", label: "Populaire" }, { value: "mixte", label: "Mixte" }, { value: "aise", label: "Aisé" }];
export const branderOptions = [{ value: "all", label: "Tous" }, { value: "brander", label: "Brandé" }, { value: "non_brander", label: "Non brandé" }];
export const PHOTO_TYPES = [
  { value: "facade", label: "Façade", color: P.blue }, { value: "interieur", label: "Intérieur", color: P.teal },
  { value: "axe_principal", label: "Axe principal", color: P.purple }, { value: "environnement", label: "Environnement", color: P.green },
  { value: "autre", label: "Autre", color: P.gray },
];
export const REQUIRED_PHOTO_TYPES = ["facade", "interieur", "axe_principal", "environnement"];
export const MIN_PHOTOS = 4;

/* ─── Helpers ───────────────────────────────────────────── */
export const extractList = <T,>(json: any): T[] => (Array.isArray(json) ? json : Array.isArray(json?.results) ? json.results : []);
export const fmt = (n: number) => (Number(n) || 0).toLocaleString("fr-FR");
export const isValidCoord = (c: any): c is number => c !== null && c !== undefined && c !== "" && !isNaN(Number(c)) && Number(c) !== 0;
export const getStatusOpts = (s: string) => statusOptions.find((x) => x.value === s) || statusOptions[2];
export const getTypeLabel = (t: string) => pointTypes.find((x) => x.value === t)?.label || t;
export const getPhotoLabel = (t: string) => PHOTO_TYPES.find((x) => x.value === t)?.label || t;
export const getPhotoColor = (t: string) => PHOTO_TYPES.find((x) => x.value === t)?.color || P.gray;
export const calcDigitalisation = (p: { moov?: boolean; orange?: boolean; mtn?: boolean; wave?: boolean }) =>
  [p.moov, p.orange, p.mtn, p.wave].filter(Boolean).length * 25;
export const today = () => new Date().toISOString().split("T")[0];

export const badgeFromScore = (score: number) => {
  if (score >= 85) return { label: "Premium stratégique", bg: "#EADFFB", fg: "#4B2A94" };
  if (score >= 70) return { label: "Haut potentiel", bg: C.greenBg, fg: C.greenTx };
  if (score >= 50) return { label: "Développement", bg: C.amberBg, fg: C.amberTx };
  return { label: "Standard", bg: C.greyBg, fg: C.greyTx };
};

/* Transforme une réponse d'erreur DRF en texte lisible. */
export async function failMsg(res: Response, fallback: string): Promise<string> {
  try {
    const d = await res.json();
    if (typeof d === "string") return d;
    if (d?.detail) return String(d.detail);
    if (d?.message) return String(d.message);
    if (d && typeof d === "object") {
      const parts = Object.entries(d).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : String(v)}`);
      if (parts.length) return `${fallback} — ${parts.join(" · ")}`;
    }
  } catch { /* corps non JSON */ }
  return fallback;
}

export const paginationRange = (current: number, total: number): (number | string)[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "…", total];
  if (current >= total - 3) return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
  return [1, "…", current - 1, current, current + 1, "…", total];
};

export const emptyForm = (kind: PointsKind = "boutiques"): Draft => ({
  name: "", owner: "", phone: "", email: "", address: "",
  type: kind === "pushcarts" ? "pushcart" : kind === "distributeurs" ? "grossiste" : "boutique",
  status: "en_attente", nature: kind === "distributeurs" ? "distributeur_principal" : "pdv",
  district: "", region: "", commune: "", quartier: "", latitude: "", longitude: "",
  registration_date: today(), avatar: null, brander: false, marque_brander: "", branding_image: null,
  visibilite: 0, accessibilite: 0, affluence: 0, moov: false, orange: false, mtn: false, wave: false,
  grande_voie: false, agent_name: "", date_collecte: "", monthly_turnover: "", monthly_orders: 0,
  nb_concurrents: "aucun", classe_quartier: "populaire", anciennete_annees: 0, facade_metres: 0,
  pushcart_type: "", pushcart_base: "", etat_branding: "",
});

export function validatePoint(d: Draft): string[] {
  const e: string[] = [];
  if (!d.name?.trim()) e.push("Le nom est obligatoire.");
  if (!d.owner?.trim()) e.push("Le propriétaire est obligatoire.");
  if (!d.phone?.trim()) e.push("Le téléphone est obligatoire.");
  const distributor = d.nature && d.nature !== "pdv";
  if (distributor && !d.email?.trim()) e.push("L'email est obligatoire pour un distributeur.");
  else if (d.email?.trim() && !/^\S+@\S+\.\S+$/.test(d.email)) e.push("L'adresse email n'est pas valide.");
  if (d.nature === "distributeur_secondaire" && !d.parent) e.push("Choisissez le distributeur principal qui approvisionne ce secondaire.");
  if (!d.address?.trim()) e.push("L'adresse complète est obligatoire.");
  if (!d.district) e.push("Choisissez un district.");
  if (!d.commune) e.push("Choisissez une ville / commune.");
  if (!d.nature) e.push("Choisissez la nature du point.");
  if (!d.registration_date) e.push("La date d'inscription est obligatoire.");
  if (d.brander && !d.marque_brander?.trim()) e.push("Indiquez la marque du distributeur brandé.");
  if (d.type === "pushcart" && !d.pushcart_type) e.push("Choisissez le type de pushcart.");
  if (isValidCoord(d.latitude) && (Number(d.latitude) < -90 || Number(d.latitude) > 90)) e.push("La latitude doit être comprise entre -90 et 90.");
  if (isValidCoord(d.longitude) && (Number(d.longitude) < -180 || Number(d.longitude) > 180)) e.push("La longitude doit être comprise entre -180 et 180.");
  return e;
}

export const FD_FIELDS = [
  "name", "owner", "phone", "email", "address", "type", "status", "nature", "district", "region", "commune", "quartier",
  "registration_date", "brander", "marque_brander", "visibilite", "accessibilite", "affluence", "moov", "orange", "mtn", "wave",
  "grande_voie", "agent_name", "date_collecte", "monthly_turnover", "monthly_orders",
  "nb_concurrents", "classe_quartier", "anciennete_annees", "facade_metres",
  "pushcart_type", "pushcart_base", "etat_branding", "establishment", "parent",
] as const;

export function buildPointFD(d: Draft, isEdit: boolean, avatarFile: File | null, brandingFile: File | null): FormData {
  const fd = new FormData();
  FD_FIELDS.forEach((k) => {
    const v = (d as any)[k];
    if (v === null || v === undefined) return;
    if (!isEdit && v === "") return; // à la création, on n'envoie pas les champs vides
    fd.append(k, typeof v === "boolean" ? (v ? "true" : "false") : String(v));
  });
  fd.append("digitalisation", String(calcDigitalisation(d))); // calculée depuis les opérateurs
  if (isValidCoord(d.latitude)) fd.append("latitude", String(d.latitude));
  if (isValidCoord(d.longitude)) fd.append("longitude", String(d.longitude));
  if (!d.brander) fd.set("marque_brander", "");
  if (avatarFile) fd.append("avatar", avatarFile);
  if (brandingFile) fd.append("branding_image", brandingFile);
  return fd;
}

/* ─── Filtres de la liste (envoyés au serveur) ─── */
export type SortKey = "recent" | "name" | "score" | "digital" | "registration";
export type QualityFilter = "all" | "gps" | "fiche" | "photos";
/** Périmètre de l'écran : réseau de distribution, boutiques collectées ou pushcarts. */
export type PointsKind = "distributeurs" | "boutiques" | "pushcarts";
export const KIND_LABELS: Record<PointsKind, { title: string; one: string; newLabel: string; empty: string }> = {
  distributeurs: { title: "Distributeurs", one: "distributeur", newLabel: "Nouveau distributeur", empty: "Aucun distributeur enregistré" },
  boutiques: { title: "Points de vente", one: "point de vente", newLabel: "Nouveau point de vente", empty: "Aucun point de vente enregistré" },
  pushcarts: { title: "Pushcarts", one: "pushcart", newLabel: "Nouveau pushcart", empty: "Aucun pushcart enregistré" },
};

export interface Filters {
  kind?: PointsKind;
  search: string; status: string; type: string; nature: "all" | NatureKey; district: string; commune: string;
  brander: string; marque: string; operator: "all" | OperatorKey; digitMin: number; quality: QualityFilter;
  regFrom: string; regTo: string; creFrom: string; creTo: string; sort: SortKey;
}
export const DEFAULT_FILTERS: Filters = {
  search: "", status: "all", type: "all", nature: "all", district: "all", commune: "all", brander: "all", marque: "all",
  operator: "all", digitMin: 0, quality: "all", regFrom: "", regTo: "", creFrom: "", creTo: "", sort: "recent",
};
export interface Page<T> { count: number; page: number; page_size: number; results: T[] }
export interface Overview {
  total: number; actifs: number; gps: number; elig: number; brandes: number; premium: number; score: number;
  operators: Record<OperatorKey, number>; natures: Record<string, number>;
  districts: string[]; communes: string[]; marques: string[];
}

/** Paramètres de filtre et de tri (sans pagination) : liste, carte et export utilisent les mêmes. */
export function filterParams(f: Filters): Record<string, string> {
  const q: Record<string, string> = { sort: f.sort };
  if (f.kind) q.kind = f.kind;
  const search = f.search.trim();
  if (search) q.search = search;
  const pick: [keyof Filters, string][] = [["status", "status"], ["type", "type"], ["nature", "nature"], ["district", "district"],
    ["commune", "commune"], ["marque", "marque"], ["operator", "operator"], ["quality", "quality"]];
  pick.forEach(([k, name]) => { if (f[k] !== "all") q[name] = String(f[k]); });
  if (f.brander !== "all") q.branding = f.brander === "brander" ? "true" : "false";
  if (f.digitMin > 0) q.digit_min = String(f.digitMin);
  if (f.regFrom) q.reg_from = f.regFrom;
  if (f.regTo) q.reg_to = f.regTo;
  if (f.creFrom) q.cre_from = f.creFrom;
  if (f.creTo) q.cre_to = f.creTo;
  return q;
}
export const queryFor = (f: Filters, page: number, perPage: number) =>
  ({ ...filterParams(f), page: String(page), page_size: String(perPage) });

/** Pastilles des filtres actifs ; `clear` remet les champs concernés à leur valeur par défaut. */
export function chipsFor(f: Filters): { key: string; label: string; clear: Partial<Filters> }[] {
  const c: { key: string; label: string; clear: Partial<Filters> }[] = [];
  if (f.nature !== "all") c.push({ key: "nature", label: getNatureLabel(f.nature), clear: { nature: "all" } });
  if (f.status !== "all") c.push({ key: "status", label: `Statut : ${getStatusOpts(f.status).label}`, clear: { status: "all" } });
  if (f.type !== "all") c.push({ key: "type", label: `Type : ${getTypeLabel(f.type)}`, clear: { type: "all" } });
  if (f.district !== "all") c.push({ key: "district", label: `District : ${f.district}`, clear: { district: "all", commune: "all" } });
  if (f.commune !== "all") c.push({ key: "commune", label: `Commune : ${f.commune}`, clear: { commune: "all" } });
  if (f.brander !== "all") c.push({ key: "brander", label: f.brander === "brander" ? "Brandés" : "Non brandés", clear: { brander: "all" } });
  if (f.marque !== "all") c.push({ key: "marque", label: `Marque : ${f.marque}`, clear: { marque: "all" } });
  if (f.operator !== "all") c.push({ key: "op", label: `${OPERATORS.find((o) => o.key === f.operator)?.label} actif`, clear: { operator: "all" } });
  if (f.digitMin > 0) c.push({ key: "digit", label: `Digitalisation ≥ ${f.digitMin}`, clear: { digitMin: 0 } });
  if (f.quality !== "all") c.push({ key: "quality", label: f.quality === "gps" ? "GPS manquant" : f.quality === "fiche" ? "Fiche incomplète" : "Photos insuffisantes", clear: { quality: "all" } });
  if (f.regFrom || f.regTo) c.push({ key: "reg", label: `Inscription ${f.regFrom || "…"} → ${f.regTo || "…"}`, clear: { regFrom: "", regTo: "" } });
  if (f.creFrom || f.creTo) c.push({ key: "cre", label: `Création ${f.creFrom || "…"} → ${f.creTo || "…"}`, clear: { creFrom: "", creTo: "" } });
  return c;
}

/* ─── Export CSV ─── */
export const CSV_HEAD = ["Nom", "Propriétaire", "Téléphone", "Email", "Adresse", "Type", "Nature", "Statut", "District", "Commune", "Quartier", "Potentiel", "Score global", "GPS valide", "Fiche complète", "Brandé", "Marque", "Orange", "MTN", "Moov", "Wave", "Digitalisation", "Photos", "Agent", "Concurrents", "Classe quartier", "Ancienneté (ans)", "Façade (m)", "Date inscription", "Date création"];
const yesNo = (b: boolean) => (b ? "Oui" : "Non");
export const csvRow = (p: PointOfSale): (string | number)[] => [p.name, p.owner, p.phone, p.email, p.address, getTypeLabel(p.type), getNatureLabel(p.nature), getStatusOpts(p.status).label, p.district, p.commune, p.quartier, p.potentiel_label, p.score_global,
  yesNo(p.gps_valid), yesNo(p.fiche_complete), yesNo(p.brander), p.marque_brander || "", yesNo(p.orange), yesNo(p.mtn), yesNo(p.moov), yesNo(p.wave), calcDigitalisation(p), p.photos_count || 0,
  p.agent_name || "", nbConcurrentsOptions.find((o) => o.value === p.nb_concurrents)?.label || p.nb_concurrents, classeQuartierOptions.find((o) => o.value === p.classe_quartier)?.label || p.classe_quartier, p.anciennete_annees, p.facade_metres, p.registration_date || "", p.created_at || ""];
export const toCsv = (head: string[], rows: (string | number)[][]) =>
  "﻿" + [head, ...rows].map((r) => r.map((f) => `"${String(f ?? "").replace(/"/g, '""')}"`).join(";")).join("\n");
