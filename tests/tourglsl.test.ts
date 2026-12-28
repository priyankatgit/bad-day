import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Words that the language of the graphics chip keeps for itself. A picture that uses one as a name is not drawn at all. */
const KEPT = 'long|short|half|double|fixed|input|output|sample|filter|common|partition|active|flat|smooth|cast|union|enum|template|goto|switch|default|inline|public|static|extern|external|interface|unsigned|superp|resource|patch|using|namespace|sizeof|class|typedef|volatile|noinline|asm|packed|subroutine|coherent|restrict|readonly|writeonly|buffer|shared';
const named = (text: string) => { const found: string[] = []; for (const m of text.matchAll(/\b(?:float|vec[234]|int|mat[34]|bool)\s+([A-Za-z_][^;{}]*)[;{]/g)) { /* Names of one kind stand in a row, with commas outside of brackets. */ let deep = 0, name = ''; for (const c of m[1] + ',') { if (c === '(' || c === '[') deep++; else if (c === ')' || c === ']') deep--; else if (c === ',' && deep <= 0) { found.push(name.trim().split(/[\s=[(]/)[0]); name = ''; continue; } if (!deep) name += c; } } return found; };

describe('what is written for the graphics chip', () => {
  it('finds the names in a line', () => { expect(named('float q = .25 + max(a, b), long = 1., wide = 2.;')).toEqual(['q', 'long', 'wide']); });
  for (const f of ['src/tour', 'src/render', 'src/cinema'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.ts')).map(f => `${d}/${f}`))) it(`${f} uses no word that is kept`, () => { const kept = new RegExp(`^(?:${KEPT})$`); expect(named(readFileSync(f, 'utf8')).filter(n => kept.test(n))).toEqual([]); });
});
