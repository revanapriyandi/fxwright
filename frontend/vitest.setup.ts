// The modules read the saved language when they load. Tests run without a browser.
const values = new Map([['fxwright-lang', 'en']]);

Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
    clear: () => values.clear(),
  },
});
