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
uniform vec4 words[8]; uniform float loud[8]; uniform float blocks;
// The field is quiet behind words, so that they can be read: 1 on a text, 0 away from it.
float quiet(vec2 p) {
  float most = 0.0;
  for (int i = 0; i < int(blocks); i++) most = max(most, loud[i] * (1.0 - smoothstep(4.0, 58.0, length(max(abs(p - words[i].xy) - words[i].zw, 0.0)))));
  return most;
}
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
    a = (1.0 - 0.6 * quiet(p)) * line * (0.05 + 0.1 * before(d / 330.0).x * exp(-d / 700.0) + 0.05 * rush + 0.1 * touched(p)) * smoothstep(0.55, 0.2, width);
  } else {
    // Dots of the grid; scrolling stretches them into short streaks.
    vec2 q = vec2(p.x, p.y + lift);
    vec2 cell = (floor(q / 14.0) + 0.5) * 14.0;
    vec2 at = vec2(cell.x, cell.y - lift);
    float d = length(at - heart);
    float drift = max(0.0, sin(cell.x * 0.007 + t * 0.35) + sin(cell.y * 0.009 - t * 0.28 + cell.x * 0.003) - 0.9);
    float s = clamp(before(d / 330.0).x * exp(-d / 460.0) * 0.75 + touched(at) * 0.9 + drift * 0.2, 0.0, 1.0);
    float calm = quiet(at);
    s *= 1.0 - 0.94 * calm;
    vec2 off = q - cell;
    off.y = sign(off.y) * max(0.0, abs(off.y) - rush * 5.0);
    a = (0.075 - 0.03 * calm + 0.36 * s) * clamp((0.85 + 2.3 * s - length(off)) * ratio + 0.5, 0.0, 1.0);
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
      else if (key === 'loud') gl.uniform1fv(place(key), value);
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
    const real = this.source?.(t);
    if (real) {
      this.note = real.note;
      cents = real.cents;
      goal = real.level;
    } else if (this.hand) {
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
    this.level = near(this.level, goal, passed, real ? 40 : 16);
    this.owed += passed * 120;
    while (this.owed >= 1) {
      this.owed -= 1;
      this.frames.unshift({ level: this.level, cents });
      this.frames.pop();
    }
  }
  draw(t, passed) {
    this.step(t, passed);
    this.sing?.draw();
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

// The voice trial of the site: finds the notes of a short recording and pulls them to the nearest semitone.
// A small demo in plain JavaScript, not the engine of TONAL Tune. Pure functions without a page, tested by tuner-test.mjs.

const HOP = 0.005; // seconds between two measurements
const toNote = (hz) => 69 + 12 * Math.log2(hz / 440);
const toHz = (note) => 440 * 2 ** ((note - 69) / 12);

// About 16 kHz is enough to find the pitch and keeps the work small.
function thin(x, rate) {
  const by = Math.max(1, Math.round(rate / 16000));
  const out = new Float32Array(Math.floor(x.length / by));
  for (let i = 0; i < out.length; i++) {
    let sum = 0;
    for (let j = 0; j < by; j++) sum += x[i * by + j];
    out[i] = sum / by;
  }
  return { x: out, rate: rate / by };
}

// YIN around the sample `at`: { hz, clear 0..1, level }. hz is 0 when no note is heard.
function pitchAt(x, rate, at, scratch) {
  const longest = Math.floor(rate / 70);
  const shortest = Math.floor(rate / 1000);
  const size = longest * 2;
  const from = Math.round(at - (size + longest) / 2);
  if (from < 0 || from + size + longest >= x.length) return { hz: 0, clear: 0, level: 0 };
  let power = 0;
  for (let i = from; i < from + size; i++) power += x[i] * x[i];
  const level = Math.sqrt(power / size);
  if (level < 0.0015) return { hz: 0, clear: 0, level };
  const d = scratch;
  let sum = 0;
  d[0] = 1;
  for (let lag = 1; lag <= longest; lag++) {
    let diff = 0;
    for (let i = from; i < from + size; i++) {
      const e = x[i] - x[i + lag];
      diff += e * e;
    }
    sum += diff;
    d[lag] = sum ? (diff * lag) / sum : 1;
  }
  let best = 0;
  for (let lag = shortest; lag < longest; lag++) {
    if (d[lag] < 0.14) {
      while (lag + 1 < longest && d[lag + 1] < d[lag]) lag++;
      best = lag;
      break;
    }
    if (!best || d[lag] < d[best]) best = lag;
  }
  if (d[best] > 0.3) return { hz: 0, clear: 0, level };
  const [a, b, c] = [d[best - 1], d[best], d[best + 1]];
  const bend = a - 2 * b + c;
  const lag = best + (bend > 0 ? (a - c) / (2 * bend) : 0);
  return { hz: rate / lag, clear: 1 - d[best], level };
}

// The whole recording: one measurement every HOP. note is a number of semitones or NaN where nobody sings.
function listen(sound, soundRate) {
  const { x, rate } = thin(sound, soundRate);
  const scratch = new Float32Array(Math.floor(rate / 70) + 2);
  const count = Math.floor(sound.length / soundRate / HOP);
  const raw = [];
  let loud = 0;
  for (let i = 0; i < count; i++) {
    const found = pitchAt(x, rate, i * HOP * rate, scratch);
    loud = Math.max(loud, found.level);
    raw.push(found);
  }
  // Breath and room noise: far below the loudest place.
  const note = Float32Array.from(raw, ({ hz, level }) => (hz && level > loud * 0.03 ? toNote(hz) : NaN));
  const level = Float32Array.from(raw, (one) => one.level);
  // Jumps of an octave for a moment are mistakes of the measurement.
  const clean = note.map((value, i) => {
    if (Number.isNaN(value)) return value;
    const near = Array.from(note.subarray(Math.max(0, i - 8), i + 9)).filter((one) => !Number.isNaN(one)).sort((a, b) => a - b);
    const middle = near[near.length >> 1];
    return Math.abs(value - middle) < 5 ? value : near.length > 5 ? middle : NaN;
  });
  // Shorter than 40 ms is a click, not a note.
  for (let i = 0; i < clean.length;) {
    let end = i;
    while (end < clean.length && !Number.isNaN(clean[end])) end++;
    if (end - i < 0.04 / HOP) clean.fill(NaN, i, end);
    i = Math.max(end, i) + 1;
  }
  return { note: clean, level, loud };
}

// Where the voice should be. robot: exactly on the note. Otherwise it slides there and keeps some of its own movement.
function aim(note, robot) {
  // The middle of the voice without its vibrato: the mean of 0.18 s, one swing.
  const reach = Math.round(0.09 / HOP);
  const calm = note.map((sung, i) => {
    if (Number.isNaN(sung)) return NaN;
    let [sum, count] = [sung, 1];
    for (const way of [-1, 1]) {
      for (let j = 1; j <= reach; j++) {
        const one = note[i + way * j];
        if (one === undefined || Number.isNaN(one)) break;
        sum += one;
        count += 1;
      }
    }
    return sum / count;
  });
  const goal = new Float32Array(note.length).fill(NaN);
  const out = new Float32Array(note.length).fill(NaN);
  let now = NaN;
  let away = 0;
  let shift = 0;
  let slow = 0;
  for (let i = 0; i < note.length; i++) {
    const sung = note[i];
    if (Number.isNaN(sung)) {
      now = NaN;
      continue;
    }
    if (Number.isNaN(now)) {
      // The start of a tone often slides: look at the first tenth of a second.
      const first = Array.from(note.subarray(i, i + 0.1 / HOP)).filter((one) => !Number.isNaN(one)).sort((a, b) => a - b);
      now = Math.round(first[first.length >> 1]);
      away = 0;
      slow = sung;
      shift = robot ? now - sung : 0;
    }
    // A new note only when the voice has really gone there, so vibrato does not flutter between two.
    away = Math.abs(calm[i] - now) > 0.57 ? away + 1 : 0;
    if (away > 0.045 / HOP) {
      now = Math.round(calm[i]);
      away = 0;
    }
    goal[i] = now;
    slow += (sung - slow) * (1 - Math.exp(-HOP / 0.06));
    if (robot) shift = now - sung;
    else shift += (0.92 * (now - slow) - shift) * (1 - Math.exp(-HOP / 0.05));
    out[i] = sung + shift;
  }
  return { goal, out };
}

// Share of the sung time that is within 25 cents of a note.
function accuracy(note) {
  let sung = 0;
  let good = 0;
  for (const one of note) {
    if (Number.isNaN(one)) continue;
    sung += 1;
    if (Math.abs(one - Math.round(one)) <= 0.25) good += 1;
  }
  return { seconds: sung * HOP, share: sung ? Math.round((good / sung) * 100) : 0 };
}

// Moves the voice to `target` (one value every HOP) with the sound of the voice kept: TD-PSOLA.
function retune(x, rate, note, target) {
  const at = (list, sample) => list[Math.min(list.length - 1, Math.max(0, Math.round(sample / rate / HOP)))];
  // A softened copy, the periods are easier to find in it.
  const soft = new Float32Array(x.length);
  let [a, b] = [0, 0];
  const k = 1 - Math.exp((-2 * Math.PI * 900) / rate);
  for (let i = 0; i < x.length; i++) {
    a += (x[i] - a) * k;
    b += (a - b) * k;
    soft[i] = b;
  }
  const rest = Math.round(rate * 0.005);
  const marks = [];
  let mark = rest;
  let singing = false;
  while (mark < x.length - rest) {
    const sung = at(note, mark);
    if (Number.isNaN(sung)) {
      marks.push({ at: mark, period: rest, sung: false });
      mark += rest;
      singing = false;
      continue;
    }
    const period = rate / toHz(sung);
    if (!singing) {
      // First period of a tone: its highest place.
      let top = mark;
      for (let i = mark; i < Math.min(x.length, mark + period); i++) if (soft[i] > soft[top]) top = i;
      mark = top;
      singing = true;
    } else {
      // The next period looks like the last one: compare around the expected place.
      const last = marks[marks.length - 1].at;
      const half = Math.round(period / 2);
      const reach = Math.round(period * 0.18);
      const guess = Math.round(last + period);
      let best = -Infinity;
      let place = guess;
      for (let shift = -reach; shift <= reach; shift++) {
        const to = guess + shift;
        if (to - half < 0 || to + half >= x.length || last - half < 0) continue;
        let same = 0;
        let power = 1e-9;
        for (let i = -half; i < half; i += 2) {
          same += soft[last + i] * soft[to + i];
          power += soft[to + i] * soft[to + i];
        }
        const score = same / Math.sqrt(power) - Math.abs(shift / reach) * 1e-4;
        if (score > best) [best, place] = [score, to];
      }
      mark = place;
    }
    marks.push({ at: Math.round(mark), period, sung: true });
    mark = Math.round(mark + period);
    singing = !Number.isNaN(at(note, mark));
  }
  const out = new Float32Array(x.length);
  const cover = new Float32Array(x.length);
  let nearest = 0;
  let place = marks.length ? marks[0].at : 0;
  while (place < x.length && marks.length) {
    while (nearest + 1 < marks.length && Math.abs(marks[nearest + 1].at - place) <= Math.abs(marks[nearest].at - place)) nearest++;
    const { at: from, period, sung } = marks[nearest];
    const size = Math.round(period);
    const start = Math.round(place);
    for (let i = -size; i < size; i++) {
      if (from + i < 0 || from + i >= x.length || start + i < 0 || start + i >= x.length) continue;
      const window = 0.5 + 0.5 * Math.cos((Math.PI * i) / size);
      out[start + i] += x[from + i] * window;
      cover[start + i] += window;
    }
    const goal = sung ? at(target, from) : NaN;
    place += sung && !Number.isNaN(goal) ? rate / toHz(goal) : period;
  }
  for (let i = 0; i < out.length; i++) out[i] /= Math.max(0.6, cover[i]);
  return out;
}

// ---- The trial with a microphone: sing, see the notes, then hear the voice before and after.
// Goes into live.js after tuner.js. Nothing is sent anywhere, the recording lives in this page only.

const LONGEST = 15; // seconds of a recording
const say = (ru, en) => (root.lang === 'en' ? en : ru);
const MIC = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
const PLAY = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';
const HALT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1"/></svg>';
// Collects the microphone in pieces of 1024 samples, away from the page.
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.part = new Float32Array(1024); this.at = 0; }
  process([input]) {
    if (!input[0]) return true;
    for (const one of input[0]) { this.part[this.at++] = one; if (this.at === 1024) { this.port.postMessage(this.part.slice()); this.at = 0; } }
    return true;
  }
});`;

class Sing {
  constructor(box, voice) {
    this.box = box;
    this.voice = voice;
    this.state = 'idle';
    this.robot = true;
    this.message = '';
    this.heard = { level: 0.03, cents: 0, note: 9 };
    voice.source = (t) => this.now(t);
    box.innerHTML = '<div class="controls"></div><canvas class="phrase" aria-hidden="true" hidden></canvas><p class="say" role="status"></p>';
    this.canvas = box.querySelector('canvas');
    this.context = this.canvas.getContext('2d');
    this.controls = box.querySelector('.controls');
    this.status = box.querySelector('.say');
    this.controls.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) this[button.dataset.do](button.dataset.with);
    });
    this.render();
  }
  get busy() {
    return this.state === 'live' || Boolean(this.player);
  }
  set(state, message = '') {
    this.state = state;
    this.message = message;
    this.render();
    wake();
  }
  render() {
    const button = (act, text, icon = '', kind = 'ghost', value = '') => `<button class="btn ${kind}" data-do="${act}"${value ? ` data-with="${value}"` : ''}>${icon}<span>${text}</span></button>`;
    const { state } = this;
    let html = '';
    if (state === 'idle') html = button('start', say('Спеть в микрофон', 'Sing into the microphone'), MIC, 'primary');
    if (state === 'asking') html = `<button class="btn primary" disabled>${MIC}<span>${say('Разрешите микрофон', 'Allow the microphone')}</span></button>`;
    if (state === 'live') html = button('stop', `${say('Стоп', 'Stop')} <b class="clock">0:00</b>`, HALT, 'primary live');
    if (state === 'work') html = `<button class="btn primary" disabled><span>${say('Подтягиваю ноты…', 'Tuning…')}</span></button>`;
    if (state === 'done') {
      const listen = (kind, text) => button('play', text, this.player && this.kind === kind ? HALT : PLAY, this.kind === kind && this.player ? 'primary' : kind === 'tuned' && !this.player ? 'primary' : 'ghost', kind);
      const mode = (value, text) => `<button data-do="mode" data-with="${value}" class="${(value === 'robot') === this.robot ? 'on' : ''}">${text}</button>`;
      html = `<div class="score"><b>${this.score}${say(' %', '%')}</b><span>${say('спето точно в ноты', 'sung right on the notes')}</span></div>
        ${listen('sung', say('Как спето', 'As sung'))}${listen('tuned', say('С подтяжкой', 'Tuned'))}
        <div class="pick">${mode('soft', say('Мягко', 'Gentle'))}${mode('robot', say('Робот', 'Robot'))}</div>
        ${button('start', say('Спеть ещё раз', 'Sing again'), MIC)}`;
    }
    this.controls.innerHTML = html;
    this.canvas.hidden = state !== 'live' && state !== 'done';
    this.status.textContent = this.message || (state === 'live' ? say('Пойте, нота видна сразу.', 'Sing, the note shows at once.') : say('Небольшая проба прямо в браузере. Запись остаётся на вашем устройстве.', 'A small trial right in the browser. The recording stays on your device.'));
    this.status.classList.toggle('bad', Boolean(this.message));
  }

  // The line of the phrase appears under the buttons: bring it into view.
  show() {
    this.box.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  // ---- Recording

  async start() {
    this.halt();
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      this.set('idle', say('Здесь микрофон недоступен. Откройте сайт в Chrome или Safari.', 'No microphone here. Open the site in Chrome or Safari.'));
      return;
    }
    this.set('asking');
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
      // Clean sound: the tools of phone calls spoil singing.
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
      const audio = new AudioContext();
      this.recorder = audio;
      await audio.resume();
      const url = URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }));
      await audio.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const tap = new AudioWorkletNode(audio, 'tap', { channelCount: 1, channelCountMode: 'explicit' });
      this.rate = audio.sampleRate;
      this.sound = new Float32Array(Math.ceil(LONGEST * this.rate));
      this.length = 0;
      this.scratch = new Float32Array(400);
      this.trail = [];
      this.loud = 0.01;
      this.heard = { level: 0, cents: 0, note: 9 };
      tap.port.onmessage = ({ data }) => {
        if (this.state !== 'live') return;
        const part = data.subarray(0, this.sound.length - this.length);
        this.sound.set(part, this.length);
        this.length += part.length;
        this.hear();
        if (this.length >= this.sound.length) this.stop();
      };
      audio.createMediaStreamSource(this.stream).connect(tap).connect(audio.destination); // the tap itself is silent
      this.stream.getAudioTracks()[0].onended = () => { if (this.state === 'live') this.stop(); };
      this.set('live');
      this.show();
    } catch (error) {
      this.close();
      const denied = error.name === 'NotAllowedError' || error.name === 'SecurityError';
      this.set('idle', denied ? say('Микрофон не разрешён. Включите его для этого сайта в настройках браузера.', 'The microphone is not allowed. Turn it on for this site in the browser settings.')
        : error.name === 'NotFoundError' ? say('Микрофон не найден.', 'No microphone was found.') : say('Микрофон не включился. Возможно, его занимает другая программа.', 'The microphone did not start. Another program may be using it.'));
    }
  }
  close() {
    for (const track of this.stream?.getTracks() || []) track.stop();
    this.recorder?.close();
    this.stream = this.recorder = null;
  }
  // The note of this moment, from the last 60 ms.
  hear() {
    const size = Math.round(this.rate * 0.06);
    if (this.length < size) return;
    const { x, rate } = thin(this.sound.subarray(this.length - size, this.length), this.rate);
    const found = pitchAt(x, rate, x.length / 2, this.scratch);
    this.loud = Math.max(this.loud * 0.999, found.level);
    const level = clamp((found.level / this.loud) ** 0.7, 0, 1);
    const at = this.length / this.rate;
    const { heard } = this;
    heard.level = near(heard.level, level, 0.021, 30);
    if (found.hz) {
      const note = toNote(found.hz);
      const round = Math.round(note);
      // A new letter only when it is heard twice, single wrong readings are not shown.
      if (round === this.maybe) {
        heard.note = ((round % 12) + 12) % 12;
        heard.cents = (note - round) * 100;
        this.trail.push([at, note]);
      }
      this.maybe = round;
    } else heard.cents = near(heard.cents, 0, 0.021, 10);
    const clock = this.controls.querySelector('.clock');
    if (clock) clock.textContent = `0:${String(Math.floor(at)).padStart(2, '0')}`;
    if (at > 3 && !this.trail.length && !this.message) {
      this.message = say('Пока не слышу голос. Спойте ближе к микрофону.', 'I cannot hear a voice yet. Sing closer to the microphone.');
      this.status.textContent = this.message;
    } else if (this.message && this.trail.length) {
      this.message = '';
      this.status.textContent = say('Пойте, нота видна сразу.', 'Sing, the note shows at once.');
    }
  }
  async stop() {
    if (this.state !== 'live') return;
    const { rate } = this;
    let x = this.sound.slice(0, this.length);
    this.set('work');
    this.close();
    await new Promise((ready) => { setTimeout(ready, 40); });
    let found = listen(x, rate);
    const first = found.note.findIndex((one) => !Number.isNaN(one));
    const last = found.note.findLastIndex((one) => !Number.isNaN(one));
    const { seconds, share } = accuracy(found.note);
    this.sound = null;
    if (seconds < 0.4) {
      this.set('idle', say('Голоса почти не слышно. Попробуйте ещё раз, ближе к микрофону.', 'Hardly any voice was heard. Try again, closer to the microphone.'));
      return;
    }
    // Without the silence around the phrase.
    const [from, to] = [Math.max(0, first - 0.2 / HOP), Math.min(found.note.length, last + 0.35 / HOP)];
    x = x.slice(Math.round(from * HOP * rate), Math.round(to * HOP * rate));
    found = { note: found.note.slice(from, to), level: found.level.slice(from, to), loud: found.loud };
    let top = 1e-4;
    for (const one of x) top = Math.max(top, Math.abs(one));
    const gain = Math.min(20, 0.85 / top);
    for (let i = 0; i < x.length; i++) x[i] *= gain;
    // Soft edges, so that the start and the end do not click.
    const edge = Math.min(x.length >> 1, Math.round(rate * 0.01));
    for (let i = 0; i < edge; i++) {
      x[i] *= i / edge;
      x[x.length - 1 - i] *= i / edge;
    }
    this.take = { x, found, ways: {} };
    this.score = share;
    this.way();
    this.set('done');
    this.show();
  }
  // The tuned voice of the chosen kind, made once.
  way() {
    const name = this.robot ? 'robot' : 'soft';
    const { x, found, ways } = this.take;
    if (!ways[name]) {
      const { goal, out } = aim(found.note, this.robot);
      ways[name] = { goal, note: out, x: retune(x, this.rate, found.note, out) };
    }
    return ways[name];
  }

  // ---- Listening

  mode(name) {
    this.robot = name === 'robot';
    this.way();
    if (this.player && this.kind === 'tuned') this.run('tuned', this.position());
    else this.render();
    wake();
  }
  play(kind) {
    if (this.player && this.kind === kind) {
      this.halt();
      this.render();
      return;
    }
    // Switching while it plays goes on from the same place, so the two are easy to compare.
    this.run(kind, this.player ? this.position() : 0);
  }
  run(kind, from) {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    this.audio ??= new AudioContext();
    this.audio.resume();
    this.halt();
    const sound = kind === 'tuned' ? this.way().x : this.take.x;
    const buffer = this.audio.createBuffer(1, sound.length, this.rate);
    buffer.copyToChannel(sound, 0);
    const source = this.audio.createBufferSource();
    const gain = this.audio.createGain();
    const now = this.audio.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 0.015);
    source.buffer = buffer;
    source.connect(gain).connect(this.audio.destination);
    source.onended = () => {
      if (this.player?.source !== source) return;
      this.player = null;
      this.render();
    };
    source.start(0, from);
    this.kind = kind;
    this.player = { source, gain, begun: now - from };
    this.render();
    wake();
  }
  halt() {
    if (!this.player) return;
    const { source, gain } = this.player;
    this.player = null;
    const now = this.audio.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.005);
    source.stop(now + 0.04);
  }
  position() {
    return clamp(this.audio.currentTime - this.player.begun, 0, this.take.x.length / this.rate);
  }

  // ---- Pictures

  // What the big note shows. null: its own demo or the pointer.
  now() {
    if (this.state === 'live') return this.heard;
    if (this.state !== 'done' || !this.player) return this.state === 'idle' ? null : { level: 0.03, cents: 0, note: this.heard.note };
    const { found } = this.take;
    const i = Math.min(found.note.length - 1, Math.floor(this.position() / HOP));
    const notes = this.kind === 'tuned' ? this.way().note : found.note;
    const level = clamp((found.level[i] / found.loud) ** 0.7, 0.03, 1);
    if (Number.isNaN(notes[i])) return { ...this.heard, level: level * 0.4, cents: 0 };
    const round = this.kind === 'tuned' ? this.way().goal[i] : Math.round(notes[i]);
    this.heard = { level, cents: (notes[i] - round) * 100, note: ((round % 12) + 12) % 12 };
    return this.heard;
  }
  // The phrase as a line: grey as sung, red where the tuner puts it.
  draw() {
    if (this.canvas.hidden) return;
    const [w, h] = sizeOf(this.canvas);
    if (!w) return;
    const ratio = Math.min(devicePixelRatio, 2);
    fit(this.canvas, w, h, ratio);
    const c = this.context;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);
    const k = LOOK[skinName()];
    const live = this.state === 'live';
    const sung = live ? this.trail.map(([, note]) => note) : [...this.take.found.note].filter((one) => !Number.isNaN(one));
    if (!sung.length) return;
    // One short slip far away must not squeeze the whole phrase, so the outer 2 % may touch the edge.
    sung.sort((a, b) => a - b);
    const low = Math.floor(sung[Math.floor((sung.length - 1) * 0.02)]) - 1;
    const high = Math.ceil(sung[Math.ceil((sung.length - 1) * 0.98)]) + 1;
    const y = (note) => clamp(8 + ((high - note) / (high - low)) * (h - 16), 2, h - 2);
    const left = 34;
    c.font = `600 11px ${k.font}`;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const every = high - low > 20 ? 5 : high - low > 13 ? 3 : high - low > 7 ? 2 : 1;
    for (let note = low + 1; note < high; note += every) {
      c.fillStyle = rgba(k.ink, 0.13);
      c.fillRect(left, y(note), w - left, 1);
      c.fillStyle = rgba(k.ink, 0.5);
      c.fillText(NOTES[((note % 12) + 12) % 12], 0, y(note));
    }
    const line = (points, color, size) => {
      c.fillStyle = color;
      c.strokeStyle = color;
      c.lineWidth = size;
      c.lineJoin = 'round';
      if (k.dots) {
        let next = -1;
        for (const [x, note] of points) {
          if (note === null || x < next) continue;
          next = x + size + 2;
          c.fillRect(x - size / 2, y(note) - size / 2, size, size);
        }
        return;
      }
      c.beginPath();
      let open = false;
      for (const [x, note] of points) {
        if (note === null) open = false;
        else if (open) c.lineTo(x, y(note));
        else { c.moveTo(x, y(note)); open = true; }
      }
      c.stroke();
    };
    if (live) {
      const points = [];
      let before = 0;
      for (const [at, note] of this.trail) {
        if (at - before > 0.12) points.push([0, null]);
        points.push([left + (at / LONGEST) * (w - left), note]);
        before = at;
      }
      line(points, k.acc, 3);
      return;
    }
    const count = this.take.found.note.length;
    const points = (notes) => Array.from(notes, (note, i) => [left + (i / count) * (w - left), Number.isNaN(note) ? null : note]);
    line(points(this.take.found.note), rgba(k.ink, 0.5), 2);
    line(points(this.way().note), k.acc, 3);
    if (this.player) {
      c.fillStyle = k.ink;
      c.fillRect(left + (this.position() / (count * HOP)) * (w - left) - 1, 0, 2, h);
    }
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
      rush: Math.min(1, Math.abs(scroll.speed) / 2600), lines: skin === 'ivory' ? 1 : 0, touch: this.flat, hole: hole(), power: w < 700 ? 0.8 : 1, ...texts(h),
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
// Where words stand on the page, joined into blocks: [left, top, right, bottom]. The texts of the tour move, so they are asked anew.
let textPlaces = [];
function findTexts() {
  textPlaces = [...document.querySelectorAll('.ribbon')].map((element) => {
    const area = element.getBoundingClientRect();
    return [0, area.top + scrollY + 20, area.width, area.bottom + scrollY - 20];
  });
  const lines = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (lines.nextNode()) {
    const node = lines.currentNode;
    if (!node.data.trim() || node.parentElement.closest('nav,script,style,.win,.ribbon,.btn,.card,.touring .pin,[hidden]')) continue;
    range.selectNodeContents(node);
    const area = range.getBoundingClientRect();
    if (!area.width || !area.height) continue;
    // A section that has not come in yet stands 56 pixels lower.
    const low = scrollY - (node.parentElement.closest('.late:not(.in)') ? 56 : 0);
    const box = [area.left, area.top + low, area.right, area.bottom + low];
    const last = textPlaces.at(-1);
    if (last && box[1] - last[3] < 44 && last[1] - box[3] < 44 && box[0] < last[2] + 30 && last[0] < box[2] + 30) {
      for (const i of [0, 1]) [last[i], last[i + 2]] = [Math.min(last[i], box[i]), Math.max(last[i + 2], box[i + 2])];
    } else textPlaces.push(box);
  }
}
const texts = (() => {
  const words = new Float32Array(32);
  const loud = new Float32Array(8);
  return (h) => {
    let blocks = 0;
    const add = (left, top, right, bottom, power) => {
      if (blocks === 8 || bottom < -60 || top > h + 60) return;
      words.set([(left + right) / 2, (top + bottom) / 2, (right - left) / 2, (bottom - top) / 2], blocks * 4);
      loud[blocks++] = power;
    };
    if (tour?.on) {
      for (const { scene, words: text } of tour.scenes) {
        if (scene.asleep) continue;
        const area = text.getBoundingClientRect();
        add(area.left, area.top, area.right, area.bottom, Math.min(1, Number(text.style.opacity || 1) * 2.5));
      }
    }
    for (const [left, top, right, bottom] of textPlaces) add(left, top - scroll.y, right, bottom - scroll.y, 1);
    return { words, loud, blocks };
  };
})();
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
    this.rail = element.querySelector('.rail');
    this.marks = [...element.querySelectorAll('.tabs button')];
    this.thumb = element.querySelector('.tabs i');
    this.arrows = [...element.querySelectorAll('.arrow')];
    this.place = null;
    this.heart = [0, 0];
    this.aim = 0; // the scene that was asked for with a button, an arrow or a finger
    this.until = 0;
    this.flat = 0; // 1: the scenes change sideways (asked for), 0: upwards (scrolled)
    this.finger = 0;
    this.drag = 0;
    this.marks.forEach((mark, i) => { mark.onclick = () => this.show(i); });
    this.arrows.forEach((arrow, i) => { arrow.onclick = () => this.step(i ? 1 : -1); });
    addEventListener('keydown', (event) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!way || !this.on || !this.still || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.target.closest?.('input,textarea,select')) return;
      event.preventDefault();
      this.step(way);
    });
    this.ride = null;
    for (const kind of ['wheel', 'touchstart']) addEventListener(kind, () => { if (this.ride) [this.ride, this.until] = [null, 0]; }, { passive: true });
    this.swipe();
  }
  // A finger that goes sideways takes the window with it and turns to the next tool. Up and down stays the page's own scrolling.
  swipe() {
    let from = null;
    let aside = null;
    const move = ({ touches }) => {
      if (!from || touches.length > 1) return;
      const x = touches[0].clientX - from[0];
      const y = touches[0].clientY - from[1];
      if (aside === null && Math.max(Math.abs(x), Math.abs(y)) > 8) aside = Math.abs(x) > Math.abs(y) * 1.2;
      if (!aside) return;
      const end = (x > 0 && this.now === 0) || (x < 0 && this.now === this.scenes.length - 1);
      this.finger = x * (end ? 0.25 : 0.7);
      from[2] = x;
    };
    const stop = () => {
      if (from && aside && Math.abs(from[2]) > 40) this.step(from[2] < 0 ? 1 : -1);
      [from, aside, this.finger] = [null, null, 0];
    };
    this.pin.addEventListener('touchstart', ({ touches }) => {
      from = this.on && touches.length === 1 ? [touches[0].clientX, touches[0].clientY, 0] : null;
      aside = null;
    }, { passive: true });
    this.pin.addEventListener('touchmove', move, { passive: true });
    this.pin.addEventListener('touchend', stop, { passive: true });
    this.pin.addEventListener('touchcancel', () => { [from, aside, this.finger] = [null, null, 0]; }, { passive: true });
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
    const time = 800 + 300 * Math.max(0, Math.abs(i - this.now) - 1);
    [this.aim, this.until, this.used] = [i, performance.now() + time + 500, true];
    this.ride = { from: window.scrollY, start: performance.now(), time };
  }
  // The way to the asked scene, alike in every browser. A scene rests near its place and changes half-way to the next one,
  // so the way is quick at the places and slow between them. A wheel or a finger takes over at once.
  roll() {
    const part = clamp((performance.now() - this.ride.start) / this.ride.time, 0, 1);
    const way = this.top + this.aim * this.length - this.ride.from;
    const scenes = Math.max(1, Math.round(Math.abs(way) / this.length));
    const done = part + (0.65 * Math.sin(TAU * part * scenes)) / (TAU * scenes);
    scrollTo({ top: this.ride.from + way * done, behavior: 'instant' });
    if (part === 1) this.ride = null;
  }
  // Quick clicks count from the scene that is on its way.
  step(way) {
    const next = (performance.now() < this.until ? this.aim : this.now) + way;
    if (next >= 0 && next < this.scenes.length) this.show(next);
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
    if (this.ride) this.roll();
    const goal = clamp((scroll.y - this.top) / this.length, 0, this.scenes.length - 1);
    if (scroll.y < this.top - view[1] * 1.2 || scroll.y > this.top + this.length * (this.scenes.length - 1) + view[1] * 1.2) {
      this.inside = this.still = false;
      for (const { scene } of this.scenes) scene.asleep = true;
      return;
    }
    this.inside = scroll.y > this.top - view[1] * 0.5 && scroll.y < this.top + this.length * (this.scenes.length - 1) + view[1] * 0.4;
    this.place = this.place === null || Math.abs(goal - this.place) > 1.5 ? goal : near(this.place, goal, passed, 14);
    if (Math.abs(this.place - goal) < 0.0005) this.place = goal;
    this.still = scroll.y > this.top - view[1] * 0.3 && scroll.y < this.top + this.length * (this.scenes.length - 1) + view[1] * 0.3;
    if (this.still && !this.used) this.rail.classList.add('ask');
    else if (this.used) this.rail.classList.remove('ask');
    if (Math.abs(this.place - this.aim) < 0.002) this.until = 0;
    this.flat = near(this.flat, performance.now() < this.until ? 1 : 0, passed, 22);
    this.drag = near(this.drag, this.finger, passed, this.finger ? 30 : 9);
    const { flat, drag } = this;
    const up = 1 - flat;
    const wide = view[0] > 860;
    const lean = clamp(scroll.speed / 420, -7, 7);
    this.scenes.forEach(({ scene, shot, words, giant }, i) => {
      const x = this.place - i;
      const come = ease((x + 0.66) / 0.42);
      const go = wide ? ease((x - 0.27) / 0.4) : ease((x - 0.2) / 0.3);
      const seen = come * (1 - go);
      const asleep = seen < 0.004;
      if (asleep !== scene.asleep) {
        scene.asleep = asleep;
        scene.style.visibility = asleep ? 'hidden' : 'visible';
      }
      if (asleep) return;
      const sway = wide ? Math.sin(t * 0.6 + i) * 0.8 : 0;
      shot.style.opacity = Math.min(1, seen * 2.2).toFixed(3);
      const side = flat * ((1 - come) - go);
      shot.style.transform = `translate3d(calc(${(side * (wide ? 36 : 70)).toFixed(2)}vw + ${drag.toFixed(1)}px),${(up * ((1 - come) * (wide ? 46 : 14) - go * (wide ? 38 : 9))).toFixed(2)}vh,0) rotateX(${(up * ((1 - come) * 52 - go * 34 + lean * 0.5) - pointer.y * 5).toFixed(2)}deg) rotateY(${((wide ? pointer.x * 8 - 6 + sway : 0) - side * 38 - drag * 0.05).toFixed(2)}deg) scale(${(0.7 + 0.3 * come - 0.14 * go).toFixed(4)})`;
      // One text leaves before the next one comes, so they never lie over each other.
      const enter = ease((x + (wide ? 0.5 : 0.46)) / 0.24);
      const leave = ease((x - 0.24) / 0.26);
      words.style.opacity = (enter * (1 - leave)).toFixed(3);
      const way = (1 - enter - leave) * 70;
      words.style.transform = `translate3d(${(way * flat + drag * 0.4).toFixed(1)}px,${(way * up).toFixed(1)}px,0)`;
      giant.style.opacity = seen.toFixed(3);
      giant.style.transform = `translate3d(${(-x * 42).toFixed(2)}%,-50%,0)`;
    });
    this.slide = near(this.slide ?? this.place, this.ride ? this.aim : this.place, passed, 13);
    this.thumb.style.transform = `translateX(${(this.slide * 100).toFixed(2)}%)`;
    const now = this.ride ? this.aim : Math.round(this.place);
    if (now !== this.now) {
      this.now = now;
      this.marks.forEach((mark, i) => {
        mark.classList.toggle('on', i === now);
        mark.setAttribute('aria-current', i === now);
      });
      this.arrows.forEach((arrow, i) => arrow.setAttribute('aria-disabled', now === (i ? this.scenes.length - 1 : 0)));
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
const singer = things.find((thing) => thing instanceof Voice);
if (singer) {
  singer.sing = new Sing(document.querySelector('.sing'), singer);
  new MutationObserver(() => singer.sing.render()).observe(root, { attributes: true, attributeFilter: ['lang'] });
  addEventListener('pagehide', () => { singer.sing.halt(); singer.sing.close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) singer.sing.stop(); });
}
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
  if (moving) findTexts();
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
  if (slow > 40 && field && field.quality > 1) [field.quality, slow] = [1, 0];
  const turns = slow > 60;
  if (!turns || count % 2) field?.draw(now / 1000, passed * (turns ? 2 : 1));
  tour?.draw(now / 1000, passed);
  let turn = 0;
  for (const thing of seen) {
    if (turns && thing instanceof Window && (count + turn++) % 2) continue;
    thing.draw(now / 1000, passed);
  }
  if (!document.hidden && (moving || singer?.sing.busy)) requestAnimationFrame(frame);
  else [running, last] = [false, null];
}
// With "reduce motion" switched on in the system the pictures stand still at a loud moment.
function wake() {
  if (!moving && !singer?.sing.busy) {
    for (const thing of seen) {
      if (thing instanceof Voice && thing.sing.state === 'idle') thing.frames.fill({ level: 0.7, cents: 6 });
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
if (moving) {
  appear();
  setTimeout(measure, 2000); // the first screen has come in
}
// An address with a section opens at that section at once; smooth scrolling is for clicks.
addEventListener('load', () => {
  if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  setTimeout(() => root.classList.add('smooth'), 100);
});
new ResizeObserver(() => { measure(); wake(); }).observe(document.body);
addEventListener('resize', measure);
wake();
})();
