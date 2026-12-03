/**
 * The post as a 1080x1080 image card, ported from AmbedkarGPT (its
 * utils/postImage.js, after the designer's redesign) for the BJP. Two looks,
 * "dark" (deep saffron-brown, a halo behind the leaders) and "light" (warm
 * cream, the leaders in a saffron arch).
 *
 *   party logo, name and line
 *   kicker pill            "सवाल देश का"
 *   two-line headline      line 2 larger, in the accent colour
 *   supporting line        beside an accent bar
 *   0-2 chips              "A -> B"
 *   the post               at the foot of the column, the key phrase coloured
 *   footer                 the writer's name large, RSS-GPT
 *   the main leaders       large on the right: Modi ji, Amit Shah ji behind him
 *   round photos           Yogi ji, Atal ji, Rajnath ji, top right
 *
 * The Sangh's card ("sangh", for swayamsevaks) is mirrored: the
 * Sarsanghchalak on the left, rising out of Akhand Bharat, and the words in a
 * column on the right.
 *
 * The headline is the couplet; the kicker, supporting line, chips and coloured
 * phrase come from the post's generation (post_parts.card). A post without
 * them (written before, or by the old flow) gets the party's default kicker
 * and none of the rest.
 *
 * Drawn on a canvas rather than by capturing HTML: the same pixels on every
 * phone, no dependency. Text is fitted, not cut: the headline and the post get
 * smaller first, then the chips and the supporting line are left out, and only
 * then is the post cut with an ellipsis.
 *
 * Fonts (Khand, Hind, Poppins; SIL Open Font Licence) are in
 * public/post-card/fonts; leader photos in public/leaders (see CREDITS.txt).
 */

export const SIZE = 1080;
// The 4:5 portrait card's height (Instagram's tallest feed post); the square is SIZE.
export const PORTRAIT_H = 1350;
const LEFT = 64;
const TOP = 52;
const FOOT_H = 150;

// The card is laid out at 1080 wide and drawn at RES times that (the 8K file
// is RES 7680 / 1080). Set at the start of a draw, before anything is drawn;
// the drawing after it is synchronous, so two draws never mix their RES.
let RES = 1;

/** An offscreen canvas for w x h (layout units) at the draw's resolution. */
function sheet(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * RES));
  c.height = Math.max(1, Math.round(h * RES));
  const g = c.getContext('2d');
  g.scale(RES, RES);
  scaleShadows(g);
  return [c, g];
}

// A canvas's transform does not scale shadows: on a context drawn at RES, the
// blur and offsets are set in layout units and stored at RES times.
function scaleShadows(ctx) {
  if (ctx.pcShadows) return;
  const proto = Object.getPrototypeOf(ctx);
  for (const name of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) {
    const d = Object.getOwnPropertyDescriptor(proto, name);
    if (!d?.get || !d?.set) continue;
    Object.defineProperty(ctx, name, {
      configurable: true,
      get() { return d.get.call(this) / RES; },
      set(v) { d.set.call(this, v * RES); },
    });
  }
  ctx.pcShadows = true;
}
// How far the main leaders stand above the footer; their foot fades out.
const LIFT = 70;

const KHAND = '"PC Khand", "Noto Sans Devanagari Variable", sans-serif';
const HIND = '"PC Hind", "Noto Sans Devanagari Variable", sans-serif';
const POPPINS = '"PC Poppins", "Inter Variable", sans-serif';

export const PARTIES = {
  bjp: {
    name: 'भारतीय जनता पार्टी', line: 'राष्ट्र प्रथम, सदैव प्रथम', kicker: 'राष्ट्र प्रथम',
    logo: '/party-symbols/bjp.png', symbol: '/party-symbols/bjp.png', stripe: ['#ff9933', '#ffffff', '#138808'],
    // Modi ji in front, Amit Shah ji behind: one cut-out (public/post-card/leaders).
    leader: '/post-card/leaders/modi-shah.webp',
    team: ['/post-card/leaders/yogi.webp', '/post-card/leaders/vajpayee.webp', '/post-card/leaders/rajnath.webp'],
    // Hanuman ji, a faint saffron shadow behind the words (as on the Sangh's card).
    hanuman: '/post-card/hanuman.webp',
  },
  sangh: {
    name: 'राष्ट्रीय स्वयंसेवक संघ', line: 'संघे शक्ति कलौ युगे', kicker: 'संघ दृष्टि',
    logo: '/brand/mark.svg', symbol: null, stripe: ['#ff9933', '#e2611c', '#ff9933'],
    leader: null,
    // The six Sarsanghchalaks, in order, in the round photos (top left).
    team: ['hedgewar', 'golwalkar', 'deoras', 'rajendra-singh', 'sudarshan', 'bhagwat'].map((n) => `/post-card/leaders/sangh-${n}.webp`),
    // The header's mark is the swastika (drawn), the Om bhagwa dhwaj stands in the map.
    swastika: true,
    // Akhand Bharat (Natural Earth outlines, public domain): the ground he rises from.
    map: '/post-card/akhand-bharat.png',
    mapLine: '/post-card/akhand-bharat-line.png',
    // The Om bhagwa dhwaj at the map's heart (the team's image, cleaned).
    flag: '/post-card/bhagwa-om.png',
    // The second card's Prabhu Shri Ram, and Hanuman ji on both (silhouettes).
    ram: '/post-card/ram-archer.webp',
    hanuman: '/post-card/hanuman.webp',
    mirror: true,
    ring: '#fff6ea',
  },
};

// The two looks. Token names follow the redesign's CSS.
const LOOKS = {
  dark: {
    sangh: {
      bg: ['#4a1606', '#2a0c03', '#160601'], glow: 'rgba(255,153,51,0.30)', glow2: 'rgba(122,40,8,1)',
      l1: '#ffffff', l2: '#ff9933', ink: '#ffffff', muted: 'rgba(255,255,255,0.84)', strong: '#ffb347',
      kickerBg: '#ff9933', kickerInk: '#1d0b02', dot: '#7a2008', bar: '#ff9933',
      chipBg: 'rgba(255,255,255,0.08)', chipLine: 'rgba(255,255,255,0.22)', arrow: '#ffb347',
      foot: '#0f0401', footLine: '#ff9933', footLineW: 4, tags: '#ffc27a', brand: '#ffffff', ring: '#0f0401', halo: 'rgba(255,153,51,',
      map: ['#ff9933', '#9a3412'], mapAlpha: 0.42, mapGlow: 'rgba(255,153,51,0.7)', mapLine: '#ffb347', teamBg: '#fdf3e4',
    },
    bjp: {
      bg: ['#4a1606', '#2a0c03', '#160601'], glow: 'rgba(255,153,51,0.34)', glow2: 'rgba(122,40,8,1)',
      l1: '#ffffff', l2: '#ff9933', ink: '#ffffff', muted: 'rgba(255,255,255,0.84)', strong: '#ffb347',
      kickerBg: '#ff9933', kickerInk: '#1d0b02', dot: '#138808', bar: '#ff9933',
      chipBg: 'rgba(255,255,255,0.08)', chipLine: 'rgba(255,255,255,0.22)', arrow: '#ffb347',
      foot: '#0f0401', footLine: '#ff9933', footLineW: 4, tags: '#ffc27a', brand: '#ffffff', ring: '#0f0401', halo: 'rgba(255,153,51,',
      teamBg: '#fdf3e4',
    },
  },
  light: {
    sangh: {
      bg: ['#fff8ea', '#fde7bf', '#f9d38f'], glow: 'rgba(255,214,140,0.9)',
      l1: '#7a2008', l2: '#e2570f', ink: '#3b1206', muted: '#5a2a14', strong: '#c2410c',
      kickerBg: '#7a2008', kickerInk: '#ffffff', dot: '#ffb347', bar: '#e2570f',
      chipBg: 'rgba(255,255,255,0.6)', chipLine: 'rgba(122,32,8,0.25)', arrow: '#c2410c',
      foot: '#fffaf0', footLine: '#7a2008', footLineW: 6, tags: '#c2410c', brand: '#3b1206', ring: '#fffaf0',
      map: ['#ffc277', '#f08a3c'], mapAlpha: 0.55, mapGlow: 'rgba(226,97,28,0.35)', mapLine: '#c2410c', teamBg: '#fff3df',
    },
    bjp: {
      bg: ['#fff8ea', '#fde7bf', '#f9d38f'], glow: 'rgba(255,214,140,0.9)',
      l1: '#7a2008', l2: '#e2570f', ink: '#3b1206', muted: '#5a2a14', strong: '#c2410c',
      kickerBg: '#7a2008', kickerInk: '#ffffff', dot: '#ffb347', bar: '#e2570f',
      chipBg: 'rgba(255,255,255,0.6)', chipLine: 'rgba(122,32,8,0.25)', arrow: '#c2410c',
      foot: '#fffaf0', footLine: '#7a2008', footLineW: 6, tags: '#c2410c', brand: '#3b1206', ring: '#fffaf0',
      arch: ['#e2570f', '#7a2008'], teamBg: '#fff3df',
    },
  },
};


/**
 * Lines of `text` within `width`, keeping its own line breaks.
 * `measure(s)` returns a width; on a canvas it is ctx.measureText.
 */
export function wrap(text, width, measure) {
  const lines = [];
  for (const para of String(text || '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = words[0];
    for (const w of words.slice(1)) {
      const next = `${line} ${w}`;
      if (measure(next) <= width) line = next;
      else { lines.push(line); line = w; }
    }
    lines.push(line);
  }
  return lines;
}

/**
 * The largest size from `max` down to `min` at which `text` fits `height`
 * (lines x size x lineHeight). At `min` it is cut to the lines that fit, the
 * last one ending in an ellipsis.
 */
export function fit(text, { width, height, max, min, lineHeight, measureAt }) {
  for (let size = max; size >= min; size -= 2) {
    const lines = wrap(text, width, (s) => measureAt(size, s));
    if (lines.length * size * lineHeight <= height) return { size, lines };
  }
  const lines = wrap(text, width, (s) => measureAt(min, s));
  const keep = Math.max(1, Math.floor(height / (min * lineHeight)));
  if (lines.length <= keep) return { size: min, lines };
  const cut = lines.slice(0, keep);
  let last = cut[keep - 1];
  while (last && measureAt(min, `${last}…`) > width) last = last.split(' ').slice(0, -1).join(' ');
  cut[keep - 1] = `${last}…`;
  return { size: min, lines: cut };
}

/** The two headline lines: the couplet's own two, or a one-line headline split near its middle. */
export function headlineLines(headline) {
  const parts = String(headline || '').split('\n').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return [parts[0], parts.slice(1).join(' ')];
  const words = (parts[0] || '').split(/\s+/).filter(Boolean);
  if (words.length < 2) return [parts[0] || '', ''];
  let best = 1;
  let gap = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
    if (d < gap) { gap = d; best = i; }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/** The post's words, each marked if it belongs to the phrase to colour. */
export function markHighlight(text, phrase) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const target = String(phrase || '').split(/\s+/).filter(Boolean);
  const marks = words.map(() => false);
  const bare = (w) => w.replace(/[।,.!?]+$/, '');
  if (target.length) {
    for (let i = 0; i + target.length <= words.length; i += 1) {
      if (target.every((w, j) => bare(words[i + j]) === bare(w))) {
        target.forEach((_, j) => { marks[i + j] = true; });
        break;
      }
    }
  }
  return words.map((w, i) => ({ w, strong: marks[i] }));
}

/**
 * Wrapped lines re-split as evenly as the same number of lines allows, instead
 * of full lines and a last word left on its own: the narrowest width that does
 * not need another line.
 */
export function balance(lines, width, measure) {
  if (lines.length < 2) return lines;
  const text = lines.join(' ');
  let best = lines;
  for (let w = width - 4; w > width * 0.4; w -= 4) {
    const next = wrap(text, w, measure);
    if (next.length > lines.length) break;
    best = next;
  }
  return best;
}

/** Lines of marked words within `width`; `measure(s, strong)` measures in the right weight. */
export function wrapWords(words, width, measure) {
  const lines = [];
  let line = [];
  let used = 0;
  words.forEach((tok) => {
    if (line.length && used + measure(tok.w, tok.strong) > width) {
      lines.push(line); line = []; used = 0;
    }
    line.push(tok);
    used += measure(`${tok.w} `, tok.strong);
  });
  if (line.length) lines.push(line);
  return lines;
}

let fontsLoading = null;
function loadFonts() {
  if (fontsLoading) return fontsLoading;
  const DEV = 'U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF';
  const LAT = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+2074, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+FEFF, U+FFFD';
  const faces = [
    ['PC Khand', 700, 'khand-devanagari-700-normal', DEV], ['PC Khand', 700, 'khand-latin-700-normal', LAT],
    ['PC Hind', 500, 'hind-devanagari-500-normal', DEV], ['PC Hind', 500, 'hind-latin-500-normal', LAT],
    ['PC Hind', 600, 'hind-devanagari-600-normal', DEV], ['PC Hind', 600, 'hind-latin-600-normal', LAT],
    ['PC Hind', 700, 'hind-devanagari-700-normal', DEV], ['PC Hind', 700, 'hind-latin-700-normal', LAT],
    ['PC Poppins', 700, 'poppins-latin-700-normal', LAT],
  ];
  fontsLoading = typeof FontFace === 'undefined' ? Promise.resolve() : Promise.all(faces.map(async ([family, weight, file, range]) => {
    try {
      const face = new FontFace(family, `url(/post-card/fonts/${file}.woff2) format("woff2")`, { weight: String(weight), unicodeRange: range });
      document.fonts.add(await face.load());
    } catch { /* a face that fails falls back to the next family */ }
  }));
  return fontsLoading;
}

/** The photo at w x h with its bottom `fade` px fading to nothing. */
function fadedFoot(img, w, h, fade = 160) {
  const [c, g] = sheet(w, h);
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  const m = g.createLinearGradient(0, h - fade, 0, h);
  m.addColorStop(0, 'rgba(0,0,0,0)');
  m.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = m;
  g.fillRect(0, h - fade, w, fade);
  return c;
}

// A leader's photo for the large download: its upscaled copy (leaders-8k,
// made with ffmpeg) when the card is drawn at 4K or more, else the usual one.
async function loadSharp(src, scale) {
  if (src && scale >= 4 && src.includes('/leaders/')) {
    const big = await loadImage(src.replace('/leaders/', '/leaders-8k/'));
    if (big) return big;
  }
  return loadImage(src);
}

// The banner's leaders are drawn larger than the cut-outs (400-600 px): an
// 1800 px copy (leaders-hd, from the upscaled set) on screen and up to 4K, the
// 8K copy above that.
async function loadHd(src, scale) {
  if (src && scale < 4 && src.includes('/leaders/')) {
    const hd = await loadImage(src.replace('/leaders/', '/leaders-hd/'));
    if (hd) return hd;
  }
  return loadSharp(src, scale);
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Where the writer's photo goes, until they add one (the preview only; the
 * shared file has none): a shadowy head and shoulders, dashed round, with
 * "+ अपनी फ़ोटो जोड़ें" across the chest. 400 x 500.
 */
function photoPlaceholder(light) {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 500;
  const g = c.getContext('2d');
  const fill = light ? 'rgba(90,42,20,0.22)' : 'rgba(255,255,255,0.16)';
  const line = light ? 'rgba(90,42,20,0.55)' : 'rgba(255,255,255,0.5)';
  const figure = () => {
    g.beginPath();
    g.arc(200, 128, 84, 0, Math.PI * 2);
    g.moveTo(24, 500);
    g.bezierCurveTo(24, 318, 92, 252, 200, 252);
    g.bezierCurveTo(308, 252, 376, 318, 376, 500);
    g.closePath();
  };
  figure();
  g.fillStyle = fill;
  g.fill();
  g.setLineDash([14, 10]);
  g.lineWidth = 4;
  g.strokeStyle = line;
  figure();
  g.stroke();
  g.setLineDash([]);
  // The words, on a pill across the chest.
  g.font = `700 34px ${HIND}`;
  const label = '+ अपनी फ़ोटो जोड़ें';
  const tw = g.measureText(label).width;
  roundRect(g, 200 - tw / 2 - 22, 352, tw + 44, 62, 31);
  g.fillStyle = light ? '#7a2008' : '#ff9933';
  g.fill();
  g.fillStyle = light ? '#ffffff' : '#1d0b02';
  g.textAlign = 'center';
  g.fillText(label, 200, 395);
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** The arch of the light look: a tall card with a round top, its foot on the footer. */
function archPath(ctx, x, y, w, h) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h - 28);
  ctx.arcTo(x + w, y + h, x + w - 28, y + h, 28);
  ctx.lineTo(x + 28, y + h);
  ctx.arcTo(x, y + h, x, y + h - 28, 28);
  ctx.closePath();
}

/**
 * The Sangh's hero, on the left: Akhand Bharat in saffron, glowing, and the
 * Sarsanghchalak rising out of it, his foot fading into the map.
 */
function drawRising(ctx, { map, mapLine, flag, T, dy = 0 }) {
  // Akhand Bharat whole (nothing cut on the left), running on behind the
  // words but fading out under them, and the Om bhagwa dhwaj at its heart.
  const mw = 780;
  const mh = map ? (map.height / map.width) * mw : 0;
  const mx = 6; // never cut on the left
  const my = 206 + dy; // from under the round photos down into the footer's edge
  const layer = (img, paint) => {
    const [c, g] = sheet(mw, mh);
    g.drawImage(img, 0, 0, mw, mh);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = paint(g);
    g.fillRect(0, 0, mw, mh);
    // Under the column (it starts at 562) the map fades away.
    g.globalCompositeOperation = 'destination-out';
    const f = g.createLinearGradient(470 - mx, 0, 640 - mx, 0);
    f.addColorStop(0, 'rgba(0,0,0,0)');
    f.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.fillStyle = f;
    g.fillRect(0, 0, mw, mh);
    return c;
  };
  if (map) {
    const fill = layer(map, (g) => {
      const mg = g.createLinearGradient(0, 0, 0, mh);
      mg.addColorStop(0, T.map[0]);
      mg.addColorStop(1, T.map[1]);
      return mg;
    });
    ctx.save();
    ctx.globalAlpha = T.mapAlpha;
    ctx.shadowColor = T.mapGlow;
    ctx.shadowBlur = 60;
    ctx.drawImage(fill, mx, my, mw, mh);
    ctx.restore();
  }
  if (mapLine) {
    const line = layer(mapLine, () => T.mapLine);
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.shadowColor = T.mapGlow;
    ctx.shadowBlur = 18;
    ctx.drawImage(line, mx, my, mw, mh);
    ctx.restore();
  }
  if (flag) {
    // Planted in central India: the pole's foot near the map's middle.
    const fh = 560;
    const fw = (flag.width / flag.height) * fh;
    // Its right tip stays clear of the column (562); the whole flag sits in the map's middle.
    const fx = mx + mw * 0.21;
    const fy = my + mh * 0.86 - fh;
    ctx.save();
    ctx.shadowColor = 'rgba(255,120,30,0.55)';
    ctx.shadowBlur = 40;
    ctx.drawImage(flag, fx, fy, fw, fh);
    ctx.restore();
  }
}

/** The Sangh's bhagwa dhwaj (two saffron pennants) with Om, on a pole; (x, y) is the pole's top. */
function drawDhwaj(ctx, x, y, k = 1) {
  const pole = 210 * k;
  ctx.save();
  ctx.shadowColor = 'rgba(255,140,40,0.7)';
  ctx.shadowBlur = 30;
  // pole and finial
  ctx.strokeStyle = '#6b3a12';
  ctx.lineWidth = 6 * k;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + pole); ctx.stroke();
  ctx.fillStyle = '#f5b301';
  ctx.beginPath(); ctx.arc(x, y - 4 * k, 8 * k, 0, Math.PI * 2); ctx.fill();
  // two pennants, the upper larger
  const g = ctx.createLinearGradient(x, y, x + 150 * k, y + 120 * k);
  g.addColorStop(0, '#ff8f1f');
  g.addColorStop(1, '#e2611c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 3 * k, y + 6 * k);
  ctx.lineTo(x + 150 * k, y + 52 * k);
  ctx.lineTo(x + 70 * k, y + 72 * k);
  ctx.lineTo(x + 135 * k, y + 112 * k);
  ctx.lineTo(x + 3 * k, y + 124 * k);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Om, white
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.round(48 * k)}px ${HIND}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ॐ', x + 46 * k, y + 64 * k);
  ctx.restore();
}

/** A silhouette (black on clear) in one colour, at w x h. */
function tinted(img, w, h, color) {
  const [c, g] = sheet(w, h);
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  return c;
}

/**
 * The second Sangh card's hero, on the left: Prabhu Shri Ram, large, drawing
 * his bow, a sun behind him and its rays spreading out. Smaller and higher
 * when the writer's photo stands at the bottom left.
 */
// How far Shri Ram rises on the tall card, as parts of its extra height.
const RAM_LIFT = 1.15;
const RAM_LIFT_SMALL = 0.2;

function drawRam(ctx, { ram, light, small, footY, ex = 0 }) {
  if (!ram) return;
  // Large, and set low: the rock he stands on runs on behind the footer (or
  // the writer's photo), so the bow, the sun and its rays keep clear of the
  // round photos along the top.
  const H = small ? 640 : 880;
  const w = (ram.width / ram.height) * H;
  // On the tall card he stands higher on his rock (the room above is the tall card's).
  const bottom = small ? 840 + ex * RAM_LIFT_SMALL : footY + 210 - ex * RAM_LIFT;
  const top = bottom - H;
  // His weight (46% across: the bow reaches out right) and the sun on the
  // middle of the room left of the words.
  // A little further left on the tall card, whose words start further left.
  const mid = ex ? 268 : 298;
  const x = Math.min((ex ? 560 : 590) - w, mid - w * 0.456);
  const sx = mid;
  const sy = top + H * 0.4;
  const R = H * 0.36;
  // The rays, long and short by turns, fading out; kept off the words.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 150, 600, footY - 150); ctx.clip();
  const rg = ctx.createRadialGradient(sx, sy, R * 0.9, sx, sy, R * 1.9);
  rg.addColorStop(0, light ? 'rgba(226,87,15,0.55)' : 'rgba(255,153,51,0.55)');
  rg.addColorStop(1, 'rgba(255,153,51,0)');
  ctx.fillStyle = rg;
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = (i * 2 * Math.PI) / N;
    const half = (Math.PI / N) * 0.55;
    const r = i % 2 ? R * 1.6 : R * 1.95;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a - half) * R, sy + Math.sin(a - half) * R);
    ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    ctx.lineTo(sx + Math.cos(a + half) * R, sy + Math.sin(a + half) * R);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // The sun.
  ctx.save();
  ctx.shadowColor = 'rgba(255,140,30,0.8)'; ctx.shadowBlur = 80;
  const sg = ctx.createRadialGradient(sx - R * 0.3, sy - R * 0.3, 10, sx, sy, R);
  sg.addColorStop(0, '#ffd56a'); sg.addColorStop(0.6, '#ffa22e'); sg.addColorStop(1, '#ef7418');
  ctx.fillStyle = sg;
  ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shri Ram, dark against the sun, a saffron glow round him on the dark card.
  ctx.save();
  if (!light) { ctx.shadowColor = 'rgba(255,150,50,0.85)'; ctx.shadowBlur = 22; }
  ctx.drawImage(tinted(ram, w, H, light ? '#3b1206' : '#140501'), x, top, w, H);
  ctx.restore();
}

/**
 * Hanuman ji with the bhagwa dhwaj, on both Sangh cards: a large saffron
 * shadow at the bottom right, standing on the footer, behind the words (as
 * Prabhu Shri Ram is on the feed's cards). No sun: that is Shri Ram's.
 */
function drawHanuman(ctx, { img, light, footY, left = null }) {
  if (!img) return;
  const H = 430;
  const w = (img.width / img.height) * H;
  ctx.save();
  ctx.globalAlpha = light ? 0.16 : 0.2;
  if (left !== null) {
    // On the left (the BJP's words are there), facing right, into the card.
    ctx.translate(left, footY - H);
  } else {
    // Mirrored: he faces left, into the card.
    ctx.translate(SIZE - 30, footY - H);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(tinted(img, w, H, light ? '#c2501a' : '#ff9933'), 0, 0, w, H);
  ctx.restore();
}

/**
 * The Hindu swastika (卐: arms turning clockwise, a dot in each quarter),
 * centred on (cx, cy), `size` across.
 */
function drawSwastika(ctx, cx, cy, size, color) {
  const a = size / 2;
  const t = size * 0.13;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = t;
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  const arm = a * 0.78;
  ctx.beginPath();
  // the cross, each arm turning clockwise at its end
  ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - arm); ctx.lineTo(cx + arm, cy - arm);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + arm, cy); ctx.lineTo(cx + arm, cy + arm);
  ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + arm); ctx.lineTo(cx - arm, cy + arm);
  ctx.moveTo(cx, cy); ctx.lineTo(cx - arm, cy); ctx.lineTo(cx - arm, cy - arm);
  ctx.stroke();
  const d = arm * 0.42;
  for (const [dx, dy] of [[-d, -d], [d, -d], [d, d], [-d, d]]) {
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, t * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/**
 * Two leaders set together, as the Modi ji and Amit Shah ji photo is: the
 * first in front, a size larger, the second behind him to the right with his
 * head a little higher. Each cut-out is a waist-up photo, background removed.
 */
function composeDuo(front, back) {
  const W = 600;
  const a = { w: W, h: (front.height / front.width) * W };
  const b = { w: W * 0.74, h: (back.height / back.width) * W * 0.74 };
  a.x = 0;
  b.x = W * 0.44;
  // The one behind stands with his head above the front leader's.
  b.y = 0;
  a.y = a.h * 0.12;
  const [c, g] = sheet(b.x + b.w, a.y + a.h);
  // A head-and-shoulders photo behind ends above the front leader's foot:
  // its cut edge fades out instead of hanging in the air.
  if (b.y + b.h < c.height - 8) g.drawImage(fadedFoot(back, b.w, b.h, b.h * 0.3), b.x, b.y, b.w, b.h);
  else g.drawImage(back, b.x, b.y, b.w, b.h);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 24; g.shadowOffsetX = 10;
  g.drawImage(front, a.x, a.y, a.w, a.h);
  g.restore();
  return c;
}

/**
 * Draws the card on `canvas` (made 1080x1080). Resolves when it is done.
 * `card` is the post's {kicker, sub, chips, highlight}, any of them optional.
 */
// No em or en dash on a card: one reads as machine-written. A dash between
// numbers is a range (a hyphen); at a line's start or end it goes; elsewhere a comma.
export function noDashes(text) {
  return String(text || '')
    .replace(/(\d)[ \t]*[—–][ \t]*(?=\d)/g, '$1-')
    .replace(/^[ \t]*[—–][ \t]*|[ \t]*[—–][ \t]*$/gm, '')
    .replace(/[ \t]*[—–][ \t]*/g, ', ')
    .replace(/,\s*,/g, ',')
    .replace(/,(\s*)([.!?।])/g, '$2');
}

// A post's words often open by saying its headline again, a little reworded. The headline is
// right above them on the card and on the slide, so that first sentence is dropped.
const wordsOf = (s) => noDashes(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);

export function dropHeadlineEcho(body, headline) {
  const text = String(body || '');
  const head = new Set(wordsOf(headline));
  if (head.size < 3) return text;
  const lines = text.split('\n');
  const at = lines.findIndex((l) => l.trim());
  if (at < 0) return text;
  const first = lines[at].trim();
  const end = /[।.!?](?=\s|$)/.exec(first);
  const sentence = end ? first.slice(0, end.index + 1) : first;
  const rest = end ? first.slice(end.index + 1).trim() : '';
  const own = new Set(wordsOf(sentence));
  let shared = 0;
  head.forEach((w) => { if (own.has(w)) shared += 1; });
  // Most of the headline's words, in a sentence that is about the headline's size.
  if (shared / head.size < 0.7 || shared / (head.size + own.size - shared) < 0.5) return text;
  const remaining = [rest, ...lines.slice(at + 1)].join('\n');
  return remaining.trim() ? remaining : text;
}

// Where the person is in a cut-out: a square from the top of the shoulders
// across, so every leader's head and shoulders fill a circle alike.
const personBoxes = new WeakMap();
function personSquare(img) {
  if (personBoxes.has(img)) return personBoxes.get(img);
  // A square picture is already a head and shoulders: shown whole.
  if (Math.abs(img.width - img.height) / img.height < 0.03) {
    const whole = { sx: 0, sy: 0, sw: img.width };
    personBoxes.set(img, whole);
    return whole;
  }
  const w = 96;
  const h = Math.max(1, Math.round((w * img.height) / img.width));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  let x0 = w; let x1 = -1; let y0 = h;
  try {
    const d = g.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (d[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
      }
    }
  } catch { /* the whole picture below */ }
  let box = { sx: 0, sy: 0, sw: Math.min(img.width, img.height) };
  if (x1 >= 0) {
    const k = img.width / w;
    const sy = y0 * k;
    const bw = (x1 - x0 + 1) * k;
    const sw = Math.max(1, Math.min(bw, img.height - sy));
    box = { sx: x0 * k + (bw - sw) / 2, sy, sw };
  }
  personBoxes.set(img, box);
  return box;
}

/** A main leader in a big circle: a ring of the accent colour, the head and shoulders inside, a glow round it. */
function drawLeaderCircle(ctx, { img, cx, cy, r, T, light }) {
  ctx.save();
  ctx.shadowColor = light ? 'rgba(122,32,8,0.38)' : 'rgba(255,153,51,0.5)';
  ctx.shadowBlur = 46; ctx.shadowOffsetY = 14;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = T.bar; ctx.fill();
  ctx.restore();
  // A thin outer ring, apart from the first.
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r + 13, 0, Math.PI * 2);
  ctx.lineWidth = 2.5; ctx.strokeStyle = light ? 'rgba(226,87,15,0.4)' : 'rgba(255,153,51,0.45)'; ctx.stroke();
  ctx.restore();
  const ri = r - 8;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, ri, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = T.teamBg; ctx.fillRect(cx - ri, cy - ri, 2 * ri, 2 * ri);
  const { sx, sy, sw } = personSquare(img);
  const d = 2 * ri;
  ctx.drawImage(img, sx, sy, sw, sw, cx - ri, cy - ri, d, d);
  ctx.restore();
}

/**
 * A leader's name on a dark plate, in white, in one line or two (three at the smallest size), so
 * whoever is in a photo can be told at a glance. Centred on `cx`, within `w`; `y` is the plate's
 * foot ('bottom') or its top ('top'). The size comes down from `max` to `min` until the name fits.
 */
function drawNamePlate(ctx, name, { cx, y, w, anchor = 'bottom', max = 19, min = 11 }) {
  const label = String(name || '').trim();
  if (!label) return;
  ctx.save();
  const pad = 7;
  const room = w - 2 * pad;
  let size = max;
  let lines = [label];
  for (; size >= min; size -= 1) {
    ctx.font = `700 ${size}px ${HIND}`;
    lines = wrap(label, room, (s) => ctx.measureText(s).width);
    if (lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= room)) break;
  }
  size = Math.max(size, min);
  ctx.font = `700 ${size}px ${HIND}`;
  const lh = size * 1.22;
  const h = lines.length * lh + 9;
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const pw = Math.min(w, textW + 2 * pad + 4);
  const y0 = anchor === 'bottom' ? y - h : y;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  roundRect(ctx, cx - pw / 2, y0, pw, h, 9);
  ctx.fillStyle = 'rgba(50,15,2,0.93)'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffb347'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, cx, y0 + 4.5 + lh * (i + 1) - size * 0.27));
  ctx.restore();
}

/** A pill across the writer's chest: for the showcase card, never the file a writer downloads. */
function drawPhotoTag(ctx, { meBox, label, light }) {
  ctx.save();
  ctx.font = `700 34px ${HIND}`;
  const tw = ctx.measureText(label).width;
  const w = tw + 44;
  const x = meBox.x + meBox.w / 2 - w / 2;
  const y = meBox.y + meBox.h * 0.5;
  roundRect(ctx, x, y, w, 62, 31);
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = light ? '#7a2008' : '#ff9933';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = light ? '#ffffff' : '#1d0b02';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 43);
  ctx.restore();
}

/** The party's lotus, large on the left (as Akhand Bharat is on the Sangh's card), a saffron glow behind it. */
function drawLotus(ctx, { logo, light, dy = 0 }) {
  if (!logo) return;
  const w = 545;
  const h = (logo.height / logo.width) * w;
  const cx = 272;
  const cy = 440 + dy;
  const lotus = tinted(logo, w, h, light ? '#d9530f' : '#ff9933');
  ctx.save();
  // Its thin line drawn thicker: laid over itself, nudged round a small circle.
  for (let a = 0; a < 8; a += 1) {
    ctx.drawImage(lotus, cx - w / 2 + Math.cos((a * Math.PI) / 4) * 2.2, cy - h / 2 + Math.sin((a * Math.PI) / 4) * 2.2, w, h);
  }
  ctx.restore();
}

/**
 * The BJP's "banner" card, as a party's event poster is laid out:
 *
 *   four leaders in square tiles, top left, each head rising out of its tile
 *   the party's lotus and name top right, level with the tiles; one leader large on the right under it
 *   the ground a poster's: pale yellow to bhagwa, silk streaks and a soft glow
 *   the lotus large in the middle, glowing
 *   the words in the left column, large: a small line, the headline, the supporting line
 *   the writer standing bottom left
 *   the saffron band at the foot: lotus, name, role, handles (drawBjpFooter)
 *
 * `front` is one waist-up cut-out (public/leaders), `team` up to four.
 */
async function drawBanner(canvas, {
  headline, body = '', card = {}, look = 'light', author = '', role = '', photo = '', front = null, team: teamSrc = null,
  frontNames = [], teamNames = [],
  placeholder = false, photoLabel = '', handles = null, format = 'square', scale = 1,
}) {
  // The banner has one look, the poster's light one (the app offers no switch for it).
  void look;
  const light = true;
  const T = LOOKS.light.bjp;
  const HT = format === 'portrait' ? PORTRAIT_H : SIZE;
  const EX = HT - SIZE;
  const hasHandles = Boolean(handles && (handles.x || handles.facebook || handles.instagram));
  // A tall band at the foot: the big leader stands behind it, so his photo never ends in mid-air.
  const footH = (EX ? 250 : 215) + (hasHandles ? 22 : 0);
  const footY = HT - footH;
  // The name and role a size larger than the classic card's, not as large as the band.
  const fk = Math.min(footH / FOOT_H, 1.3);
  canvas.width = Math.round(SIZE * scale);
  canvas.height = Math.round(HT * scale);
  const ctx = canvas.getContext('2d');
  await loadFonts();
  const mainSrc = Array.isArray(front) ? front.filter(Boolean)[0] || '' : '';
  const tileSrc = (Array.isArray(teamSrc) ? teamSrc : []).filter(Boolean).slice(0, 4);
  const [logo, mainImg, meImg, ...tileImgs] = await Promise.all([
    loadImage(PARTIES.bjp.logo), loadHd(mainSrc, scale), loadImage(photo), ...tileSrc.map((s) => loadHd(s, scale)),
  ]);
  // The tiles that loaded, each with its leader's name (a photo that failed takes its name along).
  const tiles = [];
  const tileNm = [];
  tileImgs.forEach((im, i) => { if (im) { tiles.push(im); tileNm.push(teamNames[i] || ''); } });
  RES = scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  scaleShadows(ctx);
  ctx.imageSmoothingQuality = 'high';
  const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
  const me = meImg || (placeholder ? photoPlaceholder(light) : null);

  // Colours: in light, a party poster's ground: pale yellow on the left, warm
  // in the middle, bright bhagwa on the right, soft silk streaks over it and a
  // white glow; in dark, the same in deep saffron-brown.
  const C = light
    ? { bg: ['#fff8d6', '#ffe98c', '#ffc53f', '#ff9a1a', '#f27500'], ink: '#5a1a06', head: ['#e8550c', '#b8360a'], headLine: '#ffffff',
      silk: ['rgba(255,255,255,0.55)', 'rgba(255,214,120,0.5)', 'rgba(255,120,0,0.45)'], glow: 'rgba(255,255,245,' }
    : { bg: ['#6a2208', '#4a1606', '#2a0c03', '#1a0702'], ink: '#ffe9cf', head: ['#ffb347', '#ff8a1f'], headLine: '#2a0c03',
      silk: ['rgba(255,153,51,0.22)', 'rgba(255,190,110,0.16)', 'rgba(226,97,28,0.25)'], glow: 'rgba(255,170,80,' };

  // ── Ground ──────────────────────────────────────────────────────────────
  {
    const g = ctx.createLinearGradient(0, HT * 0.15, SIZE, HT * 0.85);
    C.bg.forEach((c, i) => g.addColorStop(i / (C.bg.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, HT);
    // Silk: broad ribbons sweeping down the right half, blurred soft.
    const [sc, sg] = sheet(SIZE, HT);
    const ribbons = [
      [[460, -60], [760, 260], [900, 120], [1160, 520], 150, 0],
      [[620, -40], [860, 420], [1000, 280], [1180, 760], 110, 1],
      [[520, 380], [820, 620], [980, 560], [1200, 980], 170, 2],
      [[760, 120], [900, 520], [1080, 640], [1160, 1100], 80, 0],
    ];
    if ('filter' in sg) sg.filter = 'blur(26px)';
    sg.lineCap = 'round';
    for (const [a, b, c, d, w, k] of ribbons) {
      sg.beginPath();
      sg.moveTo(a[0], a[1] + (d[1] > 900 ? EX * 0.6 : 0));
      sg.bezierCurveTo(b[0], b[1] + EX * 0.3, c[0], c[1] + EX * 0.3, d[0], d[1] + EX * 0.6);
      sg.lineWidth = w;
      sg.strokeStyle = C.silk[k];
      sg.stroke();
    }
    ctx.drawImage(sc, 0, 0, SIZE, HT);
    // A white glow high in the middle, and a bright flare low on the right.
    const glowAt = (x, y, r, a) => {
      const gl = ctx.createRadialGradient(x, y, 0, x, y, r);
      gl.addColorStop(0, `${C.glow}${a})`);
      gl.addColorStop(0.45, `${C.glow}${a * 0.45})`);
      gl.addColorStop(1, `${C.glow}0)`);
      ctx.fillStyle = gl;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    glowAt(470, 150 + EX * 0.1, 420, light ? 0.85 : 0.35);
    glowAt(SIZE - 70, HT * 0.58, 280, light ? 0.6 : 0.25);
  }

  // The big leader's place, right: his head under the party's badge, his foot
  // behind the band at the bottom.
  // The tiles' row (top left), which the party's name (top right) keeps level with.
  const TILE_S = 112;
  const TILE_TOP = 80;
  const TILE_OVER = 40; // how far a head rises above its tile
  const TILE_L = 28;
  const TILE_GAP = 12;
  const BADGE_BOTTOM = TILE_TOP + TILE_S;
  let lead = null;
  if (mainImg) {
    const s = Math.min((footY + 40 - BADGE_BOTTOM - 10) / mainImg.height, 620 / mainImg.width);
    lead = { w: mainImg.width * s, h: mainImg.height * s };
    lead.x = SIZE + 40 - lead.w;
    lead.y = footY + 40 - lead.h;
  }
  // The lotus large in the card's middle, glowing, behind the words and the leader.
  if (logo) {
    const lw = 700 + EX * 0.2;
    const lh = (logo.height / logo.width) * lw;
    const lcx = SIZE / 2;
    const lcy = footY / 2 + 20;
    const halo = ctx.createRadialGradient(lcx, lcy, 0, lcx, lcy, lw * 0.62);
    halo.addColorStop(0, light ? 'rgba(255,255,235,0.9)' : 'rgba(255,153,51,0.35)');
    halo.addColorStop(0.5, light ? 'rgba(255,214,140,0.45)' : 'rgba(255,120,30,0.14)');
    halo.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(lcx - lw, lcy - lw, lw * 2, lw * 2);
    const lotus = tinted(logo, lw, lh, light ? '#f07a1a' : '#ff9933');
    ctx.save();
    ctx.globalAlpha = light ? 0.34 : 0.3;
    ctx.shadowColor = light ? 'rgba(255,140,30,0.9)' : 'rgba(255,170,70,0.9)';
    ctx.shadowBlur = 36;
    // Its thin line drawn thicker: laid over itself round a small circle.
    for (let a = 0; a < 8; a += 1) {
      ctx.drawImage(lotus, lcx - lw / 2 + Math.cos((a * Math.PI) / 4) * 2.5, lcy - lh / 2 + Math.sin((a * Math.PI) / 4) * 2.5, lw, lh);
    }
    ctx.restore();
  }

  // ── The big leader, right ───────────────────────────────────────────────
  if (lead) {
    ctx.save();
    ctx.shadowColor = 'rgba(80,25,0,0.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.drawImage(fadedFoot(mainImg, lead.w, lead.h, 40), lead.x, lead.y, lead.w, lead.h);
    ctx.restore();
    // His name, on the part of him that shows, above the band.
    drawNamePlate(ctx, frontNames[0], { cx: (lead.x + SIZE) / 2, y: footY - 26, w: Math.min(340, SIZE - lead.x - 30), anchor: 'bottom', max: 28, min: 18 });
  }

  // ── The party, top right, level with the tiles: the lotus as tall as a
  // tile and the head above it, its name and its line beside it, on the ground itself (no box).
  {
    const name = PARTIES.bjp.name;
    const line = PARTIES.bjp.line;
    // As tall as the tiles with the heads above them.
    const R = (TILE_S + TILE_OVER) / 2;
    const cy = TILE_TOP - TILE_OVER + R;
    let ns = 60;
    let ls = 40;
    // Centred in the room right of the tiles: the whole width with none, the
    // right end with four.
    const from = tiles.length ? TILE_L + tiles.length * (TILE_S + TILE_GAP) - TILE_GAP + 24 : 30;
    const avail = SIZE - 30 - from;
    const room = Math.min(520, avail - 2 * R - 18);
    while (ns > 30 && width(`700 ${ns}px ${HIND}`, name) > room) ns -= 1;
    while (ls > 22 && width(`700 ${ls}px ${HIND}`, line) > room) ls -= 1;
    const tw = Math.max(width(`700 ${ns}px ${HIND}`, name), width(`700 ${ls}px ${HIND}`, line));
    const x0 = from + Math.max(0, (avail - (2 * R + 18 + tw)) / 2);
    const lcx = x0 + R;
    const tx = x0 + 2 * R + 18;
    ctx.save();
    ctx.shadowColor = 'rgba(80,25,0,0.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.beginPath(); ctx.arc(lcx, cy, R, 0, Math.PI * 2); ctx.fillStyle = '#ff9933'; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(lcx, cy, R - 5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    if (logo) {
      const lw = (R - 5) * 1.5;
      const lh = (logo.height / logo.width) * lw;
      const lotus = tinted(logo, lw, lh, '#e2611c');
      for (let a = 0; a < 8; a += 1) ctx.drawImage(lotus, lcx - lw / 2 + Math.cos((a * Math.PI) / 4) * 1.3, cy - lh / 2 + 4 + Math.sin((a * Math.PI) / 4) * 1.3, lw, lh);
    }
    // The name and the line together as tall as the tile, centred on it.
    const blockH = ns * 0.95 + 14 + ls;
    const top = cy - blockH / 2;
    ctx.textAlign = 'left';
    ctx.save();
    ctx.shadowColor = light ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10;
    ctx.fillStyle = light ? '#5a1a06' : '#ffffff';
    ctx.font = `700 ${ns}px ${HIND}`;
    ctx.fillText(name, tx, top + ns * 0.82);
    ctx.fillStyle = light ? '#c2410c' : '#ffb347';
    ctx.font = `700 ${ls}px ${HIND}`;
    ctx.fillText(line, tx, top + ns * 0.95 + 14 + ls * 0.82);
    ctx.restore();
  }

  // Party stripe.
  ['#ff9933', '#ffffff', '#138808'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((i * SIZE) / 3, 0, SIZE / 3 + 1, 10); });

  // ── Four leaders in square tiles, heads out of the top ──────────────────
  const S = TILE_S;
  const GAP = TILE_GAP;
  const OVER = TILE_OVER;
  const tileTop = TILE_TOP;
  let tx = TILE_L;
  tiles.forEach((img, ti) => {
    ctx.save();
    ctx.shadowColor = 'rgba(80,25,0,0.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    roundRect(ctx, tx, tileTop, S, S, 10);
    const tg = ctx.createLinearGradient(0, tileTop, 0, tileTop + S);
    tg.addColorStop(0, '#ffb347'); tg.addColorStop(1, '#e2611c');
    ctx.fillStyle = tg; ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, tx, tileTop, S, S, 10);
    ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.restore();
    // The person large: arms cut at the tile's sides, the head's top OVER above it.
    const { sx: bx, sy: by, sw } = personSquare(img);
    const k = (S * 1.5) / sw;
    const dx = tx + S / 2 - (bx + sw / 2) * k;
    const dy = tileTop - OVER - by * k;
    ctx.save();
    // Open above the tile (the head), closed at its sides below the top and at its foot.
    ctx.beginPath();
    ctx.rect(tx + 2, tileTop - OVER - 4, S - 4, S + OVER + 2);
    ctx.clip();
    ctx.drawImage(img, dx, dy, img.width * k, img.height * k);
    ctx.restore();
    drawNamePlate(ctx, tileNm[ti], { cx: tx + S / 2, y: tileTop + S - 5, w: S - 8, anchor: 'bottom', max: 17, min: 11 });
    tx += S + GAP;
  });

  // ── The writer, bottom left, standing on the footer ─────────────────────
  let meBox = null;
  if (me) {
    const s = Math.min((470 + EX * 0.3) / me.height, 330 / me.width);
    meBox = { w: me.width * s, h: me.height * s, standing: true, x: 12 };
    meBox.y = HT - meBox.h;
  }

  // ── The words, centred in the left column, as large as the room allows ──
  // No box: the small line, the headline large, the supporting line under it,
  // all between the tiles and the writer's head; across the card when no leader stands on the right.
  const colL = mainImg ? 28 : 60;
  const colW = mainImg ? 560 : SIZE - 120;
  const mid = colL + colW / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Always under the row of the tiles and the party's name, with tiles or without.
  const top = TILE_TOP + TILE_S + 26;
  const bottom = (meBox ? meBox.y + 6 : footY - 30) - 12;
  const kicker = noDashes(card.kicker || PARTIES.bjp.kicker);
  const firstPara = noDashes(String(dropHeadlineEcho(body, headline) || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || '');
  const subText = noDashes(card.sub || '') || firstPara;
  const measure = (font) => (sz, s) => width(`700 ${sz}px ${font}`, s);
  const layout = (withSub) => {
    const k = fit(kicker, { width: colW - 20, height: 92, max: 40, min: 28, lineHeight: 1.25, measureAt: measure(HIND) });
    const kLines = k.lines.slice(0, 2);
    const kH = kLines.length * k.size * 1.25 + 10;
    const sub = withSub && subText
      ? fit(subText, { width: colW - 20, height: 150, max: 42, min: 30, lineHeight: 1.25, measureAt: measure(HIND) })
      : null;
    const sH = sub ? Math.min(sub.lines.length, 3) * sub.size * 1.25 + 18 : 0;
    // A little smaller with one leader or none on top; never wider than the column with its white edge.
    const hw = colW - 24;
    const h = fit(headline, { width: hw, height: bottom - top - kH - sH, max: tiles.length > 1 ? 150 : 126, min: 56, lineHeight: 1.02, measureAt: measure(KHAND) });
    const hLines = balance(h.lines, hw, (x) => width(`700 ${h.size}px ${KHAND}`, x)).slice(0, 5);
    return { k, kLines, kH, sub, sH, h, hLines, total: kH + hLines.length * h.size * 1.02 + sH };
  };
  // The supporting line only when the headline stays large with it.
  let L = layout(true);
  if (L.sub && L.h.size < 92) L = layout(false);
  let y = top + Math.max(0, (bottom - top - L.total) / 2);

  ctx.fillStyle = C.ink;
  ctx.font = `700 ${L.k.size}px ${HIND}`;
  L.kLines.forEach((l) => { y += L.k.size * 1.25; ctx.fillText(l, mid, y - L.k.size * 0.25); });
  y += 10;

  // The headline: Khand, large, saffron-red with a white edge, as a poster's name is.
  ctx.font = `700 ${L.h.size}px ${KHAND}`;
  ctx.lineJoin = 'round';
  L.hLines.forEach((l) => {
    y += L.h.size * 1.02;
    const by = y - L.h.size * 0.16;
    ctx.save();
    ctx.shadowColor = 'rgba(80,25,0,0.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.lineWidth = L.h.size * 0.11; ctx.strokeStyle = C.headLine; ctx.strokeText(l, mid, by);
    ctx.restore();
    const hg = ctx.createLinearGradient(0, by - L.h.size * 0.8, 0, by);
    hg.addColorStop(0, C.head[0]); hg.addColorStop(1, C.head[1]);
    ctx.fillStyle = hg;
    ctx.fillText(l, mid, by);
  });

  if (L.sub) {
    y += 18;
    ctx.fillStyle = C.ink;
    ctx.font = `700 ${L.sub.size}px ${HIND}`;
    balance(L.sub.lines, colW - 20, (x) => width(`700 ${L.sub.size}px ${HIND}`, x)).slice(0, 3)
      .forEach((l) => { y += L.sub.size * 1.25; ctx.fillText(l, mid, y - L.sub.size * 0.25); });
  }

  // The writer's photo and the saffron band.
  drawBjpFooter(ctx, { T, footY, footH, HT, fk, me, meBox, light, logo, author, role, handles, photoLabel, meImg });
  ctx.textAlign = 'left';
}

// The opposition's card ('attack'): one layout, the colours of the party the story is about.
// Congress: a blue ground, the hand crossed out; the Samajwadi Party: a red ground, the cycle crossed out.
export const AGAINST = {
  congress: {
    ground: ['#08163d', '#10307a', '#1d52c2', '#0b1f55'], glow: 'rgba(130,175,255,',
    symbol: '/party-symbols/inc-hand.webp', symbolAlpha: 0.22, cross: '#ff3b30', crossAlpha: 0.42,
    bars: [{ bg: '#d7141a', ink: '#ffffff', edge: '#ffffff' }, { bg: '#ffffff', ink: '#10307a', edge: '#ffd60a' }, { bg: '#ffd60a', ink: '#14213d', edge: '#ffffff' }],
    strip: '#08163d', stripInk: '#ffd60a',
  },
  samajwadi: {
    ground: ['#3a0505', '#8a0e0e', '#d02323', '#560909'], glow: 'rgba(255,175,150,',
    symbol: '/party-symbols/sp-cycle.webp', symbolAlpha: 0.2, cross: '#ffffff', crossAlpha: 0.26,
    bars: [{ bg: '#ffffff', ink: '#b01212', edge: '#ffd60a' }, { bg: '#0f7a2a', ink: '#ffffff', edge: '#ffffff' }, { bg: '#ffd60a', ink: '#2a0505', edge: '#ffffff' }],
    strip: '#3a0505', stripInk: '#ffd60a',
  },
};

/**
 * The BJP's card for a story about the opposition, as a party's attack poster is laid out:
 *
 *   the party's lotus and name in the middle at the top
 *   the ground in the colours of the party it is about, a slanted light across it
 *   that party's symbol, large, faint, behind everything, with a cross over it
 *   the writer standing large on the left, on the band at the foot
 *   the headline on the right, large, each line on a slanted bar, as a poster's shout is
 *   a closing line on a dark bar under it
 *   the saffron band at the foot: name, role, handles (drawBjpFooter)
 */
async function drawAttack(canvas, {
  headline, body = '', card = {}, author = '', role = '', photo = '', against = 'congress',
  placeholder = false, photoLabel = '', handles = null, format = 'square', scale = 1, split = false, speaker = '',
}) {
  const A = AGAINST[against] || AGAINST.congress;
  const T = LOOKS.light.bjp;
  const HT = format === 'portrait' ? PORTRAIT_H : SIZE;
  const EX = HT - SIZE;
  const hasHandles = Boolean(handles && (handles.x || handles.facebook || handles.instagram));
  const footH = (EX ? 250 : 215) + (hasHandles ? 22 : 0);
  const footY = HT - footH;
  const fk = Math.min(footH / FOOT_H, 1.3);
  canvas.width = Math.round(SIZE * scale);
  canvas.height = Math.round(HT * scale);
  const ctx = canvas.getContext('2d');
  await loadFonts();
  const [logo, meImg, sym] = await Promise.all([loadImage(PARTIES.bjp.logo), loadImage(photo), loadImage(A.symbol)]);
  RES = scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  scaleShadows(ctx);
  ctx.imageSmoothingQuality = 'high';
  const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
  const me = meImg || (placeholder ? photoPlaceholder(true) : null);

  // ── The party's mark and name, in the middle at the top ──────────────────
  const R = 46;
  const hcy = 24 + R + 4;
  const headerBottom = hcy + R + 20;

  // ── Ground ──────────────────────────────────────────────────────────────
  {
    const g = ctx.createLinearGradient(0, 0, SIZE, HT);
    A.ground.forEach((c, i) => g.addColorStop(i / (A.ground.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, HT);
    // A slanted light across it, and two softer bands, as a poster's ground has.
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, SIZE, HT); ctx.clip();
    [[-120, 300, 0.07], [260, 150, 0.05], [640, 220, 0.06]].forEach(([x, w, a]) => {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      ctx.beginPath();
      ctx.moveTo(x + 420, 0); ctx.lineTo(x + 420 + w, 0); ctx.lineTo(x + w - 260, HT); ctx.lineTo(x - 260, HT);
      ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    const glowAt = (x, y, r, a) => {
      const gl = ctx.createRadialGradient(x, y, 0, x, y, r);
      gl.addColorStop(0, `${A.glow}${a})`);
      gl.addColorStop(1, `${A.glow}0)`);
      ctx.fillStyle = gl;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    glowAt(SIZE / 2, hcy, 460, 0.5);
    glowAt(240, footY - 160, 360, 0.4);
  }

  // ── The party's symbol, large and faint, crossed out ────────────────────
  if (sym) {
    const boxW = 700;
    const boxH = footY - headerBottom - 20;
    const s = Math.min(boxW / sym.width, boxH / sym.height);
    const w = sym.width * s;
    const h = sym.height * s;
    const cx = SIZE * 0.6;
    const cy = headerBottom + 10 + boxH / 2;
    ctx.save();
    ctx.globalAlpha = A.symbolAlpha;
    ctx.drawImage(tinted(sym, w, h, '#ffffff'), cx - w / 2, cy - h / 2, w, h);
    ctx.restore();
    // The cross: two broad strokes over the symbol, translucent, round ended.
    ctx.save();
    ctx.globalAlpha = A.crossAlpha;
    ctx.strokeStyle = A.cross;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.min(w, h) * 0.12;
    const px = w * 0.46;
    const py = h * 0.46;
    ctx.beginPath();
    ctx.moveTo(cx - px, cy - py); ctx.lineTo(cx + px, cy + py);
    ctx.moveTo(cx + px, cy - py); ctx.lineTo(cx - px, cy + py);
    ctx.stroke();
    ctx.restore();
  }

  // ── The BJP, in the middle at the top: the lotus on a white disc, the name and the line ──
  {
    const name = PARTIES.bjp.name;
    const line = PARTIES.bjp.line;
    let ns = 56;
    let ls = 32;
    const room = SIZE - 2 * 60 - (2 * R + 20);
    while (ns > 34 && width(`700 ${ns}px ${HIND}`, name) > room) ns -= 1;
    while (ls > 22 && width(`600 ${ls}px ${HIND}`, line) > room) ls -= 1;
    const tw = Math.max(width(`700 ${ns}px ${HIND}`, name), width(`600 ${ls}px ${HIND}`, line));
    const x0 = (SIZE - (2 * R + 20 + tw)) / 2;
    const lcx = x0 + R;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.beginPath(); ctx.arc(lcx, hcy, R, 0, Math.PI * 2); ctx.fillStyle = '#ff9933'; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(lcx, hcy, R - 5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    if (logo) {
      const lw = (R - 5) * 1.5;
      const lh = (logo.height / logo.width) * lw;
      const lotus = tinted(logo, lw, lh, '#e2611c');
      for (let a = 0; a < 8; a += 1) ctx.drawImage(lotus, lcx - lw / 2 + Math.cos((a * Math.PI) / 4) * 1.3, hcy - lh / 2 + 4 + Math.sin((a * Math.PI) / 4) * 1.3, lw, lh);
    }
    // The two lines together as tall as the disc, centred on it.
    const blockH = ns * 0.95 + 8 + ls;
    const top = hcy - blockH / 2;
    const tx = x0 + 2 * R + 20;
    ctx.textAlign = 'left';
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${ns}px ${HIND}`;
    ctx.fillText(name, tx, top + ns * 0.82);
    ctx.fillStyle = '#ffcf70';
    ctx.font = `600 ${ls}px ${HIND}`;
    ctx.fillText(line, tx, top + ns * 0.95 + 8 + ls * 0.82);
    ctx.restore();
  }
  // Party stripe.
  ['#ff9933', '#ffffff', '#138808'].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect((i * SIZE) / 3, 0, SIZE / 3 + 1, 10); });

  // ── The writer, large on the left, standing on the band ─────────────────
  let meBox = null;
  if (me) {
    const s = Math.min((660 + EX * 0.55) / me.height, 490 / me.width, (HT - headerBottom - 14) / me.height);
    meBox = { w: me.width * s, h: me.height * s, standing: true, x: 6 };
    meBox.y = HT - meBox.h;
  }

  // ── The headline: each line on a slanted bar, large, on the right ──────
  const colL = meBox ? meBox.x + meBox.w - 26 : 44;
  const colR = SIZE - 30;
  const colW = colR - colL;
  const mid = colL + colW / 2;
  let top = headerBottom + 14;
  const bottom = footY - 30;
  const measure = (font) => (sz, s) => width(`700 ${sz}px ${font}`, s);

  // ── Their claim over our answer (a split card) ──────────────────────────
  // The top half is what the other party said, in a light panel, with its own label; the answer
  // (the headline, on its bars) follows under a second label. Only when the post gave the claim.
  const claimText = split ? noDashes(card.claim || '').trim() : '';
  if (claimText) {
    const pad = 20;
    const pillH = 38;
    const cf = fit(`“${claimText}”`, { width: colW - 2 * pad - 8, height: 150, max: 40, min: 26, lineHeight: 1.3, measureAt: measure(HIND) });
    const cLines = balance(cf.lines, colW - 2 * pad - 8, (x) => width(`700 ${cf.size}px ${HIND}`, x)).slice(0, 4);
    const panelH = pad + pillH + 10 + cLines.length * cf.size * 1.3 + pad;
    const px = colL;
    const py = top;
    const bar0 = A.bars[0];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
    roundRect(ctx, px, py, colW, panelH, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = bar0.bg === '#ffffff' ? A.ground[2] : bar0.bg;
    roundRect(ctx, px, py, 10, panelH, 5); ctx.fill();
    // The label: who said it ("राहुल गांधी का दावा"), or "उनका दावा" when the speaker is not known.
    let label = speaker ? `${speaker} का दावा` : 'उनका दावा';
    ctx.font = `700 24px ${HIND}`;
    if (ctx.measureText(label).width + 36 > colW - 2 * pad - 12) label = speaker ? `${speaker.split(' ').slice(-2).join(' ')} का दावा` : label;
    ctx.font = `700 24px ${HIND}`;
    const lw = ctx.measureText(label).width + 36;
    ctx.fillStyle = bar0.bg === '#ffffff' ? A.ground[2] : bar0.bg;
    roundRect(ctx, px + pad + 6, py + pad, lw, pillH, pillH / 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(label, px + pad + 6 + 18, py + pad + pillH * 0.7);
    // The claim.
    ctx.fillStyle = '#14213d';
    ctx.font = `700 ${cf.size}px ${HIND}`;
    cLines.forEach((l, i) => ctx.fillText(l, px + pad + 6, py + pad + pillH + 10 + cf.size * 1.3 * (i + 1) - cf.size * 0.28));
    // The answer's label, centred over the bars.
    const aLabel = 'हमारा जवाब';
    const ay = py + panelH + 16;
    ctx.font = `700 26px ${HIND}`;
    const aw = ctx.measureText(aLabel).width + 44;
    const ax = colL + colW / 2 - aw / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
    roundRect(ctx, ax, ay, aw, 42, 21);
    ctx.fillStyle = A.strip; ctx.fill();
    ctx.restore();
    ctx.lineWidth = 3; ctx.strokeStyle = A.stripInk; roundRect(ctx, ax, ay, aw, 42, 21); ctx.stroke();
    ctx.fillStyle = A.stripInk;
    ctx.textAlign = 'center';
    ctx.fillText(aLabel, colL + colW / 2, ay + 30);
    top = ay + 42 + 14;
  }
  // The closing line: the card's own, else the post's first full sentence (never a cut paragraph).
  const firstWords = noDashes(String(dropHeadlineEcho(body, headline) || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || '');
  const stripText = noDashes(card.sub || '') || (/^.*?[।.!?](?=\s|$)/.exec(firstWords)?.[0] ?? firstWords);
  const layout = (withStrip) => {
    const strip = withStrip && stripText
      ? fit(stripText, { width: colW - 70, height: 96, max: 34, min: 26, lineHeight: 1.25, measureAt: measure(HIND) })
      : null;
    const sLines = strip ? balance(strip.lines, colW - 70, (x) => width(`700 ${strip.size}px ${HIND}`, x)).slice(0, 2) : [];
    const sH = strip ? sLines.length * strip.size * 1.25 + 30 : 0;
    const hw = colW - 64;
    const h = fit(headline, { width: hw, height: bottom - top - sH - 20, max: 112, min: 54, lineHeight: 1.3, measureAt: measure(KHAND) });
    const hLines = balance(h.lines, hw, (x) => width(`700 ${h.size}px ${KHAND}`, x)).slice(0, 6);
    // Room above the letters for a matra or a nasal dot, so none touches the bar's edge.
    const barH = h.size * 1.2;
    return { strip, sLines, sH, h, hLines, barH, total: hLines.length * (barH + 9) + (sH ? sH + 14 : 0) };
  };
  let L = layout(true);
  if (L.strip && L.h.size < 70) L = layout(false);
  let y = top + Math.max(0, (bottom - top - L.total) / 2);
  const skew = 0.2;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  L.hLines.forEach((line, i) => {
    const bar = A.bars[i % A.bars.length];
    ctx.font = `700 ${L.h.size}px ${KHAND}`;
    const bw = Math.min(colW, ctx.measureText(line).width + 56);
    const x = mid - bw / 2;
    const k = L.barH * skew;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
    ctx.beginPath();
    ctx.moveTo(x + k, y); ctx.lineTo(x + bw + k, y); ctx.lineTo(x + bw, y + L.barH); ctx.lineTo(x, y + L.barH); ctx.closePath();
    ctx.fillStyle = bar.bg; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = bar.edge; ctx.stroke();
    ctx.restore();
    // The words lean with the bar.
    ctx.save();
    ctx.translate(mid + k / 2, y + L.barH * 0.83);
    ctx.transform(1, 0, -skew, 1, 0, 0);
    ctx.fillStyle = bar.ink;
    ctx.font = `700 ${L.h.size}px ${KHAND}`;
    ctx.fillText(line, 0, 0);
    ctx.restore();
    y += L.barH + 9;
  });
  if (L.strip) {
    y += 14;
    ctx.font = `700 ${L.strip.size}px ${HIND}`;
    const sw = Math.min(colW, Math.max(...L.sLines.map((l) => ctx.measureText(l).width)) + 52);
    const x = mid - sw / 2;
    const k = L.sH * 0.08;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.moveTo(x + k, y); ctx.lineTo(x + sw + k, y); ctx.lineTo(x + sw, y + L.sH); ctx.lineTo(x, y + L.sH); ctx.closePath();
    ctx.fillStyle = A.strip; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 4; ctx.strokeStyle = A.stripInk; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = A.stripInk;
    ctx.font = `700 ${L.strip.size}px ${HIND}`;
    L.sLines.forEach((l, i) => ctx.fillText(l, mid + k / 2, y + 15 + L.strip.size * 1.25 * (i + 1) - L.strip.size * 0.3));
  }

  // The writer's photo and the saffron band.
  drawBjpFooter(ctx, { T, footY, footH, HT, fk, me, meBox, light: true, logo, author, role, handles, photoLabel, meImg });
  ctx.textAlign = 'left';
}

// The platforms' own marks beside the writer's handles (Simple Icons, CC0; 24 x 24 paths).
const HANDLE_PATHS = {
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  facebook: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  instagram: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.668 1.0745-1.3373 1.3795-2.1279.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077',
};

/**
 * A platform's own mark, D across, its top left at (x, y): X white on a black
 * disc, Facebook's blue disc with its f, Instagram's glyph white on its
 * purple-to-orange rounded square.
 */
function drawHandleIcon(ctx, platform, x, y, D) {
  const d = HANDLE_PATHS[platform];
  if (!d || typeof Path2D === 'undefined') return;
  const mark = (size, color) => {
    ctx.save();
    ctx.translate(x + (D - size) / 2, y + (D - size) / 2);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = color;
    ctx.fill(new Path2D(d));
    ctx.restore();
  };
  if (platform === 'facebook') {
    // The mark is the blue disc itself; white shows through the f.
    ctx.beginPath(); ctx.arc(x + D / 2, y + D / 2, D * 0.46, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    mark(D, '#1877F2');
    return;
  }
  if (platform === 'instagram') {
    const g = ctx.createRadialGradient(x + D * 0.3, y + D * 1.05, 0, x + D * 0.3, y + D * 1.05, D * 1.3);
    g.addColorStop(0, '#fdf497'); g.addColorStop(0.1, '#fdf497'); g.addColorStop(0.45, '#fd5949'); g.addColorStop(0.6, '#d6249f'); g.addColorStop(0.9, '#285AEB');
    roundRect(ctx, x, y, D, D, D * 0.28);
    ctx.fillStyle = g; ctx.fill();
    mark(D * 0.66, '#ffffff');
    return;
  }
  ctx.beginPath(); ctx.arc(x + D / 2, y + D / 2, D / 2, 0, Math.PI * 2); ctx.fillStyle = '#000000'; ctx.fill();
  mark(D * 0.56, '#ffffff');
}

/** The party's lotus in a white disc inside a saffron-and-green ring. */
function drawLotusSeal(ctx, { logo, cx, cy, r }) {
  ctx.save();
  ctx.shadowColor = 'rgba(90,30,0,0.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.restore();
  const w = Math.max(5, r * 0.09);
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.arc(cx, cy, r - w / 2, Math.PI * 0.98, Math.PI * 2.02); ctx.strokeStyle = '#f47b20'; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - w / 2, Math.PI * 0.02, Math.PI * 0.98); ctx.strokeStyle = '#138808'; ctx.stroke();
  if (logo) {
    const lw = r * 1.18;
    const lh = (logo.height / logo.width) * lw;
    const lotus = tinted(logo, lw, lh, '#1d1d1d');
    for (let a = 0; a < 8; a += 1) ctx.drawImage(lotus, cx - lw / 2 + Math.cos((a * Math.PI) / 4) * 1.2, cy - lh / 2 + r * 0.04 + Math.sin((a * Math.PI) / 4) * 1.2, lw, lh);
  }
}

/**
 * The BJP's "stage" card, as a party's greeting poster is laid out:
 *
 *   the leaders across the top: Modi ji in the middle, larger; four set leaders and the writer's two either side
 *   the lotus in a saffron-and-green ring, over a wide cream card
 *   on the card: the headline large in red, the kicker on a saffron ribbon, the supporting line
 *   the writer bottom left, as large as on the other cards
 *   beside the writer: the lotus, the name in red, the role, the handles
 *   Shri Ram Janmabhoomi Mandir faint in the background, low on the right; a saffron band at the foot
 *
 * One look (light). `front` is the middle leader, `team` the rest in order; waist-up cut-outs (public/leaders).
 */
const RAM_MANDIR = '/post-card/ram-mandir.webp';

async function drawStage(canvas, {
  headline, body = '', card = {}, author = '', role = '', photo = '', front = null, team: teamSrc = null,
  frontNames = [], teamNames = [],
  placeholder = false, photoLabel = '', handles = null, format = 'square', scale = 1,
}) {
  const HT = format === 'portrait' ? PORTRAIT_H : SIZE;
  const tall = HT > SIZE;
  // Where things go: the tall card has more room; the square is the same, closer.
  const L = tall
    ? { tileS: 124, bigS: 166, tileY: 30, gap: 12, sealY: 318, sealR: 88, cardTop: 368, cardBottom: 920, bandH: 32, meH: 580, meW: 440, meX: 56 }
    : { tileS: 114, bigS: 150, tileY: 24, gap: 10, sealY: 268, sealR: 72, cardTop: 306, cardBottom: 716, bandH: 28, meH: 460, meW: 360, meX: 44 };
  canvas.width = Math.round(SIZE * scale);
  canvas.height = Math.round(HT * scale);
  const ctx = canvas.getContext('2d');
  await loadFonts();
  const tileSrc = (Array.isArray(teamSrc) ? teamSrc : []).filter(Boolean).slice(0, 6);
  // The leader in the middle tile, larger (Modi ji on this card; data/bjpLeaders.stageLeaders).
  const midSrc = Array.isArray(front) ? front.filter(Boolean)[0] || '' : '';
  const [logo, meImg, mandir, midImg, ...tileImgs] = await Promise.all([
    loadImage(PARTIES.bjp.logo), loadImage(photo), loadImage(RAM_MANDIR), loadHd(midSrc, scale), ...tileSrc.map((s) => loadHd(s, scale)),
  ]);
  const tiles = [];
  const tileNm = [];
  tileImgs.forEach((im, i) => { if (im) { tiles.push(im); tileNm.push(teamNames[i] || ''); } });
  RES = scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  scaleShadows(ctx);
  ctx.imageSmoothingQuality = 'high';
  const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
  const me = meImg || (placeholder ? photoPlaceholder(true) : null);
  // The writer's head is where the card's words must end; the card ends a little
  // below it, so no empty card stands behind the photo.
  const meTop = me ? HT - Math.min(L.meH / me.height, L.meW / me.width) * me.height : Infinity;
  const cardBottom = Math.min(L.cardBottom, meTop + (tall ? 70 : 56));
  const RED = '#e5401b';
  const INK = '#4a1a08';

  // ── Ground: warm peach, rally flags faint behind, white low down ────────
  {
    const g = ctx.createLinearGradient(0, 0, 0, HT);
    g.addColorStop(0, '#f9c79c'); g.addColorStop(0.45, '#f6b583'); g.addColorStop(0.78, '#fbd9bb'); g.addColorStop(1, '#fff4ea');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, HT);
    const [fc, fg] = sheet(SIZE, HT);
    if ('filter' in fg) fg.filter = 'blur(10px)';
    const flags = [[60, 300, 0.2], [240, 230, -0.1], [760, 220, 0.15], [930, 320, -0.2], [520, 170, 0.05], [30, 560, -0.15], [990, 560, 0.1]];
    for (const [fx, fy, a] of flags) {
      fg.save(); fg.translate(fx, fy * (HT / SIZE)); fg.rotate(a);
      fg.fillStyle = 'rgba(226,97,28,0.28)';
      fg.fillRect(-4, 0, 8, 260);
      fg.beginPath(); fg.moveTo(4, 0); fg.lineTo(150, 30); fg.lineTo(150, 100); fg.lineTo(4, 80); fg.closePath();
      fg.fillStyle = 'rgba(240,110,30,0.32)'; fg.fill();
      fg.restore();
    }
    ctx.drawImage(fc, 0, 0, SIZE, HT);
    const cy = (L.cardTop + cardBottom) / 2;
    const glow = ctx.createRadialGradient(SIZE / 2, cy, 0, SIZE / 2, cy, 680);
    glow.addColorStop(0, 'rgba(255,248,236,0.75)'); glow.addColorStop(1, 'rgba(255,248,236,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, SIZE, HT);
  }

  // Shri Ram Mandir in the background, large and faint, low on the right.
  if (mandir) {
    const w = tall ? 900 : 780;
    const h = (mandir.height / mandir.width) * w;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.drawImage(fadedFoot(mandir, w, h, h * 0.25), SIZE + 40 - w, HT - L.bandH + 10 - h, w, h);
    ctx.restore();
  }

  // ── The leaders across the top: the middle one larger, the rest either side ──
  {
    const S = L.tileS;
    const B = midImg ? L.bigS : 0;
    // Split as the list comes (data/bjpLeaders.stageLeaders): the writer's first
    // and two set leaders on the left, the other two set and the writer's second on the right.
    const half = Math.ceil(tiles.length / 2);
    const row = [
      ...tiles.slice(0, half).map((img, i) => [img, S, tileNm[i]]),
      ...(midImg ? [[midImg, B, frontNames[0] || '']] : []),
      ...tiles.slice(half).map((img, i) => [img, S, tileNm[half + i]]),
    ];
    const total = row.reduce((a, [, z]) => a + z, 0) + Math.max(0, row.length - 1) * L.gap;
    const base = L.tileY + Math.max(S, B); // every tile stands on one line
    let x = (SIZE - total) / 2;
    row.forEach(([img, Z, nm]) => {
      const y = base - Z;
      ctx.save();
      ctx.shadowColor = 'rgba(90,30,0,0.3)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 4, y - 4, Z + 8, Z + 8);
      ctx.restore();
      const tg = ctx.createLinearGradient(0, y, 0, y + Z);
      tg.addColorStop(0, '#fbd3a8'); tg.addColorStop(1, '#f08a3c');
      ctx.fillStyle = tg;
      ctx.fillRect(x, y, Z, Z);
      const { sx: bx, sy: by, sw } = personSquare(img);
      const k = (Z * 1.22) / sw;
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, Z, Z); ctx.clip();
      ctx.drawImage(img, x + Z / 2 - (bx + sw / 2) * k, y + Z * 0.06 - by * k, img.width * k, img.height * k);
      ctx.restore();
      drawNamePlate(ctx, nm, { cx: x + Z / 2, y: y + Z - 4, w: Z - 6, anchor: 'bottom', max: Z > L.tileS ? 21 : 18, min: 11 });
      x += Z + L.gap;
    });
  }

  // ── The cream card, wide; the seal over its top edge ────────────────────
  const cL = 90;
  const cR = SIZE - 90;
  ctx.save();
  ctx.shadowColor = 'rgba(110,40,0,0.28)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
  roundRect(ctx, cL, L.cardTop, cR - cL, cardBottom - L.cardTop, 20);
  const cg = ctx.createLinearGradient(0, L.cardTop, 0, cardBottom);
  cg.addColorStop(0, '#fff6ea'); cg.addColorStop(1, '#fde9d2');
  ctx.fillStyle = cg; ctx.fill();
  ctx.restore();
  drawLotusSeal(ctx, { logo, cx: SIZE / 2, cy: L.sealY, r: L.sealR });

  // ── On the card: the headline, the ribbon, the supporting line ──────────
  {
    const top = L.sealY + L.sealR + 10;
    // The words end above the writer's head, which stands over the card's corner.
    const bottom = Math.min(cardBottom - 24, meTop - 6);
    const w = cR - cL - 80;
    const mid = SIZE / 2;
    const kicker = noDashes(card.kicker || PARTIES.bjp.kicker);
    const firstPara = noDashes(String(dropHeadlineEcho(body, headline) || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || '');
    const subText = noDashes(card.sub || '') || firstPara;
    const lay = (withSub) => {
      let ks = tall ? 54 : 48;
      while (ks > 28 && width(`700 ${ks}px ${HIND}`, kicker) > w - 100) ks -= 1;
      const ribH = ks * 1.7;
      const sub = withSub && subText
        ? fit(subText, { width: w - 10, height: tall ? 190 : 130, max: tall ? 42 : 36, min: 26, lineHeight: 1.28, measureAt: (sz, s) => width(`600 ${sz}px ${HIND}`, s) })
        : null;
      const subH = sub ? Math.min(sub.lines.length, 4) * sub.size * 1.28 + 18 : 0;
      const h = fit(headline, { width: w, height: bottom - top - ribH - 24 - subH, max: tall ? 160 : 140, min: 56, lineHeight: 1.02, measureAt: (sz, s) => width(`700 ${sz}px ${KHAND}`, s) });
      const hl = balance(h.lines, w, (s) => width(`700 ${h.size}px ${KHAND}`, s)).slice(0, 4);
      return { ks, ribH, sub, subH, h, hl, total: hl.length * h.size * 1.02 + 24 + ribH + subH };
    };
    let P = lay(true);
    if (P.sub && P.h.size < 88) P = lay(false);
    let y = top + Math.max(0, (bottom - top - P.total) / 2);
    ctx.textAlign = 'center';
    ctx.font = `700 ${P.h.size}px ${KHAND}`;
    P.hl.forEach((l) => {
      y += P.h.size * 1.02;
      ctx.save();
      ctx.shadowColor = 'rgba(150,40,0,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
      ctx.fillStyle = RED;
      ctx.fillText(l, mid, y - P.h.size * 0.16);
      ctx.restore();
    });
    // The ribbon: saffron, its ends notched.
    y += 24;
    const rw = width(`700 ${P.ks}px ${HIND}`, kicker) + 110;
    const rx = mid - rw / 2;
    const n = P.ribH * 0.3;
    ctx.save();
    ctx.shadowColor = 'rgba(120,40,0,0.3)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.moveTo(rx, y); ctx.lineTo(rx + rw, y); ctx.lineTo(rx + rw - n, y + P.ribH / 2); ctx.lineTo(rx + rw, y + P.ribH);
    ctx.lineTo(rx, y + P.ribH); ctx.lineTo(rx + n, y + P.ribH / 2); ctx.closePath();
    const rg = ctx.createLinearGradient(0, y, 0, y + P.ribH);
    rg.addColorStop(0, '#f6892a'); rg.addColorStop(1, '#e2611c');
    ctx.fillStyle = rg; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${P.ks}px ${HIND}`;
    ctx.fillText(kicker, mid, y + P.ribH / 2 + P.ks * 0.34);
    y += P.ribH;
    if (P.sub) {
      y += 18;
      ctx.fillStyle = INK;
      ctx.font = `600 ${P.sub.size}px ${HIND}`;
      balance(P.sub.lines, w - 10, (s) => width(`600 ${P.sub.size}px ${HIND}`, s)).slice(0, 4)
        .forEach((l) => { y += P.sub.size * 1.28; ctx.fillText(l, mid, y - P.sub.size * 0.28); });
    }
  }

  // ── The foot: the band, the writer, the name, Shri Ram Mandir ───────────
  const bandY = HT - L.bandH;
  {
    const bg = ctx.createLinearGradient(0, bandY, 0, HT);
    bg.addColorStop(0, '#f6892a'); bg.addColorStop(1, '#e2611c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, bandY, SIZE, L.bandH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, bandY, SIZE, 4);
  }
  let meBox = null;
  if (me) {
    const s = Math.min(L.meH / me.height, L.meW / me.width);
    // Set in from the left edge, not in the corner.
    meBox = { w: me.width * s, h: me.height * s, x: L.meX };
    meBox.y = HT - meBox.h;
  }
  const left = meBox ? meBox.x + meBox.w + 10 : 40;
  const right = SIZE - 30;
  // The name block: the lotus large, the name, the role and the handles beside
  // it; the whole centred between the writer's photo and the card's right edge,
  // and in the middle of the room under the card.
  {
    const zoneTop = cardBottom + (tall ? 30 : 22);
    const R = tall ? 80 : 68;
    const GAP = 22;
    const room = right - left - 2 * R - GAP; // widest the words may be
    const hs = [['x', handles?.x], ['facebook', handles?.facebook], ['instagram', handles?.instagram]]
      .map(([k, v]) => [k, String(v || '').trim().replace(/^@?/, '@')]).filter(([, v]) => v.length > 1);
    let ns = tall ? 84 : 72;
    let nameLines = [author];
    while (ns > 36 && width(`700 ${ns}px ${KHAND}`, author) > room) {
      const two = headlineLines(author);
      if (two[1] && Math.max(width(`700 ${ns}px ${KHAND}`, two[0]), width(`700 ${ns}px ${KHAND}`, two[1])) <= room) { nameLines = two; break; }
      ns -= 2;
    }
    let rs = tall ? 34 : 30;
    while (rs > 18 && width(`700 ${rs}px ${HIND}`, role) > room) rs -= 1;
    const HS = tall ? 24 : 21;
    const D = HS * 1.2;
    // The handles in rows that fit the room.
    const rows = [];
    for (const [k, v] of hs) {
      const w = D + 6 + width(`600 ${HS}px ${POPPINS}`, v);
      const row = rows[rows.length - 1];
      if (row && row.w + 18 + w <= room) { row.items.push([k, v, w]); row.w += 18 + w; } else rows.push({ items: [[k, v, w]], w });
    }
    const textW = Math.max(
      author ? Math.max(...nameLines.map((l) => width(`700 ${ns}px ${KHAND}`, l))) : 0,
      role ? width(`700 ${rs}px ${HIND}`, role) : 0,
      ...rows.map((r) => r.w),
    );
    const blockW = 2 * R + GAP + textW;
    const x0 = left + Math.max(0, (right - left - blockW) / 2);
    const tx = x0 + 2 * R + GAP;
    const blockH = (author ? nameLines.length * ns * 0.98 : 0) + (role ? rs + 10 : 0) + (rows.length ? rows.length * (D + 8) + 6 : 0);
    const H = Math.max(blockH, 2 * R);
    const top = zoneTop + Math.max(0, (bandY - 16 - zoneTop - H) / 2);
    drawLotusSeal(ctx, { logo, cx: x0 + R, cy: top + H / 2, r: R });
    let y = top + (H - blockH) / 2;
    ctx.textAlign = 'left';
    if (author) {
      ctx.fillStyle = RED;
      ctx.font = `700 ${ns}px ${KHAND}`;
      nameLines.forEach((l) => { y += ns * 0.98; ctx.fillText(l, tx, y - ns * 0.16); });
    }
    if (role) {
      y += rs + 8;
      ctx.fillStyle = INK;
      ctx.font = `700 ${rs}px ${HIND}`;
      ctx.fillText(role, tx, y - rs * 0.2);
    }
    if (rows.length) {
      y += 12;
      for (const row of rows) {
        let hx = tx;
        for (const [k, v, w] of row.items) {
          drawHandleIcon(ctx, k, hx, y, D);
          ctx.textAlign = 'left';
          ctx.font = `600 ${HS}px ${POPPINS}`;
          ctx.fillStyle = INK;
          ctx.fillText(v, hx + D + 6, y + D * 0.76);
          hx += w + 18;
        }
        y += D + 8;
      }
    }
  }
  // The writer last, over the band and the card's corner.
  if (me && meBox) {
    const gx = meBox.x + meBox.w / 2;
    const gl = ctx.createRadialGradient(gx, meBox.y + meBox.h * 0.4, 0, gx, meBox.y + meBox.h * 0.4, meBox.w * 0.8);
    gl.addColorStop(0, 'rgba(255,255,255,0.6)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(meBox.x - meBox.w * 0.4, meBox.y - meBox.h * 0.2, meBox.w * 1.8, meBox.h * 1.2);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6;
    ctx.drawImage(me, meBox.x, meBox.y, meBox.w, meBox.h);
    ctx.restore();
    if (photoLabel && meImg) drawPhotoTag(ctx, { meBox, label: photoLabel, light: true });
  }
  ctx.textAlign = 'left';
}

export async function drawPostImage(canvas, {
  headline: rawHeadline, body: _body, hashtags: _hashtags = [], party = 'bjp', look = 'dark', card = {}, author = '', role = '', photo = '',
  // The BJP's card only: 'classic' (the leaders right), 'mirror' (left),
  // 'poster' (the headline across the top, the leaders below it) or 'banner'
  // (four leaders in square tiles, one large, as an event poster; drawBanner) or
  // 'stage' (six leaders in tiles, the lotus over a cream card, Shri Ram Mandir; drawStage); the two
  // leaders in front (one set photo, or two cut-outs); 0-4 round photos.
  template = 'classic', front = null, team: teamOverride = null,
  // The leaders' names, in the order of `front` and `team`: each is put on its photo.
  frontNames = [], teamNames = [],
  // 'attack' (a story about the opposition): the party it is about, 'congress' or 'samajwadi'.
  against = 'congress',
  // 'attack' with the other party's claim (card.claim) in a panel over the answer.
  split = false,
  // Who said it (the other party's speaker, in Hindi), named on the claim's label.
  speaker = '',
  // No photo yet: show where it goes (the on-screen preview, never the file).
  placeholder = false,
  // A showcase card (marketing): a label over the writer's photo, e.g. "add your photo".
  photoLabel = '',
  // A showcase card's photo, larger (never set in the app).
  photoScale = 1,
  // The BJP card's footer: the writer's social handles { x, facebook, instagram } (each optional).
  handles = null,
  // 'square' (1080 x 1080) or 'portrait' (1080 x 1350, 4:5); drawn at `scale`
  // times that (1 on screen; the 8K file is 7680 / 1080).
  format = 'square', scale = 1,
}) {
  // The Sangh's card: 'classic' (Akhand Bharat and the dhwaj) or 'ram' (Shri Ram before the sun).
  const ramHero = PARTIES[party]?.mirror && template === 'ram';
  const headline = noDashes(rawHeadline);
  // The opposition's card: its own layout (drawAttack), the BJP's footer shared.
  if (!PARTIES[party]?.mirror && template === 'attack') {
    return drawAttack(canvas, { headline, body: _body, card, author, role, photo, against, placeholder, photoLabel, handles, format, scale, split, speaker });
  }
  // The banner: its own layout (drawBanner), the BJP's footer shared.
  if (!PARTIES[party]?.mirror && template === 'stage') {
    return drawStage(canvas, { headline, body: _body, card, author, role, photo, front, team: teamOverride, frontNames, teamNames, placeholder, photoLabel, handles, format, scale });
  }
  if (!PARTIES[party]?.mirror && template === 'banner') {
    return drawBanner(canvas, { headline, body: _body, card, look, author, role, photo, front, team: teamOverride, frontNames, teamNames, placeholder, photoLabel, handles, format, scale });
  }
  const P0 = PARTIES[party] || PARTIES.bjp;
  const bjpParty = !P0.mirror;
  const bjpTpl = ['classic', 'mirror', 'poster'].includes(template) ? template : 'classic';
  // The BJP's main leaders (0 to 2) go in big circles. With none chosen the
  // lotus stands large on the left and the words are on the right, as on the
  // Sangh's card (its layout is borrowed whole, Hanuman ji mirrored on the right).
  const frontPaths = bjpParty && Array.isArray(front) ? front.filter(Boolean).slice(0, 2) : [];
  const circlesMode = bjpParty && frontPaths.length > 0 && bjpTpl === 'classic';
  const lotusMode = bjpParty && Array.isArray(front) && frontPaths.length === 0 && bjpTpl === 'classic';
  const P = lotusMode ? { ...P0, mirror: true, lotus: true, leader: null, symbol: null, map: null, mapLine: null, flag: null } : P0;
  const tpl = P.mirror ? 'sangh' : bjpTpl;
  const flip = tpl === 'mirror';
  const poster = tpl === 'poster';
  // Every card carries the headline alone, as the Sangh's does: no body, no
  // hashtags; the name large in the footer.
  const body = '';
  const frontSrc = bjpParty && !circlesMode && !lotusMode && Array.isArray(front) && front.length ? front.slice(0, 2) : null;
  const teamSrc = bjpParty && Array.isArray(teamOverride) ? teamOverride.slice(0, 4) : P.team;
  const T = (LOOKS[look] || LOOKS.dark)[party] || LOOKS.dark.bjp;
  const light = look === 'light';
  // The tall card is the square with EX more room in the middle: the header
  // and the footer keep their places from the top and the bottom.
  const HT = format === 'portrait' ? PORTRAIT_H : SIZE;
  const EX = HT - SIZE;
  // The BJP's footer, taller on the tall card (as the Sangh's).
  const hasHandles = Boolean(handles && (handles.x || handles.facebook || handles.instagram));
  const BJP_FOOT = (EX ? 190 : FOOT_H) + (hasHandles ? 22 : 0);
  const FOOT_Y = HT - BJP_FOOT;
  const COPY_BOTTOM = FOOT_Y - 20;
  canvas.width = Math.round(SIZE * scale);
  canvas.height = Math.round(HT * scale);
  const ctx = canvas.getContext('2d');
  await loadFonts();
  const [ram, hanuman] = await Promise.all([loadImage(P.mirror && ramHero ? P.ram : ''), loadImage(P.hanuman)]);
  const [logo, leaderSet, symbol, map, mapLine, flag, meImg, front2, ...teamPhotos] = await Promise.all([
    loadImage(P.logo), loadSharp(circlesMode ? '' : frontSrc ? frontSrc[0] : P.leader, scale), loadImage(P.symbol), loadImage(P.map), loadImage(P.mapLine), loadImage(P.flag),
    loadImage(photo), loadSharp(frontSrc && frontSrc.length > 1 ? frontSrc[1] : '', scale), ...teamSrc.map((src) => loadSharp(src, scale)),
  ]);
  const circleLoaded = circlesMode ? await Promise.all(frontPaths.map((src) => loadSharp(src, scale))) : [];
  const circleImgs = circleLoaded.filter(Boolean);
  const circleNm = circleLoaded.map((im, i) => (im ? frontNames[i] || '' : null)).filter((n) => n !== null);
  // Nothing is awaited from here on: the whole card is drawn at this RES.
  RES = scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  scaleShadows(ctx);
  ctx.imageSmoothingQuality = 'high';
  const me = meImg || (placeholder ? photoPlaceholder(look === 'light') : null);
  // Two cut-outs are set together here; one source is already a set photo.
  const leader = leaderSet && front2 ? composeDuo(leaderSet, front2) : leaderSet;
  // The writer's own photo (background removed on the device), bottom right
  // on the Sangh's card, standing on the footer; the words keep above it.
  let meBox = null;
  if (me && P.mirror) {
    // Bottom left, its foot on the card's bottom edge, as tall as half the card.
    // Larger on the tall card.
    const s = photoScale * (EX ? Math.min((SIZE / 2 + EX * 0.5) / me.height, 470 / me.width) : Math.min((SIZE / 2) / me.height, 440 / me.width));
    meBox = { w: me.width * s, h: me.height * s, standing: Boolean(P.lotus) };
    meBox.x = 14;
    meBox.y = HT - meBox.h;
  } else if (me) {
    // The BJP's card: standing on the footer, under the column (left, or
    // right when the leaders are on the left); the words end above it.
    if (flip || poster) {
      const s = Math.min(330 / me.height, 300 / me.width);
      meBox = { w: me.width * s, h: me.height * s };
      meBox.x = flip ? SIZE - 40 - meBox.w : 30;
      meBox.y = FOOT_Y - meBox.h;
    } else {
      // As on the Sangh's card: bottom left, its foot on the card's bottom
      // edge, over the footer; the name stands to its right.
      const s = photoScale * Math.min((EX ? 600 : 480) / me.height, (EX ? 380 : 340) / me.width);
      meBox = { w: me.width * s, h: me.height * s, standing: true };
      meBox.x = 14;
      meBox.y = HT - meBox.h;
    }
  }
  // The Sangh's footer is taller (a larger name and brand): the words end above it.
  const footH = P.mirror ? (EX ? 240 : 196) : BJP_FOOT;
  // The footer's words grow with it on the tall card.
  const fk = P.mirror ? footH / 196 : footH / FOOT_H;
  const footY = HT - footH;
  // The poster's words keep to the top; the leaders take the rest.
  const copyBottom = P.mirror ? footY - 24 : poster ? FOOT_Y - 470 : meBox ? meBox.y - 18 : COPY_BOTTOM;
  const team = teamPhotos.filter(Boolean).slice(0, bjpParty ? 4 : 6);
  // Each round photo's name, for the BJP's card (the photo that did not load takes its name along).
  const teamNm = bjpParty && Array.isArray(teamOverride) ? teamPhotos.map((im, i) => (im ? teamNames[i] || '' : null)).filter((n) => n !== null).slice(0, 4) : [];
  // The Sangh's column is wider on the tall card, for a larger headline.
  const colW = P.mirror ? (EX ? 510 : 470) : circlesMode ? (EX ? 480 : 450) : poster ? SIZE - 2 * LEFT : light ? 500 : 560;
  // The column's left edge: on the left, or on the right when mirrored.
  const X = P.mirror || flip ? SIZE - 48 - colW : LEFT;
  // The Sangh's header and round photos keep the square card's places, even
  // where the tall card's column starts further left.
  const X0 = P.mirror ? SIZE - 48 - 470 : X;
  const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
  // The Sangh's round photos as large as the top row allows beside its header
  // (the swastika, the name and the line), and the header just after them.
  const headW = P.mirror ? 102 + Math.max(width(`700 38px ${HIND}`, P.name), width(`700 29px ${HIND}`, P.line)) : 0;
  const nTeam = team.length;
  const GAP = P.mirror ? 4 : 16;
  let R = P.mirror ? 41 : EX ? 54 : 46; // ring radius; the photo sits 4px inside it
  const rowW = (r) => nTeam * 2 * r + Math.max(0, nTeam - 1) * GAP;
  if (P.mirror && nTeam) {
    R = 52;
    while (R > 41 && 12 + rowW(R) + 26 + headW > SIZE - 30) R -= 1;
  }
  const HX = P.mirror && nTeam ? Math.max(X0, 12 + rowW(R) + 26) : X0;

  // ── Ground ──────────────────────────────────────────────────────────────
  const g = light ? ctx.createLinearGradient(0, 0, SIZE, HT) : ctx.createLinearGradient(SIZE * 0.25, 0, SIZE * 0.75, HT);
  T.bg.forEach((c, i) => g.addColorStop(i / (T.bg.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, HT);
  const gx = P.mirror || flip ? SIZE * 0.24 : poster ? SIZE * 0.5 : SIZE * 0.84;
  const glow = ctx.createRadialGradient(gx, HT * 0.4, 0, gx, HT * 0.4, light ? 700 : 620);
  glow.addColorStop(0, T.glow);
  glow.addColorStop(0.64, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SIZE, HT);
  if (!light) {
    const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 800);
    g2.addColorStop(0, T.glow2);
    g2.addColorStop(0.6, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, SIZE, HT);
    // A fine grain, so the dark ground does not band.
    const dot = document.createElement('canvas');
    dot.width = 6; dot.height = 6;
    const dc = dot.getContext('2d');
    dc.fillStyle = 'rgba(255,255,255,0.7)';
    dc.beginPath(); dc.arc(3, 3, 1, 0, Math.PI * 2); dc.fill();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = ctx.createPattern(dot, 'repeat');
    ctx.fillRect(0, 0, SIZE, HT);
    ctx.globalAlpha = 1;
  }

  // ── The main leader ─────────────────────────────────────────────────────
  if (P.mirror && ramHero) {
    drawRam(ctx, { ram, light, small: Boolean(meBox), footY, ex: EX });
  } else if (P.lotus) {
    drawLotus(ctx, { logo, light, dy: EX * 0.4 });
  } else if (P.mirror) {
    drawRising(ctx, { map, mapLine, flag, T, dy: EX * 0.3 });
  } else if (poster) {
    // Drawn after the column, under the headline.
  } else if (circlesMode) {
    // Behind the big circles, a faint lotus; the circles are drawn with the round photos, below.
    if (logo) {
      const lw = 640;
      const lh = (logo.height / logo.width) * lw;
      const lcx = 790;
      const lcy = EX ? 690 : 560;
      ctx.save();
      ctx.globalAlpha = light ? 0.1 : 0.12;
      ctx.drawImage(tinted(logo, lw, lh, light ? '#c2410c' : '#ff9933'), lcx - lw / 2, lcy - lh / 2, lw, lh);
      ctx.restore();
    }
  } else if (light) {
    const ax = flip ? 30 : SIZE - 30 - 460;
    // Taller on the tall card.
    const AH = 780 + EX * 0.5;
    const ay = FOOT_Y - AH;
    ctx.save();
    ctx.shadowColor = 'rgba(80,30,0,0.45)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 30;
    archPath(ctx, ax, ay, 460, AH);
    const ag = ctx.createLinearGradient(0, ay, 0, ay + AH);
    ag.addColorStop(0, T.arch[0]); ag.addColorStop(1, T.arch[1]);
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.restore();
    // The party-colour edge round the arch.
    archPath(ctx, ax - 10, ay - 10, 480, AH + 20);
    const eg = ctx.createLinearGradient(0, ay - 10, 0, ay + AH + 10);
    P.stripe.forEach((c, i) => eg.addColorStop(i / (P.stripe.length - 1), c));
    ctx.lineWidth = 4;
    ctx.strokeStyle = eg;
    ctx.stroke();
    ctx.save();
    archPath(ctx, ax, ay, 460, AH);
    ctx.clip();
    if (leader && P.leaderBox) {
      const w = P.leaderBox.w;
      const h = (leader.height / leader.width) * w;
      ctx.drawImage(fadedFoot(leader, w, h), ax + (460 - w) / 2, P.leaderBox.top, w, h);
    } else if (leader) {
      // Filling the arch, standing on the footer: a little wider than the
      // arch, so only the outer edge of the arms and the microphone stand is
      // cut, and no empty ground is left at its foot.
      const s = Math.min((720 + EX * 0.5) / leader.height, 540 / leader.width);
      const w = leader.width * s;
      const h = leader.height * s;
      ctx.drawImage(leader, ax + (460 - w) / 2, FOOT_Y - h, w, h);
    } else if (symbol) {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(symbol, ax + 60, ay + 260, 340, 340);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  } else {
    let photo = null;
    if (leader && P.leaderBox) {
      photo = { w: P.leaderBox.w, h: (leader.height / leader.width) * P.leaderBox.w, faded: true };
      photo.x = SIZE + 40 - photo.w;
      photo.y = P.leaderBox.top;
    } else if (leader) {
      // Never wider than the space right of the text column.
      // Taller with no round photos above.
      const s = Math.min(((team.length ? 860 : 900) + EX * 0.5) / leader.height, (EX ? 500 : 470) / leader.width);
      photo = { w: leader.width * s, h: leader.height * s };
      photo.x = flip ? -6 : SIZE + 6 - photo.w;
      photo.y = FOOT_Y - photo.h - LIFT;
    }
    // The halo sits behind the head, near the top of the photo.
    const hx = photo ? photo.x + photo.w / 2 : flip ? 70 + 235 : SIZE - 70 - 235;
    const hy = photo ? Math.max(260, photo.y + photo.h * (photo.faded ? 0.36 : 0.3)) : 355;
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, 253, 0, Math.PI * 2);
    ctx.fillStyle = `${T.halo}0.08)`; ctx.fill();
    ctx.shadowColor = `${T.halo}0.35)`; ctx.shadowBlur = 120;
    ctx.beginPath(); ctx.arc(hx, hy, 235, 0, Math.PI * 2);
    ctx.lineWidth = 3; ctx.strokeStyle = `${T.halo}0.55)`; ctx.stroke();
    ctx.restore();
    if (photo) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 30;
      ctx.drawImage(fadedFoot(leader, photo.w, photo.h, photo.faded ? 160 : 130), photo.x, photo.y, photo.w, photo.h);
      ctx.restore();
    } else if (symbol) {
      ctx.globalAlpha = 0.22;
      ctx.drawImage(symbol, hx - 170, hy - 170, 340, 340);
      ctx.globalAlpha = 1;
    }
    // The photo fades into the footer.
    const fade = ctx.createLinearGradient(0, FOOT_Y - 150, 0, FOOT_Y);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, T.bg[2]);
    ctx.fillStyle = fade;
    ctx.fillRect(0, FOOT_Y - 150, SIZE, 150);
  }

  if (P.mirror) drawHanuman(ctx, { img: hanuman, light, footY });
  else if (!poster) drawHanuman(ctx, { img: hanuman, light, footY, left: meBox?.standing ? meBox.x + meBox.w * 0.25 : 24 });

  // ── Party stripe ────────────────────────────────────────────────────────
  P.stripe.forEach((c, i, all) => { ctx.fillStyle = c; ctx.fillRect((i * SIZE) / all.length, 0, SIZE / all.length + 1, 12); });

  // ── The column ──────────────────────────────────────────────────────────
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Party: logo in a white ring, name and line. On the Sangh's card it is
  // drawn later, its left edge on the column's (see drawHeader below).
  const drawHeader = () => {
  if (P.swastika) {
    // A size larger on the Sangh's card: the mark, the name and the line.
    ctx.beginPath(); ctx.arc(X + 42, TOP + 38, 46, 0, Math.PI * 2); ctx.fillStyle = P.ring || '#ff9933'; ctx.fill();
    drawSwastika(ctx, X + 42, TOP + 38, 56, '#e2611c');
  } else if (logo) {
    ctx.save();
    // As large as the Sangh's mark.
    // The lotus in saffron on a cream disc, in a saffron ring: clear at any size
    // (white on saffron was faint).
    ctx.beginPath(); ctx.arc(X + 42, TOP + 38, 46, 0, Math.PI * 2); ctx.fillStyle = '#ff9933'; ctx.fill();
    ctx.beginPath(); ctx.arc(X + 42, TOP + 38, 42, 0, Math.PI * 2); ctx.fillStyle = '#fff6ea'; ctx.fill(); ctx.clip();
    const ls = Math.min(70 / logo.width, 70 / logo.height);
    const lw = logo.width * ls; const lh = logo.height * ls;
    // Its thin outline drawn a little thicker: the lotus laid over itself, nudged round a small circle.
    const lotus = tinted(logo, lw, lh, '#d9530f');
    for (let a = 0; a < 8; a++) {
      ctx.drawImage(lotus, X + 42 - lw / 2 + Math.cos((a * Math.PI) / 4) * 1.1, TOP + 40 - lh / 2 + Math.sin((a * Math.PI) / 4) * 1.1, lw, lh);
    }
    ctx.restore();
  }
  ctx.fillStyle = T.ink;
  const TX = X + 102;
  ctx.font = `700 ${P.mirror ? 38 : 36}px ${HIND}`;
  ctx.fillText(P.name, TX, TOP + 34);
  // The line under the name: on the Sangh's card a little larger, bold and
  // in the accent, so it reads clearly beside the swastika.
  ctx.fillStyle = T.strong;
  ctx.font = `700 ${P.mirror ? 29 : 26}px ${HIND}`;
  ctx.fillText(P.line, TX, TOP + (P.mirror ? 71 : 68));
  };
  if (!P.mirror) drawHeader();

  const [line1, line2] = headlineLines(headline);
  const kicker = String(card.kicker || P.kicker).trim();
  const words = markHighlight(body, card.highlight);

  // The headline at a size: each line wrapped to the column (a couplet line
  // runs to some thirty characters, twice what fits at the full size).
  const LH = 1.08;
  const headAt = (h1, h2) => {
    const l1 = balance(wrap(line1, colW, (t) => width(`700 ${h1}px ${KHAND}`, t)), colW, (t) => width(`700 ${h1}px ${KHAND}`, t));
    const l2 = line2 ? balance(wrap(line2, colW, (t) => width(`700 ${h2}px ${KHAND}`, t)), colW, (t) => width(`700 ${h2}px ${KHAND}`, t)) : [];
    const widest = Math.max(...[...l1.map((t) => width(`700 ${h1}px ${KHAND}`, t)), ...l2.map((t) => width(`700 ${h2}px ${KHAND}`, t)), 0]);
    return { l1, l2, height: l1.length * h1 * LH + l2.length * h2 * LH, lines: l1.length + l2.length, widest };
  };

  // The column at given sizes: where each block goes, and whether all fit.
  const layout = ({ h1, h2, punchSize, chips, sub }) => {
    let y = TOP + 80 + 44;
    const B = { kickerY: y };
    y += poster ? 0 : 56 + 22;
    B.head = headAt(h1, h2);
    B.headY = y;
    y += B.head.height;
    B.subLines = [];
    if (sub) {
      B.subLines = wrap(sub, colW - 26, (s) => width(`600 40px ${HIND}`, s)).slice(0, 2);
      B.subY = y + 18;
      y += 18 + B.subLines.length * 52;
    }
    if (chips.length) {
      B.chipsY = y + 24;
      let rows = 1;
      let x = 0;
      chips.forEach(([a, b]) => {
        const cw = width(`600 28px ${HIND}`, `${a}${b}`) + 40 + 34;
        if (x && x + cw > colW) { rows += 1; x = 0; }
        x += cw + 12;
      });
      y += 24 + rows * 56 + (rows - 1) * 12;
    }
    B.contentBottom = y;
    B.punchLines = wrapWords(words, colW, (s, strong) => width(`${strong ? 700 : 500} ${punchSize}px ${HIND}`, s));
    B.punchTop = copyBottom - B.punchLines.length * punchSize * 1.38;
    return { B, fits: y + 24 <= B.punchTop };
  };

  // Headline: the largest size at which it is at most four lines, a word
  // never overflows, and it leaves room for the rest.
  let h1 = EX ? 128 : 108;
  let h2 = EX ? 150 : 128;
  const maxLines = P.mirror ? (EX ? 10 : 8) : poster ? 3 : EX ? 8 : 6;
  const maxHead = P.mirror ? 620 + EX : poster ? 290 + EX * 0.5 : Math.max(260, copyBottom - (TOP + 80 + 44 + 78) - 24);
  for (let a = headAt(h1, h2); h1 > 52 && (a.lines > maxLines || a.height > maxHead || a.widest > colW); a = headAt(h1, h2)) { h1 -= 2; h2 -= 2; }
  const h1Start = h1;
  let punchSize = 37;
  let chips = [];
  // A two page post's hook (sir's Prompt 2) is the line under its couplet; other cards have none here.
  let sub = noDashes(card.hook || '');
  let laid = layout({ h1, h2, punchSize, chips, sub });
  // Too tall: a smaller post, then a smaller headline, then fewer extras.
  // With the writer's photo the headline may go smaller still, to stay above it.
  const h1Min = meBox ? 40 : 52;
  while (!laid.fits && (punchSize > 28 || h1 > h1Min)) {
    if (punchSize > 28) punchSize -= 1;
    else { h1 -= 2; h2 -= 2; }
    laid = layout({ h1, h2, punchSize, chips, sub });
  }
  if (!laid.fits && chips.length) { chips = []; laid = layout({ h1, h2, punchSize, chips, sub }); }
  if (!laid.fits && sub) { sub = ''; laid = layout({ h1, h2, punchSize, chips, sub }); }
  // Room freed by what was left out goes back to the post, then the headline.
  const startH1 = h1Start;
  for (let grow = true; grow && laid.fits;) {
    grow = false;
    if (punchSize < 37) {
      const next = layout({ h1, h2, punchSize: punchSize + 1, chips, sub });
      if (next.fits) { punchSize += 1; laid = next; grow = true; continue; }
    }
    if (h1 < startH1) {
      const next = layout({ h1: h1 + 2, h2: h2 + 2, punchSize, chips, sub });
      if (next.fits) { h1 += 2; h2 += 2; laid = next; grow = true; }
    }
  }
  const B = laid.B;
  // The Sangh's words keep under the header on the square; on the tall card
  // they come down into the middle with the map or Shri Ram.
  if (laid.fits && !poster && (!P.mirror || EX)) {
    // The words sit a little below the top, in the room the column has.
    const extra = Math.max(0, B.punchTop - 24 - B.contentBottom);
    const down = Math.round(extra * (P.mirror ? 0.5 : 0.42));
    B.kickerY += down;
    B.headY += down;
    B.contentBottom += down;
  }
  if (!laid.fits) {
    // Last resort: the lines of the post that fit, ending on an ellipsis.
    const room = Math.max(1, Math.floor((copyBottom - B.contentBottom - 24) / (punchSize * 1.38)));
    B.punchLines = B.punchLines.slice(0, room);
    B.punchLines[B.punchLines.length - 1]?.push({ w: '…', strong: false });
    B.punchTop = copyBottom - B.punchLines.length * punchSize * 1.38;
  }

  // The Sangh's column: when the words do not fill it, the block moves right
  // so its widest line meets the right margin (it stays left-aligned within).
  ctx.save();
  if (P.mirror) {
    const kickerW = width(`700 30px ${HIND}`, kicker) + 64;
    const punchW = Math.max(0, ...B.punchLines.map((l) => width(`500 ${punchSize}px ${HIND}`, l.map((x) => x.w).join(' '))));
    const blockW = Math.max(B.head.widest, kickerW, punchW, ...B.subLines.map((l) => width(`600 40px ${HIND}`, l) + 26));
    const shift = Math.max(0, colW - blockW);
    // The header starts where the words start, as long as it fits the margin.
    const hw = 102 + Math.max(width(`700 38px ${HIND}`, P.name), width(`700 29px ${HIND}`, P.line));
    ctx.save();
    ctx.translate(Math.max(HX - X, Math.min(shift, Math.max(0, colW - hw))), 0);
    drawHeader();
    ctx.restore();
    ctx.translate(shift, 0);
  }
  // Kicker pill (not on the poster).
  if (!poster) {
  ctx.font = `700 30px ${HIND}`;
  const kw = ctx.measureText(kicker).width + 64;
  roundRect(ctx, X, B.kickerY, kw, 56, 28);
  ctx.fillStyle = T.kickerBg; ctx.fill();
  ctx.beginPath(); ctx.arc(X + 24, B.kickerY + 28, 11, 0, Math.PI * 2);
  ctx.fillStyle = light ? 'rgba(255,179,71,0.3)' : 'rgba(19,136,8,0.28)'; ctx.fill();
  ctx.beginPath(); ctx.arc(X + 24, B.kickerY + 28, 6, 0, Math.PI * 2);
  ctx.fillStyle = T.dot; ctx.fill();
  ctx.fillStyle = T.kickerInk;
  ctx.fillText(kicker, X + 42, B.kickerY + 39);
  }

  // Headline: line 1 in the ink, line 2 larger in the accent.
  let hy = B.headY;
  // A soft glow round the words, so the eye stops on them.
  ctx.save();
  ctx.font = `700 ${h1}px ${KHAND}`;
  ctx.fillStyle = T.l1;
  if (light) { ctx.shadowColor = 'rgba(122,32,8,0.22)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3; }
  else { ctx.shadowColor = 'rgba(255,190,120,0.45)'; ctx.shadowBlur = 22; }
  B.head.l1.forEach((t) => { ctx.fillText(t, X, hy + h1 * 0.9); hy += h1 * LH; });
  ctx.restore();
  if (B.head.l2.length) {
    ctx.save();
    ctx.font = `700 ${h2}px ${KHAND}`;
    if (light) { ctx.shadowColor = 'rgba(226,87,15,0.32)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3; }
    else { ctx.shadowColor = 'rgba(255,153,51,0.55)'; ctx.shadowBlur = 30; }
    ctx.fillStyle = T.l2;
    B.head.l2.forEach((t) => { ctx.fillText(t, X, hy + h2 * 0.9); hy += h2 * LH; });
    ctx.restore();
  }

  // Supporting line beside the bar.
  if (sub && B.subLines.length) {
    ctx.fillStyle = T.bar;
    ctx.fillRect(X, B.subY, 6, B.subLines.length * 52 - 4);
    ctx.fillStyle = T.ink;
    ctx.font = `600 40px ${HIND}`;
    B.subLines.forEach((l, i) => ctx.fillText(l, X + 26, B.subY + 40 + i * 52));
  }

  // Chips: "A -> B".
  if (chips.length) {
    let x = X;
    let y = B.chipsY;
    chips.forEach(([a, b]) => {
      ctx.font = `600 28px ${HIND}`;
      const aw = ctx.measureText(a).width;
      const bw = ctx.measureText(b).width;
      const cw = aw + bw + 40 + 34;
      if (x > X && x + cw > X + colW) { x = X; y += 68; }
      roundRect(ctx, x, y, cw, 56, 14);
      ctx.fillStyle = T.chipBg; ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = T.chipLine; ctx.stroke();
      ctx.fillStyle = T.ink;
      ctx.fillText(a, x + 20, y + 39);
      ctx.fillStyle = T.arrow;
      ctx.font = `700 24px ${POPPINS}`;
      ctx.fillText('→', x + 20 + aw + 8, y + 37);
      ctx.fillStyle = T.ink;
      ctx.font = `600 28px ${HIND}`;
      ctx.fillText(b, x + 20 + aw + 42, y + 39);
      x += cw + 12;
    });
  }

  // The post, at the foot of the column, its key phrase coloured.
  B.punchLines.forEach((line, i) => {
    let x = X;
    const y = B.punchTop + punchSize + i * punchSize * 1.38;
    line.forEach((tok, j) => {
      ctx.font = `${tok.strong ? 700 : 500} ${punchSize}px ${HIND}`;
      ctx.fillStyle = tok.strong ? T.strong : T.muted;
      const text = j < line.length - 1 ? `${tok.w} ` : tok.w;
      ctx.fillText(text, x, y);
      x += ctx.measureText(text).width;
    });
  });

  ctx.restore();

  // A round photo in a ring of the accent colour; the photo sits 4px inside.
  const ring = (img, cx, cy, R) => {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = T.bar; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R - 4, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = T.teamBg; ctx.fill();
    const d = 2 * (R - 4);
    const k = Math.max(d / img.width, d / img.height);
    // The photos are face-centred squares (profile-picture framing): centred.
    ctx.drawImage(img, cx - (img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
    ctx.restore();
  };

  if (poster) {
    // Under the headline: the two leaders large in the middle, standing on
    // the footer; the round photos beside them, two a side, or all on the
    // right (two by two) when the writer's photo stands at the left.
    const top = B.contentBottom + 20;
    const RP = 62;
    const sideW = team.length ? 2 * RP + 40 : 0;
    const right = SIZE - (team.length ? (meBox ? 2 * sideW - 30 : sideW) : 30);
    const left = meBox ? meBox.x + meBox.w - 20 : team.length > 1 ? sideW : 30;
    const cxL = (left + right) / 2;
    if (leader) {
      const k = Math.min((FOOT_Y - top) / leader.height, (right - left) / leader.width);
      const w = leader.width * k;
      const h = leader.height * k;
      const y = FOOT_Y - h;
      const hg = ctx.createRadialGradient(cxL, y + h * 0.4, 0, cxL, y + h * 0.4, h * 0.7);
      hg.addColorStop(0, light ? 'rgba(255,160,70,0.45)' : 'rgba(255,153,51,0.3)');
      hg.addColorStop(1, 'rgba(255,153,51,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(cxL - h, y - 40, 2 * h, h + 40);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 20;
      ctx.drawImage(fadedFoot(leader, w, h, 90), cxL - w / 2, y, w, h);
      ctx.restore();
    }
    // The round photos, centred in the room beside the leaders.
    const midY = (top + FOOT_Y) / 2;
    const step = 2 * RP + 28;
    if (meBox) {
      // Two columns on the right, row by row.
      const c1 = SIZE - sideW / 2 - 10;
      const c2 = c1 - sideW + 20;
      const rows = Math.ceil(team.length / 2);
      team.forEach((img, i) => ring(img, i % 2 ? c2 : c1, midY + (Math.floor(i / 2) - (rows - 1) / 2) * step, RP));
    } else {
      // Alternately left and right (one alone goes right), each side centred.
      const sides = [[], []];
      team.forEach((img, i) => sides[team.length === 1 ? 1 : i % 2].push(img));
      sides.forEach((list, side) => list.forEach((img, i) => ring(
        img, side ? SIZE - sideW / 2 - 10 : sideW / 2 + 10, midY + (i - (list.length - 1) / 2) * step, RP,
      )));
    }
  }

  // The writer's own photo on the BJP's card, a saffron glow behind it.
  if (!P.mirror && me && meBox && !meBox.standing) {
    const gx2 = meBox.x + meBox.w / 2;
    const gy2 = meBox.y + meBox.h * 0.4;
    const mg = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, meBox.w * 0.8);
    mg.addColorStop(0, light ? 'rgba(255,170,80,0.55)' : 'rgba(255,140,40,0.45)');
    mg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(meBox.x - meBox.w * 0.4, meBox.y - meBox.h * 0.2, meBox.w * 1.8, meBox.h * 1.2);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.drawImage(me, meBox.x, meBox.y, meBox.w, meBox.h);
    ctx.restore();
  }

  // ── The main leaders in big circles, on the right ──────────────────────
  if (circlesMode && circleImgs.length) {
    const tall = EX > 0;
    if (circleImgs.length === 1) {
      // One alone: larger, and in the middle of the room right of the words.
      const r1 = tall ? 240 : 205;
      const cy1 = tall ? 660 : 530;
      drawLeaderCircle(ctx, { img: circleImgs[0], cx: 820, cy: cy1, r: r1, T, light });
      drawNamePlate(ctx, circleNm[0], { cx: 820, y: cy1 + r1 - 16, w: r1 * 1.5, anchor: 'bottom', max: 34, min: 20 });
    } else {
      // Two, on a diagonal: the first up and left, the second down and right,
      // its outer ring clear of the card's right edge.
      const r = tall ? 192 : 162;
      const y1 = tall ? 455 : 390;
      const dy2 = tall ? 405 : 322;
      const c1x = tall ? 757 : 740;
      const c2x = tall ? 852 : 885;
      drawLeaderCircle(ctx, { img: circleImgs[0], cx: c1x, cy: y1, r, T, light });
      drawNamePlate(ctx, circleNm[0], { cx: c1x, y: y1 + r - 14, w: r * 1.45, anchor: 'bottom', max: 30, min: 18 });
      drawLeaderCircle(ctx, { img: circleImgs[1], cx: c2x, cy: y1 + dy2, r, T, light });
      drawNamePlate(ctx, circleNm[1], { cx: c2x, y: y1 + dy2 + r - 14, w: r * 1.45, anchor: 'bottom', max: 30, min: 18 });
    }
  }

  // ── The party's other leaders, top right, each on its own ──────────────
  // Mirrored (the Sangh): the six in a row on the left, above the map.
  const teamY = TOP + (P.mirror ? 34 : 38);
  // Mirrored, the row ends before the header's mark (the column starts at X).
  let tx = P.mirror ? 14 : flip ? 48 : SIZE - 48 - (team.length ? team.length * 2 * R + (team.length - 1) * GAP : 0);
  (poster ? [] : team).forEach((img, i) => {
    ring(img, tx + R, teamY, R);
    // Under each round photo, its leader's name (the BJP's card).
    drawNamePlate(ctx, teamNm[i], { cx: tx + R, y: teamY + R + 7, w: 2 * R + GAP - 2, anchor: 'top', max: 17, min: 11 });
    tx += 2 * R + GAP;
  });

  // ── Footer: who is saying it, and the brand ────────────────────────────
  ctx.fillStyle = T.foot;
  ctx.fillRect(0, footY, SIZE, footH);
  ctx.fillStyle = T.footLine;
  ctx.fillRect(0, footY, SIZE, T.footLineW + (P.mirror ? 2 : 0));
  const cy = footY + footH / 2 + 2;
  if (P.mirror && !P.lotus) {
    // The writer's photo over the footer's left end, a saffron glow behind it.
    if (me && meBox) {
      const gx = meBox.x + meBox.w / 2;
      const gy = meBox.y + meBox.h * 0.4;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, meBox.w * 0.8);
      g.addColorStop(0, light ? 'rgba(255,170,80,0.55)' : 'rgba(255,140,40,0.5)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, SIZE, footY); ctx.clip();
      ctx.fillStyle = g;
      ctx.fillRect(meBox.x - meBox.w * 0.4, meBox.y - meBox.h * 0.2, meBox.w * 1.8, meBox.h * 1.2);
      ctx.restore();
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
      ctx.drawImage(me, meBox.x, meBox.y, meBox.w, meBox.h);
      ctx.restore();
      if (photoLabel && meImg) drawPhotoTag(ctx, { meBox, label: photoLabel, light });
    }
    // The name large in Khand between two small saffron marks, the role
    // under it: to the right of the photo, or centred without one. No
    // hashtags on the Sangh's card.
    const left = meBox ? meBox.x + meBox.w + 24 : 220;
    // Clear of the brand on the right, whatever its size.
    const brandW = Math.max(width(`700 ${Math.round(44 * fk)}px ${POPPINS}`, 'RSS-GPT'), width(`600 ${Math.round(25 * fk)}px ${HIND}`, 'AI से बनी पोस्ट'));
    const right = Math.min(SIZE - 290, SIZE - 36 - brandW - 40);
    const mid = (left + right) / 2;
    const nameW = right - left - 70;
    let ns = Math.round(84 * fk);
    while (ns > 40 && width(`700 ${ns}px ${KHAND}`, author) > nameW) ns -= 2;
    let rs = Math.round(40 * fk);
    while (rs > 24 && width(`700 ${rs}px ${HIND}`, role) > nameW + 50) rs -= 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = T.brand;
    ctx.font = `700 ${ns}px ${KHAND}`;
    const ny = role ? cy + ns * 0.18 : cy + ns * 0.36;
    if (author) {
      ctx.fillText(author, mid, ny);
      const half = width(`700 ${ns}px ${KHAND}`, author) / 2;
      ctx.fillStyle = T.bar;
      for (const dx of [-(half + 26), half + 26]) {
        ctx.save(); ctx.translate(mid + dx, ny - ns * 0.3); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-7, -7, 14, 14); ctx.restore();
      }
    }
    if (role) {
      // In the accent, bold, as the swastika's line is: it reads on a phone.
      ctx.fillStyle = T.strong;
      ctx.font = `700 ${rs}px ${HIND}`;
      ctx.fillText(role, mid, ny + rs + 10);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = T.brand;
    ctx.font = `700 ${Math.round(44 * fk)}px ${POPPINS}`;
    ctx.fillText('RSS-GPT', SIZE - 36, cy + 4 * fk);
    ctx.fillStyle = T.muted;
    ctx.font = `600 ${Math.round(25 * fk)}px ${HIND}`;
    ctx.fillText('AI से बनी पोस्ट', SIZE - 36, cy + 42 * fk);
    ctx.textAlign = 'left';
    return;
  }
  // The BJP's footer, as the Sangh's: the name large in Khand between two
  // saffron marks, the role under it in the accent, the brand on the right.
  // No hashtags. Centred in the room left of the brand.
  drawBjpFooter(ctx, { T, footY, footH, HT, fk, me, meBox, light, logo, author, role, handles, photoLabel, meImg });
  ctx.textAlign = 'left';
}

/**
 * The BJP card's footer: a saffron poster band (its left end cut on a slant),
 * the writer's photo standing over its left end when there is one, then the
 * lotus, the name large, the role and the social handles. Shared by every BJP template.
 */
function drawBjpFooter(ctx, { T, footY, footH, HT, fk, me, meBox, light, logo, author, role, handles, photoLabel = '', meImg = null }) {
  const width = (font, s) => { ctx.font = font; return ctx.measureText(s).width; };
  const cy = footY + footH / 2 + 2;
  // The poster band: saffron, its left end cut on a slant, a darker edge on top.
  {
    const x0 = Math.max(0, (meBox?.standing ? meBox.x + meBox.w * 0.55 : 0));
    const g = ctx.createLinearGradient(0, footY, 0, HT);
    g.addColorStop(0, '#f58a2a'); g.addColorStop(1, '#e2611c');
    ctx.fillStyle = T.foot;
    ctx.fillRect(0, footY, SIZE, footH);
    ctx.beginPath();
    ctx.moveTo(x0 + 46, footY - 14);
    ctx.lineTo(SIZE, footY - 14);
    ctx.lineTo(SIZE, HT);
    ctx.lineTo(x0, HT);
    ctx.closePath();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = -2;
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#b8470c';
    ctx.fillRect(x0 + 46, footY - 14, SIZE - x0 - 46, 5);
  }
  if (me && meBox?.standing) {
    const gx = meBox.x + meBox.w / 2;
    const gy = meBox.y + meBox.h * 0.4;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, meBox.w * 0.8);
    g.addColorStop(0, light ? 'rgba(255,170,80,0.55)' : 'rgba(255,140,40,0.5)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, SIZE, footY); ctx.clip();
    ctx.fillStyle = g;
    ctx.fillRect(meBox.x - meBox.w * 0.4, meBox.y - meBox.h * 0.2, meBox.w * 1.8, meBox.h * 1.2);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
    ctx.drawImage(me, meBox.x, meBox.y, meBox.w, meBox.h);
    ctx.restore();
    if (photoLabel && meImg) drawPhotoTag(ctx, { meBox, label: photoLabel, light });
  }
  // As a party poster: the lotus, the name large and the role under it, then
  // the writer's social handles; no RSS-GPT brand on the BJP's card.
  const left = meBox?.standing ? meBox.x + meBox.w + 18 : 40;
  const right = SIZE - 36;
  const hs = [['x', handles?.x], ['facebook', handles?.facebook], ['instagram', handles?.instagram]]
    .map(([k, v]) => [k, String(v || '').trim().replace(/^@?/, '@')]).filter(([, v]) => v.length > 1);
  // The lotus is as tall as the name and the role together: its top level
  // with the top of the name, its foot with the foot of the role. Sized
  // twice: the text's width depends on the logo's, and the logo on the text.
  let ns = Math.round(64 * fk);
  let rs = Math.round(26 * fk);
  const span = () => Math.round(role ? ns * 0.86 + 10 + rs * 1.02 : ns * 0.8);
  let LOGO = span();
  let tx = left + LOGO + 18;
  for (let pass = 0; pass < 2; pass += 1) {
    const textW = right - tx;
    // The writer's own name is never cut or run off the band: its type comes down as far as it must.
    while (ns > 20 && width(`700 ${ns}px ${KHAND}`, author) > textW) ns -= 2;
    while (rs > 14 && width(`600 ${rs}px ${HIND}`, role) > textW) rs -= 1;
    LOGO = span();
    tx = left + LOGO + 18;
  }
  const HS = Math.round(18 * fk);
  const blockH = ns * 0.95 + (role ? rs + 10 : 0) + (hs.length ? HS + 20 : 0);
  let y = cy - blockH / 2;
  // The lotus in a saffron ring on a cream disc, beside the name.
  if (logo) {
    const lcx = left + LOGO / 2;
    const lcy = y + ns * 0.05 + LOGO / 2;
    ctx.beginPath(); ctx.arc(lcx, lcy, LOGO / 2, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
    const lw = LOGO * 0.74; const lh = (logo.height / logo.width) * lw;
    const lotus = tinted(logo, lw, lh, '#d9530f');
    for (let k = 0; k < 8; k += 1) ctx.drawImage(lotus, lcx - lw / 2 + Math.cos((k * Math.PI) / 4) * 0.9, lcy - lh / 2 + 2 + Math.sin((k * Math.PI) / 4) * 0.9, lw, lh);
  }
  ctx.textAlign = 'left';
  if (author) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${ns}px ${KHAND}`;
    ctx.fillText(author, tx, y + ns * 0.82);
  }
  y += ns * 0.95;
  if (role) {
    ctx.fillStyle = '#fff3e0';
    ctx.font = `600 ${rs}px ${HIND}`;
    ctx.fillText(role, tx, y + rs);
    y += rs + 10;
  }
  if (hs.length) {
    // Each handle after a small round platform mark; a second line when
    // they do not fit on one.
    // One line if it can be: the size comes down (to 15 px) before wrapping.
    let HSz = HS;
    const lineW = (sz) => hs.reduce((w, [, v]) => w + sz * 1.2 + 6 + width(`600 ${sz}px ${POPPINS}`, v), 0) + 14 * (hs.length - 1);
    while (HSz > 15 && lineW(HSz) > right - tx) HSz -= 1;
    const D = Math.round(HSz * 1.2);
    // The handles in a white pill, as on a party poster.
    {
      const rows = lineW(HSz) > right - tx ? 2 : 1;
      const pw = Math.min(right - tx + 12, lineW(HSz) + 28);
      roundRect(ctx, tx - 12, y + 4, rows === 1 ? pw : right - tx + 12, rows * (D + 8) + 6, (D + 14) / 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    let hx = tx + 2;
    let hy = y + 10;
    for (const [k, v] of hs) {
      ctx.font = `600 ${HSz}px ${POPPINS}`;
      const w = D + 6 + ctx.measureText(v).width;
      if (hx + w > right && hx > tx + 2) { hx = tx + 2; hy += D + 8; }
      drawHandleIcon(ctx, k, hx, hy, D);
      ctx.textAlign = 'left';
      ctx.font = `600 ${HSz}px ${POPPINS}`;
      ctx.fillStyle = '#2a1a10';
      ctx.fillText(v, hx + D + 6, hy + D * 0.76);
      hx += w + 14;
    }
  }
  ctx.textAlign = 'left';
}

// For the detail slides (utils/detailImage.js), which share this card's fonts, palettes and loaders.
export { HIND, KHAND, LOOKS, loadFonts, loadImage }
