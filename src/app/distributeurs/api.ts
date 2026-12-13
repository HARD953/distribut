// Appels serveur du module Distributeurs (liste filtrée, triée et paginée côté serveur ; carte et export à part).
import { apiService } from "../ApiService";
import { apiGetRaw } from "../ui/kit";
import { failMsg, filterParams, getPhotoLabel, queryFor, type Filters, type Overview, type Page, type PhotoUploadItem,
  type PointOfSale } from "./logic";

export const fetchOverview = (district: string, kind?: string) =>
  apiGetRaw<Overview>("/points-of-vente/overview/", { ...(district !== "all" ? { district } : {}), ...(kind ? { kind } : {}) });

export const fetchPage = (f: Filters, page: number, perPage: number) =>
  apiGetRaw<Page<PointOfSale>>("/points-of-vente/", queryFor(f, page, perPage));

/** Points géolocalisés correspondant aux filtres (vue carte). */
export const fetchMap = (f: Filters) =>
  apiGetRaw<{ count: number; geolocated: number; results: PointOfSale[] }>("/points-of-vente/map/", filterParams(f));

/** Toutes les lignes filtrées (export CSV), par pages de 200, 10 000 lignes au plus. */
export async function fetchAll(f: Filters): Promise<PointOfSale[]> {
  const out: PointOfSale[] = [];
  for (let page = 1; page <= 50; page++) {
    const data = await fetchPage(f, page, 200);
    out.push(...data.results);
    if (out.length >= data.count || data.results.length === 0) break;
  }
  return out;
}

async function ok(res: Response, fallback: string) {
  if (!res.ok) throw new Error(await failMsg(res, fallback));
  return res;
}

export const fetchDetail = async (id: number) =>
  (await (await ok(await apiService.getPointVenteDetail(id), "Erreur de chargement du détail")).json()) as PointOfSale;
export const createPoint = async (fd: FormData) =>
  (await (await ok(await apiService.createPointVenteFormData(fd), "Erreur lors de la création")).json()) as PointOfSale;
export const updatePoint = async (id: number, fd: FormData) =>
  (await (await ok(await apiService.patchPointVente(id, fd), "Erreur lors de la mise à jour")).json()) as PointOfSale;
export const deletePoint = async (id: number) => { await ok(await apiService.deletePointVenteById(id), "Erreur lors de la suppression"); };
export const deletePhoto = async (posId: number, photoId: number) => {
  await ok(await apiService.deletePhotoFromPointVente(posId, photoId), "Erreur de suppression de la photo");
};

/** Envoie les photos par type (un envoi par type, légende du premier élément renseigné). */
export async function uploadPhotos(posId: number, photos: PhotoUploadItem[]) {
  const byType: Record<string, PhotoUploadItem[]> = {};
  photos.forEach((p) => { (byType[p.type] ||= []).push(p); });
  for (const [type, items] of Object.entries(byType)) {
    const fd = new FormData();
    items.forEach((i) => fd.append("images", i.file));
    fd.append("type", type);
    const caption = items.find((i) => i.caption)?.caption;
    if (caption) fd.append("caption", caption);
    await ok(await apiService.addPhotosToPointVente(posId, fd), `Erreur d'envoi des photos (${getPhotoLabel(type)})`);
  }
}
