// English is the source language and also the key. Other languages map from it.
import { ID } from './id';
import { translateServer } from './server';

export type Lang = 'en' | 'id';
export const LANGUAGES: [Lang, string][] = [
  ['id', 'Bahasa Indonesia'],
  ['en', 'English'],
];
const STORAGE = 'fxwright-lang';

function detect(): Lang {
  const saved = localStorage.getItem(STORAGE);
  if (saved === 'en' || saved === 'id') return saved;
  return navigator.language.toLowerCase().startsWith('id') ? 'id' : 'en';
}

export const lang: Lang = detect();

/** Reloads, because texts are looked up once when a module loads. */
export function setLang(next: Lang): void {
  localStorage.setItem(STORAGE, next);
  location.reload();
}

/** Translate a text of the interface: t('Hello {name}', { name }). */
export function t(text: string, values: Record<string, string | number> = {}): string {
  const found = lang === 'id' ? (ID[text] ?? text) : text;
  return found.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));
}

/** Translate a message written by the Python side, such as an error or a reason. */
export const tx = (text: string): string =>
  lang === 'id' ? translateServer(text) : text;
