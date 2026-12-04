const files = import.meta.glob('../../assets/illustrations/**/*.{webp,avif,png,jpg,jpeg,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

interface Found {
  src: string;
  src2x?: string;
}

const byName = new Map<string, Found>();
for (const [path, url] of Object.entries(files)) {
  const base = path
    .split('/')
    .pop()!
    .replace(/\.[a-z0-9]+$/i, '');
  const is2x = base.endsWith('@2x');
  const name = base.replace(/@[23]x$/, '');
  const entry = byName.get(name) ?? { src: url };
  if (is2x) entry.src2x = url;
  else entry.src = url;
  if (!byName.has(name) && is2x) entry.src = url;
  byName.set(name, entry);
}

export const findIllustration = (file: string): Found | undefined => byName.get(file);
