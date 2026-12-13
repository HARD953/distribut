"use client";
// Module Stock : état, chargement du catalogue, historique paginé des mouvements et actions.
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Package, RefreshCw, Wallet } from "lucide-react";
import { apiService } from "../ApiService";
import { P } from "../ui/kit";
import { EMPTY_MOVEMENT, EMPTY_PRODUCT, EMPTY_VARIANT, MOVEMENTS_PAGE_SIZE, compact, distributeursOf, editDistributeursOf, filterCategories, filterFormats, filterProducts, filterVariants, movementError, statusCountsOf, toFormData, type Category, type NewFormat, type NewMovement, type NewProduct, type NewVariant, type OverviewData, type Page, type PointOfSale, type Product, type ProductFormat, type ProductVariant, type StockMovement, type Supplier, type Toast } from "./logic";

/** État, chargements et actions du module Stock (partagés par les vues et les fenêtres de saisie). */
export function useStock() {
  const [activeView, setActiveView] = useState<'overview' | 'products' | 'movements' | 'analytics'>('overview');
  const [activeProductTab, setActiveProductTab] = useState<'list' | 'variants' | 'formats' | 'categories'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const [showAddModal,         setShowAddModal]         = useState(false);
  const [showEditModal,        setShowEditModal]        = useState(false);
  const [showMovementModal,    setShowMovementModal]    = useState(false);
  const [showAddVariantModal,  setShowAddVariantModal]  = useState(false);
  const [showEditVariantModal, setShowEditVariantModal] = useState(false);
  const [showAddFormatModal,   setShowAddFormatModal]   = useState(false);
  const [showCategoryModal,    setShowCategoryModal]    = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);

  const [products,      setProducts]      = useState<Product[]>([]);
  const [variants,      setVariants]      = useState<ProductVariant[]>([]);
  const [formats,       setFormats]       = useState<ProductFormat[]>([]);
  const [categories,    setCategories]    = useState<Category[]>([]);
  const [movements,     setMovements]     = useState<StockMovement[]>([]);
  const [suppliers,     setSuppliers]     = useState<Supplier[]>([]);
  const [pointsOfSale,  setPointsOfSale]  = useState<PointOfSale[]>([]);
  const [movementsCount, setMovementsCount] = useState(0);
  const [movementsPage, setMovementsPage] = useState(1);
  const [movementsLoading, setMovementsLoading] = useState(false);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [overviewData,  setOverviewData]  = useState<OverviewData>({
    total_products: 0, stock_value: 0, alert_count: 0, today_movements: 0, critical_products: [],
  });

  const [newProduct,  setNewProduct]  = useState<NewProduct>(EMPTY_PRODUCT);
  const [newVariant,  setNewVariant]  = useState<NewVariant>(EMPTY_VARIANT);
  const [newFormat,   setNewFormat]   = useState<NewFormat>({ name: '', description: '' });
  const [newCategory, setNewCategory] = useState({ name: '', description: '', image: null as File | null });
  const [newMovement, setNewMovement] = useState<NewMovement>(EMPTY_MOVEMENT);

  const [error,        setError]        = useState<string | null>(null);
  const [isLoading,    setIsLoading]    = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast,        setToast]        = useState<Toast | null>(null);

  /* Toast auto-dismiss après 3 s */
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  /* ── fetch ── */
  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true); setError(null);
      const [ovR, prR, vaR, foR, caR, suR, poR, reR] = await Promise.all([
        apiService.get('/stock-overview/'), apiService.get('/products/'),
        apiService.get('/product-variants/'), apiService.get('/products-formats/'),
        apiService.get('/categories/'), apiService.get('/suppliers/'), apiService.get('/points-vente/'),
        apiService.get('/stock-movements/', { page: 1, page_size: 5 }),
      ]);
      const [ov, pr, va, fo, ca, su, po, re] = await Promise.all([
        ovR.json(), prR.json(), vaR.json(), foR.json(), caR.json(), suR.json(), poR.json(), reR.json(),
      ]);
      setOverviewData({
        total_products:  ov.cumulative?.total_products  ?? 0,
        stock_value:     ov.cumulative?.stock_value     ?? 0,
        alert_count:     ov.cumulative?.alert_count     ?? 0,
        today_movements: ov.cumulative?.today_movements ?? 0,
        critical_products: ov.cumulative?.critical_products ?? [],
      });
      setProducts(pr); setVariants(va); setFormats(fo);
      setCategories(ca); setSuppliers(su); setPointsOfSale(po);
      setRecentMovements((re as Page<StockMovement>).results ?? []); setMovementsCount((re as Page<StockMovement>).count ?? 0);
      setMovementsTick((t) => t + 1);
    } catch (e: any) { setError(e.message ?? 'Erreur lors du chargement'); }
    finally { setIsLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── historique des mouvements : une page à la fois (serveur) ── */
  const [movementsTick, setMovementsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setMovementsLoading(true);
        const res = await apiService.get('/stock-movements/', { page: movementsPage, page_size: MOVEMENTS_PAGE_SIZE });
        const data: Page<StockMovement> = await res.json();
        if (cancelled) return;
        setMovements(data.results ?? []); setMovementsCount(data.count ?? 0);
      } catch (e: any) { if (!cancelled) setError(e.message ?? 'Erreur lors du chargement des mouvements'); }
      finally { if (!cancelled) setMovementsLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [movementsPage, movementsTick]);

  /* ── points de vente utilisables : uniquement les distributeurs ── */
  const distributeurs = useMemo(() => distributeursOf(pointsOfSale), [pointsOfSale]);

  /* En édition, si le point de vente déjà assigné n'est plus dans la liste filtrée,
     on l'ajoute en tête pour ne pas perdre la sélection existante. */
  const editDistributeurs = useMemo(() => editDistributeursOf(pointsOfSale, selectedProduct?.point_of_sale?.id), [pointsOfSale, selectedProduct]);

  /* ── filtered ── */
  const filteredProducts = useMemo(() => filterProducts(products, searchTerm, selectedCategory), [products, searchTerm, selectedCategory]);

  const filteredVariants = useMemo(() => filterVariants(variants, products, searchTerm), [variants, products, searchTerm]);

  const filteredFormats = useMemo(() => filterFormats(formats, searchTerm), [formats, searchTerm]);

  const filteredCategories = useMemo(() => filterCategories(categories, searchTerm), [categories, searchTerm]);

  /* ── répartition des produits par statut (calculée sur les données chargées) ── */
  const statusCounts = useMemo(() => statusCountsOf(products), [products]);

  /* ── handlers (logique inchangée) ── */
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      if (!newProduct.main_image) throw new Error("Ajoutez une photo du produit : elle s'affiche partout où il est cité.");
      const res = await apiService.post('/products/', toFormData({ ...newProduct }, 'main_image'), true);
      const created = await res.json();
      setProducts((p) => [...p, created]);
      setNewProduct(EMPTY_PRODUCT);
      setShowAddModal(false); fetchData();
      setToast({ message: 'Produit créé avec succès', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur ajout produit'); }
    finally { setIsSubmitting(false); }
  };

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedProduct || isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const fd = new FormData();
      fd.append('name', selectedProduct.name);
      if (selectedProduct.category) fd.append('category_id', String(selectedProduct.category.id));
      fd.append('sku', selectedProduct.sku);
      if (selectedProduct.supplier) fd.append('supplier_id', String(selectedProduct.supplier.id));
      if (selectedProduct.point_of_sale) fd.append('point_of_sale_id', selectedProduct.point_of_sale.id);
      fd.append('description', selectedProduct.description ?? '');
      fd.append('status', selectedProduct.status);
      const res = await apiService.put(`/products/${selectedProduct.id}/`, fd, true);
      const updated = await res.json();
      setProducts((p) => p.map((x) => x.id === updated.id ? updated : x));
      setShowEditModal(false); setSelectedProduct(null); fetchData();
      setToast({ message: 'Produit mis à jour', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur mise à jour produit'); }
    finally { setIsSubmitting(false); }
  };

  const handleAddVariant = async (e: React.FormEvent) => {
    e.preventDefault(); if (isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const res = await apiService.post('/product-variants/', toFormData({ ...newVariant }, 'image'), true);
      const created = await res.json();
      setVariants((v) => [...v, created]);
      setNewVariant(EMPTY_VARIANT);
      setShowAddVariantModal(false); fetchData();
      setToast({ message: 'Variante ajoutée avec succès', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur ajout variante'); }
    finally { setIsSubmitting(false); }
  };

  const handleUpdateVariant = async (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedVariant || isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const fd = new FormData();
      fd.append('product_id', selectedVariant.product_id);
      if (selectedVariant.format) fd.append('format_id', String(selectedVariant.format.id));
      fd.append('current_stock', String(selectedVariant.current_stock));
      fd.append('min_stock', String(selectedVariant.min_stock));
      fd.append('max_stock', String(selectedVariant.max_stock));
      fd.append('price', String(selectedVariant.price));
      fd.append('barcode', selectedVariant.barcode ?? '');
      fd.append('unit_weight_kg', selectedVariant.unit_weight_kg ?? '');
      fd.append('unit_volume_l', selectedVariant.unit_volume_l ?? '');
      if (selectedVariant.image instanceof File) fd.append('image', selectedVariant.image);
      const res = await apiService.put(`/product-variants/${selectedVariant.id}/`, fd, true);
      const updated = await res.json();
      setVariants((v) => v.map((x) => x.id === updated.id ? updated : x));
      setShowEditVariantModal(false); setSelectedVariant(null); fetchData();
      setToast({ message: 'Variante mise à jour', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur mise à jour variante'); }
    finally { setIsSubmitting(false); }
  };

  const handleAddFormat = async (e: React.FormEvent) => {
    e.preventDefault(); if (isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const res = await apiService.post('/products-formats/', newFormat);
      const created = await res.json();
      setFormats((f) => [...f, created]);
      setNewFormat({ name: '', description: '' });
      setShowAddFormatModal(false); fetchData();
      setToast({ message: 'Format ajouté avec succès', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur ajout format'); }
    finally { setIsSubmitting(false); }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault(); if (isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const fd = new FormData();
      fd.append('name', newCategory.name);
      fd.append('description', newCategory.description);
      if (newCategory.image) fd.append('image', newCategory.image);
      const res = await apiService.post('/categories/', fd, true);
      const created = await res.json();
      setCategories((c) => [...c, created]);
      setNewCategory({ name: '', description: '', image: null });
      setShowCategoryModal(false);
      setToast({ message: 'Catégorie ajoutée avec succès', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur ajout catégorie'); }
    finally { setIsSubmitting(false); }
  };

  const handleAddMovement = async (e: React.FormEvent) => {
    e.preventDefault(); if (isSubmitting) return;
    try {
      setError(null); setIsSubmitting(true);
      const invalid = movementError(newMovement);
      if (invalid) throw new Error(invalid);
      const res = await apiService.post('/stock-movements/', newMovement);
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail ?? 'Erreur'); }
      await res.json();
      setMovementsPage(1);
      setNewMovement(EMPTY_MOVEMENT);
      setShowMovementModal(false); fetchData();
      setToast({ message: 'Mouvement enregistré avec succès', type: 'success' });
    } catch (e: any) { setError(e.message ?? 'Erreur ajout mouvement'); }
    finally { setIsSubmitting(false); }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!window.confirm('Supprimer ce produit ?')) return;
    try {
      await apiService.delete(`/products/${id}/`); setProducts((p) => p.filter((x) => x.id !== id)); fetchData();
      setToast({ message: 'Produit supprimé', type: 'success' });
    } catch (e: any) { setError(e.message); setToast({ message: 'Échec de la suppression du produit', type: 'error' }); }
  };
  const handleDeleteVariant = async (id: string) => {
    if (!window.confirm('Supprimer cette variante ?')) return;
    try {
      await apiService.delete(`/product-variants/${id}/`); setVariants((v) => v.filter((x) => x.id !== id)); fetchData();
      setToast({ message: 'Variante supprimée', type: 'success' });
    } catch (e: any) { setError(e.message); setToast({ message: 'Échec de la suppression de la variante', type: 'error' }); }
  };
  const handleDeleteFormat = async (id: number) => {
    if (!window.confirm('Supprimer ce format ?')) return;
    try {
      await apiService.delete(`/products-formats/${id}/`); setFormats((f) => f.filter((x) => x.id !== id)); fetchData();
      setToast({ message: 'Format supprimé', type: 'success' });
    } catch (e: any) { setError(e.message); setToast({ message: 'Échec de la suppression du format', type: 'error' }); }
  };
  const handleDeleteCategory = async (id: number) => {
    if (!window.confirm('Supprimer cette catégorie ?')) return;
    try {
      await apiService.delete(`/categories/${id}/`); setCategories((c) => c.filter((x) => x.id !== id));
      setToast({ message: 'Catégorie supprimée', type: 'success' });
    } catch (e: any) { setError(e.message); setToast({ message: 'Échec de la suppression de la catégorie', type: 'error' }); }
  };

  /* ─── Indicateurs (sous-titres calculés, sans valeurs inventées) ─── */
  const kpis = [
    { label: 'Total produits',  value: overviewData.total_products, sub: `${variants.length} variante(s)`, icon: Package, color: P.blue },
    { label: 'Valeur du stock', value: `${compact(overviewData.stock_value)} FCFA`, sub: 'Toutes variantes confondues', icon: Wallet, color: P.green },
    { label: 'Alertes stock',   value: overviewData.alert_count, sub: `${statusCounts.rupture} produit(s) en rupture`, icon: AlertTriangle, color: P.orange },
    { label: 'Mouvements du jour', value: overviewData.today_movements, sub: `${movementsCount} mouvement(s) au total`, icon: RefreshCw, color: P.purple },
  ];

  return {
    activeProductTab, activeView, categories, distributeurs, editDistributeurs, error, fetchData, filteredCategories, filteredFormats, filteredProducts, filteredVariants, formats, handleAddCategory, handleAddFormat, handleAddMovement, handleAddProduct, handleAddVariant, handleDeleteCategory, handleDeleteFormat, handleDeleteProduct, handleDeleteVariant, handleUpdateProduct, handleUpdateVariant, isLoading, isSubmitting, kpis, movements, movementsCount, movementsLoading, movementsPage, movementsTick, newCategory, newFormat, newMovement, newProduct, newVariant, overviewData, pointsOfSale, products, recentMovements, searchTerm, selectedCategory, selectedProduct, selectedVariant, setActiveProductTab, setActiveView, setCategories, setError, setFormats, setIsLoading, setIsSubmitting, setMovements, setMovementsCount, setMovementsLoading, setMovementsPage, setMovementsTick, setNewCategory, setNewFormat, setNewMovement, setNewProduct, setNewVariant, setOverviewData, setPointsOfSale, setProducts, setRecentMovements, setSearchTerm, setSelectedCategory, setSelectedProduct, setSelectedVariant, setShowAddFormatModal, setShowAddModal, setShowAddVariantModal, setShowCategoryModal, setShowEditModal, setShowEditVariantModal, setShowMovementModal, setSuppliers, setToast, setVariants, showAddFormatModal, showAddModal, showAddVariantModal, showCategoryModal, showEditModal, showEditVariantModal, showMovementModal, statusCounts, suppliers, toast, variants,
  };
}

export type StockViewProps = ReturnType<typeof useStock>;
