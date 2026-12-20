import type { APIRoute } from 'astro';
import { spamGrund, spamAntwort } from '../../lib/spamschutz';

const env = (k: string) => process.env[k] ?? (import.meta.env as Record<string, string>)[k];
const json = (message: string, status = 200) =>
  new Response(JSON.stringify({ message }), { status });

export const POST: APIRoute = async ({ request }) => {
  try {
    const data = await request.json();

    // Honeypot - siehe api/contact.ts
    const spam = await spamGrund(data);
    if (spam) return spamAntwort(spam, request, 'Fast geschafft – bitte bestätige deine E-Mail-Adresse.');

    const email = String(data.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !data.consent) {
      return json('Bitte gib eine gültige E-Mail-Adresse an und stimme der Datenschutzerklärung zu.', 400);
    }

    // Gewinnspiel: zusätzlich in die eigene Liste (nur wenn BREVO_GEWINNSPIEL_LIST_ID gesetzt)
    const lists = [Number(env('BREVO_LIST_ID'))];
    const giveawayList = Number(env('BREVO_GEWINNSPIEL_LIST_ID'));
    if (data.source === 'gewinnspiel' && giveawayList) lists.push(giveawayList);

    // Double-Opt-In: Brevo schickt die Bestätigungsmail, der Kontakt landet erst nach Klick in der Liste
    const res = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
      method: 'POST',
      headers: { 'api-key': env('BREVO_API_KEY'), 'content-type': 'application/json' },
      body: JSON.stringify({
        email,
        includeListIds: lists,
        templateId: Number(env('BREVO_DOI_TEMPLATE_ID')),
        redirectionUrl: env('BREVO_DOI_REDIRECT_URL') || 'https://diebruecke.social/newsletter-bestaetigt',
      }),
    });

    // 204 = Mail raus; "already exist" ist für den Nutzer ebenfalls ok (kein Leak, ob Adresse bekannt)
    if (!res.ok) {
      const err = await res.text();
      if (!/already exist/i.test(err)) {
        console.error('Brevo Fehler', res.status, err);
        return json('Anmeldung gerade nicht möglich. Bitte versuche es später erneut.', 502);
      }
    }
    return json('Fast geschafft – bitte bestätige deine E-Mail-Adresse. Falls du schon angemeldet bist, musst du nichts weiter tun.');
  } catch (e) {
    console.error('Newsletter-API', e);
    return json('Anmeldung gerade nicht möglich. Bitte versuche es später erneut.', 500);
  }
};
