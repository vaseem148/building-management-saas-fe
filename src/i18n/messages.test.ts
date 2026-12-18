import { describe, expect, it } from 'vitest';
import ar from '../../messages/ar.json';
import en from '../../messages/en.json';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [child, text] of leaves(value, path)) out.set(child, text);
  }
  return out;
}

const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\s*[,}]/g)].map((match) => match[1]).sort();

describe('message catalogs', () => {
  const english = leaves(en as Tree);
  const arabic = leaves(ar as Tree);

  it('has every English key in Arabic and nothing extra', () => {
    expect([...arabic.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('keeps the same ICU placeholders in both languages', () => {
    for (const [key, text] of english) {
      expect(new Set(placeholders(arabic.get(key) ?? '')), key).toEqual(
        new Set(placeholders(text)),
      );
    }
  });
});
