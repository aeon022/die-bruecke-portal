// Spamschutz für alle Formulare: Honeypot + Mindest-Ausfüllzeit + ALTCHA (Rechenaufgabe im Browser, ohne Cookies/Fremddienst).
import { createChallenge, verifySolution } from 'altcha-lib';

const KEY = process.env.ALTCHA_HMAC_KEY || (import.meta.env as Record<string, string>).ALTCHA_HMAC_KEY || '';
const MIN_MS = 3000;

export async function neueAufgabe() {
  if (!KEY) return null;
  return createChallenge({ hmacKey: KEY, maxNumber: 100000, expires: new Date(Date.now() + 2 * 60 * 60 * 1000) });
}

/** Grund als Text, wenn die Einsendung Spam ist, sonst null. */
export async function spamGrund(data: Record<string, unknown>): Promise<string | null> {
  if (data.website_check && String(data.website_check).length > 0) return 'honeypot';
  const t = Number(data.t);
  if (!t || Date.now() - t < MIN_MS) return 'zu schnell';
  // Ohne Schlüssel am Server nicht blockieren, damit echte Anfragen nie verloren gehen.
  if (!KEY) { console.warn('ALTCHA_HMAC_KEY fehlt – ALTCHA-Prüfung übersprungen'); return null; }
  try {
    if (!data.altcha || !(await verifySolution(String(data.altcha), KEY, true))) return 'altcha';
  } catch { return 'altcha'; }
  return null;
}

/** Antwort auf erkannten Spam. Honeypot/zu schnell: 200 OK, damit Bots glauben, es hat geklappt.
 *  ALTCHA fehlt/falsch: sichtbarer Fehler, falls doch ein Mensch betroffen ist (z. B. Netzwerkfehler). */
export function spamAntwort(grund: string, request: Request, message = 'Nachricht erfolgreich gesendet!') {
  console.warn(`Spam blockiert (${grund}). IP: ${request.headers.get('x-forwarded-for') || 'unbekannt'}`);
  if (grund === 'altcha') {
    return new Response(JSON.stringify({ message: 'Die Sicherheitsprüfung hat nicht geklappt. Bitte lade die Seite neu und sende noch einmal.' }), { status: 400 });
  }
  return new Response(JSON.stringify({ message, ok: true }), { status: 200 });
}
