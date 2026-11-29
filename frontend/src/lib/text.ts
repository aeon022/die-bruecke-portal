// HTML in reinen Text: Tags entfernen, HTML-Entities (z. B. &auml; &ndash; &#8222;) dekodieren, Leerraum glätten.
// Directus-Texte enthalten teils Entities – ohne Dekodieren landeten sie als „pr&auml;sentiert“ in Meta-Beschreibungen.
const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
  eacute: 'é', egrave: 'è', aacute: 'á', agrave: 'à', oacute: 'ó', uacute: 'ú', iacute: 'í', ccedil: 'ç', atilde: 'ã', otilde: 'õ', ntilde: 'ñ',
  ndash: '–', mdash: '—', hellip: '…', middot: '·', bull: '•', euro: '€', copy: '©', reg: '®', deg: '°', times: '×',
  bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', sbquo: '‚', laquo: '«', raquo: '»',
};
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m; }
    return NAMED[e] ?? m;
  });
}
export function plainText(html?: string | null): string {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
