export interface BrandWikiInfo {
  kind: 'hotwheels' | 'matchbox';
  label: string;
  host: string;
  searchUrl: (q: string) => string;
}

const HOT_WHEELS_WIKI: BrandWikiInfo = {
  kind: 'hotwheels',
  label: 'Hot Wheels Wiki',
  host: 'hotwheels.fandom.com',
  searchUrl: (q) =>
    `https://hotwheels.fandom.com/wiki/Special:Search?query=${encodeURIComponent(q)}`,
};

const MATCHBOX_WIKI: BrandWikiInfo = {
  kind: 'matchbox',
  label: 'Matchbox Wiki',
  host: 'matchbox.fandom.com',
  searchUrl: (q) =>
    `https://matchbox.fandom.com/wiki/Special:Search?query=${encodeURIComponent(q)}`,
};

export function getBrandWikiInfo(brandName?: string | null): BrandWikiInfo | null {
  const norm = (brandName ?? '').trim().toLowerCase();
  if (norm === 'hot wheels' || norm === 'hotwheels') return HOT_WHEELS_WIKI;
  if (norm === 'matchbox' || norm === 'match box') return MATCHBOX_WIKI;
  return null;
}

export function getWikiLabelForUrl(url: string): string | null {
  if (url.includes('hotwheels.fandom.com')) return HOT_WHEELS_WIKI.label;
  if (url.includes('matchbox.fandom.com')) return MATCHBOX_WIKI.label;
  return null;
}

export function formatReferenceLinkLabel(url: string): string {
  for (const info of [HOT_WHEELS_WIKI, MATCHBOX_WIKI]) {
    const marker = `${info.host}/wiki/`;
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const slug = url.slice(idx + marker.length).split(/[?#]/)[0] ?? '';
      try {
        return `${info.label} — ${decodeURIComponent(slug).replace(/_/g, ' ')}`;
      } catch {
        return `${info.label} — ${slug.replace(/_/g, ' ')}`;
      }
    }
  }
  return url;
}
