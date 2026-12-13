"use client";
// Fenêtres de saisie du module Stock.
import React from "react";
import { Box, Edit, FolderOpen, Plus, RefreshCw, Tag } from "lucide-react";
import { inputStyle as inp } from "../ui/kit";
import { natureLabel } from "./logic";
import { Field, FormRow, ImageUploadField, Modal, SearchableSelect, modalFooter } from "./parts";
import { type StockViewProps } from "./useStock";
import { Select } from "../ui/inputs";

/** Fenêtres de saisie : produit, variante, format, catégorie, mouvement. */
export function StockModals({ categories, distributeurs, editDistributeurs, error, formats, handleAddCategory, handleAddFormat, handleAddMovement, handleAddProduct, handleAddVariant, handleUpdateProduct, handleUpdateVariant, isSubmitting, newCategory, newFormat, newMovement, newProduct, newVariant, products, selectedProduct, selectedVariant, setNewCategory, setNewFormat, setNewMovement, setNewProduct, setNewVariant, setSelectedProduct, setSelectedVariant, setShowAddFormatModal, setShowAddModal, setShowAddVariantModal, setShowCategoryModal, setShowEditModal, setShowEditVariantModal, setShowMovementModal, showAddFormatModal, showAddModal, showAddVariantModal, showCategoryModal, showEditModal, showEditVariantModal, showMovementModal, suppliers, variants }: StockViewProps) {
  return (
    <>
      {/* Nouveau produit */}
      <Modal isOpen={showAddModal} onClose={() => { if (!isSubmitting) setShowAddModal(false); }}
        title="Nouveau produit" subtitle="Ajoutez un produit à votre inventaire" icon={Plus} error={error}>
        <form onSubmit={handleAddProduct} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <FormRow>
            <Field label="Nom du produit *">
              <input style={inp} required value={newProduct.name}
                onChange={(e) => setNewProduct((p) => ({ ...p, name: e.target.value }))} />
            </Field>
            <Field label="Catégorie *">
              <SearchableSelect
                options={categories.map((c) => ({ id: String(c.id), label: c.name }))}
                value={newProduct.category_id === '' ? '' : String(newProduct.category_id)}
                onChange={(id) => setNewProduct((p) => ({ ...p, category_id: id ? Number(id) : '' }))}
                placeholder="Sélectionner…" required emptyMessage="Aucune catégorie trouvée" />
            </Field>
            <Field label="Code SKU *">
              <input style={inp} required value={newProduct.sku}
                onChange={(e) => setNewProduct((p) => ({ ...p, sku: e.target.value.toUpperCase() }))} />
            </Field>
            <Field label="Fournisseur *">
              <SearchableSelect
                options={suppliers.map((s) => ({ id: String(s.id), label: s.name }))}
                value={newProduct.supplier_id === '' ? '' : String(newProduct.supplier_id)}
                onChange={(id) => setNewProduct((p) => ({ ...p, supplier_id: id ? Number(id) : '' }))}
                placeholder="Sélectionner…" required emptyMessage="Aucun fournisseur trouvé" />
            </Field>
            <Field label="Distributeur principal *">
              <SearchableSelect
                options={distributeurs.map((p) => ({ id: p.id, label: p.name, sublabel: natureLabel(p.nature) }))}
                value={newProduct.point_of_sale_id}
                onChange={(id) => setNewProduct((p) => ({ ...p, point_of_sale_id: id }))}
                placeholder="Sélectionner un distributeur…" required
                emptyMessage="Aucun distributeur principal : les produits se créent chez un principal" />
            </Field>
            <Field label="Statut *">
              <Select style={inp} value={newProduct.status}
                onChange={(e) => setNewProduct((p) => ({ ...p, status: e.target.value as any }))}>
                <option value="en_stock">En stock</option>
                <option value="stock_faible">Stock faible</option>
                <option value="rupture">Rupture</option>
                <option value="surstockage">Surstockage</option>
              </Select>
            </Field>
          </FormRow>
          <Field label="Description">
            <textarea style={{ ...inp, height: 76, resize: 'vertical' }} value={newProduct.description}
              onChange={(e) => setNewProduct((p) => ({ ...p, description: e.target.value }))} />
          </Field>
          <Field label="Photo du produit *">
            <ImageUploadField value={newProduct.main_image}
              onChange={(f) => setNewProduct((p) => ({ ...p, main_image: f }))}
              onClear={() => setNewProduct((p) => ({ ...p, main_image: undefined }))} />
          </Field>
          {modalFooter(() => setShowAddModal(false), 'Créer le produit', isSubmitting)}
        </form>
      </Modal>

      {/* Modifier le produit */}
      <Modal isOpen={showEditModal} onClose={() => { if (!isSubmitting) { setShowEditModal(false); setSelectedProduct(null); } }}
        title="Modifier le produit" subtitle="Mettez à jour les informations" icon={Edit} error={error}>
        {selectedProduct && (
          <form onSubmit={handleUpdateProduct} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <FormRow>
              <Field label="Nom *">
                <input style={inp} required value={selectedProduct.name}
                  onChange={(e) => setSelectedProduct((p) => p ? { ...p, name: e.target.value } : null)} />
              </Field>
              <Field label="Catégorie *">
                <SearchableSelect
                  options={categories.map((c) => ({ id: String(c.id), label: c.name }))}
                  value={selectedProduct.category ? String(selectedProduct.category.id) : ''}
                  onChange={(id) => setSelectedProduct((p) => p ? { ...p, category: { name: '', ...p.category, id: Number(id) } } : null)}
                  placeholder="Sélectionner…" required emptyMessage="Aucune catégorie trouvée" />
              </Field>
              <Field label="SKU *">
                <input style={inp} required value={selectedProduct.sku}
                  onChange={(e) => setSelectedProduct((p) => p ? { ...p, sku: e.target.value.toUpperCase() } : null)} />
              </Field>
              <Field label="Fournisseur *">
                <SearchableSelect
                  options={suppliers.map((s) => ({ id: String(s.id), label: s.name }))}
                  value={selectedProduct.supplier ? String(selectedProduct.supplier.id) : ''}
                  onChange={(id) => setSelectedProduct((p) => p ? { ...p, supplier: { name: '', ...p.supplier, id: Number(id) } } : null)}
                  placeholder="Sélectionner…" required emptyMessage="Aucun fournisseur trouvé" />
              </Field>
              <Field label="Point de vente *">
                <SearchableSelect
                  options={editDistributeurs.map((p) => ({ id: p.id, label: p.name, sublabel: natureLabel(p.nature) }))}
                  value={selectedProduct.point_of_sale?.id ?? ''}
                  onChange={(id) => setSelectedProduct((p) => p ? { ...p, point_of_sale: { ...p.point_of_sale, id } } : null)}
                  placeholder="Sélectionner un distributeur…" required
                  emptyMessage="Aucun distributeur (principal ou secondaire) trouvé" />
              </Field>
              <Field label="Statut *">
                <Select style={inp} value={selectedProduct.status}
                  onChange={(e) => setSelectedProduct((p) => p ? { ...p, status: e.target.value as any } : null)}>
                  <option value="en_stock">En stock</option>
                  <option value="stock_faible">Stock faible</option>
                  <option value="rupture">Rupture</option>
                  <option value="surstockage">Surstockage</option>
                </Select>
              </Field>
            </FormRow>
            <Field label="Description">
              <textarea style={{ ...inp, height: 76, resize: 'vertical' }} value={selectedProduct.description ?? ''}
                onChange={(e) => setSelectedProduct((p) => p ? { ...p, description: e.target.value } : null)} />
            </Field>
            <Field label="Image principale">
              <ImageUploadField value={selectedProduct.main_image}
                onChange={(f) => setSelectedProduct((p) => p ? { ...p, main_image: URL.createObjectURL(f) } : null)}
                onClear={() => setSelectedProduct((p) => p ? { ...p, main_image: undefined } : null)} />
            </Field>
            {modalFooter(() => { setShowEditModal(false); setSelectedProduct(null); }, 'Mettre à jour', isSubmitting)}
          </form>
        )}
      </Modal>

      {/* Nouvelle variante */}
      <Modal isOpen={showAddVariantModal} onClose={() => { if (!isSubmitting) setShowAddVariantModal(false); }}
        title="Nouvelle variante" subtitle="Associez un format à un produit" icon={Box} error={error}>
        <form onSubmit={handleAddVariant} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <FormRow>
            <Field label="Produit *">
              <SearchableSelect
                options={products.map((p) => ({ id: p.id, label: p.name, sublabel: p.sku }))}
                value={newVariant.product_id}
                onChange={(id) => setNewVariant((v) => ({ ...v, product_id: id }))}
                placeholder="Sélectionner…" required emptyMessage="Aucun produit trouvé" />
            </Field>
            <Field label="Format *">
              <SearchableSelect
                options={formats.map((f) => ({ id: String(f.id), label: f.name, sublabel: f.description }))}
                value={newVariant.format_id === '' ? '' : String(newVariant.format_id)}
                onChange={(id) => setNewVariant((v) => ({ ...v, format_id: id ? Number(id) : '' }))}
                placeholder="Sélectionner…" required emptyMessage="Aucun format trouvé" />
            </Field>
            <Field label="Stock actuel *">
              <input style={inp} type="number" required min="0" value={newVariant.current_stock}
                onChange={(e) => setNewVariant((v) => ({ ...v, current_stock: Number(e.target.value) }))} />
            </Field>
            <Field label="Stock minimum *">
              <input style={inp} type="number" required min="0" value={newVariant.min_stock}
                onChange={(e) => setNewVariant((v) => ({ ...v, min_stock: Number(e.target.value) }))} />
            </Field>
            <Field label="Stock maximum *">
              <input style={inp} type="number" required min="0" value={newVariant.max_stock}
                onChange={(e) => setNewVariant((v) => ({ ...v, max_stock: Number(e.target.value) }))} />
            </Field>
            <Field label="Prix (FCFA) *">
              <input style={inp} type="number" required min="0" step="0.01" value={newVariant.price}
                onChange={(e) => setNewVariant((v) => ({ ...v, price: Number(e.target.value) }))} />
            </Field>
            <Field label="Code-barres">
              <input style={inp} value={newVariant.barcode}
                onChange={(e) => setNewVariant((v) => ({ ...v, barcode: e.target.value }))} />
            </Field>
            <Field label="Poids d'une unité (kg)">
              <input style={inp} type="number" min="0" step="0.001" value={newVariant.unit_weight_kg}
                onChange={(e) => setNewVariant((v) => ({ ...v, unit_weight_kg: e.target.value }))} />
            </Field>
            <Field label="Volume d'une unité (litres)">
              <input style={inp} type="number" min="0" step="0.001" value={newVariant.unit_volume_l}
                onChange={(e) => setNewVariant((v) => ({ ...v, unit_volume_l: e.target.value }))} />
            </Field>
          </FormRow>
          <Field label="Image">
            <ImageUploadField value={newVariant.image}
              onChange={(f) => setNewVariant((v) => ({ ...v, image: f }))}
              onClear={() => setNewVariant((v) => ({ ...v, image: undefined }))} />
          </Field>
          {modalFooter(() => setShowAddVariantModal(false), 'Ajouter la variante', isSubmitting)}
        </form>
      </Modal>

      {/* Modifier la variante */}
      <Modal isOpen={showEditVariantModal} onClose={() => { if (!isSubmitting) { setShowEditVariantModal(false); setSelectedVariant(null); } }}
        title="Modifier la variante" subtitle="Mettez à jour les informations" icon={Edit} error={error}>
        {selectedVariant && (
          <form onSubmit={handleUpdateVariant} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <FormRow>
              <Field label="Produit *">
                <SearchableSelect
                  options={products.map((p) => ({ id: p.id, label: p.name, sublabel: p.sku }))}
                  value={selectedVariant.product_id}
                  onChange={(id) => setSelectedVariant((v) => v ? { ...v, product_id: id, product: { ...(v.product ?? {}), id } as any } : null)}
                  placeholder="Sélectionner…" required emptyMessage="Aucun produit trouvé" />
              </Field>
              <Field label="Format *">
                <SearchableSelect
                  options={formats.map((f) => ({ id: String(f.id), label: f.name, sublabel: f.description }))}
                  value={selectedVariant.format ? String(selectedVariant.format.id) : ''}
                  onChange={(id) => setSelectedVariant((v) => v ? { ...v, format: { name: '', ...v.format, id: Number(id) } } : null)}
                  placeholder="Sélectionner…" required emptyMessage="Aucun format trouvé" />
              </Field>
              <Field label="Stock actuel *">
                <input style={inp} type="number" required min="0" value={selectedVariant.current_stock}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, current_stock: Number(e.target.value) } : null)} />
              </Field>
              <Field label="Stock minimum *">
                <input style={inp} type="number" required min="0" value={selectedVariant.min_stock}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, min_stock: Number(e.target.value) } : null)} />
              </Field>
              <Field label="Stock maximum *">
                <input style={inp} type="number" required min="0" value={selectedVariant.max_stock}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, max_stock: Number(e.target.value) } : null)} />
              </Field>
              <Field label="Prix (FCFA) *">
                <input style={inp} type="number" required min="0" step="0.01" value={selectedVariant.price}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, price: Number(e.target.value) } : null)} />
              </Field>
              <Field label="Code-barres">
                <input style={inp} value={selectedVariant.barcode}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, barcode: e.target.value } : null)} />
              </Field>
              <Field label="Poids d'une unité (kg)">
                <input style={inp} type="number" min="0" step="0.001" value={selectedVariant.unit_weight_kg ?? ''}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, unit_weight_kg: e.target.value } : null)} />
              </Field>
              <Field label="Volume d'une unité (litres)">
                <input style={inp} type="number" min="0" step="0.001" value={selectedVariant.unit_volume_l ?? ''}
                  onChange={(e) => setSelectedVariant((v) => v ? { ...v, unit_volume_l: e.target.value } : null)} />
              </Field>
            </FormRow>
            <Field label="Image">
              <ImageUploadField
                value={selectedVariant.image instanceof File ? selectedVariant.image : (typeof selectedVariant.image === 'string' ? selectedVariant.image : null)}
                onChange={(f) => setSelectedVariant((v) => v ? { ...v, image: f } : null)}
                onClear={() => setSelectedVariant((v) => v ? { ...v, image: undefined } : null)} />
            </Field>
            {modalFooter(() => { setShowEditVariantModal(false); setSelectedVariant(null); }, 'Mettre à jour', isSubmitting)}
          </form>
        )}
      </Modal>

      {/* Nouveau format */}
      <Modal isOpen={showAddFormatModal} onClose={() => { if (!isSubmitting) setShowAddFormatModal(false); }}
        title="Nouveau format" subtitle="Créez un format de conditionnement" icon={Tag} error={error}>
        <form onSubmit={handleAddFormat} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nom *">
            <input style={inp} required value={newFormat.name}
              onChange={(e) => setNewFormat((f) => ({ ...f, name: e.target.value }))} />
          </Field>
          <Field label="Description">
            <textarea style={{ ...inp, height: 76, resize: 'vertical' }} value={newFormat.description}
              onChange={(e) => setNewFormat((f) => ({ ...f, description: e.target.value }))} />
          </Field>
          {modalFooter(() => setShowAddFormatModal(false), 'Ajouter le format', isSubmitting)}
        </form>
      </Modal>

      {/* Nouvelle catégorie */}
      <Modal isOpen={showCategoryModal} onClose={() => { if (!isSubmitting) setShowCategoryModal(false); }}
        title="Nouvelle catégorie" subtitle="Organisez vos produits" icon={FolderOpen} error={error}>
        <form onSubmit={handleAddCategory} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Nom *">
            <input style={inp} required value={newCategory.name}
              onChange={(e) => setNewCategory((c) => ({ ...c, name: e.target.value }))} />
          </Field>
          <Field label="Description">
            <textarea style={{ ...inp, height: 76, resize: 'vertical' }} value={newCategory.description}
              onChange={(e) => setNewCategory((c) => ({ ...c, description: e.target.value }))} />
          </Field>
          <Field label="Image">
            <ImageUploadField value={newCategory.image}
              onChange={(f) => setNewCategory((c) => ({ ...c, image: f }))}
              onClear={() => setNewCategory((c) => ({ ...c, image: null }))} />
          </Field>
          {modalFooter(() => setShowCategoryModal(false), 'Ajouter la catégorie', isSubmitting)}
        </form>
      </Modal>

      {/* Nouveau mouvement */}
      <Modal isOpen={showMovementModal} onClose={() => { if (!isSubmitting) setShowMovementModal(false); }}
        title="Nouveau mouvement de stock" subtitle="Enregistrez une entrée, une sortie ou un ajustement" icon={RefreshCw} error={error}>
        <form onSubmit={handleAddMovement} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label="Variante de produit *">
            <SearchableSelect
              options={variants.map((v) => ({
                id: v.id,
                label: `${v.product?.name ?? '—'} – ${v.format?.name ?? '—'}`,
                sublabel: `Stock actuel : ${v.current_stock}`,
              }))}
              value={newMovement.product_variant_id}
              onChange={(id) => setNewMovement((m) => ({ ...m, product_variant_id: id }))}
              placeholder="Sélectionner une variante…" required emptyMessage="Aucune variante trouvée" />
          </Field>
          <FormRow>
            <Field label="Type *">
              <Select style={inp} required value={newMovement.type}
                onChange={(e) => setNewMovement((m) => ({ ...m, type: e.target.value as any }))}>
                <option value="">Sélectionner…</option>
                <option value="entree">Entrée</option>
                <option value="sortie">Sortie</option>
                <option value="ajustement">Ajustement</option>
              </Select>
            </Field>
            <Field label="Quantité *">
              <input style={inp} type="number" required min="1" value={newMovement.quantity}
                onChange={(e) => setNewMovement((m) => ({ ...m, quantity: Number(e.target.value) }))} />
            </Field>
          </FormRow>
          <Field label="Raison *">
            <input style={inp} required value={newMovement.reason}
              onChange={(e) => setNewMovement((m) => ({ ...m, reason: e.target.value }))} />
          </Field>
          {modalFooter(() => setShowMovementModal(false), 'Ajouter le mouvement', isSubmitting)}
        </form>
      </Modal>
    </>
  );
}
