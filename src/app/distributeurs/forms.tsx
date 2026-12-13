"use client";
// Formulaire d'un distributeur : découpage géographique, opérateurs, photos, avatar et visuel de branding.
import React, { useEffect, useRef, useState } from "react";
import { Activity, AlertCircle, Award, Camera, CheckCircle2, ChevronDown, Gauge, Image as ImageIcon, Loader2, MapPin, Navigation, Plus, Smartphone, Target, Trash2, Upload, User, Users, Wifi } from "lucide-react";
import { P, inputStyle as inp } from "../ui/kit";
import { apiService } from "../ApiService";
import { MIN_PHOTOS, PHOTO_TYPES, REQUIRED_PHOTO_TYPES, calcDigitalisation, classeQuartierOptions, extractList, getPhotoColor, getPhotoLabel, nbConcurrentsOptions, pointTypes, potentielLabels, pushcartTypes, etatBrandingOptions, statusOptions, type District, type Draft, type POSPhoto, type PhotoUploadItem, type Quartier, type Ville, type PointsKind } from "./logic";
import { ActionBtn, FormInput, FormSelect, Lightbox, MOBILE_OPERATORS, NATURE_OPTIONS, PhotoThumb, Pill, ScoreInput, SectionTitle, btnSecondary, lbl } from "./parts";
import { Select } from "../ui/inputs";

export const GeoDropdown = ({ label, value, open, onToggle, loading, items, onSelect, disabled, placeholder }: {
  label: string; value: string; open: boolean; onToggle: () => void; loading: boolean;
  items: { id: number; nom: string; sub?: string }[]; onSelect: (item: any) => void; disabled?: boolean; placeholder: string;
}) => (
  <div style={{ position: "relative" }}>
    <label style={lbl}>{label}</label>
    <button type="button" onClick={() => !disabled && onToggle()} aria-expanded={open}
      style={{ ...inp, display: "flex", alignItems: "center", justifyContent: "space-between", cursor: disabled ? "not-allowed" : "pointer", textAlign: "left", background: disabled ? P.surface : "#fff", opacity: disabled ? 0.65 : 1, borderColor: open ? P.blue : P.warm, color: value ? P.text : P.muted }}>
      <span style={{ fontWeight: value ? 600 : 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{value || placeholder}</span>
      {loading ? <Loader2 size={13} className="pv-spin" style={{ color: P.muted }} /> : <ChevronDown size={13} style={{ color: P.muted, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />}
    </button>
    {open && (
      <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, right: 0, zIndex: 60, background: "#fff", border: `1px solid ${P.warm}`, borderRadius: 12, boxShadow: "0 14px 34px rgba(10,21,32,0.18)", maxHeight: 220, overflowY: "auto" }}>
        {items.length === 0
          ? <div style={{ padding: "12px 14px", fontSize: 12, color: P.muted, fontWeight: 600 }}>{loading ? "Chargement…" : "Aucun résultat"}</div>
          : items.map((item) => (
            <button key={item.id} type="button" className="pv-row" onClick={() => onSelect(item)}
              style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 14px", background: item.nom === value ? P.pale : "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: P.text }}>{item.nom}</span>
              {item.sub && <span style={{ fontSize: 10, color: P.muted }}>{item.sub}</span>}
            </button>
          ))}
      </div>
    )}
  </div>
);

export const GeoSelector = ({ districtNom, villeNom, quartierNom, onDistrictChange, onVilleChange, onQuartierChange }: {
  districtNom: string; villeNom: string; quartierNom: string;
  onDistrictChange: (nom: string) => void; onVilleChange: (nom: string) => void; onQuartierChange: (nom: string) => void;
}) => {
  const [districts, setDistricts] = useState<District[]>([]);
  const [villes, setVilles] = useState<Ville[]>([]);
  const [quartiers, setQuartiers] = useState<Quartier[]>([]);
  const [loading, setLoading] = useState({ d: false, v: false, q: false });
  const [open, setOpen] = useState<null | "d" | "v" | "q">(null);

  useEffect(() => {
    let off = false;
    (async () => {
      setLoading((l) => ({ ...l, d: true }));
      try { const r = await apiService.getDistricts(); const j = await r.json(); if (!off) setDistricts(extractList<District>(j)); } catch { /* ignore */ }
      finally { if (!off) setLoading((l) => ({ ...l, d: false })); }
    })();
    return () => { off = true; };
  }, []);

  // En modification, on recharge les villes / quartiers correspondant aux valeurs déjà enregistrées.
  useEffect(() => {
    if (!districts.length || !districtNom) { setVilles([]); return; }
    const d = districts.find((x) => x.nom === districtNom);
    if (!d) return;
    let off = false;
    (async () => {
      setLoading((l) => ({ ...l, v: true }));
      try { const r = await apiService.getVilles(d.id); const j = await r.json(); if (!off) setVilles(extractList<Ville>(j)); } catch { /* ignore */ }
      finally { if (!off) setLoading((l) => ({ ...l, v: false })); }
    })();
    return () => { off = true; };
  }, [districts, districtNom]);

  useEffect(() => {
    if (!villes.length || !villeNom) { setQuartiers([]); return; }
    const v = villes.find((x) => x.nom === villeNom);
    if (!v) return;
    let off = false;
    (async () => {
      setLoading((l) => ({ ...l, q: true }));
      try { const r = await apiService.getQuartiers(v.id); const j = await r.json(); if (!off) setQuartiers(extractList<Quartier>(j)); } catch { /* ignore */ }
      finally { if (!off) setLoading((l) => ({ ...l, q: false })); }
    })();
    return () => { off = true; };
  }, [villes, villeNom]);

  const toggle = (k: "d" | "v" | "q") => setOpen((o) => (o === k ? null : k));
  return (
    <div className="pv-geo-grid">
      {open && <div style={{ position: "fixed", inset: 0, zIndex: 55 }} onClick={() => setOpen(null)} />}
      <GeoDropdown label="District / Région *" value={districtNom} open={open === "d"} onToggle={() => toggle("d")} loading={loading.d}
        items={districts.map((d) => ({ id: d.id, nom: d.nom, sub: `${d.villes_count} ville(s)` }))} placeholder="Choisir un district"
        onSelect={(d: District) => { setOpen(null); if (d.nom === districtNom) return; onDistrictChange(d.nom); onVilleChange(""); onQuartierChange(""); setVilles([]); setQuartiers([]); }} />
      <GeoDropdown label="Ville / Commune *" value={villeNom} open={open === "v"} onToggle={() => toggle("v")} loading={loading.v} disabled={!districtNom}
        items={villes.map((v) => ({ id: v.id, nom: v.nom, sub: `${v.quartiers_count} quartier(s)` }))} placeholder="Choisir une ville"
        onSelect={(v: Ville) => { setOpen(null); if (v.nom === villeNom) return; onVilleChange(v.nom); onQuartierChange(""); setQuartiers([]); }} />
      <GeoDropdown label="Quartier" value={quartierNom} open={open === "q"} onToggle={() => toggle("q")} loading={loading.q} disabled={!villeNom}
        items={quartiers.map((q) => ({ id: q.id, nom: q.nom }))} placeholder="Choisir un quartier"
        onSelect={(q: Quartier) => { setOpen(null); onQuartierChange(q.nom); }} />
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   OPÉRATEURS MOBILES (formulaire)
═══════════════════════════════════════════════════════════ */
export const OperatorTogglesField = ({ data, onChange }: { data: { moov?: boolean; orange?: boolean; mtn?: boolean; wave?: boolean }; onChange: (u: Partial<Draft>) => void }) => {
  const pct = calcDigitalisation(data);
  return (
    <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <SectionTitle icon={Smartphone} label="Paiements mobiles acceptés" />
        <Pill bg={pct === 100 ? "#DCF5EC" : pct > 0 ? P.pale : P.surface} fg={pct === 100 ? "#044D38" : pct > 0 ? P.blueD : P.muted}><Wifi size={10} /> {pct}/100</Pill>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(90px, 1fr))", gap: 8 }}>
        {MOBILE_OPERATORS.map((op) => {
          const active = !!data[op.key];
          return (
            <button key={op.key} type="button" aria-pressed={active} onClick={() => onChange({ [op.key]: !active })}
              style={{ position: "relative", padding: "12px 6px", borderRadius: 12, border: `2px solid ${active ? op.color : P.warmL}`, background: active ? op.bg : "#fff", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, fontFamily: "inherit" }}>
              {active && <span style={{ position: "absolute", top: 5, right: 5, width: 15, height: 15, borderRadius: "50%", background: op.color, display: "flex", alignItems: "center", justifyContent: "center" }}><CheckCircle2 size={10} color="#fff" /></span>}
              <op.Logo size={36} active={active} />
              <span style={{ fontSize: 10, fontWeight: 700, color: active ? op.color : P.muted, textAlign: "center" }}>{op.label}</span>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        <div style={{ height: 6, borderRadius: 9, background: P.surface, overflow: "hidden" }}><div style={{ height: "100%", width: `${pct}%`, background: pct === 100 ? P.green : P.blue, transition: "width 0.3s" }} /></div>
        <p style={{ fontSize: 11, color: P.muted, margin: "5px 0 0", fontWeight: 600 }}>{pct === 0 ? "Aucun opérateur sélectionné" : `${pct / 25} opérateur(s) · 25 points chacun`}</p>
      </div>
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   PHOTOS
═══════════════════════════════════════════════════════════ */
export const PhotoUploadSection = ({ photos, onChange, existingPhotos = [], onDeleteExisting, isUploading = false }: {
  photos: PhotoUploadItem[]; onChange: (p: PhotoUploadItem[]) => void; existingPhotos?: POSPhoto[]; onDeleteExisting?: (id: number) => void; isUploading?: boolean;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [lb, setLb] = useState<number | null>(null);
  const allCount = existingPhotos.length + photos.length;
  const covered = new Set([...existingPhotos.map((p) => p.type), ...photos.map((p) => p.type)]);
  const missing = REQUIRED_PHOTO_TYPES.filter((t) => !covered.has(t));
  const gallery = [
    ...existingPhotos.map((p) => ({ src: p.image, label: getPhotoLabel(p.type), color: getPhotoColor(p.type) })),
    ...photos.map((p) => ({ src: p.preview, label: getPhotoLabel(p.type), color: getPhotoColor(p.type) })),
  ];

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const used = [...existingPhotos.map((p) => p.type), ...photos.map((p) => p.type)];
    const items: PhotoUploadItem[] = Array.from(files).filter((f) => f.type.startsWith("image/")).map((file, i) => {
      const next = PHOTO_TYPES.find((t) => !used.includes(t.value) && REQUIRED_PHOTO_TYPES.includes(t.value));
      if (next) used.push(next.value);
      return { id: `new-${Date.now()}-${i}`, file, preview: URL.createObjectURL(file), type: next?.value || "autre", caption: "" };
    });
    onChange([...photos, ...items]);
  };
  const update = (id: string, u: Partial<PhotoUploadItem>) => onChange(photos.map((p) => (p.id === id ? { ...p, ...u } : p)));
  const remove = (id: string) => { const p = photos.find((x) => x.id === id); if (p) URL.revokeObjectURL(p.preview); onChange(photos.filter((x) => x.id !== id)); };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <SectionTitle icon={Camera} label="Photos du point de vente" />
          <Pill bg={allCount >= MIN_PHOTOS ? "#DCF5EC" : P.pale} fg={allCount >= MIN_PHOTOS ? "#044D38" : P.blueD}>{allCount}/{MIN_PHOTOS} min</Pill>
        </div>
        <button type="button" className="pv-btn" onClick={() => inputRef.current?.click()} disabled={isUploading} style={{ ...btnSecondary, padding: "7px 12px", opacity: isUploading ? 0.5 : 1 }}><Plus size={12} /> Ajouter des photos</button>
        <input ref={inputRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }} />
      </div>

      {missing.length > 0 && (
        <div style={{ display: "flex", gap: 8, padding: "10px 12px", borderRadius: 10, background: "#FBF3E0", borderLeft: `3px solid ${P.orange}` }}>
          <AlertCircle size={14} style={{ color: P.orange, flexShrink: 0, marginTop: 1 }} />
          <div><p style={{ fontSize: 12, fontWeight: 700, color: "#6B4500", margin: 0 }}>Types de photos manquants</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>{missing.map((t) => <Pill key={t} bg="#fff" fg="#7A4F00">{getPhotoLabel(t)}</Pill>)}</div></div>
        </div>
      )}

      {allCount === 0 && (
        <div onClick={() => inputRef.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
          style={{ border: `2px dashed ${P.warm}`, borderRadius: 14, padding: 30, textAlign: "center", cursor: "pointer", background: P.pale }}>
          <Camera size={26} style={{ color: P.blue, margin: "0 auto 8px", display: "block" }} />
          <p style={{ fontWeight: 700, color: P.text, fontSize: 13, margin: "0 0 3px" }}>Déposez vos photos ici</p>
          <p style={{ fontSize: 11, color: P.muted, margin: 0 }}>4 minimum : façade, intérieur, axe principal, environnement</p>
        </div>
      )}

      {existingPhotos.length > 0 && (
        <div>
          <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: "0 0 8px" }}>Photos enregistrées ({existingPhotos.length})</p>
          <div className="pv-photo-grid">{existingPhotos.map((p, i) => <PhotoThumb key={p.id} photo={p} onOpen={() => setLb(i)} onDelete={onDeleteExisting ? () => onDeleteExisting(p.id) : undefined} />)}</div>
        </div>
      )}

      {photos.length > 0 && (
        <div>
          <p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: "0 0 8px" }}>Nouvelles photos à envoyer ({photos.length})</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {photos.map((photo, idx) => (
              <div key={photo.id} style={{ display: "flex", gap: 12, padding: 10, borderRadius: 12, border: `1px solid ${P.warmL}` }}>
                <img src={photo.preview} alt="" onClick={() => setLb(existingPhotos.length + idx)} style={{ width: 76, height: 76, borderRadius: 10, objectFit: "cover", cursor: "zoom-in", flexShrink: 0, border: `1px solid ${P.warmL}` }} />
                <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, alignContent: "start" }}>
                  <div><label style={{ ...lbl, marginBottom: 3 }}>Type *</label>
                    <Select value={photo.type} onChange={(e) => update(photo.id, { type: e.target.value })} style={{ ...inp, height: 34, fontSize: 12 }}>{PHOTO_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select></div>
                  <div><label style={{ ...lbl, marginBottom: 3 }}>Légende</label>
                    <input type="text" value={photo.caption} placeholder="Description…" onChange={(e) => update(photo.id, { caption: e.target.value })} style={{ ...inp, height: 34, fontSize: 12 }} /></div>
                  <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Pill bg={`${getPhotoColor(photo.type)}1F`} fg={getPhotoColor(photo.type)}>{getPhotoLabel(photo.type)}</Pill>
                    <ActionBtn danger onClick={() => remove(photo.id)} title="Retirer cette photo"><Trash2 size={13} color={P.red} /></ActionBtn>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {allCount > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 6 }}>
          {REQUIRED_PHOTO_TYPES.map((t) => {
            const ok = covered.has(t);
            return <div key={t} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 9px", borderRadius: 9, fontSize: 11, fontWeight: 700, background: ok ? "#DCF5EC" : P.surface, color: ok ? "#044D38" : P.muted }}>
              {ok ? <CheckCircle2 size={12} /> : <span style={{ width: 12, height: 12, borderRadius: "50%", border: `2px solid ${P.warm}` }} />}{getPhotoLabel(t)}</div>;
          })}
        </div>
      )}
      {lb !== null && <Lightbox images={gallery} index={lb} onClose={() => setLb(null)} onIndex={setLb} />}
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════
   FORMULAIRE DISTRIBUTEUR (création / modification)
═══════════════════════════════════════════════════════════ */
export const AvatarUpload = ({ src, onPick }: { src?: string | null; onPick: (f: File) => void }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
    <div style={{ width: 84, height: 84, borderRadius: 16, overflow: "hidden", border: `2px dashed ${P.warm}`, background: P.pale, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      {src ? <img src={src} alt="Avatar" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImageIcon size={26} style={{ color: P.gray }} />}
    </div>
    <label className="pv-btn" style={{ ...btnSecondary, cursor: "pointer" }}><Upload size={14} /> {src ? "Changer la photo" : "Ajouter une photo"}
      <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} /></label>
    <span style={{ fontSize: 11, color: P.muted }}>JPG ou PNG, 2 Mo maximum</span>
  </div>
);

export const BrandingUpload = ({ src, onPick }: { src?: string | null; onPick: (f: File) => void }) => (
  <label style={{ display: "block", border: `2px dashed ${P.warm}`, borderRadius: 12, padding: 10, background: P.pale, cursor: "pointer", textAlign: "center" }}>
    {src ? <><img src={src} alt="Branding" style={{ width: 100, height: 100, objectFit: "cover", borderRadius: 10, display: "block", margin: "0 auto 4px" }} /><span style={{ fontSize: 11, color: P.blueD, fontWeight: 700 }}>Modifier l'image</span></>
      : <div style={{ padding: 10 }}><Upload size={18} style={{ color: P.muted, margin: "0 auto 4px", display: "block" }} /><span style={{ fontSize: 12, color: P.textSub, fontWeight: 600 }}>Ajouter une image de marque</span></div>}
    <input type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
  </label>
);

/** Choix du réseau pour un distributeur : établissement propriétaire et principal de rattachement. */
export interface NetworkChoices { establishments: { id: number; name: string }[]; principals: { id: number; name: string; establishment_id: number | null }[] }

export const PointForm = ({ data, onChange, isEdit, onPickAvatar, onPickBranding, isFetchingLocation, locationError, onLocate, kind = "distributeurs", network }: {
  data: Draft; onChange: (u: Partial<Draft>) => void; isEdit: boolean; onPickAvatar: (f: File) => void; onPickBranding: (f: File) => void;
  isFetchingLocation?: boolean; locationError?: string | null; onLocate?: () => void; kind?: PointsKind; network?: NetworkChoices;
}) => {
  const natureChoices = NATURE_OPTIONS.filter((n) => (kind === "distributeurs") === (n.value !== "pdv"));
  const typeChoices = kind === "boutiques" ? pointTypes.filter((t) => ["boutique", "supermarche", "superette", "epicerie"].includes(t.value))
    : kind === "distributeurs" ? pointTypes.filter((t) => t.value !== "pushcart") : pointTypes;
  const principals = (network?.principals ?? []).filter((p) => p.id !== (data as any).id
    && (!data.establishment || !p.establishment_id || p.establishment_id === data.establishment));
  const digit = calcDigitalisation(data);
  return (
    <>
      <AvatarUpload src={data.avatar} onPick={onPickAvatar} />
      <div className="pv-form-grid">
        {/* Colonne gauche */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <SectionTitle icon={User} label="Informations de base" />
          {kind === "distributeurs" && <div>
            <label style={lbl}>Niveau dans le réseau *</label>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8 }}>
              {natureChoices.map((n) => {
                const active = data.nature === n.value; const Icon = n.icon;
                return (
                  <button key={n.value} type="button" aria-pressed={active} onClick={() => onChange({ nature: n.value })}
                    style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "10px 6px", borderRadius: 12, border: `2px solid ${active ? n.color : P.warmL}`, background: active ? n.bg : "#fff", cursor: "pointer", fontFamily: "inherit" }}>
                    <Icon size={17} color={active ? n.color : P.gray} />
                    <span style={{ fontSize: 10, fontWeight: 700, color: active ? n.color : P.muted, textAlign: "center", lineHeight: 1.2 }}>{n.label}</span>
                  </button>
                );
              })}
            </div>
          </div>}
          {kind === "distributeurs" && network && (
            <div style={{ display: "grid", gridTemplateColumns: network.establishments.length ? "1fr 1fr" : "1fr", gap: 10 }}>
              {network.establishments.length > 0 && (
                <FormSelect label="Établissement" value={String(data.establishment ?? "")}
                  onChange={(v) => onChange({ establishment: v ? Number(v) : null })}
                  options={[{ value: "", label: "Mon établissement" }, ...network.establishments.map((e) => ({ value: String(e.id), label: e.name }))]} />
              )}
              {data.nature === "distributeur_secondaire" && (
                <FormSelect label="Distributeur principal qui l'approvisionne" value={String(data.parent ?? "")}
                  onChange={(v) => onChange({ parent: v ? Number(v) : null })}
                  options={[{ value: "", label: "Choisir…" }, ...principals.map((p) => ({ value: String(p.id), label: p.name }))]} />
              )}
            </div>
          )}
          <FormInput label={kind === "pushcarts" ? "Nom affiché *" : kind === "boutiques" ? "Nom du point de vente *" : "Nom du distributeur *"} value={data.name} onChange={(v) => onChange({ name: v })} placeholder="Ex : Supermarché Central" />
          <FormInput label="Propriétaire *" value={data.owner} onChange={(v) => onChange({ owner: v })} placeholder="Ex : Jean Kouadio" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <FormInput label="Téléphone *" type="tel" value={data.phone} onChange={(v) => onChange({ phone: v })} placeholder="+225 …" />
            <FormInput label={kind === "distributeurs" ? "Email *" : "Email"} type="email" value={data.email} onChange={(v) => onChange({ email: v })} placeholder="email@exemple.com" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {kind !== "pushcarts"
              ? <FormSelect label="Type *" value={data.type || typeChoices[0].value} onChange={(v) => onChange({ type: v })} options={typeChoices} />
              : <FormSelect label="Type de pushcart *" value={data.pushcart_type || ""} onChange={(v) => onChange({ pushcart_type: v })}
                  options={[{ value: "", label: "Choisir…" }, ...pushcartTypes]} />}
            {isEdit
              ? <FormSelect label="Statut *" value={data.status || "en_attente"} onChange={(v) => onChange({ status: v })} options={statusOptions} />
              : <FormInput label="Date d'inscription *" type="date" value={data.registration_date} onChange={(v) => onChange({ registration_date: v })} />}
          </div>
          {isEdit && <FormInput label="Date d'inscription *" type="date" value={data.registration_date} onChange={(v) => onChange({ registration_date: v })} />}
          {data.type === "pushcart" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <FormInput label="Lieu de stationnement" value={data.pushcart_base} onChange={(v) => onChange({ pushcart_base: v })} placeholder="Ex : Carrefour Riviera 2" />
              <FormSelect label="État du branding" value={data.etat_branding || ""} onChange={(v) => onChange({ etat_branding: v })} options={etatBrandingOptions} />
            </div>
          )}

          {isEdit && (
            <div style={{ padding: "10px 14px", background: P.pale, borderRadius: 12, display: "flex", alignItems: "center", gap: 8 }}>
              <Gauge size={14} style={{ color: P.blue }} />
              <div><p style={{ fontSize: 11, fontWeight: 700, color: P.muted, margin: 0 }}>Potentiel commercial (calculé)</p>
                <p style={{ fontSize: 13, fontWeight: 800, color: P.text, margin: "2px 0 0" }}>{potentielLabels[data.potentiel || ""] || "—"}</p></div>
              <Pill bg="#fff" fg={P.blueD} style={{ marginLeft: "auto" }}>Auto</Pill>
            </div>
          )}

          <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
            <SectionTitle icon={Activity} label="Indicateurs terrain (0 à 100)" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
              <ScoreInput label="Visibilité" value={data.visibilite || 0} onChange={(v) => onChange({ visibilite: v })} />
              <ScoreInput label="Accessibilité" value={data.accessibilite || 0} onChange={(v) => onChange({ accessibilite: v })} />
              <ScoreInput label="Affluence" value={data.affluence || 0} onChange={(v) => onChange({ affluence: v })} />
              <div>
                <label style={{ ...lbl, marginBottom: 4 }}>Digitalisation (auto)</label>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, height: 6, borderRadius: 9, background: P.surface, overflow: "hidden" }}><div style={{ height: "100%", width: `${digit}%`, background: P.blue }} /></div>
                  <span style={{ fontSize: 12, fontWeight: 800, color: P.text, minWidth: 28, textAlign: "right" }}>{digit}</span>
                </div>
                <p style={{ fontSize: 10, color: P.muted, margin: "3px 0 0" }}>Calculée depuis les opérateurs</p>
              </div>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, cursor: "pointer" }}>
              <input type="checkbox" checked={!!data.grande_voie} onChange={(e) => onChange({ grande_voie: e.target.checked })} style={{ accentColor: P.blue, width: 15, height: 15 }} />
              <span style={{ fontSize: 12, fontWeight: 600, color: P.text }}>Point de vente sur grande voie</span>
            </label>
          </div>

          <OperatorTogglesField data={data} onChange={onChange} />

          <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
            <SectionTitle icon={Target} label="Données terrain" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
              <FormSelect label="Concurrents à 300 m" value={data.nb_concurrents || "aucun"} onChange={(v) => onChange({ nb_concurrents: v })} options={nbConcurrentsOptions} />
              <FormSelect label="Classe socio-éco du quartier" value={data.classe_quartier || "populaire"} onChange={(v) => onChange({ classe_quartier: v })} options={classeQuartierOptions} />
              <FormInput label="Ancienneté (années)" type="number" min={0} value={data.anciennete_annees ?? 0} onChange={(v) => onChange({ anciennete_annees: parseInt(v) || 0 })} />
              <FormInput label="Façade visible (m)" type="number" min={0} step="0.1" value={data.facade_metres ?? 0} onChange={(v) => onChange({ facade_metres: parseFloat(v) || 0 })} />
            </div>
          </div>
        </div>

        {/* Colonne droite */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <SectionTitle icon={MapPin} label="Localisation" />
          <GeoSelector districtNom={data.district || ""} villeNom={data.commune || ""} quartierNom={data.quartier || ""}
            onDistrictChange={(nom) => onChange({ district: nom, region: nom })} onVilleChange={(nom) => onChange({ commune: nom })} onQuartierChange={(nom) => onChange({ quartier: nom })} />
          <div>
            <label style={lbl}>Adresse complète *</label>
            <textarea value={data.address || ""} onChange={(e) => onChange({ address: e.target.value })} rows={2} placeholder="Adresse avec quartier, commune, ville…" style={{ ...inp, height: "auto", padding: "8px 12px", resize: "vertical" }} />
          </div>

          <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
            <SectionTitle icon={Award} label="Branding" />
            <label style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", background: P.pale, borderRadius: 10, cursor: "pointer", margin: "12px 0" }}>
              <input type="checkbox" checked={!!data.brander} onChange={(e) => onChange({ brander: e.target.checked, marque_brander: e.target.checked ? data.marque_brander : "", branding_image: e.target.checked ? data.branding_image : null })} style={{ accentColor: P.blue, width: 15, height: 15 }} />
              <div><span style={{ fontWeight: 700, color: P.text, fontSize: 13 }}>Distributeur brandé</span><p style={{ fontSize: 11, color: P.muted, margin: 0 }}>Représente une marque spécifique</p></div>
            </label>
            {data.brander && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <FormInput label="Marque *" value={data.marque_brander} onChange={(v) => onChange({ marque_brander: v })} placeholder="Ex : Coca-Cola, Nestlé…" />
                <BrandingUpload src={data.branding_image} onPick={onPickBranding} />
              </div>
            )}
          </div>

          <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
            <SectionTitle icon={Target} label="Coordonnées GPS" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "12px 0" }}>
              <FormInput label="Latitude" type="number" step="any" value={data.latitude as any} onChange={(v) => onChange({ latitude: v === "" ? "" : parseFloat(v) })} placeholder="5.3197" />
              <FormInput label="Longitude" type="number" step="any" value={data.longitude as any} onChange={(v) => onChange({ longitude: v === "" ? "" : parseFloat(v) })} placeholder="-4.0267" />
            </div>
            {onLocate && (
              <button type="button" className="pv-btn" onClick={onLocate} disabled={isFetchingLocation} style={{ ...btnSecondary, width: "100%", justifyContent: "center", opacity: isFetchingLocation ? 0.6 : 1 }}>
                {isFetchingLocation ? <><Loader2 size={13} className="pv-spin" /> Localisation…</> : <><Navigation size={13} /> Utiliser ma position actuelle</>}
              </button>
            )}
            {locationError && <p style={{ fontSize: 11, color: P.red, margin: "6px 0 0", display: "flex", alignItems: "center", gap: 4, fontWeight: 600 }}><AlertCircle size={11} /> {locationError}</p>}
          </div>

          <div style={{ border: `1px solid ${P.warmL}`, borderRadius: 14, padding: 14 }}>
            <SectionTitle icon={Users} label="Collecte terrain" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
              <FormInput label="Nom de l'agent" value={data.agent_name} onChange={(v) => onChange({ agent_name: v })} placeholder="Nom de l'agent" />
              <FormInput label="Date de collecte" type="date" value={data.date_collecte} onChange={(v) => onChange({ date_collecte: v })} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
