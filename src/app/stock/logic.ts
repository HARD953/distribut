// Stock : types, libellés et fonctions pures (sans React, testées par `npm test`).
// L'historique des mouvements est paginé par le serveur (/stock-movements/?page=).
import { C, P } from "../ui/palette.ts";
import { fmtCFA } from "../ui/format.ts";

/* ─── Types ─────────────────────────────────────────────── */
export interface Product {
  id: string;
  name: string;
  // Vides pour un produit reçu par transfert ou commande sans catégorie / fournisseur chez l'expéditeur
  category: { id: number; name: string } | null;
  sku: string;
  supplier: { id: number; name: string } | null;
  point_of_sale: { id: string; name: string };
  description?: string;
  main_image?: string;
  thumbnail?: string | null; // vignette 128 px fournie par le serveur
  status: 'en_stock' | 'stock_faible' | 'rupture' | 'surstockage';
  last_updated: string;
  created_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  product: { id: string; name: string };
  thumbnail?: string | null;
  format: { id: number; name: string; description?: string } | null; // variante sans format
  current_stock: number;
  /** Réservé par des commandes pas encore parties (toujours au dépôt) ; en dépôt = disponible + réservé */
  reserved_stock?: number; on_hand?: number;
  min_stock: number;
  max_stock: number;
  price: number;
  barcode: string;
  image?: string | File;
  /** Encombrement d'une unité : contrôle de la capacité des véhicules (vide = inconnu) */
  unit_weight_kg?: string | null; unit_volume_l?: string | null;
}

export interface ProductFormat { id: number; name: string; description?: string }

export interface Category {
  id: number; name: string; description: string;
  image: string | null; created_at?: string; updated_at?: string;
}

export interface StockMovement {
  id: string;
  /** Nom du produit (renvoyé à plat par l'API) */
  product_name?: string;
  product_variant?: { id: string; product?: { id: string; name: string }; format?: { name: string } | null };
  type: 'entree' | 'sortie' | 'ajustement';
  quantity: number;
  date: string;
  reason: string;
  /** Identifiant de l'auteur du mouvement (chaîne), absent pour les mouvements automatiques */
  user?: string | null;
  /** Opération qui a fait bouger le stock : « Commande #12 · Transfert #4 », « Inventaire #3 », « Saisie manuelle » */
  origin?: string;
}

/** Libellé produit d'un mouvement : « Riz parfumé · 5 kg » */
export const movementProduct = (m: StockMovement) => {
  const name = m.product_name || m.product_variant?.product?.name;
  if (!name) return '—';
  const format = m.product_variant?.format?.name;
  return format ? `${name} · ${format}` : name;
};

/** Auteur d'un mouvement */
export const movementUser = (m: StockMovement) => (typeof m.user === 'string' && m.user) || 'Automatique';

export interface NewProduct {
  name: string; category_id: number | ''; sku: string;
  supplier_id: number | ''; point_of_sale_id: string;
  description: string; status: 'en_stock' | 'stock_faible' | 'rupture' | 'surstockage';
  main_image?: File;
}

export interface NewVariant {
  product_id: string; format_id: number | ''; current_stock: number;
  min_stock: number; max_stock: number; price: number; barcode: string; image?: File;
  unit_weight_kg: string; unit_volume_l: string;
}

export interface NewFormat { name: string; description: string }

export interface NewMovement {
  product_variant_id: string | ''; type: 'entree' | 'sortie' | 'ajustement' | '';
  quantity: number; reason: string;
}

export interface Supplier { id: number; name: string }

/* Nature du point de vente : seuls les distributeurs sont utilisables
   comme point de vente rattaché à un produit. */
export type PointOfSaleNature = 'distributeur_principal' | 'distributeur_secondaire' | string;
export interface PointOfSale { id: string; name: string; nature?: PointOfSaleNature }

export interface OverviewData {
  total_products: number; stock_value: number;
  alert_count: number; today_movements: number; critical_products: Product[];
}

export interface Toast { message: string; type: 'success' | 'error' }

/* ─── Helpers de présentation ───────────────────────────── */
export const money = (v: number) =>
  fmtCFA(Math.round(v || 0));
export const compact = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toFixed(1).replace('.', ',')} Md`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1).replace('.', ',')} M`;
  if (v >= 1e3) return `${Math.round(v / 1e3)} k`;
  return String(Math.round(v));
};

export const PRODUCT_STATUS: Record<string, { label: string; bg: string; fg: string; dot: string }> = {
  en_stock:     { label: 'En stock',     bg: C.greenBg, fg: C.greenTx, dot: P.green },
  stock_faible: { label: 'Stock faible', bg: C.amberBg, fg: C.amberTx, dot: P.orange },
  rupture:      { label: 'Rupture',      bg: C.redBg, fg: C.redTx, dot: P.red },
  surstockage:  { label: 'Surstockage',  bg: '#DDEBFA', fg: '#0A4A80', dot: P.blue },
};
export const statusInfo = (s: string) => PRODUCT_STATUS[s] ?? { label: s, bg: P.surface, fg: P.muted, dot: P.gray };

export const natureLabel = (n?: PointOfSaleNature) => ({
  distributeur_principal: 'Distributeur principal',
  distributeur_secondaire: 'Distributeur secondaire',
}[n as string] ?? n ?? '');

export const MOVEMENT: Record<string, { label: string; sign: string; color: string; bg: string; fg: string }> = {
  entree:     { label: 'Entrée',     sign: '+', color: P.green, bg: C.greenBg, fg: C.greenTx },
  sortie:     { label: 'Sortie',     sign: '−', color: P.red,   bg: C.redBg, fg: C.redTx },
  ajustement: { label: 'Ajustement', sign: '±', color: P.blue,  bg: '#DDEBFA', fg: '#0A4A80' },
};
export const movInfo = (t: string) => MOVEMENT[t] ?? { label: t, sign: '', color: P.muted, bg: P.surface, fg: P.muted };

/* État d'une variante selon ses seuils */
export const variantState = (v: ProductVariant): keyof typeof PRODUCT_STATUS => {
  if (v.current_stock <= 0) return 'rupture';
  if (v.current_stock <= v.min_stock) return 'stock_faible';
  if (v.max_stock > 0 && v.current_stock >= v.max_stock) return 'surstockage';
  return 'en_stock';
};

export interface Page<T> { count: number; page: number; page_size: number; results: T[] }
export const MOVEMENTS_PAGE_SIZE = 20;

/* ─── Filtres des onglets Produits / Variantes / Formats / Catégories (catalogue chargé une fois) ─── */
export const filterProducts = (products: Product[], search: string, category: string) => products.filter((p) => {
  const q = search.toLowerCase();
  return (p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q))
    && (category === 'all' || p.category?.name === category);
});
export const filterVariants = (variants: ProductVariant[], products: Product[], search: string) => variants.filter((v) => {
  const q = search.trim().toLowerCase();
  if (!q) return true; // sans recherche : toutes, y compris celles sans format ni code-barres
  return Boolean(v.format?.name?.toLowerCase().includes(q)
    || v.barcode?.toLowerCase().includes(q)
    || (v.product?.name ?? products.find((p) => p.id === v.product_id)?.name)?.toLowerCase().includes(q));
});
export const filterFormats = (formats: ProductFormat[], search: string) => formats.filter((f) =>
  f.name.toLowerCase().includes(search.toLowerCase()) || f.description?.toLowerCase().includes(search.toLowerCase()));
export const filterCategories = (categories: Category[], search: string) => categories.filter((c) =>
  c.name.toLowerCase().includes(search.toLowerCase()) || c.description?.toLowerCase().includes(search.toLowerCase()));

/** Répartition des produits par statut. */
export function statusCountsOf(products: Pick<Product, 'status'>[]) {
  const c: Record<string, number> = { en_stock: 0, stock_faible: 0, rupture: 0, surstockage: 0 };
  products.forEach((p) => { if (p.status in c) c[p.status]++; });
  return c;
}

/** Seuls les distributeurs (principal ou secondaire) peuvent porter un produit ;
 *  en modification, le point de vente déjà assigné reste proposé en tête s'il n'en est plus un. */
/** Les produits se créent uniquement chez un distributeur principal (secondaires, boutiques et pushcarts les reçoivent
 *  par transfert ou commande). */
export const distributeursOf = (pos: PointOfSale[]) => pos.filter((p) => p.nature === 'distributeur_principal');
export function editDistributeursOf(pos: PointOfSale[], currentId?: string) {
  const distributeurs = distributeursOf(pos);
  if (!currentId || distributeurs.some((p) => p.id === currentId)) return distributeurs;
  const current = pos.find((p) => p.id === currentId);
  return current ? [current, ...distributeurs] : distributeurs;
}

/** Contrôles d'un nouveau mouvement ; null si tout est bon. */
export function movementError(m: NewMovement): string | null {
  if (!m.product_variant_id) return 'Veuillez sélectionner une variante';
  if (!m.type) return 'Veuillez sélectionner un type';
  if (m.quantity <= 0) return 'La quantité doit être > 0';
  if (!m.reason.trim()) return 'Veuillez spécifier une raison';
  return null;
}

/** Champs d'un formulaire en FormData (les fichiers sous leur nom, le reste en texte). */
export function toFormData(values: Record<string, unknown>, fileKey: string): FormData {
  const fd = new FormData();
  Object.entries(values).forEach(([k, v]) => {
    if (k === fileKey) { if (v instanceof File) fd.append(k, v); }
    else fd.append(k, String(v));
  });
  return fd;
}

export const EMPTY_PRODUCT: NewProduct = { name: '', category_id: '', sku: '', supplier_id: '', point_of_sale_id: '', description: '', status: 'en_stock' };
export const EMPTY_VARIANT: NewVariant = { product_id: '', format_id: '', current_stock: 0, min_stock: 0, max_stock: 0, price: 0, barcode: '',
  unit_weight_kg: '', unit_volume_l: '' };
export const EMPTY_MOVEMENT: NewMovement = { product_variant_id: '', type: '', quantity: 0, reason: '' };
