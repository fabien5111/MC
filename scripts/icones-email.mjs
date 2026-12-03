// Génère les icônes rondes des réseaux sociaux pour les e-mails (public/email/*.png).
// Gmail et Outlook n'affichent pas le SVG : on sert des PNG. 64 px, affichés à 32 px.
// Glyphes de `lib/social-icons.ts` (simple-icons, CC0), blancs sur disque bordeaux.
// Relancer seulement si un glyphe ou la couleur change : `node scripts/icones-email.mjs`.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const source = readFileSync(new URL('../lib/social-icons.ts', import.meta.url), 'utf8');
const TAILLE = 64;
const MARQUE = '#300a12';

for (const reseau of ['instagram', 'tiktok', 'youtube', 'pinterest', 'facebook']) {
  const m = source.match(new RegExp(`${reseau}:\\s*'([^']+)'`));
  if (!m) throw new Error(`glyphe introuvable : ${reseau}`);
  // Glyphe 24×24 réduit à 16 px de large au centre d'un disque de 32 (échelle 2 : 64 px).
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TAILLE}" height="${TAILLE}" viewBox="0 0 32 32">` +
    `<circle cx="16" cy="16" r="16" fill="${MARQUE}"/>` +
    `<g transform="translate(8 8) scale(0.6667)"><path fill="#ffffff" d="${m[1]}"/></g></svg>`;
  const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(new URL(`../public/email/${reseau}.png`, import.meta.url), png);
  console.log(reseau, png.length, 'octets');
}
