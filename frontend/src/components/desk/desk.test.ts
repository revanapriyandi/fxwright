import { beforeEach, describe, expect, it } from 'vitest';

import { firstModel, loadModel, saveModel, shownTabs } from './storage';
import { column, type DeskTab, row, tabs } from './types';

const View = (): null => null;
const KNOWN: DeskTab[] = ['a', 'b', 'c'].map((id) => ({
  id,
  title: `Panel ${id}`,
  View,
}));
const LAYOUT = row([tabs(['a', 'b']), column([tabs(['c'])])]);

describe('the saved arrangement of a desk', () => {
  beforeEach(() => localStorage.clear());

  it('starts with the layout of the code', () => {
    expect(shownTabs(loadModel('x', LAYOUT, KNOWN))).toEqual(['a', 'b', 'c']);
  });

  it('survives a reload', () => {
    saveModel('x', firstModel(tabs(['c', 'a']), KNOWN));
    expect(shownTabs(loadModel('x', LAYOUT, KNOWN))).toEqual(['c', 'a']);
  });

  it('drops panels that no longer exist', () => {
    saveModel('x', firstModel(LAYOUT, KNOWN));
    expect(shownTabs(loadModel('x', LAYOUT, KNOWN.slice(0, 2)))).toEqual(['a', 'b']);
  });

  it('falls back to the first layout when the storage is damaged', () => {
    localStorage.setItem('fxwright-desk-x', '{nonsense');
    expect(shownTabs(loadModel('x', LAYOUT, KNOWN))).toEqual(['a', 'b', 'c']);
  });
});
