export function formatReferenceLabel(url: string): string {
  const wikis = [
    { host: 'hotwheels.fandom.com', label: 'Hot Wheels Wiki' },
    { host: 'matchbox.fandom.com', label: 'Matchbox Wiki' },
  ];
  for (const w of wikis) {
    const marker = `${w.host}/wiki/`;
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const slug = url.slice(idx + marker.length).split(/[?#]/)[0] ?? '';
      try {
        return `${w.label} — ${decodeURIComponent(slug).replace(/_/g, ' ')}`;
      } catch {
        return `${w.label} — ${slug.replace(/_/g, ' ')}`;
      }
    }
  }
  return url;
}
