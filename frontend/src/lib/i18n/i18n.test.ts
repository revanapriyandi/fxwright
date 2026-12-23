import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { ID } from './id';
import { translateServer } from './server';

const SOURCE = 'src';

/** Every text inside t('...') of the source code. */
function usedTexts(): Set<string> {
  const found = new Set<string>();
  const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' });
  for (const name of files.filter((file) => /(?<!\.test)\.tsx?$/.test(file))) {
    const code = readFileSync(join(SOURCE, name), 'utf8');
    const kind = name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const tree = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true, kind);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && node.expression.getText() === 't') {
        const [text] = node.arguments;
        if (ts.isStringLiteralLike(text)) found.add(text.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(tree);
  }
  return found;
}

const holes = (text = ''): string[] => (text.match(/\{\w+\}/g) ?? []).sort();

describe('Indonesian texts', () => {
  const used = usedTexts();

  it('cover everything the interface says', () => {
    expect([...used].filter((text) => !ID[text])).toEqual([]);
  });

  it('contain nothing that is no longer used', () => {
    expect(Object.keys(ID).filter((text) => !used.has(text))).toEqual([]);
  });

  it('keep the same placeholders', () => {
    const wrong = [...used].filter(
      (text) => String(holes(text)) !== String(holes(ID[text])),
    );
    expect(wrong).toEqual([]);
  });
});

describe('server messages', () => {
  it.each([
    ['trend_breakout: market is in range', /: pasar sedang mendatar$/],
    ['EURUSD: last quote is +2.00 h from the local clock', /^EURUSD: .*\+2\.00 jam/],
    ['error: The bot is already running.', /^AI sudah menyala\.$/],
    ['EURUSD: opened 0.01 lot at 1.07', /^EURUSD: terbuka 0\.01 lot di harga 1\.07$/],
    ['turmoil: VIX 17, calm', /^gejolak: VIX 17, tenang$/],
    ['something nobody expected', /^something nobody expected$/],
  ])('translates "%s"', (text, expected) => {
    expect(translateServer(text)).toMatch(expected);
  });

  it('explain why a trade was not worth it', () => {
    const text =
      'expected result -0.12R: it names a chance of 45%, its record makes that 33%, it takes 37%';
    expect(translateServer(text)).toBe(
      'nilai harapan -0.12R: AI menyebut peluang 45%, menurut catatannya 33%, yang dibutuhkan 37%',
    );
  });
});
