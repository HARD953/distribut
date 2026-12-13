// Formatage commun (montants en FCFA, dates en français). Fichier sans React : testable avec node --test.
export const fmt = (n: number | string | null | undefined) => Number(n ?? 0).toLocaleString("fr-FR");
export const fmtCFA = (n: number | string | null | undefined) => `${fmt(Math.round(Number(n ?? 0)))} FCFA`;
export const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n} %`);
export const daysAgo = (d?: string | null) => {
  if (!d) return "jamais";
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  return days <= 0 ? "aujourd'hui" : `il y a ${days} j`;
};
