/**
 * Documents imprimables (facture, avoir, bon de livraison, bon de commande) : ouverts dans une fenêtre à part,
 * mis en page A4, puis la boîte d'impression du navigateur s'ouvre (imprimer ou « Enregistrer en PDF »).
 */
export const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));

export const money = (n: number | string) =>
  `${Number(n || 0).toLocaleString("fr-FR", { maximumFractionDigits: 0 }).replace(/ | /g, " ")} FCFA`;

export const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");

const STYLE = `
  *{box-sizing:border-box} body{font-family:Inter,Arial,sans-serif;color:#0f2433;margin:0;padding:28px;font-size:12px}
  h1{font-size:22px;margin:0 0 4px;letter-spacing:.5px} .muted{color:#6b7c8a} .row{display:flex;justify-content:space-between;gap:24px}
  .box{border:1px solid #d9e2ea;border-radius:8px;padding:10px 12px;flex:1} .box h3{margin:0 0 6px;font-size:10px;text-transform:uppercase;color:#6b7c8a;letter-spacing:.6px}
  table{width:100%;border-collapse:collapse;margin-top:18px} th{background:#f2f6f9;text-align:left;font-size:10px;text-transform:uppercase;color:#6b7c8a;padding:7px 8px}
  td{padding:7px 8px;border-bottom:1px solid #edf1f4;vertical-align:top} .r{text-align:right} .totals{margin-left:auto;width:280px;margin-top:12px}
  .totals td{border:none;padding:4px 8px} .grand td{font-weight:800;font-size:14px;border-top:2px solid #0f2433}
  .foot{margin-top:28px;font-size:10px;color:#6b7c8a;white-space:pre-line} .sign{height:70px;border:1px dashed #c4d0da;border-radius:8px;margin-top:6px}
  img.photo{max-width:120px;max-height:80px;border-radius:6px}
  @page{size:A4;margin:12mm} @media print{body{padding:0}}
`;

export function printHtml(title: string, body: string) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) { alert("Autorisez les fenêtres pop-up pour imprimer ce document."); return; }
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

export interface Party { name?: string; trade_name?: string; merchant_id?: string; address?: string; phone?: string; email?: string; ncc?: string; rccm?: string; tax_regime?: string }

export const partyHtml = (label: string, p: Party) => `
  <div class="box"><h3>${esc(label)}</h3><b>${esc(p.name)}</b>${p.trade_name && p.trade_name !== p.name ? `<br>${esc(p.trade_name)}` : ""}
  ${p.address ? `<br>${esc(p.address)}` : ""}${p.phone ? `<br>Tél. ${esc(p.phone)}` : ""}${p.email ? `<br>${esc(p.email)}` : ""}
  ${p.ncc ? `<br>NCC : ${esc(p.ncc)}` : ""}${p.rccm ? `<br>RCCM : ${esc(p.rccm)}` : ""}${p.tax_regime ? `<br>Régime : ${esc(p.tax_regime)}` : ""}
  ${p.merchant_id ? `<br><span class="muted">Identifiant LanfiaLink : ${esc(p.merchant_id)}</span>` : ""}</div>`;
