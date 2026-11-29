// Eintritts-Hinweis für Events ohne Ticketverkauf (is_free_entry).
// „Freiwillige Spende“, wenn der Beschreibungstext eine Spende nennt, sonst „Freier Eintritt“ (Nutzer 29.11.2026).
export type EntryInfo = { label: string; sub: string; icon: string } | null;

export function entryInfo(event: any): EntryInfo {
  if (!event?.is_free_entry) return null;
  const text = `${event.description || ''} ${event.title || ''}`.toLowerCase();
  if (/spende/.test(text)) {
    return { label: 'Freiwillige Spende', sub: 'Keine Tickets nötig – wir freuen uns über deine Spende vor Ort.', icon: 'fa-hand-holding-heart' };
  }
  return { label: 'Freier Eintritt', sub: 'Keine Tickets nötig – einfach vorbeikommen.', icon: 'fa-door-open' };
}
