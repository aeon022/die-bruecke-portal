import type { APIRoute } from 'astro';
import { createItem } from '@directus/sdk';
import { directusForms } from '../../lib/directus';
import { terminListe } from '../../lib/freizeichen';
import { spamGrund, spamAntwort } from '../../lib/spamschutz';

// FreiZeichen-Anmeldung → Directus `inbox` (Flow „Kontaktformular → E-Mail“ schickt sie an office@).
const ok = (message: string, status = 200) => new Response(JSON.stringify({ message }), { status });

export const POST: APIRoute = async ({ request }) => {
  try {
    const d = await request.json();
    const spam = await spamGrund(d);
    if (spam) return spamAntwort(spam, request, 'Danke! Deine Anmeldung ist bei uns angekommen.');

    const name = String(d.name || '').trim();
    const email = String(d.email || '').trim();
    const telefon = String(d.telefon || '').trim();
    const begleitung = String(d.begleitung || '').trim();
    const nachricht = String(d.nachricht || '').trim();
    const gueltig = new Map(terminListe().map((t) => [t.id, t.label]));
    const termine: string[] = (Array.isArray(d.termine) ? d.termine : [d.termine]).filter((t: unknown) => gueltig.has(String(t)));

    if (!name || !email || termine.length === 0 || d.einverstanden !== true) {
      return ok('Bitte gib Name, E-Mail und mindestens einen Termin an und bestätige die Einwilligung.', 400);
    }
    if (name.length > 200 || email.length > 200 || telefon.length > 50 || begleitung.length > 300 || nachricht.length > 2000
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || termine.length > 60) {
      return ok('Bitte prüfe deine Angaben (gültige E-Mail, Nachricht höchstens 2000 Zeichen).', 400);
    }

    const liste = termine.map((t) => `- ${gueltig.get(t)}`).join('\n');
    await directusForms.request(createItem('inbox', {
      name,
      email,
      subject: `Anmeldung FreiZeichen (${termine.length} ${termine.length === 1 ? 'Termin' : 'Termine'})`,
      message: `Anmeldung über diebruecke.social/freizeichen\n\nTermine:\n${liste}\n\nTelefon: ${telefon || '–'}\nBegleitung/Betreuung: ${begleitung || '–'}\n\nNachricht:\n${nachricht || '–'}`,
      status: 'new',
      date_created: new Date().toISOString(),
    }));
    return ok('Danke! Deine Anmeldung ist bei uns angekommen. Wir melden uns schriftlich bei dir.');
  } catch (error: any) {
    console.error('FreiZeichen-Anmeldung Fehler:', error?.errors || error);
    return ok('Hoppla, da lief etwas schief. Bitte schreib uns an office@diebruecke.cc.', 500);
  }
};
