/** Checks every data file: missing characters, broken links between nodes, unknown art, and so on. */
import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { content } from '../src/data';
import { validate } from '../src/content';

it('all data files are valid', () => {
  const assets = JSON.parse(readFileSync(new URL('../public/assets/index.json', import.meta.url), 'utf8'));
  const errs = validate(content, assets);
  if (errs.length) console.log(errs.join('\n'));
  expect(errs).toEqual([]);
});

it('no banned franchise terms in story data', () => {
  const text = JSON.stringify(content).toLowerCase();
  expect(/\binquisit/.test(text.replace(/inkquisit/g, '')), 'the Inquisition (use Inkquisition)').toBe(false);
  for (const w of ['objection!', 'hold it!', 'take that!', 'dune', 'warhammer', 'final fantasy', 'xenomorph', 'spice melange']) expect(text.includes(w), w).toBe(false);
});
