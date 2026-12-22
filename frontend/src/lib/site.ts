/** The website behind an address, without its technical first part. */
export const siteOf = (address: string): string =>
  new URL(address).hostname.replace(/^(www|feeds)\./, '');
