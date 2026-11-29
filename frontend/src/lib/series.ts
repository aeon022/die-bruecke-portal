// Serien (Directus event_series): Farbe als Akzent, Schrift je nach Helligkeit hell oder dunkel.

/** Schrift weiß oder dunkel – je nachdem, was nach WCAG den höheren Kontrast hat (29.11.2026, vorher YIQ-Schätzung). */
function luminance(hex: string): number {
  const n = parseInt(hex, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function seriesTextColor(hex?: string | null): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return '#ffffff';
  const l = luminance(m[1]);
  const vsWhite = 1.05 / (l + 0.05), vsDark = (l + 0.05) / (luminance('0f172a') + 0.05);
  return vsDark > vsWhite ? '#0f172a' : '#ffffff';
}

/** Inline-Style für Etiketten/Flächen in Serienfarbe; ohne Farbe = Brücke-Dunkelblau. */
export function seriesStyle(series: any): string {
  const bg = series?.color || '#0f172a';
  return `background-color:${bg};color:${seriesTextColor(bg)}`;
}
