// Moving pictures of the site. The note looks the same as in the plug-ins: PULSES comes from TONAL-JUCE/pages/pulses.js
// and is drawn by the graphics chip (GLSL below), so a phone stays smooth. Without WebGL the PULSES code itself draws.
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

const PLACES = {"tune": {"kind": "tune", "ivory": {"box": [25.6, 8.4, 48.9, 53.1], "points": [430, 392]}, "matrix": {"box": [2.5, 9.3, 47.7, 57.8], "points": [420, 384]}}, "tune-voice": {"kind": "tune", "ivory": {"box": [25.6, 6.8, 48.9, 42.7], "points": [430, 392]}, "matrix": {"box": [2.5, 7.3, 47.7, 45.5], "points": [420, 384]}}, "key": {"kind": "key", "ivory": {"box": [4.9, 15.2, 90.2, 59.6], "points": [406, 440]}, "matrix": {"box": [4.9, 16.9, 90.2, 55.0], "points": [406, 365]}}, "chop": {"kind": "chop", "ivory": {"box": [1.8, 40.0, 24.2, 40.2], "points": [300, 352]}, "matrix": {"box": [1.8, 40.0, 24.2, 40.2], "points": [300, 352]}}, "chords": {"kind": "chords", "ivory": {"box": [1.827, 40.086, 96.346, 50.0], "points": [1002, 348]}, "matrix": {"box": [1.827, 40.086, 96.346, 50.0], "points": [1002, 348]}}, "tune-1": {"kind": "tune", "ivory": {"box": [23.878, 2.54, 52.35, 94.886], "points": [430, 392]}, "matrix": {"box": [1.225, 2.655, 48.98, 94.763], "points": [420, 384]}}, "tune-2": {"kind": "tune", "ivory": {"box": [24.945, 1.529, 50.212, 57.125], "points": [430, 392]}, "matrix": {"box": [1.225, 1.755, 48.98, 62.66], "points": [420, 384]}}, "key-1": {"kind": "key", "ivory": {"box": [4.9, 15.2, 90.2, 59.6], "points": [406, 440]}, "matrix": {"box": [4.9, 16.9, 90.2, 55.0], "points": [406, 365]}}, "key-2": {"kind": "key", "ivory": {"box": [1.331, 1.149, 97.338, 97.636], "points": [406, 440]}, "matrix": {"box": [1.331, 1.387, 97.338, 97.128], "points": [406, 365]}}, "chop-3": {"kind": "chop", "ivory": {"box": [1.21, 3.84, 24.496, 92.21], "points": [300, 352]}, "matrix": {"box": [1.21, 3.84, 24.496, 92.21], "points": [300, 352]}}};
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const FONT = getComputedStyle(document.body).fontFamily;
const LOOK = {
  ivory: { acc: '#cf3a27', ink: '#1f1d1a', bg: '#efeadd', paper: '#fbf7ec', dim: '#6c685d', font: FONT },
  matrix: { acc: '#ff3b30', ink: '#f4f4f2', bg: '#0b0b0b', paper: '#ffffff', dim: '#9a9a9a', font: FONT, dots: true },
};
const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const skinName = () => (root.classList.contains('light') ? 'ivory' : 'matrix');
const rest = (t, length) => t - Math.floor(t / length) * length;
const ease = (x) => { const v = clamp(x, 0, 1); return v * v * (3 - 2 * v); };
const near = (value, goal, passed, speed) => goal + (value - goal) * Math.exp(-passed * speed);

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

// ---- Graphics chip

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0), 0.0, 1.0); }`;
const HEAD = `#version 300 es
precision highp float;
uniform vec2 size; uniform float ratio; uniform float t; uniform vec3 ink; uniform vec2 past[96]; uniform float gap;
out vec4 color;
vec2 before(float age) { float i = clamp(age / gap, 0.0, 94.9); int n = int(i); return mix(past[n], past[n + 1], fract(i)); }
`;
const SHADERS = {
  matrix: `${HEAD}
uniform float fade;
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  vec2 count = floor(size / 10.0);
  vec2 from = (size - (count - 1.0) * 10.0) / 2.0;
  vec2 at = from + clamp(round((p - from) / 10.0), vec2(0.0), count - 1.0) * 10.0;
  vec2 far = at - size / 2.0;
  float d = length(far);
  float inner = size.y * 0.2;
  if (d < inner) { color = vec4(0.0); return; }
  vec2 v = before((d - inner) / 260.0);
  float side = 1.0 + clamp(far.x / (size.x / 2.0) * v.y * 0.016, -0.6, 0.6);
  float s = clamp(v.x * side * exp(-(d - inner) / (size.y * 0.42)), 0.0, 1.0);
  float a = (0.13 + 0.85 * s) * clamp((0.9 + 3.6 * s - length(p - at)) * ratio + 0.5, 0.0, 1.0);
  a *= mix(1.0, smoothstep(0.0, 0.28, 0.5 - abs(p.x / size.x - 0.5)), fade);
  color = vec4(ink * a, a);
}`,
  contour: `${HEAD}
uniform vec4 ring[21];
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio - size / 2.0;
  float limit = min(size.x, size.y) * 0.495;
  float a = 0.0;
  if (length(p) < limit + 30.0) {
    float w = atan(p.y, p.x);
    float bump = sin(3.0 * w + t * 0.7) + 0.6 * sin(5.0 * w - t * 1.1 + 1.0) + 0.35 * sin(8.0 * w + t);
    float slope = 3.0 * cos(3.0 * w + t * 0.7) + 3.0 * cos(5.0 * w - t * 1.1 + 1.0) + 2.8 * cos(8.0 * w + t);
    for (int i = 0; i < 21; i++) {
      float r = length(p - vec2(ring[i].z, 0.0));
      float goal = ring[i].x + ring[i].y * 0.6 * bump;
      float turn = goal < limit ? ring[i].y * 0.6 * slope / max(r, 1.0) : 0.0;
      float away = abs(r - min(goal, limit)) / sqrt(1.0 + turn * turn);
      float level = ring[i].w;
      float power = 0.16 + level * 0.6 * (1.0 - float(i + 1) / 21.0 * 0.6);
      float line = power * clamp(((0.9 + level * 0.9) / 2.0 - away) * ratio + 0.5, 0.0, 1.0);
      a = a + line * (1.0 - a);
    }
  }
  color = vec4(ink * a, a);
}`,
  // The background of the whole page: a field of dots (dark) or lines of height (light).
  field: `${HEAD}
uniform vec2 heart; uniform float lift; uniform float rush; uniform float lines; uniform vec4 touch[8]; uniform vec4 hole; uniform float power;
float touched(vec2 p) {
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    float age = touch[i].z;
    if (age > 2.2) continue;
    float away = (length(p - touch[i].xy) - age * 270.0) / 38.0;
    sum += touch[i].w * exp(-away * away) * (1.0 - age / 2.2) * (1.0 - age / 2.2);
  }
  return sum;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * ratio - gl_FragCoord.y) / ratio;
  float a;
  if (lines > 0.5) {
    vec2 q = vec2(p.x, p.y + lift);
    float d = length(p - heart);
    float hills = sin(q.x * 0.0062 + t * 0.21) + sin(q.y * 0.0071 - t * 0.17 + sin(q.x * 0.0043) * 1.7) + 0.7 * sin((q.x + q.y) * 0.0049 + t * 0.13);
    float f = d / 52.0 - t * 0.12 + hills * 1.15 + before(d / 330.0).x * 0.5 + touched(p) * 0.55;
    float width = fwidth(f);
    float line = clamp(0.5 + 0.55 * ratio - abs(fract(f) - 0.5) / max(width, 1e-4), 0.0, 1.0);
    a = line * (0.05 + 0.1 * before(d / 330.0).x * exp(-d / 700.0) + 0.05 * rush + 0.1 * touched(p)) * smoothstep(0.55, 0.2, width);
  } else {
    // Dots of the grid; scrolling stretches them into short streaks.
    vec2 q = vec2(p.x, p.y + lift);
    vec2 cell = (floor(q / 14.0) + 0.5) * 14.0;
    vec2 at = vec2(cell.x, cell.y - lift);
    float d = length(at - heart);
    float drift = max(0.0, sin(cell.x * 0.007 + t * 0.35) + sin(cell.y * 0.009 - t * 0.28 + cell.x * 0.003) - 0.9);
    float s = clamp(before(d / 330.0).x * exp(-d / 460.0) * 0.75 + touched(at) * 0.9 + drift * 0.2, 0.0, 1.0);
    vec2 off = q - cell;
    off.y = sign(off.y) * max(0.0, abs(off.y) - rush * 5.0);
    a = (0.075 + 0.36 * s) * clamp((0.85 + 2.3 * s - length(off)) * ratio + 0.5, 0.0, 1.0);
  }
  vec2 box = max(abs(p - hole.xy) - hole.zw, 0.0);
  a *= power * (hole.z > 0.0 ? smoothstep(0.0, 90.0, length(box)) : 1.0);
  color = vec4(ink * a, a);
}`,
};

class Chip {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!this.gl) return;
    this.programs = {};
    canvas.addEventListener('webglcontextlost', () => { this.gl = null; });
  }
  program(name) {
    if (this.programs[name]) return this.programs[name];
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, SHADERS[name]]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(name, gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    const places = {};
    const place = (key) => (places[key] === undefined ? (places[key] = gl.getUniformLocation(program, key)) : places[key]);
    this.programs[name] = { program, place };
    return this.programs[name];
  }
  // Numbers and lists go to the uniforms of the same name. Lists of points or rings are flat Float32Arrays.
  draw(name, w, h, ratio, values) {
    const { gl } = this;
    const { program, place } = this.program(name);
    gl.useProgram(program);
    gl.viewport(0, 0, Math.round(w * ratio), Math.round(h * ratio));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(place('size'), w, h);
    gl.uniform1f(place('ratio'), ratio);
    for (const [key, value] of Object.entries(values)) {
      if (typeof value === 'number') gl.uniform1f(place(key), value);
      else if (key === 'past') gl.uniform2fv(place(key), value);
      else if (value.length === 2) gl.uniform2fv(place(key), value);
      else if (value.length === 3) gl.uniform3fv(place(key), value);
      else gl.uniform4fv(place(key), value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
const inkOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const INK = { ivory: inkOf(LOOK.ivory.ink), matrix: inkOf(LOOK.matrix.ink) };
const PAST = new Float32Array(192);
function history(at, gap) {
  for (let i = 0; i < 96; i++) {
    const { level, cents } = at(i * gap);
    PAST[i * 2] = level;
    PAST[i * 2 + 1] = cents;
  }
  return PAST;
}
const RINGS = new Float32Array(84);

// All windows and the big note share one hidden canvas of the chip and copy their part from it.
let shared = null;
function pulse(c, w, h, ratio, s, k, fade = 0) {
  shared ??= new Chip(document.createElement('canvas'));
  if (!shared.gl) {
    PULSES[k.dots ? 'matrix' : 'contour'](c, w, h, s, k);
    return;
  }
  const { canvas } = shared;
  const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (canvas.width < pw || canvas.height < ph) [canvas.width, canvas.height] = [Math.max(canvas.width, pw), Math.max(canvas.height, ph)];
  const size = Math.min(w, h);
  if (k.dots) shared.draw('matrix', w, h, ratio, { t: s.t, ink: INK.matrix, past: history(s.at, 0.025), gap: 0.025, fade });
  else {
    const R = size * 0.17;
    for (let i = 0; i < 21; i++) {
      const p = (i + 1) / 21;
      const { level, cents } = s.at(p * 0.9);
      RINGS.set([R + p * (size * 0.47 - R), level * 17 * Math.sin(p * Math.PI) ** 0.7, cents * 0.5 * p, level], i * 4);
    }
    shared.draw('contour', w, h, ratio, { t: rest(s.t, TAU * 100), ink: INK.ivory, ring: RINGS });
  }
  c.drawImage(canvas, 0, canvas.height - ph, pw, ph, 0, 0, w, h);
  if (k.dots) dotNote(c, s, k, w / 2, h / 2, (h * 0.2) / 5.6);
  else {
    const R = size * 0.17;
    disc(c, w / 2, h / 2, R * (1 + s.now.level * 0.1));
    c.fillStyle = k.acc;
    c.fill();
    noteText(c, s, k, w / 2, h / 2, R * 1.12, k.paper);
  }
}

// A canvas that follows the size of its place. Sizes are read when they change, not in every picture.
const sizes = new WeakMap();
const sizer = new ResizeObserver((entries) => {
  for (const { target, contentRect } of entries) sizes.set(target, [contentRect.width, contentRect.height]);
  wake();
});
function sizeOf(element) {
  if (!sizes.has(element)) {
    sizes.set(element, [element.clientWidth, element.clientHeight]);
    sizer.observe(element);
  }
  return sizes.get(element);
}
function fit(canvas, w, h, ratio) {
  const [pw, ph] = [Math.round(w * ratio), Math.round(h * ratio)];
  if (canvas.width !== pw || canvas.height !== ph) [canvas.width, canvas.height] = [pw, ph];
}

// ---- Windows

const COPIES = {
  // Labels and buttons that lie over the note: x, y, width, height in points of the real window. Negative: from the right or bottom edge.
  tune: [[12, 12, 92, 22], [9, -43, 38, 35]],
  'tune-voice': [[12, 12, 62, 22], [9, -43, 38, 35]],
  chop: [[12, 12, 62, 22], [-62, 12, 52, 22]],
  key: [[0, 0, 1e4, 38], [0, 0.72, 1e4, 1e4]],
};
function copy(c, picture, place, w, h, [x, y, cw, ch], to = null) {
  const left = x < 0 ? w + x : x;
  const top = y < 0 ? h + y : y > 0 && y < 1 ? h * y : y;
  const width = Math.min(cw, w - left);
  const height = Math.min(ch, h - top);
  const kx = (picture.naturalWidth * place.box[2]) / 100 / w;
  const ky = (picture.naturalHeight * place.box[3]) / 100 / h;
  const x0 = (picture.naturalWidth * place.box[0]) / 100;
  const y0 = (picture.naturalHeight * place.box[1]) / 100;
  const [tx, ty, tw, th] = to || [left, top, width, height];
  c.drawImage(picture, x0 + left * kx, y0 + top * ky, width * kx, height * ky, tx, ty, tw, th);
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
  const run = (t * 62) / step;
  const newest = Math.floor(run);
  const slide = k.dots ? 0 : (run - newest) * step;
  for (let i = 0; i < count; i++) {
    const at = ((newest - count + i) * step) / 31;
    const above = beat(at) * reach;
    const below = beat(at) * reach * 0.8;
    const x = 16 + i * step - slide;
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

// TONAL Chords plays its loop: the playhead runs over the notes and the chord that sounds lights up.
// Name and the heights of its notes, measured in the picture of the window.
const LOOP = [['Am', [19.5, 38, 51.5, 162.5]], ['F', [14.5, 38, 51.5, 181]], ['C', [19.5, 38, 61, 148.5]], ['G', [28.5, 42.5, 61, 171.5]]];
const TILE = 243; // width of a chord
const TILES = 251; // distance between chords
const EDGE = 3; // room around the chords and the notes
const ROLL = 142; // top of the notes under the chords
function chordLoop(c, picture, place, w, h, t, k) {
  const now = rest(t * 2, 16);
  const active = Math.floor(now / 4);
  copy(c, picture, place, w, h, [0, 0, w, h]);
  LOOP.forEach(([name], i) => {
    // The picture shows F as the chord that sounds, the others at rest.
    if ((i === active) === (i === 1)) return;
    const source = EDGE + (i === active ? 1 : 2) * TILES;
    const left = EDGE + i * TILES;
    copy(c, picture, place, w, h, [source - EDGE, 0, TILE + 2 * EDGE, 128 + 2 * EDGE], [left - EDGE, 0, TILE + 2 * EDGE, 128 + 2 * EDGE]);
    copy(c, picture, place, w, h, [source + 20, EDGE + 20, 30, 50], [left + 60, EDGE + 18, TILE - 120, 54]);
    c.fillStyle = i === active ? k.acc : k.ink;
    c.font = `600 46px ${k.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillText(name, left + TILE / 2, EDGE + 57);
    if (i) return;
    // The only minor chord: its word is written over the "major" of the copied tile.
    copy(c, picture, place, w, h, [source + 20, EDGE + 96, 30, 26], [left + 70, EDGE + 96, TILE - 140, 26]);
    const word = root.lang === 'en' ? 'minor' : 'минор';
    c.font = `500 13px ${k.font}`;
    c.fillStyle = k.dim;
    c.fillText(word, left + TILE / 2 - 9, EDGE + 114.5);
    const x = left + TILE / 2 - 9 + c.measureText(word).width / 2 + 12;
    c.beginPath();
    c.moveTo(x - 3, EDGE + 109.6);
    c.lineTo(x, EDGE + 112.6);
    c.lineTo(x + 3, EDGE + 109.6);
    c.strokeStyle = k.dim;
    c.lineWidth = 1.2;
    c.stroke();
  });
  const height = h - 2 * EDGE - ROLL;
  const wide = w - 2 * EDGE;
  c.save();
  c.translate(EDGE, EDGE + ROLL);
  if (k.dots) c.fillStyle = k.bg;
  else {
    const paper = c.createRadialGradient(wide / 2, height * 0.45, 0, wide / 2, height * 0.45, wide * 0.56);
    paper.addColorStop(0, '#fbf7ec');
    paper.addColorStop(1, '#ece5d3');
    c.fillStyle = paper;
  }
  c.fillRect(8, 7, wide - 16, height - 14);
  const x = (value) => 14 + (value / 16) * (wide - 28);
  for (let i = 0; i <= 16; i++) {
    c.fillStyle = rgba(k.ink, i % 4 ? 0.07 : 0.2);
    c.fillRect(x(i), 8, 1, height - 16);
  }
  LOOP.forEach(([, rows], i) => {
    const [from, to] = [x(i * 4), x(i * 4 + 4)];
    const line = (color, a, b) => {
      c.fillStyle = color;
      for (const top of rows) {
        if (k.dots) for (let dot = from + 3; dot < to - 5; dot += 7) { if (dot >= a && dot < b) c.fillRect(dot, top, 5, 5); }
        else if (b > a) c.fillRect(Math.max(a, from + 2), top, Math.min(b, to - 2) - Math.max(a, from + 2), 3.6);
      }
    };
    if (i !== active) line(k.ink, from, to);
    else {
      line(rgba(k.acc, 0.45), x(now), to);
      line(k.acc, from, x(now));
    }
  });
  c.fillStyle = k.acc;
  c.fillRect(x(now) - 1, 8, 2, height - 16);
  c.restore();
}

class Window {
  constructor(box) {
    this.box = box;
    this.picture = box.querySelector('img');
    this.screen = box.querySelector('i');
    this.canvas = box.querySelector('canvas');
    this.context = this.canvas.getContext('2d');
    this.scene = box.closest('.scene');
    this.kind = PLACES[this.picture.dataset.src].kind;
    this.shift = Math.random() * 5;
  }
  draw(t) {
    if (this.scene?.asleep) return;
    const place = PLACES[this.picture.dataset.src][skinName()];
    if (!this.picture.complete || !this.picture.naturalWidth) return;
    const [w, h] = place.points;
    if (this.placed !== place) {
      this.placed = place;
      ['left', 'top', 'width', 'height'].forEach((side, i) => { this.screen.style[side] = `${place.box[i]}%`; });
      this.screen.hidden = false;
    }
    const wide = sizeOf(this.box)[0] * place.box[2] / 100;
    if (!wide) return;
    if (this.wide !== wide) {
      this.wide = wide;
      this.screen.style.setProperty('--k', wide / w);
    }
    const ratio = Math.min(devicePixelRatio, 2) * (wide / w);
    fit(this.canvas, w, h, ratio);
    const c = this.context;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = LOOK[skinName()];
    const time = t + this.shift;
    if (this.kind === 'chords') {
      chordLoop(c, this.picture, place, w, h, time, k);
      return;
    }
    if (this.kind === 'key') signal(c, w, h, time, k);
    else {
      const voice = this.kind === 'chop' ? chopped : sung;
      const at = (age) => voice(time - age);
      pulse(c, w, h, ratio, { t: time, now: at(0), at, note: this.kind === 'chop' ? 'D' : 'A' }, k);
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
    const { width } = c.measureText(this.text);
    if (k.dots) {
      c.fillStyle = k.bg;
      c.fillRect(w - 21 - width, 12, width + 10, 22);
    }
    c.fillStyle = k.ink;
    c.fillText(this.text, w - 16, 23.5);
  }
}

// ---- The big note that follows the pointer

const MELODY = [9, 9, 0, 11, 9, 4, 5, 4, 2, 0, 2, 4];
class Voice {
  constructor(canvas) {
    this.box = canvas;
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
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
    for (const end of ['pointerleave', 'pointercancel']) canvas.addEventListener(end, () => { this.hand = null; });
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
    this.level = near(this.level, goal, passed, 16);
    this.owed += passed * 120;
    while (this.owed >= 1) {
      this.owed -= 1;
      this.frames.unshift({ level: this.level, cents });
      this.frames.pop();
    }
  }
  draw(t, passed) {
    this.step(t, passed);
    const [w, h] = sizeOf(this.canvas);
    if (!w) return;
    const ratio = Math.min(devicePixelRatio, 2);
    fit(this.canvas, w, h, ratio);
    const c = this.context;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = LOOK[skinName()];
    const at = (age) => this.frames[Math.min(359, Math.round(age * 120))];
    pulse(c, w, h - 36, ratio, { t, now: at(0), at, note: NOTES[this.note] }, k, w > 860 ? 1 : 0); // the names of the notes are below
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `600 ${w < 600 ? 11 : 14}px ${k.font}`;
    NOTES.forEach((note, i) => {
      c.fillStyle = i === this.note ? k.acc : rgba(k.ink, 0.45);
      c.fillText(note, this.edge(w) + ((i + 0.5) / 12) * (w - 2 * this.edge(w)), h - 14);
    });
  }
}

// ---- Scrolling: read once for a picture, everything else follows it

const scroll = { y: scrollY, speed: 0 };
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
let view = [innerWidth, innerHeight];

// ---- The background of the page

class Field {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'field';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.chip = new Chip(this.canvas);
    if (!this.chip.gl) return;
    document.body.prepend(this.canvas);
    root.classList.add('field-on');
    this.touches = Array.from({ length: 8 }, () => ({ x: 0, y: 0, from: -9, power: 0 }));
    this.next = 0;
    this.flat = new Float32Array(32);
    this.heart = [innerWidth * 0.7, innerHeight * 0.5];
    this.quality = 1.5;
    this.last = { x: 0, y: 0, when: -9 };
    addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const far = Math.hypot(event.clientX - this.last.x, event.clientY - this.last.y);
      if (far < 26 || this.t - this.last.when < 0.12) return;
      this.touch(event.clientX, event.clientY, Math.min(0.8, far / 90));
    }, { passive: true });
    addEventListener('pointerdown', (event) => this.touch(event.clientX, event.clientY, 1.1), { passive: true });
  }
  touch(x, y, power) {
    this.last = { x, y, when: this.t };
    this.touches[this.next++ % 8] = { x, y, from: this.t, power };
    wake();
  }
  draw(t, passed) {
    this.t = t;
    const [w, h] = sizeOf(this.canvas);
    if (!w || !this.chip.gl) return;
    const ratio = Math.min(devicePixelRatio, this.quality);
    fit(this.canvas, w, h, ratio);
    // The waves start from the window in the middle of the screen.
    const goal = heart(w, h);
    for (const i of [0, 1]) this.heart[i] = near(this.heart[i], goal[i], passed, 2.5);
    this.touches.forEach(({ x, y, from, power }, i) => this.flat.set([x, y, t - from, power], i * 4));
    const skin = skinName();
    this.chip.draw('field', w, h, ratio, {
      t: rest(t, 6000), ink: INK[skin], past: history((age) => sung(t - age), 0.04), gap: 0.04, heart: this.heart, lift: scroll.y * 0.4,
      rush: Math.min(1, Math.abs(scroll.speed) / 2600), lines: skin === 'ivory' ? 1 : 0, touch: this.flat, hole: hole(), power: w < 700 ? 0.8 : 1,
    });
  }
}
const voiceCanvas = document.querySelector('canvas.voice');
let voicePlace = null;
function hole() {
  if (!voicePlace) return [0, 0, 0, 0];
  const [x, y, w, h] = voicePlace;
  return [x, y - scroll.y, w > 860 ? w * 0.3 : w / 2, h / 2 - 30];
}
let heartPlaces = [];
function heart(w, h) {
  let best = [w * 0.6, h * 0.5];
  let far = h;
  for (const { x, y } of heartPlaces) {
    const away = Math.abs(y - scroll.y - h / 2);
    if (away < far) [far, best] = [away, [x, y - scroll.y]];
  }
  if (tour?.inside) best = tour.heart;
  return best;
}

// ---- The tour: the page stands still while the windows come and go with the scrolling

class Tour {
  constructor(element) {
    this.element = element;
    this.pin = element.querySelector('.pin');
    this.scenes = [...element.querySelectorAll('.scene')].map((scene) => ({ scene, shot: scene.querySelector('.shot'), words: scene.querySelector('.words'), giant: scene.querySelector('.giant') }));
    this.marks = [...element.querySelectorAll('.rail button')];
    this.bars = this.marks.map((mark) => mark.querySelector('i'));
    this.place = null;
    this.heart = [0, 0];
    this.marks.forEach((mark, i) => { mark.onclick = () => this.show(i); });
  }
  // A window that is too low (a phone on its side) shows the scenes one under another.
  fold(tall) {
    if (this.on === tall) return;
    this.on = tall;
    root.classList.toggle('touring', tall);
    for (const { scene, shot, words, giant } of this.scenes) {
      scene.asleep = undefined;
      for (const element of [scene, shot, words, giant]) element.removeAttribute('style');
      shot.style.cssText = shot.dataset.shape;
    }
  }
  show(i) {
    scrollTo({ top: this.top + i * this.length, behavior: 'smooth' });
  }
  measure() {
    this.fold(innerHeight >= 520);
    this.top = this.element.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(this.pin).top || 0);
    this.length = (this.element.offsetHeight - this.pin.offsetHeight) / (this.scenes.length - 1);
    const shot = this.scenes[0].shot.parentElement.getBoundingClientRect();
    this.heart = [view[0] > 860 ? shot.left + shot.width * 0.72 : view[0] / 2, view[1] * (view[0] > 860 ? 0.52 : 0.68)];
  }
  draw(t, passed) {
    if (!this.on) return;
    const goal = clamp((scroll.y - this.top) / this.length, 0, this.scenes.length - 1);
    if (scroll.y < this.top - view[1] * 1.2 || scroll.y > this.top + this.length * (this.scenes.length - 1) + view[1] * 1.2) {
      this.inside = false;
      for (const { scene } of this.scenes) scene.asleep = true;
      return;
    }
    this.inside = scroll.y > this.top - view[1] * 0.5 && scroll.y < this.top + this.length * (this.scenes.length - 1) + view[1] * 0.4;
    this.place = this.place === null || Math.abs(goal - this.place) > 1.5 ? goal : near(this.place, goal, passed, 14);
    if (Math.abs(this.place - goal) < 0.0005) this.place = goal;
    const wide = view[0] > 860;
    const lean = clamp(scroll.speed / 420, -7, 7);
    this.scenes.forEach(({ scene, shot, words, giant }, i) => {
      const x = this.place - i;
      const come = ease((x + 0.66) / 0.42);
      const go = ease((x - 0.27) / 0.4);
      const seen = come * (1 - go);
      const asleep = seen < 0.004;
      if (asleep !== scene.asleep) {
        scene.asleep = asleep;
        scene.style.visibility = asleep ? 'hidden' : 'visible';
      }
      if (asleep) return;
      const sway = wide ? Math.sin(t * 0.6 + i) * 0.8 : 0;
      shot.style.opacity = Math.min(1, seen * 2.2).toFixed(3);
      shot.style.transform = `translate3d(0,${((1 - come) * 46 - go * 38).toFixed(2)}vh,0) rotateX(${((1 - come) * 52 - go * 34 - pointer.y * 5 + lean * 0.5).toFixed(2)}deg) rotateY(${(wide ? pointer.x * 8 - 6 + sway : 0).toFixed(2)}deg) scale(${(0.7 + 0.3 * come - 0.14 * go).toFixed(4)})`;
      // One text leaves before the next one comes, so they never lie over each other.
      const enter = ease((x + 0.5) / 0.26);
      const leave = ease((x - 0.24) / 0.26);
      words.style.opacity = (enter * (1 - leave)).toFixed(3);
      words.style.transform = `translate3d(0,${((1 - enter) * 70 - leave * 70).toFixed(1)}px,0)`;
      giant.style.opacity = seen.toFixed(3);
      giant.style.transform = `translate3d(${(-x * 42).toFixed(2)}%,-50%,0)`;
    });
    this.bars.forEach((bar, i) => { bar.style.transform = `scaleX(${clamp(this.place - i + 1, 0, 1).toFixed(3)})`; });
    const now = Math.round(this.place);
    if (now !== this.now) {
      this.now = now;
      this.marks.forEach((mark, i) => mark.classList.toggle('on', i === now));
    }
  }
}

// The windows of the first screen stand at different depths.
class Stage {
  constructor(element) {
    this.box = element;
    this.windows = [...element.querySelectorAll('a')].map((link) => ({ link, depth: Number(link.dataset.z) }));
  }
  draw(t) {
    const wide = view[0] > 860;
    const gone = clamp(scroll.y / view[1], 0, 1.4);
    this.windows.forEach(({ link, depth }, i) => {
      const float = Math.sin(t * 0.7 + i * 1.7) * 3 * depth;
      const x = wide ? pointer.x * -16 * depth : 0;
      const y = float + (wide ? pointer.y * -12 * depth : 0) - gone * 130 * (depth - 0.6);
      link.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    });
  }
}

// ---- One clock for all of them. Only what is on the screen is drawn.

const one = (query, Kind) => [...document.querySelectorAll(query)].map((element) => new Kind(element));
const moving = !still.matches;
if (moving) root.classList.add('move');
const tour = moving ? one('.tour', Tour)[0] : undefined;
const things = [...one('.win', Window), ...one('canvas.voice', Voice), ...(moving ? one('.stage', Stage) : [])];
const seen = new Set();
const watcher = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const thing = things.find(({ box }) => box === target);
    if (isIntersecting) seen.add(thing);
    else seen.delete(thing);
  }
  wake();
}, { rootMargin: '40px' });

function measure() {
  view = [innerWidth, innerHeight];
  root.style.setProperty('--nav', `${document.querySelector('nav').offsetHeight}px`);
  tour?.measure();
  heartPlaces = [...document.querySelectorAll('.stage .s1 .win, .hero.one .win, .frame .win')].map((element) => {
    const area = element.getBoundingClientRect();
    return { x: area.left + area.width / 2, y: area.top + scrollY + area.height / 2 };
  });
  if (voiceCanvas) {
    const area = voiceCanvas.getBoundingClientRect();
    voicePlace = [area.left + area.width / 2, area.top + scrollY + area.height / 2 - 18, area.width, area.height];
  }
}

const field = moving ? new Field() : null;
let last = null;
let running = false;
let slow = 0; // pictures in a row that came late
let count = 0;
function frame(now) {
  const passed = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
  last = now;
  count += 1;
  const y = window.scrollY;
  if (passed) scroll.speed = near(scroll.speed, (y - scroll.y) / passed, passed, 9);
  scroll.y = y;
  pointer.x = near(pointer.x, pointer.tx, passed, 5);
  pointer.y = near(pointer.y, pointer.ty, passed, 5);
  // A weak device gets a coarser background first, then the windows move in turns.
  slow = clamp(slow + (passed > 0.024 ? 1 : -0.4), 0, 90);
  if (slow > 40 && field.quality > 1) [field.quality, slow] = [1, 0];
  const turns = slow > 60;
  if (!turns || count % 2) field.draw(now / 1000, passed * (turns ? 2 : 1));
  tour?.draw(now / 1000, passed);
  let turn = 0;
  for (const thing of seen) {
    if (turns && thing instanceof Window && (count + turn++) % 2) continue;
    thing.draw(now / 1000, passed);
  }
  if (!document.hidden) requestAnimationFrame(frame);
  else [running, last] = [false, null];
}
// With "reduce motion" switched on in the system the pictures stand still at a loud moment.
function wake() {
  if (!moving) {
    for (const thing of seen) {
      if (thing instanceof Voice) thing.frames.fill({ level: 0.7, cents: 6 });
      if (thing instanceof Window) thing.shift = 0;
      thing.draw(1.4, 0);
    }
    return;
  }
  if (running || document.hidden) return;
  running = true;
  requestAnimationFrame(frame);
}
addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  pointer.tx = (event.clientX / view[0]) * 2 - 1;
  pointer.ty = (event.clientY / view[1]) * 2 - 1;
}, { passive: true });

// ---- Sections come in when they are reached

function appear() {
  const parts = document.querySelectorAll('.head, .flow > *, .links4 > *, .split > *, .wide, .install > *, .docs > *, details, .final .card, .feature > *, .next .wrap > *');
  const comer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      comer.unobserve(target);
      target.classList.add('in');
      setTimeout(() => target.classList.remove('late', 'in'), 1300);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const part of parts) {
    if (part.getBoundingClientRect().top < innerHeight) continue;
    part.style.setProperty('--n', [...part.parentElement.children].indexOf(part) % 4);
    part.classList.add('late');
    comer.observe(part);
  }
}

// ---- A click on a window: it flies into the page of its tool (where the browser can)

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href]');
  const picture = link?.querySelector('.win, img');
  if (!picture || !/^\w+\.html$/.test(link.getAttribute('href'))) return;
  for (const other of document.querySelectorAll('.hero.one .frame > *')) other.style.viewTransitionName = 'none';
  picture.style.viewTransitionName = 'window';
});
addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  for (const picture of document.querySelectorAll('.win, img')) picture.style.viewTransitionName = '';
});

for (const thing of things) {
  watcher.observe(thing.box);
  thing.picture?.addEventListener('load', wake);
}
document.addEventListener('visibilitychange', wake);
new MutationObserver(() => { measure(); wake(); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
measure();
if (moving) appear();
// An address with a section opens at that section at once; smooth scrolling is for clicks.
addEventListener('load', () => {
  if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  setTimeout(() => root.classList.add('smooth'), 100);
});
new ResizeObserver(() => { measure(); wake(); }).observe(document.body);
addEventListener('resize', measure);
wake();
})();
