// Reliance Foundry brand assets (official vector masters in assets/brand/).
// Per the brand guide: never recolour, stretch, rotate or redraw. We only scale uniformly.
// Reversed versions are used because every background in the game is dark.

export const BRAND = {
  castIron: '#243746',
  vermilion: '#E0592A',
  vermilionBright: '#FF671D',
  vermilionLight: '#FF9D6C',
  mustard: '#B47F00',
  mustardMid: '#D79A2B',
  mustardBright: '#F4B223',
  mustardLight: '#F8DF8D',
  electricBlue: '#0047BA',
  coolGrey: '#888B8D',
};

const SOURCES = {
  logo: 'assets/brand/rf-logo-reversed.svg', // 360 x 116.9
  icon: 'assets/brand/rf-icon-reversed.svg', // 81 x 96.76
};
const images = {};
const raster = new Map();

// Give the SVG explicit pixel dimensions so every browser can rasterize it on a canvas.
async function load(name, url) {
  const res = await fetch(url);
  let svg = await res.text();
  const [, , , vw, vh] = /viewBox="([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
  svg = svg.replace('<svg ', `<svg width="${vw * 8}" height="${vh * 8}" `);
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await img.decode();
  images[name] = { img, aspect: vh / vw };
}

export const brandReady = Promise.all(Object.entries(SOURCES).map(([k, u]) => load(k, u).catch((e) => console.warn('brand asset', k, e))));

/** Returns a canvas of the asset at the given width (height follows the true aspect), or null until loaded. */
export function brandImage(name, width) {
  const a = images[name];
  if (!a) return null;
  const key = name + '|' + width;
  let c = raster.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(width * a.aspect);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(a.img, 0, 0, c.width, c.height);
  raster.set(key, c);
  return c;
}

/** Draw centred horizontally at x (or left-aligned when align === 'left'). */
export function drawBrand(ctx, name, x, y, width, align = 'center') {
  const c = brandImage(name, width);
  if (!c) return 0;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(c, Math.round(align === 'center' ? x - c.width / 2 : x), Math.round(y));
  ctx.imageSmoothingEnabled = prev;
  return c.height;
}
