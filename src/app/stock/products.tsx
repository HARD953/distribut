"use client";
// Onglets Produits / Variantes / Formats / Catégories du module Stock.
import React from "react";
import { Box, Edit, FolderOpen, Package, Plus, Search, Tag, Trash2, X } from "lucide-react";
import { P, card, inputStyle as inp, usePagination } from "../ui/kit";
import { money, statusInfo, variantState } from "./logic";
import { ActionBtn, EmptyRow, PrimaryBtn, StatusPill, TableWrapper, Tabs, Td, Th, Thumb } from "./parts";
import { type StockViewProps } from "./useStock";
import { useRights, type Action } from "../ui/rights";
import { ProductThumb } from "../ui/ProductThumb";
import { Select } from "../ui/inputs";
import { PosName } from "../ui/PosPhoto";

/** Produits, variantes, formats et catégories (catalogue chargé une fois, filtré à l'écran). */
export function ProductsView(props: StockViewProps) {
  const can = useRights("inventaire");
  return <ProductsViewInner {...props} can={can} />;
}

function ProductsViewInner({ can,  activeProductTab, categories, filteredCategories, filteredFormats, filteredProducts, filteredVariants, formats, handleDeleteCategory, handleDeleteFormat, handleDeleteProduct, handleDeleteVariant, products, searchTerm, selectedCategory, setActiveProductTab, setSearchTerm, setSelectedCategory, setSelectedProduct, setSelectedVariant, setShowAddFormatModal, setShowAddModal, setShowAddVariantModal, setShowCategoryModal, setShowEditModal, setShowEditVariantModal, variants }: StockViewProps & { can: (a?: Action) => boolean }) {
  const pgProducts = usePagination(filteredProducts), pgVariants = usePagination(filteredVariants);
  const pgFormats = usePagination(filteredFormats), pgCategories = usePagination(filteredCategories);
  /* ─── Produits ─────────────────────────────────────────── */
  const addLabel = activeProductTab === 'list' ? 'Nouveau produit'
    : activeProductTab === 'variants' ? 'Nouvelle variante'
    : activeProductTab === 'formats' ? 'Nouveau format'
    : 'Nouvelle catégorie';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ ...card, overflow: 'hidden' }}>
        <div style={{ padding: '0 12px', background: P.surface, borderBottom: `1px solid ${P.warmL}` }}>
          <Tabs active={activeProductTab} onChange={(id) => { setActiveProductTab(id as any); setSearchTerm(''); }} tabs={[
            { id: 'list',       label: 'Produits',   icon: Package,    count: products.length },
            { id: 'variants',   label: 'Variantes',  icon: Box,        count: variants.length },
            { id: 'formats',    label: 'Formats',    icon: Tag,        count: formats.length },
            { id: 'categories', label: 'Catégories', icon: FolderOpen, count: categories.length },
          ]} />
        </div>
        <div style={{ padding: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <Search size={13} color={P.muted} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }} />
              <input style={{ ...inp, paddingLeft: 32, paddingRight: searchTerm ? 30 : 12, width: 270 }} placeholder="Rechercher…"
                aria-label="Rechercher" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} title="Effacer la recherche" aria-label="Effacer la recherche"
                  style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none',
                    border: 'none', cursor: 'pointer', color: P.muted, padding: 2, display: 'flex' }}>
                  <X size={13} />
                </button>
              )}
            </div>
            {activeProductTab === 'list' && (
              <Select style={{ ...inp, width: 210 }} value={selectedCategory} aria-label="Catégorie"
                onChange={(e) => setSelectedCategory(e.target.value)}>
                <option value="all">Toutes les catégories</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </Select>
            )}
          </div>
          {can("create") && <PrimaryBtn onClick={() => {
            if (activeProductTab === 'list') setShowAddModal(true);
            else if (activeProductTab === 'variants') setShowAddVariantModal(true);
            else if (activeProductTab === 'formats') setShowAddFormatModal(true);
            else setShowCategoryModal(true);
          }}>
            <Plus size={13} /> {addLabel}
          </PrimaryBtn>}
        </div>
      </div>

      {/* Produits */}
      {activeProductTab === 'list' && (
        <><TableWrapper>
          <thead><tr>
            <Th>Produit</Th><Th>Catégorie</Th><Th>Statut</Th><Th>Fournisseur</Th><Th>Point de vente</Th><Th>Actions</Th>
          </tr></thead>
          <tbody>
            {pgProducts.rows.map((p) => (
              <tr key={p.id} className="stk-row">
                <Td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ProductThumb src={p.thumbnail ?? p.main_image} name={p.name} size={40} />
                    <div>
                      <p style={{ margin: 0, fontWeight: 700 }}>{p.name}</p>
                      <p style={{ margin: 0, fontSize: 10, color: P.muted }}>{p.sku}</p>
                    </div>
                  </div>
                </Td>
                <Td style={{ color: P.textSub }}>{p.category?.name ?? '—'}</Td>
                <Td><StatusPill status={p.status} /></Td>
                <Td style={{ color: P.textSub }}>{p.supplier?.name ?? '—'}</Td>
                <Td style={{ color: P.textSub }}><PosName id={p.point_of_sale?.id} name={p.point_of_sale?.name} bold={false} /></Td>
                <Td>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <ActionBtn onClick={() => { setSelectedProduct(p); setShowEditModal(true); }} title="Modifier"><Edit size={14} /></ActionBtn>
                    {can("delete") && <ActionBtn danger onClick={() => handleDeleteProduct(p.id)} title="Supprimer"><Trash2 size={14} /></ActionBtn>}
                  </div>
                </Td>
              </tr>
            ))}
            {filteredProducts.length === 0 && (
              <EmptyRow cols={6} icon={<Package size={20} color={P.gray} />}
                msg={products.length === 0 ? 'Aucun produit' : 'Aucun résultat'}
                sub={products.length === 0 ? 'Ajoutez votre premier produit.' : 'Modifiez vos critères de recherche.'} />
            )}
          </tbody>
        </TableWrapper>
        {pgProducts.pager}</>
      )}

      {/* Variantes */}
      {activeProductTab === 'variants' && (
        <><TableWrapper>
          <thead><tr>
            <Th>Produit</Th><Th>Format</Th><Th>Disponible</Th><Th>Réservé · en dépôt</Th><Th>Niveau</Th><Th>Prix</Th><Th>Actions</Th>
          </tr></thead>
          <tbody>
            {pgVariants.rows.map((v) => {
              const st = variantState(v);
              const fill = v.max_stock > 0 ? Math.min(100, (v.current_stock / v.max_stock) * 100) : 0;
              return (
                <tr key={v.id} className="stk-row">
                  <Td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <ProductThumb src={v.thumbnail} name={v.product?.name ?? v.format?.name ?? 'Produit'} size={40} />
                      <p style={{ margin: 0, fontWeight: 700 }}>{v.product?.name ?? '—'}</p>
                    </div>
                  </Td>
                  <Td style={{ color: P.textSub }}>{v.format?.name ?? '—'}</Td>
                  <Td style={{ minWidth: 150 }}>
                    <span style={{ fontWeight: 800, color: statusInfo(st).fg }}>{v.current_stock}</span>
                    <span style={{ fontSize: 10, color: P.muted }}> · min {v.min_stock} · max {v.max_stock}</span>
                    <div style={{ height: 5, borderRadius: 9, background: P.surface, marginTop: 5, overflow: 'hidden' }}>
                      <div style={{ width: `${fill}%`, height: '100%', background: statusInfo(st).dot, borderRadius: 9 }} />
                    </div>
                  </Td>
                  <Td style={{ whiteSpace: "nowrap" }}>
                    <span style={{ fontWeight: 700, color: (v.reserved_stock ?? 0) > 0 ? P.orange : P.muted }}>{v.reserved_stock ?? 0}</span>
                    <span style={{ fontSize: 11, color: P.muted }}> · {v.on_hand ?? v.current_stock} en dépôt</span>
                  </Td>
                  <Td><StatusPill status={st} /></Td>
                  <Td style={{ fontWeight: 700, color: P.blueD, whiteSpace: 'nowrap' }}>{money(v.price)}</Td>
                  <Td>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <ActionBtn onClick={() => { setSelectedVariant({ ...v, product_id: v.product_id || v.product?.id }); setShowEditVariantModal(true); }} title="Modifier"><Edit size={14} /></ActionBtn>
                      {can("delete") && <ActionBtn danger onClick={() => handleDeleteVariant(v.id)} title="Supprimer"><Trash2 size={14} /></ActionBtn>}
                    </div>
                  </Td>
                </tr>
              );
            })}
            {filteredVariants.length === 0 && (
              <EmptyRow cols={6} icon={<Box size={20} color={P.gray} />}
                msg={variants.length === 0 ? 'Aucune variante' : 'Aucun résultat'}
                sub={variants.length === 0 ? 'Ajoutez des variantes à vos produits.' : 'Modifiez vos critères.'} />
            )}
          </tbody>
        </TableWrapper>
        {pgVariants.pager}</>
      )}

      {/* Formats */}
      {activeProductTab === 'formats' && (
        <><TableWrapper>
          <thead><tr><Th>Nom</Th><Th>Description</Th><Th>Actions</Th></tr></thead>
          <tbody>
            {pgFormats.rows.map((f) => (
              <tr key={f.id} className="stk-row">
                <Td style={{ fontWeight: 700 }}>{f.name}</Td>
                <Td style={{ color: P.textSub }}>{f.description || '—'}</Td>
                <Td>{can("delete") && <ActionBtn danger onClick={() => handleDeleteFormat(f.id)} title="Supprimer"><Trash2 size={14} /></ActionBtn>}</Td>
              </tr>
            ))}
            {filteredFormats.length === 0 && (
              <EmptyRow cols={3} icon={<Tag size={20} color={P.gray} />}
                msg={formats.length === 0 ? 'Aucun format' : 'Aucun résultat'}
                sub={formats.length === 0 ? 'Créez des formats pour organiser vos variantes.' : 'Modifiez vos critères.'} />
            )}
          </tbody>
        </TableWrapper>
        {pgFormats.pager}</>
      )}

      {/* Catégories */}
      {activeProductTab === 'categories' && (
        <><TableWrapper>
          <thead><tr><Th>Catégorie</Th><Th>Description</Th><Th>Actions</Th></tr></thead>
          <tbody>
            {pgCategories.rows.map((c) => (
              <tr key={c.id} className="stk-row">
                <Td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Thumb src={c.image} alt={c.name} />
                    <span style={{ fontWeight: 700 }}>{c.name}</span>
                  </div>
                </Td>
                <Td style={{ color: P.textSub }}>{c.description || '—'}</Td>
                <Td>{can("delete") && <ActionBtn danger onClick={() => handleDeleteCategory(c.id)} title="Supprimer"><Trash2 size={14} /></ActionBtn>}</Td>
              </tr>
            ))}
            {filteredCategories.length === 0 && (
              <EmptyRow cols={3} icon={<FolderOpen size={20} color={P.gray} />}
                msg={categories.length === 0 ? 'Aucune catégorie' : 'Aucun résultat'}
                sub={categories.length === 0 ? 'Organisez vos produits par catégorie.' : 'Modifiez vos critères.'} />
            )}
          </tbody>
        </TableWrapper>
        {pgCategories.pager}</>
      )}
    </div>
  );
}
