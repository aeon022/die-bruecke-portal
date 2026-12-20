// Büro-Schließzeit (Weihnachten 2026/27): Kontaktseite + Startseiten-Pop-up. Nach `bis` verschwinden beide Hinweise von selbst.
export const SCHLIESSZEIT = {
  von: '2026-12-21',
  bis: '2027-01-12', // letzter Tag mit Hinweis (Di 12.1. ist ohnehin kein Bürotag)
  text: 'Von 21. Dezember 2026 bis 11. Jänner 2027 ist unser Büro geschlossen, ab Mittwoch, 13. Jänner, sind wir wieder da. Anfragen bitte an office@diebruecke.cc.',
  blog: '/blog/frohe-weihnachten-guten-rutsch-2026',
};
export const schliesszeitAktiv = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' }) <= SCHLIESSZEIT.bis;
