import type { APIRoute } from 'astro';
import { neueAufgabe } from '../../lib/spamschutz';

export const prerender = false;

export const GET: APIRoute = async () => {
  const c = await neueAufgabe();
  return new Response(JSON.stringify(c), {
    status: c ? 200 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
