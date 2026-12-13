"use client";
/**
 * Menu Distributeurs : indicateurs du réseau, liste filtrée et paginée par le serveur, carte, fiche, saisie et photos.
 *   logic.ts   types, libellés, filtres → paramètres, export CSV (testés : npm test)
 *   api.ts     appels /points-of-vente/… (liste, overview, map, détail, photos)
 *   parts.tsx  logos, pastilles, champs, pagination, fenêtre    forms.tsx  formulaire    detail.tsx  fiche
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Award, BarChart3, Building2, Calendar, Camera, CheckCircle2, ChevronLeft, Clock, Download, Edit, Eye, Layers, Loader2, Map as MapIcon, MapPin, Navigation, Phone, Plus, RefreshCw, Save, Search, SlidersHorizontal, Smartphone, Store, Trash2, Upload, Wifi, X } from "lucide-react";
import { CardTitle, KpiCard, P, apiGetRaw, card, thStyle, inputStyle as inp } from "../ui/kit";
import { CSV_HEAD, DEFAULT_FILTERS, MIN_PHOTOS, badgeFromScore, branderOptions, buildPointFD, calcDigitalisation, chipsFor, classeQuartierOptions, csvRow, emptyForm, fmt, getStatusOpts, getTypeLabel, nbConcurrentsOptions, pointTypes, potentielLabels, statusOptions, validatePoint, type Draft, type Filters, type Overview, type POSPhoto, type Page, type PhotoUploadItem, type PhotosModalState, type PointOfSale, type QualityFilter, type SortKey, type PointsKind, KIND_LABELS } from "./logic";
import { createPoint, deletePhoto, deletePoint, fetchAll, fetchDetail, fetchMap, fetchOverview, fetchPage, updatePoint, uploadPhotos } from "./api";
import { ActionBtn, DateRangeFilter, EmptyState, FormErrors, GLOBAL_CSS, MOBILE_OPERATORS, MapWithNoSSR, ModalWrapper, NATURE_OPTIONS, NatureBadge, OperatorBadges, Pager, Pill, btnPrimary, btnSecondary, downloadCsv } from "./parts";
import { PhotoUploadSection, PointForm, type NetworkChoices } from "./forms";

import { PointDetail } from "./detail";
import { useRights } from "../ui/rights";
import { Select } from "../ui/inputs";

const PointsVenteManagement: React.FC<{ kind?: PointsKind }> = ({ kind = "distributeurs" }) => {
  const L = KIND_LABELS[kind];
  // Droits d'action : module Distributeurs pour le réseau, module Points de vente & pushcarts pour la base terrain
  const can = useRights(kind === "distributeurs" ? "distributeurs" : "marche");
  const initialFilters = useMemo<Filters>(() => ({ ...DEFAULT_FILTERS, kind }), [kind]);
  const [rows, setRows] = useState<Page<PointOfSale> | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [mapData, setMapData] = useState<{ count: number; results: PointOfSale[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filtres, tri et pagination : appliqués par le serveur.
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [searchTerm, setSearchTerm] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const setF = useCallback((patch: Partial<Filters>) => { setFilters((f) => ({ ...f, ...patch })); setCurrentPage(1); }, []);

  const [activeView, setActiveView] = useState<"liste" | "carte" | "detail">("liste");
  const [selectedPoint, setSelectedPoint] = useState<PointOfSale | null>(null);

  // Création / modification
  const [showAddModal, setShowAddModal] = useState(false);
  const [newPoint, setNewPoint] = useState<Draft>(emptyForm(kind));
  const [editingPoint, setEditingPoint] = useState<PointOfSale | null>(null);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [brandingFile, setBrandingFile] = useState<File | null>(null);
  const [addPhotos, setAddPhotos] = useState<PhotoUploadItem[]>([]);
  const [editPhotos, setEditPhotos] = useState<PhotoUploadItem[]>([]);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Réseau : établissements et distributeurs principaux (rattachement d'un secondaire)
  const [network, setNetwork] = useState<NetworkChoices | undefined>(undefined);
  useEffect(() => {
    if (kind !== "distributeurs") return;
    Promise.all([
      apiGetRaw<{ principals: { id: number; name: string; establishment_id: number | null }[] }>("/network/overview/"),
      apiGetRaw<any>("/clients/").catch(() => []),
    ]).then(([tree, clients]) => {
      const list = Array.isArray(clients) ? clients : clients?.results ?? [];
      setNetwork({ principals: tree.principals, establishments: list.filter((c: any) => c.offer).map((c: any) => ({ id: c.id, name: c.name })) });
    }).catch(() => setNetwork({ principals: [], establishments: [] }));
  }, [kind, rows]);

  // Modale photos
  const [photosModal, setPhotosModal] = useState<PhotosModalState | null>(null);
  const [photosUploading, setPhotosUploading] = useState(false);

  /* ── Chargement ── */
  const lastRequest = useRef(0);
  const fetchPoints = useCallback(async () => {
    const id = ++lastRequest.current;
    try {
      setLoading(true); setError(null);
      const data = await fetchPage(filters, currentPage, itemsPerPage);
      if (id !== lastRequest.current) return; // une requête plus récente a pris le relais
      setRows(data);
      // Page devenue vide (suppression, filtre) : on revient à la dernière page existante.
      const last = Math.max(1, Math.ceil(data.count / itemsPerPage));
      if (currentPage > last) setCurrentPage(last);
    } catch (e: any) { setError(e.message || `Erreur de chargement : ${L.title.toLowerCase()}`); }
    finally { if (id === lastRequest.current) setLoading(false); }
  }, [filters, currentPage, itemsPerPage]);
  useEffect(() => { fetchPoints(); }, [fetchPoints]);

  const loadOverview = useCallback(async () => {
    try { setOverview(await fetchOverview(filters.district, kind)); } catch (e: any) { setError(e.message); }
  }, [filters.district, kind]);
  useEffect(() => { loadOverview(); }, [loadOverview]);

  const loadMap = useCallback(async () => {
    try { setMapData(await fetchMap(filters)); } catch (e: any) { setError(e.message); }
  }, [filters]);
  useEffect(() => { if (activeView === "carte") loadMap(); }, [activeView, loadMap]);

  const refreshAll = () => { fetchPoints(); loadOverview(); if (activeView === "carte") loadMap(); };

  // Recherche : envoyée au serveur 300 ms après la dernière frappe.
  useEffect(() => {
    const t = setTimeout(() => { if (searchTerm !== filters.search) setF({ search: searchTerm }); }, 300);
    return () => clearTimeout(t);
  }, [searchTerm, filters.search, setF]);

  const fetchPointDetail = useCallback(async (id: number): Promise<PointOfSale | null> => {
    try { return await fetchDetail(id); } catch (e: any) { setError(e.message); return null; }
  }, []);

  /* ── Données du serveur ── */
  const districts = overview?.districts ?? [];
  const communes = overview?.communes ?? [];
  const marques = overview?.marques ?? [];
  const natureCounts: Record<string, number> = overview?.natures ?? {};
  const totalCount = overview?.total ?? 0;
  const filteredCount = rows?.count ?? 0;
  const currentItems = rows?.results ?? [];
  const activeChips = useMemo(() => chipsFor(filters).map((c) => ({ ...c, clear: () => setF(c.clear) })), [filters, setF]);
  const resetFilters = () => { setSearchTerm(""); setFilters(initialFilters); setCurrentPage(1); };

  const stats = {
    total: totalCount, actifs: overview?.actifs ?? 0, gps: overview?.gps ?? 0, elig: overview?.elig ?? 0,
    brandes: overview?.brandes ?? 0, score: overview?.score ?? 0, premium: overview?.premium ?? 0,
  };
  const digitStats = MOBILE_OPERATORS.map((op) => ({ ...op, count: overview?.operators[op.key] ?? 0 }));

  /* ── Aperçus d'images ── */
  const readPreview = (file: File, cb: (dataUrl: string) => void) => {
    if (file.size > 2 * 1024 * 1024) { setFormErrors(["L'image dépasse 2 Mo."]); return false; }
    const r = new FileReader(); r.onload = (e) => cb(e.target?.result as string); r.readAsDataURL(file); return true;
  };
  const pickAvatar = (isEdit: boolean) => (f: File) => { if (readPreview(f, (src) => isEdit ? setEditingPoint((p) => p && { ...p, avatar: src }) : setNewPoint((p) => ({ ...p, avatar: src })))) setAvatarFile(f); };
  const pickBranding = (isEdit: boolean) => (f: File) => { if (readPreview(f, (src) => isEdit ? setEditingPoint((p) => p && { ...p, branding_image: src }) : setNewPoint((p) => ({ ...p, branding_image: src })))) setBrandingFile(f); };

  const getCurrentLocation = () => {
    setIsFetchingLocation(true); setLocationError(null);
    if (!navigator.geolocation) { setLocationError("La géolocalisation n'est pas supportée par ce navigateur."); setIsFetchingLocation(false); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setNewPoint((p) => ({ ...p, latitude: pos.coords.latitude, longitude: pos.coords.longitude })); setIsFetchingLocation(false); },
      (err) => { setLocationError("Position indisponible : " + err.message); setIsFetchingLocation(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  /* ── Photos ── */
  const uploadPhotosForPOS = uploadPhotos;

  const openPhotosModal = async (point: PointOfSale) => {
    setPhotosModal({ point, existing: point.photos || [], items: [], loading: true });
    const d = await fetchPointDetail(point.id);
    setPhotosModal((m) => (m && m.point.id === point.id ? { ...m, existing: d?.photos || m.existing, loading: false } : m));
  };

  const closePhotosModal = () => { photosModal?.items.forEach((i) => URL.revokeObjectURL(i.preview)); setPhotosModal(null); };

  const syncPhotos = (posId: number, photos: POSPhoto[]) => {
    setRows((prev) => prev && { ...prev, results: prev.results.map((p) => (p.id === posId ? { ...p, photos_count: photos.length, photos } : p)) });
    setSelectedPoint((p) => (p && p.id === posId ? { ...p, photos_count: photos.length, photos } : p));
    setEditingPoint((p) => (p && p.id === posId ? { ...p, photos_count: photos.length, photos } : p));
    setPhotosModal((m) => (m && m.point.id === posId ? { ...m, existing: photos } : m));
  };

  const handleUploadPhotosModal = async () => {
    if (!photosModal || !photosModal.items.length) return;
    const { point, items } = photosModal;
    try {
      setPhotosUploading(true);
      await uploadPhotosForPOS(point.id, items);
      const d = await fetchPointDetail(point.id);
      syncPhotos(point.id, d?.photos || []);
      items.forEach((i) => URL.revokeObjectURL(i.preview));
      setPhotosModal((m) => (m ? { ...m, items: [] } : m));
    } catch (e: any) { setError(e.message); }
    finally { setPhotosUploading(false); }
  };

  const handleDeletePhoto = async (posId: number, photoId: number) => {
    if (!window.confirm("Supprimer cette photo ?")) return;
    try {
      await deletePhoto(posId, photoId);
      const base = (selectedPoint?.id === posId ? selectedPoint.photos : editingPoint?.id === posId ? editingPoint.photos : photosModal?.point.id === posId ? photosModal.existing : []) || [];
      syncPhotos(posId, base.filter((p) => p.id !== photoId));
    } catch (e: any) { setError(e.message); }
  };

  /* ── CRUD ── */
  const closeAdd = () => { addPhotos.forEach((p) => URL.revokeObjectURL(p.preview)); setShowAddModal(false); setNewPoint(emptyForm(kind)); setAvatarFile(null); setBrandingFile(null); setAddPhotos([]); setFormErrors([]); setLocationError(null); };
  const closeEdit = () => { editPhotos.forEach((p) => URL.revokeObjectURL(p.preview)); setEditingPoint(null); setAvatarFile(null); setBrandingFile(null); setEditPhotos([]); setFormErrors([]); };

  const openEdit = async (point: PointOfSale) => {
    setFormErrors([]); setAvatarFile(null); setBrandingFile(null); setEditPhotos([]);
    setEditingPoint({ ...point });
    const d = await fetchPointDetail(point.id); // les photos existantes viennent du détail
    if (d) setEditingPoint((p) => (p && p.id === point.id ? { ...p, photos: d.photos || [] } : p));
  };

  const openDetail = async (point: PointOfSale) => {
    setSelectedPoint(point); setActiveView("detail");
    const d = await fetchPointDetail(point.id);
    if (d) setSelectedPoint((p) => (p && p.id === point.id ? d : p));
  };

  const handleAddPoint = async () => {
    const errs = validatePoint(newPoint);
    if (errs.length) { setFormErrors(errs); return; }
    try {
      setActionLoading(true); setFormErrors([]);
      const created = await createPoint(buildPointFD(newPoint, false, avatarFile, brandingFile));
      if (addPhotos.length > 0) await uploadPhotosForPOS(created.id, addPhotos);
      closeAdd();
      refreshAll();
    } catch (e: any) { setFormErrors([e.message]); }
    finally { setActionLoading(false); }
  };

  const handleUpdatePoint = async () => {
    if (!editingPoint) return;
    const errs = validatePoint(editingPoint as Draft);
    if (errs.length) { setFormErrors(errs); return; }
    try {
      setActionLoading(true); setFormErrors([]);
      const updated = await updatePoint(editingPoint.id, buildPointFD(editingPoint as Draft, true, avatarFile, brandingFile));
      if (editPhotos.length > 0) await uploadPhotosForPOS(updated.id, editPhotos);
      const nPhotos = (updated.photos_count ?? editingPoint.photos_count ?? 0) + editPhotos.length;
      setRows((prev) => prev && { ...prev, results: prev.results.map((p) => (p.id === updated.id ? { ...p, ...updated, photos_count: nPhotos } : p)) });
      loadOverview();
      setSelectedPoint((p) => (p && p.id === updated.id ? { ...p, ...updated, photos: p.photos, photos_count: nPhotos } : p));
      closeEdit();
      if (editPhotos.length > 0) { const d = await fetchPointDetail(updated.id); if (d) syncPhotos(updated.id, d.photos || []); }
    } catch (e: any) { setFormErrors([e.message]); }
    finally { setActionLoading(false); }
  };

  const handleDeletePoint = async (id: number): Promise<boolean> => {
    if (!window.confirm(`Supprimer ce ${L.one} ? Cette action est définitive.`)) return false;
    try {
      setActionLoading(true);
      await deletePoint(id);
      refreshAll();
      if (selectedPoint?.id === id) setSelectedPoint(null);
      return true;
    } catch (e: any) { setError(e.message); return false; }
    finally { setActionLoading(false); }
  };

  const exportCsv = async () => {
    try { downloadCsv(`${kind}.csv`, CSV_HEAD, (await fetchAll(filters)).map(csvRow)); }
    catch (e: any) { setError(e.message); }
  };

  const selectStyle: React.CSSProperties = { ...inp, width: "auto", height: 36, cursor: "pointer", minWidth: 130 };
  /* ══════════════════════════════════════════════════════════
     RENDU
  ══════════════════════════════════════════════════════════ */
  return (
    <div className="pv-root" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <style>{GLOBAL_CSS}</style>

      {error && (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "#FEF0ED", border: "1px solid #F5C4B3", borderRadius: 12, fontSize: 13, color: "#9A2D10" }}>
          <AlertCircle size={15} style={{ flexShrink: 0 }} /><span style={{ flex: 1, fontWeight: 600 }}>{error}</span>
          <button onClick={() => setError(null)} aria-label="Fermer" style={{ background: "none", border: "none", cursor: "pointer", color: "#9A2D10", display: "flex" }}><X size={14} /></button>
        </div>
      )}

      {/* ══════════ LISTE ══════════ */}
      {activeView === "liste" && (
        <>
          <div style={{ background: P.banner, borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <div style={{ maxWidth: 620 }}>
              <p style={{ color: "rgba(200,230,248,0.9)", fontSize: 12, fontWeight: 600, margin: "0 0 6px", display: "flex", alignItems: "center", gap: 7 }}><Building2 size={15} style={{ color: P.blueL }} /> LanfiaLink Intelligence</p>
              <h2 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: 0 }}>{L.title}</h2>
              <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, margin: "6px 0 0", lineHeight: 1.5 }}>Réseau commercial : scores A/D/E, éligibilités, paiements mobiles et qualité des fiches terrain.</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="pv-btn" onClick={refreshAll} style={{ ...btnPrimary, background: "rgba(255,255,255,0.16)" }}>{loading ? <Loader2 size={13} className="pv-spin" /> : <RefreshCw size={13} />} Actualiser</button>
              <button className="pv-btn" onClick={() => setActiveView("carte")} style={{ ...btnPrimary, background: "rgba(255,255,255,0.16)" }}><MapIcon size={13} /> Vue carte</button>
              {can("export") && <button className="pv-btn" onClick={exportCsv} disabled={!filteredCount} style={{ ...btnPrimary, background: "rgba(255,255,255,0.16)", opacity: filteredCount ? 1 : 0.5 }}><Download size={13} /> Exporter CSV</button>}
              {can("create") && <button className="pv-btn" onClick={() => { setShowAddModal(true); setFormErrors([]); }} style={btnPrimary}><Plus size={14} /> {L.newLabel}</button>}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12 }}>
            <KpiCard icon={Building2} label={`Total ${L.title.toLowerCase()}`} value={fmt(stats.total)} sub={`${stats.actifs} actifs`} color={P.blue} />
            <KpiCard icon={Navigation} label="GPS valides" value={fmt(stats.gps)} sub={`${Math.round((stats.gps / Math.max(stats.total, 1)) * 100)} % du réseau`} color={P.teal} />
            <KpiCard icon={Award} label="Éligibles branding" value={fmt(stats.elig)} sub={`${stats.brandes} déjà brandés`} color={P.purple} />
            <KpiCard icon={BarChart3} label="Score moyen" value={`${stats.score}/100`} sub={`${stats.premium} avec un score ≥ 80`} color={P.orange} />
          </div>

          {/* Couverture paiements mobiles */}
          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Smartphone} label="Couverture des paiements mobiles" right={<span style={{ fontSize: 11, color: P.muted }}>Cliquez sur un opérateur pour filtrer</span>} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              {digitStats.map((op) => {
                const pct = Math.round((op.count / Math.max(totalCount, 1)) * 100);
                const on = filters.operator === op.key;
                return (
                  <button key={op.key} onClick={() => setF({ operator: on ? "all" : op.key })} aria-pressed={on}
                    style={{ textAlign: "left", padding: "10px 12px", borderRadius: 12, background: op.bg, border: `2px solid ${on ? op.color : `${op.color}33`}`, cursor: "pointer", fontFamily: "inherit" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}><op.Logo size={26} active /><span style={{ fontSize: 11, fontWeight: 800, color: op.color }}>{pct} %</span></div>
                    <p style={{ fontSize: 12, fontWeight: 700, color: op.color, margin: 0 }}>{op.label}</p><p style={{ fontSize: 11, color: P.muted, margin: "2px 0 6px", fontWeight: 600 }}>{op.count} point(s)</p>
                    <div style={{ height: 4, borderRadius: 9, background: "rgba(255,255,255,0.7)", overflow: "hidden" }}><div style={{ height: "100%", width: `${pct}%`, background: op.color }} /></div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtres */}
          <div style={{ ...card, padding: 14 }}>
            {kind === "distributeurs" && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              {[{ v: "all" as const, label: "Tous", icon: Layers, color: P.blue, bg: P.pale }, ...NATURE_OPTIONS.filter((n) => (kind === "distributeurs") === (n.value !== "pdv")).map((n) => ({ v: n.value, label: n.label, icon: n.icon, color: n.color, bg: n.bg }))].map((n) => {
                const on = filters.nature === n.v; const Icon = n.icon;
                return (
                  <button key={n.v} onClick={() => setF({ nature: n.v })} aria-pressed={on}
                    style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "7px 13px", borderRadius: 10, border: `1.5px solid ${on ? n.color : P.warm}`, background: on ? n.color : "#fff", color: on ? "#fff" : n.color, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                    <Icon size={13} /> {n.label}
                    <span style={{ fontSize: 10, padding: "1px 7px", borderRadius: 9999, background: on ? "rgba(255,255,255,0.25)" : n.bg, color: on ? "#fff" : n.color }}>{natureCounts[n.v] ?? 0}</span>
                  </button>
                );
              })}
            </div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 340 }}>
                <Search size={14} color={P.muted} style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
                <input type="text" placeholder="Nom, propriétaire, téléphone, commune, marque…" aria-label="Rechercher" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ ...inp, height: 36, paddingLeft: 32 }} />
              </div>
              <Select value={filters.status} onChange={(e) => setF({ status: e.target.value })} aria-label="Statut" style={selectStyle}><option value="all">Tous les statuts</option>{statusOptions.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
              <Select value={filters.type} onChange={(e) => setF({ type: e.target.value })} aria-label="Type" style={selectStyle}><option value="all">Tous les types</option>{pointTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>
              <Select value={filters.quality} onChange={(e) => setF({ quality: e.target.value as QualityFilter })} aria-label="Qualité de la fiche" style={selectStyle}>
                <option value="all">Qualité : toutes les fiches</option><option value="gps">GPS manquant</option><option value="fiche">Fiche incomplète</option><option value="photos">Photos insuffisantes</option>
              </Select>
              <Select value={filters.sort} onChange={(e) => setF({ sort: e.target.value as SortKey })} aria-label="Trier par" style={selectStyle}>
                <option value="recent">Trier : plus récents</option><option value="score">Trier : score</option><option value="digital">Trier : digitalisation</option><option value="registration">Trier : date d'inscription</option><option value="name">Trier : nom</option>
              </Select>
              <button className="pv-btn" onClick={() => setShowAdvanced((s) => !s)} style={{ ...btnSecondary, height: 36, borderColor: showAdvanced ? P.blue : P.warm, background: showAdvanced ? P.pale : "#fff" }}><SlidersHorizontal size={13} /> Plus de filtres</button>
            </div>

            {showAdvanced && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px dashed ${P.warm}`, display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                  <Select value={filters.district} onChange={(e) => setF({ district: e.target.value, commune: "all" })} aria-label="District" style={selectStyle}><option value="all">Tous les districts</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}</Select>
                  <Select value={filters.commune} onChange={(e) => setF({ commune: e.target.value })} aria-label="Commune" style={selectStyle}><option value="all">Toutes les communes</option>{communes.map((c) => <option key={c} value={c}>{c}</option>)}</Select>
                  <Select value={filters.brander} onChange={(e) => setF({ brander: e.target.value })} aria-label="Branding" style={selectStyle}>{branderOptions.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}</Select>
                  {marques.length > 0 && <Select value={filters.marque} onChange={(e) => setF({ marque: e.target.value })} aria-label="Marque" style={selectStyle}><option value="all">Toutes les marques</option>{marques.map((m) => <option key={m} value={m}>{m}</option>)}</Select>}
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Wifi size={12} style={{ color: P.muted }} /><span style={{ fontSize: 11, color: P.muted, fontWeight: 600 }}>Digitalisation min.</span>
                    {[0, 25, 50, 75, 100].map((l) => <button key={l} onClick={() => setF({ digitMin: l })} aria-pressed={filters.digitMin === l} style={{ padding: "4px 9px", borderRadius: 8, border: `1.5px solid ${filters.digitMin === l ? P.blue : P.warm}`, background: filters.digitMin === l ? P.blue : "#fff", fontSize: 11, fontWeight: 700, color: filters.digitMin === l ? "#fff" : P.textSub, cursor: "pointer", fontFamily: "inherit" }}>{l === 0 ? "Tous" : `≥ ${l}`}</button>)}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <DateRangeFilter label="Date d'inscription" icon={Calendar} fromValue={filters.regFrom} toValue={filters.regTo} onFromChange={(v) => setF({ regFrom: v })} onToChange={(v) => setF({ regTo: v })} />
                  <DateRangeFilter label="Date de création" icon={Clock} fromValue={filters.creFrom} toValue={filters.creTo} onFromChange={(v) => setF({ creFrom: v })} onToChange={(v) => setF({ creTo: v })} />
                </div>
              </div>
            )}

            {(activeChips.length > 0 || searchTerm) && (
              <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, color: P.muted, fontWeight: 600 }}><strong style={{ color: P.text }}>{filteredCount}</strong> résultat(s)</span>
                {activeChips.map((c) => <span key={c.key} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 6px 3px 10px", borderRadius: 9999, background: P.pale, border: `1px solid ${P.warmL}`, color: P.blueD, fontSize: 11, fontWeight: 700 }}>{c.label}<button onClick={c.clear} aria-label={`Retirer ${c.label}`} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", color: P.red, padding: 0 }}><X size={11} /></button></span>)}
                <button onClick={resetFilters} style={{ background: "none", border: "none", cursor: "pointer", color: P.red, fontSize: 11, fontWeight: 700, fontFamily: "inherit" }}>Tout réinitialiser</button>
              </div>
            )}
          </div>

          {/* Tableau */}
          {loading && !rows ? (
            <div style={{ ...card, padding: 56, textAlign: "center" }}><Loader2 size={32} className="pv-spin" style={{ color: P.blue, margin: "0 auto 12px" }} /><p style={{ fontSize: 13, color: P.textSub, fontWeight: 600, margin: 0 }}>Chargement…</p></div>
          ) : (
            <div style={{ ...card, overflow: "hidden", opacity: loading ? 0.6 : 1, transition: "opacity 0.15s" }}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
                  <thead><tr style={{ background: P.surface, borderBottom: `1px solid ${P.warmL}` }}>
                    {[L.title.replace(/s$/, ""), "Nature · Type", "Contact", "Statut", "Score A·D·E", "Terrain", "Paiements", "Éligibilités", "Photos", "Actions"].map((h) => <th key={h} style={{ ...thStyle, textAlign: "left" }}>{h}</th>)}
                  </tr></thead>
                  <tbody>
                    {currentItems.map((point) => {
                      const badge = badgeFromScore(point.score_global); const sOpts = getStatusOpts(point.status);
                      const nPhotos = point.photos_count || 0;
                      return (
                        <tr key={point.id} className="pv-row" onClick={() => openDetail(point)} style={{ borderTop: `1px solid ${P.surface}`, cursor: "pointer" }}>
                          <td style={{ padding: "11px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div style={{ width: 42, height: 42, borderRadius: 11, overflow: "hidden", background: P.pale, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, border: `1px solid ${P.warmL}` }}>
                                {point.avatar ? <img src={point.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={(e) => ((e.target as HTMLImageElement).style.display = "none")} /> : <Store size={16} color={P.blueD} />}
                              </div>
                              <div><p style={{ fontWeight: 700, color: P.text, margin: 0 }}>{point.name}</p>
                                <p style={{ fontSize: 10, color: P.muted, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 3 }}><MapPin size={10} />{point.commune}{point.quartier ? ` · ${point.quartier}` : ""}</p>
                                {point.brander && point.marque_brander && <span style={{ fontSize: 10, color: "#4B2A94", fontWeight: 700, display: "flex", alignItems: "center", gap: 3, marginTop: 2 }}><Award size={9} />{point.marque_brander}</span>}</div>
                            </div>
                          </td>
                          <td style={{ padding: "11px 14px" }}><NatureBadge nature={point.nature} /><p style={{ fontSize: 11, color: P.textSub, margin: "5px 0 0", fontWeight: 600 }}>{getTypeLabel(point.type)}</p><p style={{ fontSize: 10, color: P.muted, margin: "1px 0 0" }}>{potentielLabels[point.potentiel] || point.potentiel_label}</p></td>
                          <td style={{ padding: "11px 14px" }}><p style={{ fontWeight: 700, color: P.text, margin: 0 }}>{point.owner}</p><p style={{ fontSize: 10, color: P.muted, margin: "2px 0 0", display: "flex", alignItems: "center", gap: 3 }}><Phone size={10} />{point.phone}</p>{point.agent_name && <p style={{ fontSize: 10, color: P.blueD, margin: "2px 0 0" }}>Agent : {point.agent_name}</p>}</td>
                          <td style={{ padding: "11px 14px" }}><Pill bg={sOpts.bg} fg={sOpts.fg} dot={sOpts.dot}>{sOpts.label}</Pill>
                            <p style={{ fontSize: 10, margin: "5px 0 0", display: "flex", alignItems: "center", gap: 3, color: point.gps_valid ? "#047857" : "#9A6A00", fontWeight: 600 }}>{point.gps_valid ? <><CheckCircle2 size={10} /> GPS valide</> : <><AlertCircle size={10} /> GPS manquant</>}</p></td>
                          <td style={{ padding: "11px 14px" }}><Pill bg={badge.bg} fg={badge.fg}>{point.score_global}/100</Pill>
                            <div style={{ display: "flex", gap: 4, marginTop: 5 }}>{[["A", point.score_a, P.purple], ["D", point.score_d, P.blue], ["E", point.score_e, P.teal]].map(([l, v, c]) => <span key={l as string} style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 6, background: `${c}1F`, color: c as string }}>{l}:{v}</span>)}</div></td>
                          <td style={{ padding: "11px 14px", fontSize: 10, color: P.textSub, fontWeight: 600, lineHeight: 1.6 }}>
                            {nbConcurrentsOptions.find((o) => o.value === point.nb_concurrents)?.label || "—"} conc.<br />{classeQuartierOptions.find((o) => o.value === point.classe_quartier)?.label || "—"}
                            {point.anciennete_annees > 0 && <><br />{point.anciennete_annees} an(s)</>}{point.facade_metres > 0 && <><br />{point.facade_metres} m façade</>}</td>
                          <td style={{ padding: "11px 14px" }}><OperatorBadges p={point} /><p style={{ fontSize: 10, color: P.muted, margin: "4px 0 0", fontWeight: 600 }}>{calcDigitalisation(point)}/100</p></td>
                          <td style={{ padding: "11px 14px" }}><div style={{ display: "flex", flexDirection: "column", gap: 3 }}>{[["Branding", point.eligibilite_branding], ["Exclusivité", point.eligibilite_exclusivite], ["Activation", point.eligibilite_activation]].map(([l, ok]) => <span key={l as string} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600, color: ok ? "#047857" : P.muted }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: ok ? P.green : P.warm }} />{l as string}</span>)}</div></td>
                          <td style={{ padding: "11px 14px" }}>
                            <button className="pv-btn" onClick={(e) => { e.stopPropagation(); openPhotosModal(point); }} title="Gérer les photos"
                              style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 9, fontSize: 11, fontWeight: 700, cursor: "pointer", background: nPhotos >= MIN_PHOTOS ? "#DCF5EC" : P.pale, color: nPhotos >= MIN_PHOTOS ? "#044D38" : P.blueD, border: "none", fontFamily: "inherit" }}>
                              <Camera size={11} />{nPhotos}{nPhotos < MIN_PHOTOS && `/${MIN_PHOTOS}`}</button></td>
                          <td style={{ padding: "11px 14px" }}><div style={{ display: "flex" }}>
                            <ActionBtn onClick={() => openDetail(point)} title="Voir la fiche"><Eye size={14} color={P.blueD} /></ActionBtn>
                            {can("update") && <ActionBtn onClick={() => openEdit(point)} title="Modifier"><Edit size={14} color={P.blue} /></ActionBtn>}
                            {can("delete") && <ActionBtn danger onClick={() => handleDeletePoint(point.id)} title="Supprimer"><Trash2 size={14} color={P.red} /></ActionBtn>}
                          </div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filteredCount === 0 && !loading && (
                <EmptyState icon={<Store size={22} />} title={totalCount === 0 ? L.empty : "Aucun résultat ne correspond"}
                  sub={totalCount === 0 ? "Ajoutez votre premier point pour commencer." : "Ajustez ou réinitialisez les filtres."}
                  action={totalCount === 0 && can("create") ? <button className="pv-btn" onClick={() => setShowAddModal(true)} style={btnPrimary}><Plus size={13} /> {L.newLabel}</button> : <button className="pv-btn" onClick={resetFilters} style={btnSecondary}>Réinitialiser les filtres</button>} />
              )}
              <Pager page={currentPage} perPage={itemsPerPage} count={filteredCount} onPage={setCurrentPage} onPerPage={(n) => { setItemsPerPage(n); setCurrentPage(1); }} />
            </div>
          )}
        </>
      )}

      {/* ══════════ CARTE ══════════ */}
      {activeView === "carte" && (
        <>
          <div style={{ background: P.banner, borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "center" }}>
            <div><h2 style={{ color: "#fff", fontSize: 18, fontWeight: 800, margin: 0 }}>Carte · {L.title.toLowerCase()}</h2>
              <p style={{ color: "rgba(200,230,248,0.85)", fontSize: 12, margin: "4px 0 0" }}>{mapData ? mapData.results.length : "…"} point(s) géolocalisé(s) sur {mapData ? mapData.count : filteredCount} (filtres appliqués)</p></div>
            <div style={{ display: "flex", gap: 8 }}>
              {can("export") && <button className="pv-btn" onClick={exportCsv} style={{ ...btnPrimary, background: "rgba(255,255,255,0.16)" }}><Download size={13} /> Exporter</button>}
              <button className="pv-btn" onClick={() => setActiveView("liste")} style={btnPrimary}><ChevronLeft size={14} /> Retour à la liste</button>
            </div>
          </div>
          <div style={{ ...card, overflow: "hidden", height: 580 }}>
            <MapWithNoSSR points={mapData?.results ?? []} center={[5.3599517, -4.0082563]} zoom={12} onPointClick={(p: PointOfSale) => openDetail(p)} showAvatars />
          </div>
        </>
      )}

      {/* ══════════ DÉTAIL ══════════ */}
      {activeView === "detail" && (selectedPoint ? (
        <PointDetail p={selectedPoint} onBack={() => setActiveView("liste")} onEdit={() => openEdit(selectedPoint)}
          onDelete={async () => { if (await handleDeletePoint(selectedPoint.id)) setActiveView("liste"); }}
          onManagePhotos={() => openPhotosModal(selectedPoint)} onDeletePhoto={(id) => handleDeletePhoto(selectedPoint.id, id)} />
      ) : (
        <div style={{ ...card, padding: 56, textAlign: "center" }}>
          <Loader2 size={32} className="pv-spin" style={{ color: P.blue, margin: "0 auto 12px" }} />
          <button className="pv-btn" onClick={() => setActiveView("liste")} style={{ ...btnSecondary, marginTop: 8 }}><ChevronLeft size={13} /> Retour à la liste</button>
        </div>
      ))}

      {/* ══════════ MODALE CRÉATION ══════════ */}
      {showAddModal && (
        <ModalWrapper onClose={() => { if (!actionLoading) closeAdd(); }} title={L.newLabel} subtitle={kind === "distributeurs" ? "Distributeur principal ou secondaire de votre réseau" : `Ajoutez un ${L.one} à la base terrain`} icon={Plus}
          footer={<>
            <button className="pv-btn" style={btnSecondary} disabled={actionLoading} onClick={closeAdd}>Annuler</button>
            <button className="pv-btn" onClick={handleAddPoint} disabled={actionLoading} style={{ ...btnPrimary, opacity: actionLoading ? 0.7 : 1 }}>
              {actionLoading ? <><Loader2 size={13} className="pv-spin" /> Création…</> : <><Plus size={13} /> Créer</>}</button>
          </>}>
          <FormErrors errors={formErrors} />
          <PointForm kind={kind} network={network} data={newPoint} isEdit={false} onChange={(u) => setNewPoint((p) => ({ ...p, ...u }))} onPickAvatar={pickAvatar(false)} onPickBranding={pickBranding(false)}
            isFetchingLocation={isFetchingLocation} locationError={locationError} onLocate={getCurrentLocation} />
          <div style={{ borderTop: `1px solid ${P.warmL}`, paddingTop: 16 }}><PhotoUploadSection photos={addPhotos} onChange={setAddPhotos} isUploading={actionLoading} /></div>
        </ModalWrapper>
      )}

      {/* ══════════ MODALE MODIFICATION ══════════ */}
      {editingPoint && (
        <ModalWrapper onClose={() => { if (!actionLoading) closeEdit(); }} title={`Modifier · ${L.one}`} subtitle={editingPoint.name} icon={Edit}
          footer={<>
            <button className="pv-btn" style={btnSecondary} disabled={actionLoading} onClick={closeEdit}>Annuler</button>
            <button className="pv-btn" onClick={handleUpdatePoint} disabled={actionLoading} style={{ ...btnPrimary, opacity: actionLoading ? 0.7 : 1 }}>
              {actionLoading ? <><Loader2 size={13} className="pv-spin" /> Sauvegarde…</> : <><Save size={13} /> Sauvegarder</>}</button>
          </>}>
          <FormErrors errors={formErrors} />
          <PointForm kind={kind} network={network} data={editingPoint as Draft} isEdit onChange={(u) => setEditingPoint((p) => (p ? ({ ...p, ...u } as PointOfSale) : null))} onPickAvatar={pickAvatar(true)} onPickBranding={pickBranding(true)} />
          <div style={{ borderTop: `1px solid ${P.warmL}`, paddingTop: 16 }}>
            <PhotoUploadSection photos={editPhotos} onChange={setEditPhotos} existingPhotos={editingPoint.photos || []} onDeleteExisting={(id) => handleDeletePhoto(editingPoint.id, id)} isUploading={actionLoading} />
          </div>
        </ModalWrapper>
      )}

      {/* ══════════ MODALE PHOTOS ══════════ */}
      {photosModal && (
        <ModalWrapper onClose={() => { if (!photosUploading) closePhotosModal(); }} title="Photos du point de vente" subtitle={`${photosModal.point.name} · ${photosModal.existing.length} photo(s) enregistrée(s)`} icon={Camera} maxWidth={680}
          footer={<>
            <button className="pv-btn" style={btnSecondary} disabled={photosUploading} onClick={closePhotosModal}>Fermer</button>
            {photosModal.items.length > 0 && (
              <button className="pv-btn" onClick={handleUploadPhotosModal} disabled={photosUploading} style={{ ...btnPrimary, opacity: photosUploading ? 0.7 : 1 }}>
                {photosUploading ? <><Loader2 size={13} className="pv-spin" /> Envoi…</> : <><Upload size={13} /> Envoyer {photosModal.items.length} photo(s)</>}</button>
            )}
          </>}>
          {photosModal.loading && <p style={{ fontSize: 12, color: P.muted, margin: 0, display: "flex", alignItems: "center", gap: 6 }}><Loader2 size={12} className="pv-spin" /> Chargement des photos…</p>}
          <PhotoUploadSection photos={photosModal.items} onChange={(items) => setPhotosModal((m) => (m ? { ...m, items } : m))} existingPhotos={photosModal.existing}
            onDeleteExisting={(id) => handleDeletePhoto(photosModal.point.id, id)} isUploading={photosUploading} />
        </ModalWrapper>
      )}
    </div>
  );
};

export default PointsVenteManagement;
