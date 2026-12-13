"use client";
// Fiche détaillée d'un distributeur.
import React, { useState } from "react";
import { Award, BarChart3, Building2, Calendar, Camera, CheckCircle2, ChevronLeft, Clock, Edit, Gauge, Layers, Mail, MapPin, Phone, Plus, Smartphone, Store, Target, Trash2, User, Users } from "lucide-react";
import { CardTitle, Empty, P, Table, card, fmtCFA, fmtDateTime, useApi } from "../ui/kit";
import { MIN_PHOTOS, REQUIRED_PHOTO_TYPES, badgeFromScore, calcDigitalisation, classeQuartierOptions, fmt, getNatureLabel, getPhotoColor, getPhotoLabel, getTypeLabel, isValidCoord, nbConcurrentsOptions, potentielLabels, type PointOfSale } from "./logic";
import { Lightbox, MOBILE_OPERATORS, MapWithNoSSR, NatureBadge, PhotoThumb, Pill, ProgressBar, btnPrimary, btnSecondary, getActiveOperators } from "./parts";
import { ProductLabel } from "../ui/ProductThumb";

export const PointDetail = ({ p, onBack, onEdit, onDelete, onManagePhotos, onDeletePhoto }: {
  p: PointOfSale; onBack: () => void; onEdit: () => void; onDelete: () => void; onManagePhotos: () => void; onDeletePhoto: (photoId: number) => void;
}) => {
  const badge = badgeFromScore(p.score_global);
  const photos = p.photos || [];
  const photosOk = photos.length >= MIN_PHOTOS;
  const covered = new Set(photos.map((x) => x.type));
  const activeOps = getActiveOperators(p);
  const digit = calcDigitalisation(p);
  const [lb, setLb] = useState<number | null>(null);
  const lat = Number(p.latitude), lng = Number(p.longitude);

  const infoRows = [
    { icon: User, label: "Propriétaire", value: p.owner, color: P.blue }, { icon: Phone, label: "Téléphone", value: p.phone, color: P.green },
    { icon: Mail, label: "Email", value: p.email, color: P.purple }, { icon: Building2, label: "Type", value: getTypeLabel(p.type), color: P.orange },
    { icon: Layers, label: "Nature", value: getNatureLabel(p.nature), color: P.indigo }, { icon: Gauge, label: "Potentiel", value: potentielLabels[p.potentiel] || p.potentiel_label, color: P.pink },
    { icon: Calendar, label: "Date d'inscription", value: p.registration_date, color: P.teal }, { icon: Clock, label: "Date de création", value: p.created_at ? p.created_at.split("T")[0] : "—", color: P.cyan },
    { icon: Users, label: "Agent collecteur", value: p.agent_name || p.agent || "—", color: P.red },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* En-tête */}
      <div style={{ background: P.banner, borderRadius: 16, padding: "18px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button className="pv-btn" onClick={onBack} aria-label="Retour à la liste" style={{ padding: 8, borderRadius: 10, border: "none", background: "rgba(255,255,255,0.16)", cursor: "pointer", color: "#fff", display: "flex" }}><ChevronLeft size={16} /></button>
          <div style={{ width: 68, height: 68, borderRadius: 16, overflow: "hidden", background: "#fff", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {p.avatar ? <img src={p.avatar} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Store size={24} color={P.blueD} />}
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
              <Pill bg={badge.bg} fg={badge.fg}>{badge.label}</Pill><NatureBadge nature={p.nature} size="md" />
              {activeOps.map((op) => <span key={op.key} title={op.label} style={{ display: "flex" }}><op.Logo size={22} active /></span>)}
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#fff", margin: 0 }}>{p.name}</h2>
            <p style={{ fontSize: 12, color: "rgba(200,230,248,0.9)", margin: "4px 0 0", display: "flex", alignItems: "center", gap: 4 }}><MapPin size={11} /> {p.commune}{p.quartier ? ` · ${p.quartier}` : ""} · {getTypeLabel(p.type)}</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="pv-btn" onClick={onEdit} style={{ ...btnPrimary, background: "rgba(255,255,255,0.16)" }}><Edit size={13} /> Modifier</button>
          <button className="pv-btn" onClick={onDelete} style={{ ...btnPrimary, background: P.red }}><Trash2 size={13} /> Supprimer</button>
        </div>
      </div>

      <div className="pv-detail-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Building2} label="Informations générales" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 8 }}>
              {infoRows.map(({ icon: Icon, label, value, color }) => (
                <div key={label} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", background: P.pale, borderRadius: 10 }}>
                  <Icon size={14} style={{ color, flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}><p style={{ fontSize: 10, color: P.muted, fontWeight: 700, margin: 0 }}>{label}</p><p style={{ fontWeight: 700, color: P.text, fontSize: 12, margin: "1px 0 0", overflow: "hidden", textOverflow: "ellipsis" }}>{value || "—"}</p></div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Smartphone} label="Digitalisation et paiements mobiles" right={<Pill bg={digit === 100 ? "#DCF5EC" : P.pale} fg={digit === 100 ? "#044D38" : P.blueD}>{digit}/100</Pill>} />
            <div style={{ height: 7, borderRadius: 9, background: P.surface, overflow: "hidden", marginBottom: 12 }}><div style={{ height: "100%", width: `${digit}%`, background: digit === 100 ? P.green : P.blue }} /></div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10 }}>
              {MOBILE_OPERATORS.map((op) => {
                const active = !!p[op.key];
                return (
                  <div key={op.key} style={{ padding: "12px 8px", borderRadius: 12, textAlign: "center", background: active ? op.bg : P.surface, border: `2px solid ${active ? op.color : P.warmL}`, opacity: active ? 1 : 0.55 }}>
                    <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}><op.Logo size={36} active={active} /></div>
                    <p style={{ fontSize: 11, fontWeight: 700, color: active ? op.color : P.muted, margin: 0 }}>{op.label}</p>
                    <p style={{ fontSize: 10, color: active ? op.color : P.muted, margin: "2px 0 0", fontWeight: 600 }}>{active ? "Actif · +25" : "Inactif"}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Target} label="Données terrain" />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10 }}>
              {[
                { label: "Concurrents à 300 m", value: nbConcurrentsOptions.find((o) => o.value === p.nb_concurrents)?.label || "—", color: P.red },
                { label: "Classe du quartier", value: classeQuartierOptions.find((o) => o.value === p.classe_quartier)?.label || "—", color: P.purple },
                { label: "Ancienneté", value: `${p.anciennete_annees} an(s)`, color: P.teal }, { label: "Façade visible", value: `${p.facade_metres} m`, color: P.orange },
              ].map(({ label, value, color }) => (
                <div key={label} style={{ padding: 12, background: P.pale, borderRadius: 12, textAlign: "center" }}>
                  <p style={{ fontSize: 10, color: P.muted, fontWeight: 700, margin: "0 0 4px" }}>{label}</p><p style={{ fontWeight: 800, color, fontSize: 15, margin: 0 }}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Camera} label={`Photos (${photos.length}/${MIN_PHOTOS} min)`} right={<button className="pv-btn" onClick={onManagePhotos} style={{ ...btnSecondary, padding: "6px 11px" }}><Plus size={12} /> Gérer les photos</button>} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 6, marginBottom: 12 }}>
              {REQUIRED_PHOTO_TYPES.map((t) => { const ok = covered.has(t); return (
                <div key={t} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 9px", borderRadius: 9, fontSize: 11, fontWeight: 700, background: ok ? "#DCF5EC" : P.surface, color: ok ? "#044D38" : P.muted }}>
                  {ok ? <CheckCircle2 size={12} /> : <span style={{ width: 12, height: 12, borderRadius: "50%", border: `2px solid ${P.warm}` }} />}{getPhotoLabel(t)}</div>); })}
            </div>
            {photos.length === 0
              ? <div onClick={onManagePhotos} style={{ border: `2px dashed ${P.warm}`, borderRadius: 14, padding: 28, textAlign: "center", cursor: "pointer", background: P.pale }}>
                  <Camera size={24} style={{ color: P.blue, margin: "0 auto 6px", display: "block" }} /><p style={{ fontWeight: 700, color: P.text, fontSize: 13, margin: "0 0 3px" }}>Aucune photo enregistrée</p><p style={{ fontSize: 11, color: P.muted, margin: 0 }}>Ajoutez au moins {MIN_PHOTOS} photos</p></div>
              : <div className="pv-photo-grid">{photos.map((ph, i) => <PhotoThumb key={ph.id} photo={ph} onOpen={() => setLb(i)} onDelete={() => onDeletePhoto(ph.id)} />)}
                  {!photosOk && <div onClick={onManagePhotos} style={{ aspectRatio: "1", border: `2px dashed ${P.warm}`, borderRadius: 12, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", cursor: "pointer", background: P.pale, color: P.blueD }}><Plus size={18} /><span style={{ fontSize: 11, fontWeight: 700, marginTop: 4 }}>+{MIN_PHOTOS - photos.length} photo(s)</span></div>}</div>}
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Target} label="Analyse stratégique A · D · E" />
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <ProgressBar label="A — Branding et disponibilité média" value={p.score_a} max={25} color={P.purple} />
              <ProgressBar label="D — Potentiel commercial" value={p.score_d} max={40} color={P.blue} />
              <ProgressBar label="E — Environnement stratégique" value={p.score_e} max={35} color={P.teal} />
            </div>
            <div style={{ background: P.pale, borderRadius: 12, padding: "10px 14px", marginTop: 14, fontSize: 12, color: P.textSub, lineHeight: 1.6 }}>
              <strong style={{ color: P.text }}>Diagnostic : </strong>{getNatureLabel(p.nature)} {p.brander ? "déjà brandé" : "non brandé"}, visibilité {p.visibilite}/100, accessibilité {p.accessibilite}/100, affluence {p.affluence}/100, digitalisation {digit}/100{activeOps.length > 0 && ` (${activeOps.map((o) => o.label).join(", ")})`}, façade {p.facade_metres} m, {nbConcurrentsOptions.find((o) => o.value === p.nb_concurrents)?.label || "—"} concurrent(s), quartier {classeQuartierOptions.find((o) => o.value === p.classe_quartier)?.label || "—"}. <strong style={{ color: p.eligibilite_branding ? "#047857" : P.muted }}>{p.eligibilite_branding ? "Immédiatement exploitable pour une offre branding." : "À suivre selon le ciblage commercial."}</strong>
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={MapPin} label="Localisation" />
            <div style={{ height: 220, borderRadius: 12, overflow: "hidden", border: `1px solid ${P.warmL}`, marginBottom: 12 }}>
              <MapWithNoSSR points={[p]} center={[isValidCoord(lat) ? lat : 5.3599517, isValidCoord(lng) ? lng : -4.0082563]} zoom={15} onPointClick={() => {}} singleMarker showAvatars />
            </div>
            <p style={{ padding: "9px 12px", background: P.pale, borderRadius: 10, fontSize: 12, color: P.text, fontWeight: 600, margin: "0 0 10px", display: "flex", gap: 8 }}><MapPin size={14} style={{ color: P.blue, flexShrink: 0, marginTop: 1 }} /> {p.address || "Adresse non renseignée"}</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
              {[{ l: "District", v: p.district }, { l: "Commune", v: p.commune }, { l: "Quartier", v: p.quartier }].map(({ l, v }) => (
                <div key={l} style={{ padding: 9, background: P.surface, borderRadius: 10, textAlign: "center" }}><p style={{ fontSize: 10, color: P.muted, fontWeight: 700, margin: 0 }}>{l}</p><p style={{ fontWeight: 700, color: P.text, fontSize: 12, margin: "2px 0 0" }}>{v || "—"}</p></div>
              ))}
            </div>
          </div>
        </div>

        {/* Colonne latérale */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          <div style={{ background: P.banner, borderRadius: 16, padding: 16 }}>
            <h4 style={{ fontSize: 13, fontWeight: 700, color: "#fff", margin: "0 0 12px", display: "flex", alignItems: "center", gap: 7 }}><BarChart3 size={14} /> Performance</h4>
            <div style={{ background: "rgba(255,255,255,0.12)", borderRadius: 12, padding: 14, textAlign: "center", marginBottom: 10 }}>
              <p style={{ fontSize: 36, fontWeight: 800, color: "#fff", margin: 0 }}>{p.score_global}</p><p style={{ fontSize: 11, color: "rgba(200,230,248,0.85)", margin: "2px 0 0", fontWeight: 600 }}>Score global /100</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 7 }}>
              {([["A", p.score_a, 25], ["D", p.score_d, 40], ["E", p.score_e, 35]] as const).map(([l, v, m]) => (
                <div key={l} style={{ background: "rgba(255,255,255,0.10)", borderRadius: 10, padding: 9, textAlign: "center" }}>
                  <p style={{ fontSize: 16, fontWeight: 800, color: "#fff", margin: 0 }}>{v}<span style={{ fontSize: 10, opacity: 0.7 }}>/{m}</span></p><p style={{ fontSize: 11, fontWeight: 700, color: P.blueL, margin: "2px 0 0" }}>{l}</p>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, marginTop: 8 }}>
              <div style={{ background: "rgba(255,255,255,0.10)", borderRadius: 10, padding: 9, textAlign: "center" }}><p style={{ fontSize: 13, fontWeight: 800, color: P.blueL, margin: 0 }}>{fmt(parseFloat(p.monthly_turnover || "0"))} FCFA</p><p style={{ fontSize: 10, color: "rgba(200,230,248,0.8)", margin: "1px 0 0", fontWeight: 600 }}>CA mensuel</p></div>
              <div style={{ background: "rgba(255,255,255,0.10)", borderRadius: 10, padding: 9, textAlign: "center" }}><p style={{ fontSize: 13, fontWeight: 800, color: "#fff", margin: 0 }}>{p.monthly_orders}</p><p style={{ fontSize: 10, color: "rgba(200,230,248,0.8)", margin: "1px 0 0", fontWeight: 600 }}>Commandes</p></div>
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={CheckCircle2} label="Éligibilités" />
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {[["Branding", p.eligibilite_branding], ["Exclusivité", p.eligibilite_exclusivite], ["Activation promo", p.eligibilite_activation], ["GPS valide", p.gps_valid], ["Fiche complète", p.fiche_complete], ["Grande voie", p.grande_voie]].map(([label, ok]) => (
                <div key={label as string} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 9, background: ok ? "#F0FAF6" : P.surface }}>
                  <span style={{ fontSize: 12, color: P.textSub, fontWeight: 600 }}>{label as string}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: ok ? "#047857" : P.muted, display: "flex", alignItems: "center", gap: 3 }}>{ok ? <><CheckCircle2 size={12} /> Oui</> : "Non"}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...card, padding: 16 }}>
            <CardTitle icon={Award} label="Branding" />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", borderRadius: 9, background: P.surface, marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: P.textSub, fontWeight: 600 }}>Est brandé</span><Pill bg={p.brander ? "#EADFFB" : "#fff"} fg={p.brander ? "#4B2A94" : P.muted}>{p.brander ? "Oui" : "Non"}</Pill>
            </div>
            {p.brander && p.marque_brander && <p style={{ padding: "7px 10px", background: "#EADFFB", borderRadius: 9, fontWeight: 700, color: "#4B2A94", fontSize: 12, margin: "0 0 8px" }}>{p.marque_brander}</p>}
            {p.brander && p.branding_image && <img src={p.branding_image} alt="Branding" style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 12, border: `1px solid ${P.warmL}` }} />}
          </div>

          <button className="pv-btn" onClick={onManagePhotos} style={{ ...btnSecondary, justifyContent: "center", width: "100%" }}><Camera size={13} /> Gérer les photos ({photos.length})</button>
        </div>
      </div>
      <PointStock pointId={p.id} />
      {lb !== null && <Lightbox images={photos.map((x) => ({ src: x.image, label: getPhotoLabel(x.type), color: getPhotoColor(x.type) }))} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
    </div>
  );
};

/** Stock du point : reçu (commandes, transferts), vendu, restant, et derniers mouvements (GET /network/stock/). */
interface StockData {
  items: { variant: number; product: string; format: string; stock: number; received: number; sold: number; price: string; low: boolean; thumbnail?: string | null }[];
  movements: { date: string; type: string; quantity: number; reason: string; product: string; origin?: string }[];
  totals: { units: number; products: number; value: number };
}
function PointStock({ pointId }: { pointId: number }) {
  const { data } = useApi<StockData | null>("/network/stock/", { point_of_sale: pointId }, null);
  if (!data) return null;
  return (
    <div style={{ ...card, padding: 16 }}>
      <CardTitle icon={Layers} label={`Stock · ${fmt(data.totals.units)} unités · ${fmtCFA(data.totals.value)}`} />
      {data.items.length === 0 ? <Empty icon={Layers} title="Aucun stock" text="Le stock arrive par les commandes livrées et les transferts reçus." /> : (
        <Table rows={data.items.map((i) => ({ ...i, id: i.variant }))} columns={[
          { key: "product", label: "Produit", render: (i) => <ProductLabel src={i.thumbnail} name={i.product} sub={i.format} /> },
          { key: "received", label: "Reçu", align: "right", render: (i) => fmt(i.received) },
          { key: "sold", label: "Sorti / vendu", align: "right", render: (i) => fmt(i.sold) },
          { key: "stock", label: "En stock", align: "right", render: (i) => <b style={{ color: i.low ? P.red : P.text }}>{fmt(i.stock)}</b> },
        ]} />
      )}
      {data.movements.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: "0 0 6px" }}>Derniers mouvements</p>
          {data.movements.slice(0, 8).map((m, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, padding: "4px 0", borderBottom: `1px solid ${P.surface}` }}>
              <span>{fmtDateTime(m.date)} · {m.product} · {m.reason}{m.origin && m.origin !== "Saisie manuelle" ? ` (${m.origin})` : ""}</span>
              <b style={{ color: m.type === "entree" ? P.green : P.red }}>{m.type === "entree" ? "+" : "−"}{fmt(m.quantity)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
