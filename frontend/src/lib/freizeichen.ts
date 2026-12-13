// Termine des aktuellen FreiZeichen-Hefts (aus src/data/freizeichen/programm.json, erzeugt aus dem Excel-Programm).
import programm from '../data/freizeichen/programm.json';

const JAHR = 2027;
const MON: Record<string, number> = { Februar: 2, März: 3, April: 4, Mai: 5, Juni: 6 };

export type Termin = { id: string; label: string; monat: string; datum: Date; offen: boolean };

/** Anmeldbare Termine: ohne Schließtage, nur kommende (ab heute). */
export function terminListe(heute = new Date()): Termin[] {
  const start = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  return (programm as any[])
    .filter((x) => x.kind !== 'zu')
    .map((x) => {
      const datum = new Date(JAHR, MON[x.mon] - 1, Number(x.day));
      const wd = x.wd === 'FR – SO' ? 'Fr–So' : x.wd.charAt(0) + x.wd.slice(1, 2).toLowerCase();
      const label = `${wd} ${x.day}.${String(MON[x.mon]).padStart(2, '0')}.: ${x.title}${x.kind === 'blau' ? ' (Anfrage offen)' : ''}`;
      return { id: `${JAHR}-${String(MON[x.mon]).padStart(2, '0')}-${x.day}-${x.kind}`, label, monat: x.mon, datum, offen: x.kind === 'blau' };
    })
    .filter((t) => t.datum >= start);
}
