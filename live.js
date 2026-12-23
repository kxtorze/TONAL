// Moving pictures of the site. The note is drawn by the same code as in the plug-ins (PULSES, from TONAL-JUCE/pages/pulses.js).
(() => {
// Note indicators of the two skins. Each one draws a frame from the live voice state `s`:
//   s.now       {level 0..1, cents -50..50}: the current frame, drawn at the centre with no smoothing
//   s.at(age)   the same values `age` seconds ago, so waves around the note are the voice itself
//   s.note      name of the sung note, s.noteIndex its number (0 = C), s.t time in seconds
// `k` holds the theme colours: acc, ink, bg, font.

const TAU = Math.PI * 2;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, x) => a + (b - a) * x;

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${clamp(alpha, 0, 1)})`;
}

function noteText(c, s, k, x, y, size, color) {
  c.save();
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = `${k.weight || 600} ${size}px ${k.font}`;
  const letter = s.note[0];
  const sign = s.note.slice(1);
  const box = c.measureText(letter);
  const baseline = y + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
  c.font = `${k.weight || 600} ${size * 0.55}px ${k.font}`;
  const signWidth = sign ? c.measureText(sign).width : 0;
  c.font = `${k.weight || 600} ${size}px ${k.font}`;
  c.fillText(letter, x - signWidth / 2, baseline);
  if (sign) {
    c.font = `${k.weight || 600} ${size * 0.55}px ${k.font}`;
    c.fillText(sign, x + box.width / 2, baseline - size * 0.32);
  }
  c.restore();
}

function disc(c, x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
}

// Closed curve from a radius function.
function blob(c, x, y, radius, steps = 180) {
  c.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TAU;
    const r = radius(a);
    c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  c.closePath();
}

const DOT_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  b: ['100', '100', '110', '101', '110'],
  '#': ['101', '111', '101', '111', '101'],
};

// The note built from dots, `cell` is the distance between them.
function dotNote(c, s, k, cx, cy, cell) {
  const glyph = DOT_FONT[s.note[0]];
  const sign = s.note[1] ? DOT_FONT[s.note[1]] : null;
  const left = cx - ((sign ? 8 : 4) * cell) / 2;
  const top = cy - 3 * cell;
  const plot = (rows, dx) => {
    rows.forEach((line, y) => {
      [...line].forEach((bit, x) => {
        if (bit !== '1') return;
        disc(c, left + (x + dx) * cell, top + y * cell, cell * (0.34 + s.now.level * 0.12));
        c.fillStyle = k.acc;
        c.fill();
      });
    });
  };
  plot(glyph, 0);
  if (sign) plot(sign, 6);
}

const PULSES = {
  // Ink contour lines around a red disc.
  contour(c, w, h, s, k) {
    const cx = w / 2;
    const cy = h / 2;
    const size = Math.min(w, h);
    const R = size * 0.17;
    const count = 21;
    for (let i = count; i > 0; i--) {
      const p = i / count;
      const { level, cents } = s.at(p * 0.9);
      const base = R + p * (size * 0.47 - R);
      const wave = level * 17 * Math.sin(p * Math.PI) ** 0.7;
      blob(c, cx + cents * 0.5 * p, cy, (a) => {
        const bump = Math.sin(3 * a + s.t * 0.7) + 0.6 * Math.sin(5 * a - s.t * 1.1 + 1) + 0.35 * Math.sin(8 * a + s.t);
        return Math.min(base + wave * bump * 0.6, size * 0.495);
      });
      c.strokeStyle = rgba(k.ink, 0.16 + level * 0.6 * (1 - p * 0.6));
      c.lineWidth = 0.9 + level * 0.9;
      c.stroke();
    }
    disc(c, cx, cy, R * (1 + s.now.level * 0.1));
    c.fillStyle = k.acc;
    c.fill();
    noteText(c, s, k, cx, cy, R * 1.12, k.paper);
  },

  // The wave runs through a grid of dots.
  matrix(c, w, h, s, k) {
    const step = 10;
    const cols = Math.floor(w / step);
    const rows = Math.floor(h / step);
    const x0 = (w - (cols - 1) * step) / 2;
    const y0 = (h - (rows - 1) * step) / 2;
    const cx = w / 2;
    const cy = h / 2;
    const inner = h * 0.2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = x0 + col * step;
        const y = y0 + row * step;
        const d = Math.hypot(x - cx, y - cy);
        if (d < inner) continue;
        const past = s.at((d - inner) / 260);
        const side = 1 + clamp(((x - cx) / cx) * past.cents * 0.016, -0.6, 0.6);
        const size = past.level * side * Math.exp(-(d - inner) / (h * 0.42));
        disc(c, x, y, 0.9 + 3.6 * clamp(size, 0, 1));
        c.fillStyle = rgba(k.ink, 0.13 + 0.85 * clamp(size, 0, 1));
        c.fill();
      }
    }
    dotNote(c, s, k, cx, cy, inner / 5.6);
  },

  // Strings run out of the note to both sides, each one carries the voice of a moment ago.
  strings(c, w, h, s, k) {
    const cx = w / 2;
    const cy = h / 2;
    const { level } = s.now;
    const R = Math.min(w, h) * 0.17;
    const wires = 17;
    for (let i = 0; i < wires; i++) {
      const spread = (i / (wires - 1)) * 2 - 1;
      const strong = i % 4 === 0;
      c.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const d = Math.abs(x - cx);
        const past = s.at((d / w) * 1.5);
        const fade = 1 - (d / (w / 2)) ** 2;
        const envelope = (5 + past.level * h * 0.34) * fade;
        const y = cy + spread * envelope * Math.cos(d * (6 / w + 0.012) - s.t * 2.6 + spread * 0.9) + past.cents * 0.3 * fade;
        c.lineTo(x, y);
      }
      const line = c.createLinearGradient(0, 0, w, 0);
      const power = (strong ? 0.5 : 0.24) + level * 0.42;
      line.addColorStop(0, rgba(k.ink, 0));
      line.addColorStop(0.5, rgba(k.ink, power));
      line.addColorStop(1, rgba(k.ink, 0));
      c.strokeStyle = line;
      c.lineWidth = strong ? 1.5 : 0.9;
      c.stroke();
    }
    disc(c, cx, cy, R * (1 + level * 0.1));
    if (k.dots) {
      c.fillStyle = k.bg;
      c.fill();
      c.strokeStyle = rgba(k.ink, 0.3 + level * 0.6);
      c.lineWidth = 1.5;
      c.stroke();
      dotNote(c, s, k, cx, cy, R / 5.6);
      return;
    }
    c.fillStyle = k.acc;
    c.fill();
    noteText(c, s, k, cx, cy, R * 1.12, k.paper);
  },
};

const PLACES = {"tune": {"kind": "tune", "ivory": {"box": [25.6, 8.4, 48.9, 53.1], "points": [430, 392]}, "matrix": {"box": [2.5, 9.3, 47.7, 57.8], "points": [420, 384]}}, "tune-voice": {"kind": "tune", "ivory": {"box": [25.6, 6.8, 48.9, 42.7], "points": [430, 392]}, "matrix": {"box": [2.5, 7.3, 47.7, 45.5], "points": [420, 384]}}, "key": {"kind": "key", "ivory": {"box": [4.9, 15.2, 90.2, 59.6], "points": [406, 440]}, "matrix": {"box": [4.9, 16.9, 90.2, 55.0], "points": [406, 365]}}, "chop": {"kind": "chop", "ivory": {"box": [1.8, 40.0, 24.2, 40.2], "points": [300, 352]}, "matrix": {"box": [1.8, 40.0, 24.2, 40.2], "points": [300, 352]}}, "tune-1": {"kind": "tune", "ivory": {"box": [23.878, 2.54, 52.35, 94.886], "points": [430, 392]}, "matrix": {"box": [1.225, 2.655, 48.98, 94.763], "points": [420, 384]}}, "tune-2": {"kind": "tune", "ivory": {"box": [24.945, 1.529, 50.212, 57.125], "points": [430, 392]}, "matrix": {"box": [1.225, 1.755, 48.98, 62.66], "points": [420, 384]}}, "key-1": {"kind": "key", "ivory": {"box": [4.9, 15.2, 90.2, 59.6], "points": [406, 440]}, "matrix": {"box": [4.9, 16.9, 90.2, 55.0], "points": [406, 365]}}, "key-2": {"kind": "key", "ivory": {"box": [1.331, 1.149, 97.338, 97.636], "points": [406, 440]}, "matrix": {"box": [1.331, 1.387, 97.338, 97.128], "points": [406, 365]}}, "chop-3": {"kind": "chop", "ivory": {"box": [1.21, 3.84, 24.496, 92.21], "points": [300, 352]}, "matrix": {"box": [1.21, 3.84, 24.496, 92.21], "points": [300, 352]}}};
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const FONT = getComputedStyle(document.body).fontFamily;
const LOOK = {
  ivory: { acc: '#cf3a27', ink: '#1f1d1a', bg: '#efeadd', paper: '#fbf7ec', font: FONT },
  matrix: { acc: '#ff3b30', ink: '#f4f4f2', bg: '#0b0b0b', paper: '#ffffff', font: FONT, dots: true },
};
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const skinName = () => (root.classList.contains('light') ? 'ivory' : 'matrix');
const rest = (t, length) => t - Math.floor(t / length) * length;

// ---- Voices: the level and the pitch error at any moment

// Sung syllables: start, length, strength.
const PHRASE = [[0, 0.5, 0.75], [0.55, 0.4, 0.6], [1, 1.1, 0.95], [2.3, 0.35, 0.65], [2.7, 0.45, 0.8], [3.2, 1.5, 1]];
function sung(t) {
  const now = rest(t, 5.4);
  for (const [from, length, strength] of PHRASE) {
    const x = now - from;
    if (x < 0 || x > length + 0.25) continue;
    const swell = Math.min(1, x / 0.07) * Math.exp(-Math.max(0, x - length) * 14) * (1 - 0.3 * Math.min(1, x / length));
    const level = strength * swell * (0.9 + 0.1 * Math.sin(t * 31));
    return { level, cents: 34 * Math.exp(-x * 7) + (x > 0.35 ? 13 * Math.sin(t * 34) : 0) };
  }
  return { level: 0.03, cents: 0 };
}
// Chop: a gate of 16 steps at 120 BPM.
const GATE = [1, 0, 0.8, 0, 0, 0.8, 0.8, 0, 1, 0, 0.8, 0, 0, 0.8, 0.8, 0];
function chopped(t) {
  const step = t / 0.125;
  const x = step - Math.floor(step);
  return { level: 0.04 + GATE[Math.floor(rest(step, 16))] * Math.min(1, x * 9) * (1 - x) ** 0.6, cents: 0 };
}

// ---- Windows

const COPIES = {
  // Labels and buttons that lie over the note: x, y, width, height in points of the real window. Negative: from the right or bottom edge.
  tune: [[12, 12, 92, 22], [9, -43, 38, 35]],
  'tune-voice': [[12, 12, 62, 22], [9, -43, 38, 35]],
  chop: [[12, 12, 62, 22], [-62, 12, 52, 22]],
  key: [[0, 0, 1e4, 38], [0, 0.72, 1e4, 1e4]],
};
function copy(c, picture, place, w, h, [x, y, cw, ch]) {
  let left = x < 0 ? w + x : x;
  let top = y < 0 ? h + y : y > 0 && y < 1 ? h * y : y;
  const width = Math.min(cw, w - left);
  const height = Math.min(ch, h - top);
  const kx = (picture.naturalWidth * place.box[2]) / 100 / w;
  const ky = (picture.naturalHeight * place.box[3]) / 100 / h;
  const x0 = (picture.naturalWidth * place.box[0]) / 100;
  const y0 = (picture.naturalHeight * place.box[1]) / 100;
  c.drawImage(picture, x0 + left * kx, y0 + top * ky, width * kx, height * ky, left, top, width, height);
}

// The scrolling signal of TONAL Key.
function beat(position) {
  const x = rest(position, 1);
  const swing = Math.sin(position * 12.9898) * 43758.5453;
  return 0.26 + 0.7 * Math.exp(-x * 5.5) + 0.08 * rest(swing, 1);
}
function signal(c, w, h, t, k) {
  const middle = h * 0.45;
  const reach = h * 0.27;
  const step = k.dots ? 9 : 2.5;
  const count = Math.floor((w - 32) / step);
  const newest = Math.floor((t * 62) / step);
  for (let i = 0; i < count; i++) {
    const at = ((newest - count + i) * step) / 31;
    const above = beat(at) * reach;
    const below = beat(at) * reach * 0.8;
    const x = 16 + i * step;
    c.fillStyle = rgba(k.dots ? k.ink : k.acc, 0.35 + (0.65 * i) / count);
    if (!k.dots) {
      c.fillRect(x, middle - above, 1.2, above + below);
      continue;
    }
    c.beginPath();
    for (let y = -Math.floor(above / step); y <= Math.floor(below / step); y++) {
      c.moveTo(x + 2.6, middle + y * step);
      c.arc(x, middle + y * step, 2.6, 0, TAU);
    }
    c.fill();
  }
}

class Window {
  constructor(box) {
    this.box = box;
    this.picture = box.querySelector('img');
    this.screen = box.querySelector('i');
    this.canvas = box.querySelector('canvas');
    this.kind = PLACES[this.picture.dataset.src].kind;
    this.shift = Math.random() * 5;
  }
  draw(t) {
    const place = PLACES[this.picture.dataset.src][skinName()];
    if (!this.picture.complete || !this.picture.naturalWidth) return;
    const [w, h] = place.points;
    if (this.placed !== place) {
      this.placed = place;
      ['left', 'top', 'width', 'height'].forEach((side, i) => { this.screen.style[side] = `${place.box[i]}%`; });
      this.screen.hidden = false;
    }
    const wide = this.screen.clientWidth;
    if (!wide) return;
    this.screen.style.setProperty('--k', wide / w);
    const ratio = Math.min(devicePixelRatio, 2) * (wide / w);
    const size = [Math.round(w * ratio), Math.round(h * ratio)];
    if (this.canvas.width !== size[0] || this.canvas.height !== size[1]) [this.canvas.width, this.canvas.height] = size;
    const c = this.canvas.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = LOOK[skinName()];
    const time = t + this.shift;
    if (this.kind === 'key') signal(c, w, h, time, k);
    else {
      const voice = this.kind === 'chop' ? chopped : sung;
      const at = (age) => voice(time - age);
      PULSES[k.dots ? 'matrix' : 'contour'](c, w, h, { t: time, now: at(0), at, note: this.kind === 'chop' ? 'D' : 'A' }, k);
    }
    for (const area of COPIES[this.picture.dataset.src] || COPIES[this.kind]) copy(c, this.picture, place, w, h, area);
    if (this.kind === 'tune') this.cents(c, w, sung(time), k);
  }
  cents(c, w, { cents }, k) {
    // Read five times a second, so the number can be read.
    if (!(performance.now() - this.told < 200)) [this.told, this.text] = [performance.now(), `${cents > 0.5 ? '+' : cents < -0.5 ? '−' : ''}${Math.abs(Math.round(cents))} ct`];
    c.font = `600 13px ${k.font}`;
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    const width = c.measureText(this.text).width;
    if (k.dots) {
      c.fillStyle = k.bg;
      c.fillRect(w - 21 - width, 12, width + 10, 22);
    }
    c.fillStyle = k.ink;
    c.fillText(this.text, w - 16, 23.5);
  }
}

// ---- Waves in the background of the first screen

const TWO = 14; // the same grid as the dots of the page (style.css, body)
const canvasTop = (canvas) => canvas.getBoundingClientRect().top + scrollY;
class Field {
  constructor(canvas) {
    this.box = canvas;
    this.canvas = canvas;
    this.rings = [];
    this.pointer = null;
    canvas.parentElement.addEventListener('pointermove', (event) => {
      const area = canvas.getBoundingClientRect();
      const [x, y] = [event.clientX - area.left, event.clientY - area.top];
      const far = this.pointer ? Math.hypot(x - this.pointer.x, y - this.pointer.y) : 99;
      this.pointer = { x, y, when: this.t };
      if (far > 0) this.push(x, y, Math.min(1, far / 26), 0.12);
    });
    canvas.parentElement.addEventListener('pointerdown', (event) => {
      const area = canvas.getBoundingClientRect();
      this.push(event.clientX - area.left, event.clientY - area.top, 1.5, 0);
    });
  }
  push(x, y, strength, pause) {
    if (this.rings.length && this.t - this.rings.at(-1).from < pause) return;
    this.rings.push({ x, y, from: this.t, strength });
    if (this.rings.length > 14) this.rings.shift();
  }
  draw(t) {
    this.t = t;
    const { canvas } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = Math.min(devicePixelRatio, 1.5);
    const size = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    const c = canvas.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    this.rings = this.rings.filter((ring) => t - ring.from < 2.2);
    const cx = w > 860 ? w * 0.7 : w / 2;
    const cy = h * (w > 860 ? 0.52 : 0.78); // on a phone the windows are under the text
    if (skinName() === 'ivory') this.lines(c, w, h, cx, cy, t);
    else this.dots(c, w, h, cx, cy, t);
  }
  // How strongly a point is moved: the voice behind the windows and the rings of the pointer.
  force(x, y, cx, cy, t) {
    const d = Math.hypot(x - cx, y - cy);
    let power = sung(t - d / 330).level * Math.exp(-d / 420) * 0.85;
    for (const ring of this.rings) {
      const age = t - ring.from;
      const away = (Math.hypot(x - ring.x, y - ring.y) - age * 270) / 34;
      if (away > -3 && away < 3) power += ring.strength * Math.exp(-away * away) * (1 - age / 2.2) ** 2;
    }
    return power;
  }
  dots(c, w, h, cx, cy, t) {
    const groups = new Map();
    const top = canvasTop(this.canvas);
    for (let y = rest(TWO / 2 - top, TWO); y < h; y += TWO) {
      for (let x = TWO / 2; x < w; x += TWO) {
        const power = Math.round(Math.min(1, this.force(x, y, cx, cy, t)) * 12);
        if (power < 1) continue;
        if (!groups.has(power)) groups.set(power, []);
        groups.get(power).push(x, y);
      }
    }
    for (const [power, points] of groups) {
      const r = 0.8 + power * 0.26;
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) {
        c.moveTo(points[i] + r, points[i + 1]);
        c.arc(points[i], points[i + 1], r, 0, TAU);
      }
      c.fillStyle = rgba('#f4f4f2', 0.07 + power * 0.045);
      c.fill();
    }
  }
  lines(c, w, h, cx, cy, t) {
    const count = 30;
    const far = Math.max(w * 0.62, h);
    for (let i = 1; i <= count; i++) {
      const p = i / count;
      const base = 60 + p * far;
      const { level } = sung(t - p * 1.8);
      c.beginPath();
      for (let j = 0; j <= 150; j++) {
        const a = (j / 150) * TAU;
        const bump = Math.sin(3 * a + t * 0.35) + 0.6 * Math.sin(5 * a - t * 0.5 + 1) + 0.35 * Math.sin(8 * a + t * 0.4);
        let r = base + (6 + level * 20) * bump * (0.4 + p * 0.6);
        for (const ring of this.rings) {
          const [x, y] = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
          const age = t - ring.from;
          const away = (Math.hypot(x - ring.x, y - ring.y) - age * 270) / 44;
          if (away > -3 && away < 3) r += ring.strength * 13 * Math.exp(-away * away) * (1 - age / 2.2) ** 2;
        }
        c.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      c.strokeStyle = rgba('#1f1d1a', (0.06 + level * 0.13) * (1 - p * 0.55));
      c.lineWidth = 1;
      c.stroke();
    }
  }
}

// ---- The big note that follows the pointer

const MELODY = [9, 9, 0, 11, 9, 4, 5, 4, 2, 0, 2, 4];
class Voice {
  constructor(canvas) {
    this.box = canvas;
    this.canvas = canvas;
    this.frames = Array(360).fill({ level: 0, cents: 0 });
    this.level = 0;
    this.note = 9;
    this.owed = 0;
    this.hand = null;
    const follow = (event) => {
      const area = canvas.getBoundingClientRect();
      const edge = this.edge(area.width);
      this.hand = { x: clamp((event.clientX - area.left - edge) / (area.width - 2 * edge), 0, 0.999), y: clamp((event.clientY - area.top) / area.height, 0, 1) };
    };
    canvas.addEventListener('pointermove', follow);
    canvas.addEventListener('pointerdown', follow);
    canvas.addEventListener('pointerleave', () => { this.hand = null; });
    canvas.addEventListener('pointercancel', () => { this.hand = null; });
  }
  // The notes stand a little inside, where the picture is not faded.
  edge(w) {
    return w > 860 ? w * 0.13 : 0;
  }
  step(t, passed) {
    let goal;
    let cents;
    if (this.hand) {
      const place = this.hand.x * 12;
      this.note = Math.floor(place);
      cents = (place - this.note - 0.5) * 100;
      goal = (1 - this.hand.y) * (0.9 + 0.1 * Math.sin(t * 27));
    } else {
      const voice = sung(t);
      if (voice.level < 0.05 && !this.quiet) this.note = MELODY[Math.floor(t / 1.35) % MELODY.length];
      this.quiet = voice.level < 0.05;
      goal = voice.level;
      cents = voice.cents;
    }
    this.level += (goal - this.level) * Math.min(1, passed * 16);
    this.owed += passed * 120;
    while (this.owed >= 1) {
      this.owed -= 1;
      this.frames.unshift({ level: this.level, cents });
      this.frames.pop();
    }
  }
  draw(t, passed) {
    this.step(t, passed);
    const { canvas } = this;
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const ratio = Math.min(devicePixelRatio, 1.5);
    const size = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    const c = canvas.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = LOOK[skinName()];
    const at = (age) => this.frames[Math.min(359, Math.round(age * 120))];
    const state = { t, now: at(0), at, note: NOTES[this.note] };
    PULSES[k.dots ? 'matrix' : 'contour'](c, w, h - 36, state, k); // the names of the notes are below
    this.scale(c, w, h, k);
  }
  scale(c, w, h, k) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `600 ${w < 600 ? 11 : 14}px ${k.font}`;
    const y = h - 14;
    c.clearRect(0, h - 32, w, 32);
    NOTES.forEach((note, i) => {
      c.fillStyle = i === this.note ? k.acc : rgba(k.ink, 0.45);
      c.fillText(note, this.edge(w) + ((i + 0.5) / 12) * (w - 2 * this.edge(w)), y);
    });
  }
}

// ---- One clock for all of them. Only what is on the screen is drawn.

const things = [
  ...[...document.querySelectorAll('.win')].map((box) => new Window(box)),
  ...[...document.querySelectorAll('canvas.field')].map((canvas) => new Field(canvas)),
  ...[...document.querySelectorAll('canvas.voice')].map((canvas) => new Voice(canvas)),
];
const seen = new Set();
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const thing = things.find((one) => one.box === target);
    if (isIntersecting) seen.add(thing);
    else seen.delete(thing);
  }
  wake();
}, { rootMargin: '60px' });
let last = null;
let running = false;
let cost = 0; // how long one picture takes, in milliseconds
let count = 0;
function frame(now) {
  // At most 60 pictures a second, 30 on a slow computer. The waves in the background always take every second one.
  if (last === null || now - last > (cost > 9 ? 30 : 14)) {
    const passed = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    count += 1;
    const start = performance.now();
    for (const thing of seen) if (!(thing instanceof Field) || count % 2 || cost > 9) thing.draw(now / 1000, passed);
    cost += (performance.now() - start - cost) * 0.05;
  }
  if (seen.size && !document.hidden && !still.matches) requestAnimationFrame(frame);
  else [running, last] = [false, null];
}
// With "reduce motion" switched on in the system the pictures stand still at a loud moment.
function wake() {
  if (still.matches) {
    for (const thing of seen) {
      if (thing instanceof Voice) thing.frames.fill({ level: 0.7, cents: 6 });
      if (thing instanceof Window) thing.shift = 0;
      thing.draw(1.4, 0);
    }
    return;
  }
  if (running || !seen.size || document.hidden) return;
  running = true;
  requestAnimationFrame(frame);
}
for (const thing of things) {
  watcher.observe(thing.box);
  thing.picture?.addEventListener('load', wake);
}
document.addEventListener('visibilitychange', wake);
still.addEventListener('change', wake);
new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class', 'lang'] });
addEventListener('resize', wake);
})();
