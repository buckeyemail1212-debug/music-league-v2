// Artwork-derived glow colour.
//
// Pipeline (existing dependencies only — no new packages, no network beyond
// the artwork image itself, which expo-image already caches):
//   expo-image Image.loadAsync (downscaled) → expo-image-manipulator resize
//   to 64×64 → PNG (base64) → decoded here in JS → most distinctive hue.
// Results are cached per artwork URL for the session, and in-flight work is
// shared, so scrolling/expansion/playback never recompute a colour.
import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// 64×64: fine enough that thin coloured lettering and small logos survive
// the downscale (at 24×24 they were averaged into the background).
const SAMPLE = 64;

/* ------------------------------------------------------------------ */
/* Colour choice (pure)                                                 */
/* ------------------------------------------------------------------ */

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const hex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * The cover's most distinctive colour, softened for a glow.
 *
 * Tuned on real album artwork, not just flat mock covers. Photos are full of
 * skin, beige, tan, wood and brown that are technically "coloured" and
 * cover a lot of area; counting pixels let them win almost every time. So:
 * - Ignored like greys: near-black, low-chroma, near-white tints, and warm
 *   neutrals (hue 10–50° unless clearly saturated and bright — skin, beige,
 *   tan, brown, wood). Vivid oranges and reds still count.
 * - Each remaining pixel votes for its hue (15° bins) with weight chroma³, so
 *   a small vivid accent (red lettering, a blue logo) beats a large muted
 *   area, while a big colourful region still wins on a colourful cover.
 * - Under 0.3% of pixels in the winning hue → no meaningful colour → null
 *   (caller uses Riff purple). Monochrome covers land here.
 * - The result is clamped to the approved soft band (saturation 0.40–0.72,
 *   lightness 0.48–0.60): never neon, always visible on white.
 */
export function pickGlowColor(rgba: Uint8Array | number[]): string | null {
  const BINS = 24;
  const weight = new Float64Array(BINS);
  const sumSin = new Float64Array(BINS); // circular mean via vector sums
  const sumCos = new Float64Array(BINS);
  const sumS = new Float64Array(BINS);
  const sumL = new Float64Array(BINS);
  const count = new Float64Array(BINS);
  let opaque = 0;
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    opaque++;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    if (max < 40 || chroma < 46 || min > 230) continue; // black / grey / pale tint
    const [h, s, l] = rgbToHsl(r, g, b);
    if (h >= 10 && h <= 50 && (chroma / max < 0.75 || max < 153)) continue; // skin, beige, tan, brown, wood
    const c = chroma / 255;
    const w = c * c * c;
    const bin = Math.floor(h / (360 / BINS)) % BINS;
    const rad = (h * Math.PI) / 180;
    weight[bin] += w;
    sumSin[bin] += Math.sin(rad) * w;
    sumCos[bin] += Math.cos(rad) * w;
    sumS[bin] += s * w;
    sumL[bin] += l * w;
    count[bin]++;
  }
  if (opaque === 0) return null;

  // Strongest hue neighbourhood (bin ± 1).
  let best = 0;
  let bestW = -1;
  for (let i = 0; i < BINS; i++) {
    const w = weight[(i + BINS - 1) % BINS] + weight[i] + weight[(i + 1) % BINS];
    if (w > bestW) {
      bestW = w;
      best = i;
    }
  }
  const near = [(best + BINS - 1) % BINS, best, (best + 1) % BINS];
  let n = 0;
  let w = 0;
  let sx = 0;
  let cx = 0;
  let s = 0;
  let l = 0;
  for (const j of near) {
    n += count[j];
    w += weight[j];
    sx += sumSin[j];
    cx += sumCos[j];
    s += sumS[j];
    l += sumL[j];
  }
  if (w <= 0 || n < opaque * 0.003) return null;
  const hue = ((Math.atan2(sx, cx) * 180) / Math.PI + 360) % 360;
  const sat = Math.min(0.72, Math.max(0.4, s / w));
  const light = Math.min(0.6, Math.max(0.48, l / w));
  return hslToHex(hue, sat, light);
}

/* ------------------------------------------------------------------ */
/* PNG decoding (8-bit RGB/RGBA, non-interlaced — what the manipulator  */
/* writes). Includes a compact DEFLATE decoder (RFC 1950/1951).          */
/* ------------------------------------------------------------------ */

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  let buf = 0;
  let bits = 0;
  for (let i = 0; i < clean.length; i++) {
    buf = (buf << 6) | B64_INDEX[clean.charCodeAt(i)];
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (buf >> bits) & 0xff;
    }
  }
  return out.subarray(0, o);
}

interface Huff {
  counts: Uint16Array;
  symbols: Uint16Array;
}

function buildHuff(lengths: ArrayLike<number>, off: number, n: number): Huff {
  const counts = new Uint16Array(16);
  const symbols = new Uint16Array(n);
  for (let i = 0; i < n; i++) counts[lengths[off + i]]++;
  counts[0] = 0;
  const offs = new Uint16Array(16);
  for (let i = 0, sum = 0; i < 16; i++) {
    offs[i] = sum;
    sum += counts[i];
  }
  for (let i = 0; i < n; i++) if (lengths[off + i]) symbols[offs[lengths[off + i]]++] = i;
  return { counts, symbols };
}

const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

let FIXED: { lt: Huff; dt: Huff } | null = null;
function fixedTrees() {
  if (FIXED) return FIXED;
  const l = new Uint8Array(288);
  l.fill(8, 0, 144);
  l.fill(9, 144, 256);
  l.fill(7, 256, 280);
  l.fill(8, 280, 288);
  const d = new Uint8Array(30).fill(5);
  FIXED = { lt: buildHuff(l, 0, 288), dt: buildHuff(d, 0, 30) };
  return FIXED;
}

/** Decompress a zlib stream (2-byte header, DEFLATE body; checksum ignored). */
export function inflateZlib(src: Uint8Array): Uint8Array {
  let pos = 2;
  let bitBuf = 0;
  let bitCnt = 0;
  const out: number[] = [];
  const bit = () => {
    if (bitCnt === 0) {
      if (pos >= src.length) throw new Error('inflate: truncated');
      bitBuf = src[pos++];
      bitCnt = 8;
    }
    const b = bitBuf & 1;
    bitBuf >>>= 1;
    bitCnt--;
    return b;
  };
  const bits = (n: number, base: number) => {
    let v = 0;
    for (let i = 0; i < n; i++) v |= bit() << i;
    return v + base;
  };
  const sym = (h: Huff) => {
    let sum = 0;
    let cur = 0;
    let len = 0;
    do {
      cur = 2 * cur + bit();
      if (++len > 15) throw new Error('inflate: bad code');
      sum += h.counts[len];
      cur -= h.counts[len];
    } while (cur >= 0);
    return h.symbols[sum + cur];
  };

  let final = 0;
  do {
    final = bit();
    const type = bits(2, 0);
    if (type === 0) {
      bitCnt = 0; // byte-align
      const len = src[pos] | (src[pos + 1] << 8);
      pos += 4;
      for (let i = 0; i < len; i++) out.push(src[pos++]);
      continue;
    }
    let lt: Huff;
    let dt: Huff;
    if (type === 1) {
      ({ lt, dt } = fixedTrees());
    } else if (type === 2) {
      const hlit = bits(5, 257);
      const hdist = bits(5, 1);
      const hclen = bits(4, 4);
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[CL_ORDER[i]] = bits(3, 0);
      const clt = buildHuff(cl, 0, 19);
      const lens = new Uint8Array(hlit + hdist);
      for (let n = 0; n < hlit + hdist; ) {
        const s = sym(clt);
        if (s < 16) lens[n++] = s;
        else if (s === 16) {
          const prev = lens[n - 1];
          for (let r = bits(2, 3); r; r--) lens[n++] = prev;
        } else if (s === 17) n += bits(3, 3);
        else n += bits(7, 11);
      }
      lt = buildHuff(lens, 0, hlit);
      dt = buildHuff(lens, hlit, hdist);
    } else {
      throw new Error('inflate: bad block');
    }
    for (;;) {
      const s = sym(lt);
      if (s === 256) break;
      if (s < 256) {
        out.push(s);
        continue;
      }
      const len = bits(LEXT[s - 257], LBASE[s - 257]);
      const ds = sym(dt);
      const dist = bits(DEXT[ds], DBASE[ds]);
      const start = out.length - dist;
      for (let i = 0; i < len; i++) out.push(out[start + i]);
    }
  } while (!final);
  return Uint8Array.from(out);
}

/** Decode an 8-bit RGB/RGBA PNG to RGBA pixels. Other formats → null. */
export function decodePngRgba(png: Uint8Array): Uint8Array | null {
  const be32 = (i: number) => ((png[i] << 24) | (png[i + 1] << 16) | (png[i + 2] << 8) | png[i + 3]) >>> 0;
  if (png.length < 33 || png[1] !== 0x50 || png[2] !== 0x4e || png[3] !== 0x47) return null;
  let p = 8;
  let w = 0;
  let h = 0;
  let depth = 0;
  let ctype = 0;
  let interlace = 0;
  const idat: Uint8Array[] = [];
  while (p + 8 <= png.length) {
    const len = be32(p);
    const type = String.fromCharCode(png[p + 4], png[p + 5], png[p + 6], png[p + 7]);
    const data = png.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = be32(p + 8);
      h = be32(p + 12);
      depth = data[8];
      ctype = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || (ctype !== 2 && ctype !== 6) || !w || !h) return null;
  const total = idat.reduce((n, c) => n + c.length, 0);
  const z = new Uint8Array(total);
  let o = 0;
  for (const c of idat) {
    z.set(c, o);
    o += c.length;
  }
  const raw = inflateZlib(z);
  const bpp = ctype === 6 ? 4 : 3;
  const stride = w * bpp;
  const px = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const rowIn = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[row + x - bpp] : 0;
      const b = y > 0 ? px[row - stride + x] : 0;
      const c = x >= bpp && y > 0 ? px[row - stride + x - bpp] : 0;
      let v = raw[rowIn + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[row + x] = v & 0xff;
    }
  }
  if (bpp === 4) return px;
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0, j = 0; i < px.length; i += 3, j += 4) {
    rgba[j] = px[i];
    rgba[j + 1] = px[i + 1];
    rgba[j + 2] = px[i + 2];
    rgba[j + 3] = 255;
  }
  return rgba;
}

/* ------------------------------------------------------------------ */
/* Extraction + cache                                                   */
/* ------------------------------------------------------------------ */

export type ArtworkInput = string | number | null | undefined;

const resolved = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>();

const keyOf = (a: ArtworkInput) => (a == null || a === '' ? null : typeof a === 'number' ? `asset:${a}` : a);

async function extract(artwork: string | number): Promise<string | null> {
  const img = await Image.loadAsync(typeof artwork === 'number' ? artwork : { uri: artwork }, {
    maxWidth: 160,
    maxHeight: 160,
  });
  try {
    const small = await ImageManipulator.manipulate(img).resize({ width: SAMPLE, height: SAMPLE }).renderAsync();
    try {
      const saved = await small.saveAsync({ format: SaveFormat.PNG, base64: true });
      if (!saved.base64) return null;
      const rgba = decodePngRgba(base64ToBytes(saved.base64));
      return rgba ? pickGlowColor(rgba) : null;
    } finally {
      small.release();
    }
  } finally {
    img.release();
  }
}

/** Cached colour if already known: string, null (use fallback), or undefined (not yet). */
export function peekArtworkColor(artwork: ArtworkInput): string | null | undefined {
  const k = keyOf(artwork);
  if (k == null) return null;
  return resolved.has(k) ? resolved.get(k)! : undefined;
}

/** Glow colour for an artwork; null means "use the Riff purple fallback". Never throws. */
export function getArtworkColor(artwork: ArtworkInput): Promise<string | null> {
  const k = keyOf(artwork);
  if (k == null) return Promise.resolve(null);
  if (resolved.has(k)) return Promise.resolve(resolved.get(k)!);
  let p = pending.get(k);
  if (!p) {
    p = extract(artwork as string | number)
      .catch(() => null)
      .then((c) => {
        resolved.set(k, c);
        pending.delete(k);
        return c;
      });
    pending.set(k, p);
  }
  return p;
}

/**
 * React hook: the artwork's glow colour. undefined while extracting (so the
 * caller can hold the glow back instead of flashing a different colour),
 * then a hex string, or null for the fallback.
 */
export function useArtworkColor(artwork: ArtworkInput, enabled = true): string | null | undefined {
  const [color, setColor] = useState<string | null | undefined>(() => (enabled ? peekArtworkColor(artwork) : null));
  useEffect(() => {
    if (!enabled) {
      setColor(null);
      return;
    }
    const known = peekArtworkColor(artwork);
    setColor(known);
    if (known !== undefined) return;
    let live = true;
    getArtworkColor(artwork).then((c) => {
      if (live) setColor(c);
    });
    return () => {
      live = false;
    };
  }, [artwork, enabled]);
  return color;
}
