// Asks NASA's copy of the Bright Star Catalogue for every star the bare eye can see, and packs them with the figures people draw between them. Run: node scripts/stars.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ask = async q => { const u = new URL('https://heasarc.gsfc.nasa.gov/xamin/vo/tap/sync'); for (const [k, v] of Object.entries({ REQUEST: 'doQuery', LANG: 'ADQL', MAXREC: 9999, QUERY: q })) u.searchParams.set(k, v); return (await fetch(u)).text(); };
/** The answer comes as packed numbers inside a page of XML. */
const rows = x => {
  const types = [...x.matchAll(/<FIELD[^>]*datatype="(\w+)"/g)].map(m => m[1]), b = Buffer.from(x.match(/<STREAM[^>]*>([\s\S]*?)<\/STREAM>/)[1].replace(/\s/g, ''), 'base64'), out = []; let p = 0;
  while (p < b.length) out.push(types.map(t => { if (t === 'char') { const n = b.readInt32BE(p); p += 4 + n; return b.toString('latin1', p - n, p).trim(); } if (t === 'double') { p += 8; return b.readDoubleBE(p - 8); } p += 4; return t === 'float' ? b.readFloatBE(p - 4) : b.readInt32BE(p - 4); })); return out;
};
const saved = process.argv[2], page = saved && existsSync(saved) ? readFileSync(saved, 'utf8') : await ask('SELECT name, alt_name, ra, dec, vmag, bv_color FROM bsc5p WHERE vmag <= 6.0');
const stars = rows(page).map(([hr, name, ra, dec, mag, bv]) => ({ hr, name, ra, dec, mag, bv: Number.isFinite(bv) ? bv : 0.4 })).sort((a, b) => a.mag - b.mag || a.ra - b.ra);

/** Lines as most star charts draw them: each word is a chain of stars by their Greek letters (or numbers). A star of a neighbour is written with its own constellation. */
const FIGURES = `Orion|Ori|Alp Zet Kap Bet Eta Del Gam Lam Alp|Del Eps Zet
The Great Bear|UMa|Eta Zet Eps Del Gam Bet Alp Del
The Little Bear|UMi|Alp Del Eps Zet Bet Gam Eta Zet
Cassiopeia|Cas|Bet Alp Gam Del Eps
The Bull|Tau|Zet Alp The Gam Del Eps Bet|Gam Lam
The Twins|Gem|Alp Tau Eps Mu Eta|Alp Bet|Bet Ups Del Zet Gam
The Great Dog|CMa|Bet Alp Omi2 Del Eta|Del Eps
The Little Dog|CMi|Alp Bet
The Lion|Leo|Alp Eta Gam Zet Mu Eps|Gam Del Bet The Alp|Del The
The Charioteer|Aur|Alp Bet The Bet.Tau Iot Alp
The Maiden|Vir|Alp The Gam Del Eps|Gam Eta Bet|Alp Zet Del
The Scales|Lib|Sig Alp2 Bet Gam
The Scorpion|Sco|Bet1 Del Pi|Del Sig Alp Tau Eps Mu1 Zet2 Eta The Iot1 Kap Lam Ups
The Archer|Sgr|Gam2 Del Eps Gam2|Del Lam Phi Del|Phi Sig Tau Zet Phi|Zet Eps
The Sea Goat|Cap|Alp2 Bet1 Psi Ome Zet Del Gam Iot The Alp2
The Water Carrier|Aqr|Eps Bet Alp Gam Zet Eta|Alp The Lam Del
The Fishes|Psc|Gam The Iot Lam Kap Gam|Iot Ome Del Eps Zet Mu Nu Alp Omi Eta
The Ram|Ari|41 Alp Bet Gam2
The Crab|Cnc|Iot Gam Del Alp|Del Bet
Andromeda|And|Alp Del Bet Gam1|Bet Mu Nu
Pegasus|Peg|Alp Bet Alp.And Gam Alp Zet The Eps|Bet Eta
Perseus|Per|Eta Gam Alp Del Eps Xi Zet|Alp Kap Bet Rho
The Swan|Cyg|Alp Gam Eta Bet1|Zet Eps Gam Del Iot Kap
The Lyre|Lyr|Alp Zet1 Bet Gam Del2 Zet1
The Eagle|Aql|Gam Alp Bet|Alp Del Lam|Zet Del Eta The
The Herdsman|Boo|Alp Eps Del Bet Gam Rho Alp|Eta Alp Zet
The Northern Crown|CrB|The Bet Alp Gam Del Eps Iot
Hercules|Her|Eps Zet Eta Pi Eps Del|Zet Bet Gam|Eta Sig
The Serpent Bearer|Oph|Alp Kap Del Eps Zet Eta Bet Alp
The Southern Cross|Cru|Alp1 Gam|Bet Del
The Centaur|Cen|Alp1 Bet Eps Zet Gam Del|Eps Gam
The Crow|Crv|Gam Del Bet Eps Gam
Cepheus|Cep|Alp Bet Gam Iot Zet Alp|Iot Bet
The Dragon|Dra|Lam Kap Alp Iot The Eta Zet Phi Del Xi Gam Bet Nu2 Xi
The Hare|Lep|Alp Bet Eps Mu Alp|Bet Gam Del Alp
The Water Snake|Hya|Zet Eps Del Sig Eta Zet The Iot Alp Ups1 Lam Mu Nu Xi Bet Gam Pi
The Crane|Gru|Gam Del1 Bet Alp|Bet Eps Zet
The Dolphin|Del|Eps Bet Alp Gam2 Del Bet
The Triangle|Tri|Alp Bet Gam Alp
The Whale|Cet|Gam Alp Lam Mu Xi2 Gam Del Omi Zet The Eta Iot Bet Tau Zet
The Southern Triangle|TrA|Alp Bet Gam Alp`.split('\n').map(l => { const [name, short, ...chains] = l.split('|'); return { name, short, chains: chains.map(c => c.split(' ')) }; });
/** The brightest star that carries this letter. Where the catalogue has no number, the letter alone counts. */
const find = (word, short, bare = false) => { const [w, own] = word.split('.'), con = own ?? short, m = w.match(/^([A-Z][a-z]+)(\d?)$/), i = stars.findIndex(s => { if (!s.name.endsWith(con)) return false; const n = s.name.slice(0, -3).trim(); if (!m) return n === w; const g = n.match(/^\d*\s*([A-Z][a-z]+)\s*(\d?)$/); return g && g[1] === m[1] && (bare || !m[2] || g[2] === m[2]); }); if (i >= 0) return i; if (bare || !m?.[2]) throw new Error(`no star ${word} in ${short}`); return find(word, short, true); };
const figures = FIGURES.map(f => [f.name, f.chains.map(c => c.map(w => find(w, f.short)))]);

const b = Buffer.alloc(stars.length * 6); stars.forEach((s, i) => { b.writeUInt16LE(Math.round(s.ra / 360 * 65536) & 65535, i * 6); b.writeUInt16LE(Math.round((s.dec + 90) / 180 * 65535), i * 6 + 2); b[i * 6 + 4] = Math.round((s.mag + 2) * 25); b[i * 6 + 5] = Math.max(0, Math.min(255, Math.round((s.bv + 0.5) * 100))); });
writeFileSync(new URL('../src/tour/starlist.ts', import.meta.url), `/** Made by scripts/stars.mjs from the Bright Star Catalogue, 5th edition (Hoffleit and Warren), as NASA's HEASARC keeps it. Do not change by hand.
 *  Every star the bare eye can see, the brightest first. Six bytes each: right ascension (0 to 360 degrees in 65536 steps), declination (-90 to 90 in 65535), brightness (magnitude + 2) * 25, colour (B-V + 0.5) * 100. */
export const PACKED = '${b.toString('base64')}';
/** The figures people see in them: chains of numbers in the list above. */
export const FIGURES: [string, number[][]][] = ${JSON.stringify(figures).replaceAll('"', "'")};
`); console.log(stars.length, 'stars', figures.length, 'figures', b.toString('base64').length, 'letters');
