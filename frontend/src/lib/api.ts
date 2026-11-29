// src/lib/api.ts
import { directus } from './directus';
import { readItems, readSingleton } from '@directus/sdk';

// --- HELPER ---

function getSafeLabel(obj: any) {
  if (!obj) return 'Unbenannt';
  return obj.name || obj.title || obj.label || obj.bezeichnung || obj.titel || 'Kategorie';
}

// Kurzer Zwischenspeicher (60 s) für Directus-Abfragen: Seiten laden schneller, Änderungen sind nach spätestens 1 Min. sichtbar.
// Leere Ergebnisse (z. B. nach Netzwerkfehler) werden nicht gespeichert. Im Dev-Modus aus.
const CACHE_MS = import.meta.env.PROD ? 60_000 : 0;
const cache = new Map<string, { t: number; p: Promise<any> }>();
function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_MS) return hit.p;
  const p = fn().then((v) => {
    if (v == null || (Array.isArray(v) && v.length === 0)) cache.delete(key);
    return v;
  }, (e) => { cache.delete(key); throw e; });
  cache.set(key, { t: Date.now(), p });
  return p;
}

// is_highlight ist in Directus ein Checkbox-Feld (JSON-Liste, z. B. ["highlight"]); abgehakt kann [] gespeichert sein.
export function isHighlightValue(v: any): boolean {
  if (Array.isArray(v)) return v.length > 0;
  return v === true || v === 'highlight' || v === 'true';
}

const statusFilter = import.meta.env.PROD
  ? { status: { _eq: 'published' } }
  : {};

// --- EVENTS ---

const SERIES_FIELDS = ['series.id', 'series.name', 'series.slug', 'series.color', 'series.sort', 'series.description'];

// Nur Termine ab heute bzw. Serien, die noch laufen (vergangene Events nicht laden)
function upcomingFilter() {
  const today = new Date().toISOString().slice(0, 10);
  return { _or: [{ start_date: { _gte: today } }, { recurrence_end: { _gte: today } }] };
}

async function loadEvents({ includePast = false } = {}) {
  let attempts = 0;
  // RETRY-LOGIK: 3 Versuche, falls das Netzwerk hängt
  while (attempts < 3) {
    try {
      const events = await directus.request(
        readItems('events', {
          fields: [
            '*', 
            'categories.event_categories_id.id',
            'categories.event_categories_id.name',
            'categories.event_categories_id.color',
            'event_categories.event_categories_id.id',
            'event_categories.event_categories_id.name',
            'event_categories.event_categories_id.color',
            ...SERIES_FIELDS,
          ],
          filter: includePast ? statusFilter : { _and: [statusFilter, upcomingFilter()] },
          sort: ['start_date'],
          limit: -1,
        })
      );

      if (!events) return [];

      return events.map((e: any) => ({
        ...e,
        is_highlight: isHighlightValue(e?.is_highlight),
        categories: e.categories || e.event_categories || [],
        event_categories: e.event_categories || e.categories || []
      }));

    } catch (error) {
      attempts++;
      if (attempts >= 3) {
        console.error('API Error (getEvents) - Final failure:', error);
        return [];
      }
      // Kurze Pause (500ms) vor dem nächsten Versuch
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  return [];
}

// --- SERIEN ---

async function loadSeries() {
  try {
    return (await directus.request(readItems('event_series', { sort: ['sort'], limit: -1 }))) ?? [];
  } catch (error) {
    console.error('API Error (getSeries):', error);
    return [];
  }
}

/** Serie mit allen veröffentlichten Events (auch vergangene, für den Rückblick). */
async function loadSeriesBySlug(slug: string) {
  try {
    const [series] = await directus.request(readItems('event_series', { filter: { slug: { _eq: slug } }, limit: 1 }));
    if (!series) return null;
    const events = await directus.request(readItems('events', {
      fields: ['id', 'title', 'slug', 'start_date', 'end_date', 'image', 'recurrence', 'recurrence_end', 'monthly_type', 'tickets_left', ...SERIES_FIELDS],
      filter: { _and: [statusFilter, { series: { slug: { _eq: slug } } }] },
      sort: ['start_date'],
      limit: -1,
    }));
    return { ...series, events: events ?? [] };
  } catch (error) {
    console.error('API Error (getSeriesBySlug):', error);
    return null;
  }
}

async function loadEventCategories() {
  try {
    const cats = await directus.request(readItems('event_categories', { limit: -1 }));
    return (cats ?? []).map((c: any) => ({
      ...c,
      name: getSafeLabel(c),
    }));
  } catch (error) {
    return [];
  }
}

async function loadEventBySlug(slug: string) {
  try {
    const events = await directus.request(
      readItems('events', {
        filter: { ...statusFilter, slug: { _eq: slug } },
        fields: [
          '*',
          'categories.event_categories_id.id',
          'categories.event_categories_id.name',
          'categories.event_categories_id.color',
          'event_categories.event_categories_id.id',
          'event_categories.event_categories_id.name',
          'event_categories.event_categories_id.color', // Color auch hier wichtig
          ...SERIES_FIELDS,
        ],
        limit: 1
      })
    );
    const event = events[0];
    if (!event) return null;
    return {
      ...event,
      categories: event.categories || event.event_categories || [],
      event_categories: event.event_categories || event.categories || []
    };
  } catch (e) {
    console.error('API Error (getEventBySlug):', e);
    return null;
  }
}

// --- SERVICES & PRODUCTS & SETTINGS ---

export async function getServices() {
  try {
    return await directus.request(readItems('services', { filter: statusFilter }));
  } catch (error) {
    return [];
  }
}

export async function getProducts() {
  try {
    return await directus.request(readItems('shop_products', { filter: statusFilter }));
  } catch (error) {
    return [];
  }
}

async function loadGlobalSettings() {
  try {
    return await directus.request(readSingleton('global_settings'));
  } catch (error) {
    console.warn('Global Settings konnten nicht geladen werden.');
    return { project_name: 'Die Brücke' };
  }
}

// --- ARCHIV ---

// 1. Übersicht (Mit Retry-Schutz)
export async function getArchiv() {
  let attempts = 0;
  while (attempts < 3) {
      try {
        return await directus.request(
          readItems('archiv', {
            fields: [
              'id', 'slug', 'title', 'teaser',
              'year', 'image', 'aspect', 
              'category',
              'pdf_file', 'gallery' // für die Filter „Jahresberichte“ und „Galerien“ auf /archiv
            ],
            filter: statusFilter,
            sort: ['-year'],
            limit: -1,
          })
        );
      } catch (error) {
        attempts++;
        if (attempts >= 3) {
            console.error(`API Error (getArchiv) - Final failure:`, error);
            return [];
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
  }
  return [];
}

// 2. Detail (Mit 500er Fix & Retry-Schutz)
export async function getArchivBySlug(slug: string) {
  try {
    const items = await directus.request(
      readItems('archiv', {
        filter: { 
            ...statusFilter, 
            slug: { _eq: slug } 
        },
        fields: [
            'id', 'slug', 'title', 'teaser', 'description', 'info_text',
            'year', 'image', 'aspect', 'category',
            'video_url', 
            'pdf_file',
            'gallery.directus_files_id.id',
            'gallery.directus_files_id.filename_disk',
            'gallery.directus_files_id.width',
            'gallery.directus_files_id.height',
            'gallery.directus_files_id.title'
        ],
        limit: 1
      })
    );
    return items[0] || null;
  } catch (error) {
    console.error('API Error (getArchivBySlug):', error);
    return null;
  }
}

// --- BLOG ---

// Auch hier Retry-Schutz eingebaut (Prophylaxe)
export async function getBlogPosts() {
  let attempts = 0;
  while (attempts < 3) {
    try {
      return await directus.request(
        readItems('blog', {
          fields: [
            'id', 'slug', 'title', 'author', 'main_image', 'excerpt', 
            'tags', 'date_created', 'category'
          ],
          filter: statusFilter,
          sort: ['-date_created'],
          limit: -1,
        })
      );
    } catch (error) {
        attempts++;
        if (attempts >= 3) {
            console.error('API Error (getBlogPosts) - Final failure:', error);
            return [];
        }
        await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  return [];
}

export async function getBlogPostBySlug(slug: string) {
  try {
    const posts = await directus.request(
      readItems('blog', {
        filter: { ...statusFilter, slug: { _eq: slug } },
        fields: ['*', 'gallery.directus_files_id.*'],
        limit: 1
      })
    );
    return posts[0] || null;
  } catch (error) {
    return null;
  }
}

// --- SIDEBAR ---

export async function getSidebarEvent(options?: {
  mode?: 'highlight' | 'latest';
  limit?: number;
  random?: boolean;
}) {
  try {
    const mode = options?.mode ?? 'latest';
    const limit = options?.limit ?? 10;
    const random = options?.random ?? true;
    const today = new Date().toISOString().split('T')[0];

    const filter: any = {
      ...statusFilter,
      start_date: { _gte: today }
    };

    const response = await directus.request(
      readItems('events', {
        fields: ['title', 'slug', 'description', 'image', 'is_highlight', 'start_date', 'video_url'],
        filter: filter,
        sort: ['start_date'],
        limit: 20 
      })
    );

    let pool = response || [];

    if (mode === 'highlight') {
       pool = pool.filter((e: any) => 
         isHighlightValue(e.is_highlight)
       );
    }

    if (pool.length === 0 && mode === 'highlight') {
        pool = response || [];
    }

    const shortlist = pool.slice(0, limit);
    if (!shortlist.length) return null;

    return random
      ? shortlist[Math.floor(Math.random() * shortlist.length)]
      : shortlist[0];

  } catch (e) {
    return null;
  }
}

export async function getSidebarService(type: string) {
  try {
    const response = await directus.request(
      readItems('services', {
        fields: ['title', 'teaser', 'slug', 'button_text', 'type'],
        filter: { ...statusFilter, type: { _eq: type } },
        limit: 1,
      })
    );
    return response[0] || null;
  } catch (e) {
    return null;
  }
}

// --- Öffentliche Funktionen (mit Zwischenspeicher) ---
export const getEvents = ({ includePast = false } = {}) => cached(`events:${includePast}`, () => loadEvents({ includePast }));
export const getEventCategories = () => cached('categories', loadEventCategories);
export const getSeries = () => cached('series', loadSeries);
export const getSeriesBySlug = (slug: string) => cached(`series:${slug}`, () => loadSeriesBySlug(slug));
export const getEventBySlug = (slug: string) => cached(`event:${slug}`, () => loadEventBySlug(slug));
export const getGlobalSettings = () => cached('settings', loadGlobalSettings);
