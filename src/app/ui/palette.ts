// Palette unique du dashboard (aucun module ne définit ses propres couleurs).
export const C = {
  blue: "var(--lf-blue,#1A8FD1)", blueD: "var(--lf-blue-d,#0D6FAB)", blueL: "var(--lf-blue-l,#4FB3E8)", navy: "var(--lf-banner,#0D4E7A)",
  pale: "var(--lf-pale,#EDF5FA)", surface: "var(--lf-surface,#F0F5F9)", line: "var(--lf-line,#C0D4E6)", lineL: "var(--lf-line-l,#D4E4F0)",
  text: "#0A1E2E", sub: "#2A4A62", muted: "#5A7A92",
  green: "#0A9E7A", greenBg: "#DCF5EC", greenTx: "#044D38",
  amber: "#D08A00", amberBg: "#FBEFD6", amberTx: "#7A4F00",
  red: "#B03318", redBg: "#FCE4DC", redTx: "#7A2410",
  grey: "#6A8AA2", greyBg: "#EAF0F5", greyTx: "#3A5A72",
  violet: "#2E4DB0", violetBg: "#D4DCFA",
};
/**
 * Mêmes couleurs sous les anciens noms (navy, warm, orange, purple…) encore utilisés dans certains écrans.
 * Une seule source : tout est dérivé de C, aucune couleur propre à un module.
 */
export const P = {
  navy: C.text, blue: C.blue, blueL: C.blueL, blueD: C.blueD, banner: C.navy,
  pale: C.pale, surface: C.surface, warm: C.line, warmL: C.lineL,
  text: C.text, textSub: C.sub, muted: C.muted, mutedD: C.sub,
  green: C.green, orange: C.amber, red: C.red, purple: C.violet, indigo: C.violet,
  teal: "#0E8C8C", pink: "#B8417A", cyan: C.blueL, gray: C.grey,
};
export type Tone = "green" | "amber" | "red" | "grey" | "blue" | "violet";
export const TONES: Record<Tone, { bg: string; tx: string; dot: string }> = {
  green: { bg: C.greenBg, tx: C.greenTx, dot: C.green },
  amber: { bg: C.amberBg, tx: C.amberTx, dot: C.amber },
  red: { bg: C.redBg, tx: C.redTx, dot: C.red },
  grey: { bg: C.greyBg, tx: C.greyTx, dot: C.grey },
  blue: { bg: "var(--lf-tint,#D6EAF6)", tx: "var(--lf-ink,#083F6A)", dot: C.blue },
  violet: { bg: C.violetBg, tx: C.violet, dot: C.violet },
};
