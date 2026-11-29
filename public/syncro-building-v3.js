/* Syncro - hero building v3 (pixel-art canvas web component)
   <syncro-building-v3></syncro-building-v3>

   A conceptual Israeli commercial building drawn as isometric pixel art on a
   low-resolution framebuffer, then scaled up with nearest-neighbour so every
   pixel stays crisp. No libraries. Canvas 2D only.

   Loop (seconds are constants below):
     0 complete building (hold)      -> 1 envelope lifts
     2 MEP systems + clash           -> 3 structure: slabs lift, quantities
     4 foundation: ground turns transparent, basement + piles
     5 plan: top-down 2D with grid   -> 6 build back (fast, reverse) with timeline labels

   Events: 'stage' CustomEvent {detail:{stage, label, latin, timeline}} whenever the
   stage label changes. Attribute static="" draws frame 0 only (reduced motion).
   Property .frame0() returns a dataURL PNG of the complete building. */
(function () {
  'use strict';
  if (customElements.get('syncro-building-v3')) return;

  /* ---------- timing (s) ---------- */
  const T = { hold: 4, envelope: 3, systems: 4, structure: 4, foundation: 3, plan: 3, rebuild: 6 };
  const TOTAL = T.hold + T.envelope + T.systems + T.structure + T.foundation + T.plan + T.rebuild;

  /* ---------- palette (pixel art: few colours, flat) ---------- */
  const C = {
    bg: [7, 23, 35],
    line: [214, 228, 240],
    lineDim: [124, 149, 173],
    faceTop: [49, 80, 110],
    faceA: [26, 48, 71],
    faceB: [18, 36, 56],
    glass: [34, 60, 86],
    glassLit: [232, 147, 26],
    glassLitDim: [160, 104, 28],
    amber: [240, 166, 63],
    amberDeep: [232, 147, 26],
    blue: [91, 147, 201],
    green: [63, 164, 122],
    ground: [11, 30, 46],
    grid: [40, 64, 90],
    soil: [16, 26, 38],
  };

  /* ---------- massing (meters). Grid 8x8, X 0..32, Y 0..24 ---------- */
  const GX = [0, 8, 16, 24, 32], GY = [0, 8, 16, 24];
  const POD = { x0: 0, x1: 32, y0: 0, y1: 24, z0: 0, z1: 7 };
  const OFF = { x0: 2, x1: 30, y0: 2, y1: 22 };
  const LV = [0, 7, 11, 15];               // slab elevations (ground, podium roof, L1, roof)
  const PAR = 16;                           // parapet top
  const CORE = { x0: 14, x1: 18, y0: 8, y1: 14 };
  const SHAFT_TOP = 18.5;
  const BASE = -4;                          // basement slab
  const PILE_BOT = -12;
  const HVAC = [[4, 4], [9, 4], [24, 17]];  // x,y of 3x2 units on the roof
  const RAMP = { x0: 24, x1: 30, y: 24 };    // ramp down along the near face

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  class Raster {
    constructor(w, h) { this.w = w; this.h = h; this.buf = new Uint8ClampedArray(w * h * 4); this.img = null; }
    clear(c) { const b = this.buf; for (let i = 0; i < b.length; i += 4) { b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = 255; } }
    px(x, y, c, a) {
      x = x | 0; y = y | 0;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const i = (y * this.w + x) * 4, b = this.buf;
      if (a === undefined || a >= 1) { b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; return; }
      if (a <= 0) return;
      b[i] = b[i] + (c[0] - b[i]) * a; b[i + 1] = b[i + 1] + (c[1] - b[i + 1]) * a; b[i + 2] = b[i + 2] + (c[2] - b[i + 2]) * a;
    }
    line(x0, y0, x1, y1, c, a, dash) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let err = dx + dy, n = 0;
      for (;;) {
        if (!dash || ((n + dash.o) % dash.p) < dash.on) this.px(x0, y0, c, a);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
        n++;
      }
    }
    rect(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a); }
    poly(pts, c, a) {
      // scanline fill
      let minY = Infinity, maxY = -Infinity;
      for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
      minY = Math.max(0, Math.floor(minY)); maxY = Math.min(this.h - 1, Math.ceil(maxY));
      const n = pts.length, xs = [];
      for (let y = minY; y <= maxY; y++) {
        xs.length = 0; const yc = y + 0.5;
        for (let i = 0; i < n; i++) {
          const p = pts[i], q = pts[(i + 1) % n];
          if ((p[1] <= yc && q[1] > yc) || (q[1] <= yc && p[1] > yc)) xs.push(p[0] + (yc - p[1]) * (q[0] - p[0]) / (q[1] - p[1]));
        }
        xs.sort((u, v) => u - v);
        for (let i = 0; i + 1 < xs.length; i += 2) { const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]); for (let x = xa; x < xb; x++) this.px(x, y, c, a); }
      }
    }
    circle(cx, cy, r, c, a, a0, a1) {
      // pixel arc from angle a0..a1 (radians, canvas orientation)
      const steps = Math.max(12, Math.round(r * 8));
      let px = null, py = null;
      for (let i = 0; i <= steps; i++) {
        const t = a0 + (a1 - a0) * i / steps, x = cx + r * Math.cos(t), y = cy + r * Math.sin(t);
        if (px !== null) this.line(px, py, x, y, c, a); px = x; py = y;
      }
    }
    blit(ctx) {
      if (!this.img || this.img.width !== this.w || this.img.height !== this.h) this.img = ctx.createImageData(this.w, this.h);
      this.img.data.set(this.buf); ctx.putImageData(this.img, 0, 0);
    }
  }

  class SyncroBuildingV3 extends HTMLElement {
    constructor() {
      super();
      this._t0 = 0; this._raf = 0; this._visible = true; this._stage = -1; this._lastFrame = 0;
      this._reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this._static = this.hasAttribute('static') || this._reduced;
      this._rnd = []; for (let i = 0; i < 512; i++) this._rnd.push(Math.random());
    }
    connectedCallback() {
      if (!this.canvas) {
        this.style.display = 'block'; this.style.width = '100%'; this.style.height = '100%';
        this.canvas = document.createElement('canvas');
        this.canvas.style.cssText = 'width:100%;height:100%;display:block;image-rendering:pixelated;image-rendering:crisp-edges';
        this.appendChild(this.canvas);
        this.off = document.createElement('canvas');
        this._ro = new ResizeObserver(() => { this._dirty = true; this.request(); });
        this._ro.observe(this);
        if ('IntersectionObserver' in window) {
          this._io = new IntersectionObserver((es) => { this._visible = es[0].isIntersecting; if (this._visible) this.request(); }, { threshold: 0.02 });
          this._io.observe(this);
        }
      }
      this._t0 = performance.now();
      this.request();
    }
    disconnectedCallback() { if (this._ro) this._ro.disconnect(); if (this._io) this._io.disconnect(); if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; }
    request() { if (this._raf) return; this._raf = requestAnimationFrame((t) => { this._raf = 0; this.tick(t); }); }
    tick(t) {
      const fps = this._mobile ? 30 : 60;
      if (t - this._lastFrame < 1000 / fps - 2) { if (!this._static && this._visible) this.request(); return; }
      this._lastFrame = t;
      const time = this._static ? 0 : ((t - this._t0) / 1000) % TOTAL;
      this.draw(time);
      if (!this._static && this._visible && this.isConnected) this.request();
    }
    /* --- scene time -> stage parameters --- */
    params(time) {
      const P = { env: 0, sys: 0, str: 0, fnd: 0, plan: 0, cam: 0, stage: 0, flow: time, timeline: -1, twinkle: time, rebuild: 0 };
      let t = time;
      if (t < T.hold) { P.stage = 0; return P; } t -= T.hold;
      if (t < T.envelope) { P.stage = 1; P.env = sm(t / T.envelope); return P; } t -= T.envelope; P.env = 1;
      if (t < T.systems) { P.stage = 2; P.sys = sm(Math.min(1, t / 1.2)); return P; } t -= T.systems; P.sys = 1;
      if (t < T.structure) { P.stage = 3; P.sys = 1 - sm(Math.min(1, t / 0.8)); P.str = sm(t / T.structure); return P; } t -= T.structure; P.sys = 0; P.str = 1;
      if (t < T.foundation) { P.stage = 4; P.fnd = sm(t / T.foundation); P.cam = P.fnd; return P; } t -= T.foundation; P.fnd = 1; P.cam = 1;
      if (t < T.plan) { P.stage = 5; P.plan = sm(Math.min(1, t / 1.4)); return P; } t -= T.plan; P.plan = 1;
      // rebuild: reverse everything at double speed, 4 timeline labels
      P.stage = 6; P.rebuild = 1;
      const u = t / T.rebuild; P.timeline = Math.min(3, Math.floor(u * 4));
      const seq = [T.plan * 0.5, T.foundation * 0.5, T.structure * 0.5, T.systems * 0.5, T.envelope * 0.5];
      const tot = seq.reduce((a, b) => a + b, 0);
      let r = u * tot;
      if (r < seq[0]) { P.plan = 1 - sm(r / seq[0]); return P; } r -= seq[0]; P.plan = 0;
      if (r < seq[1]) { P.fnd = 1 - sm(r / seq[1]); P.cam = P.fnd; return P; } r -= seq[1]; P.fnd = 0; P.cam = 0;
      if (r < seq[2]) { P.str = 1 - sm(r / seq[2]); return P; } r -= seq[2]; P.str = 0;
      if (r < seq[3]) { P.sys = sm(Math.min(1, r / 0.6)) * (1 - sm(Math.max(0, (r - seq[3] + 0.6) / 0.6))); return P; } r -= seq[3]; P.sys = 0;
      P.env = 1 - sm(r / seq[4]);
      return P;
    }

    draw(time) {
      const cv = this.canvas; if (!cv) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = this.clientWidth, ch = this.clientHeight; if (!cw || !ch) return;
      this._mobile = cw < 600;
      const block = Math.max(2, Math.round((this._mobile ? 3 : 3.5) * dpr)); // device px per art pixel
      const W = Math.ceil(cw * dpr / block), H = Math.ceil(ch * dpr / block);
      if (!this.r || this.r.w !== W || this.r.h !== H) { this.r = new Raster(W, H); this.off.width = W; this.off.height = H; }
      if (cv.width !== W * block || cv.height !== H * block) { cv.width = W * block; cv.height = H * block; }
      const r = this.r, P = this.params(time);
      r.clear(C.bg);
      this.scene(r, P, W, H);
      const octx = this.off.getContext('2d'); r.blit(octx);
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(this.off, 0, 0, W, H, 0, 0, W * block, H * block);
      this.emit(P);
    }

    emit(P) {
      const key = P.stage === 6 ? 60 + P.timeline : P.stage;
      if (key === this._stage) return; this._stage = key;
      const L = [
        { label: 'המבנה המוגמר', latin: 'COMPLETE' },
        { label: 'מעטפת וגמר', latin: 'ENVELOPE' },
        { label: 'מערכות - איתור התנגשויות', latin: 'SYSTEMS' },
        { label: 'שלד - כמויות מהמודל', latin: 'STRUCTURE' },
        { label: 'ביסוס', latin: 'FOUNDATION' },
        { label: 'תכנון', latin: 'PLAN' },
      ];
      const TL = ['תכנון', 'היתר ומכרז', 'ביצוע', 'מסירה'];
      const d = P.stage === 6 ? { stage: 6, label: TL[P.timeline], latin: 'TIMELINE', timeline: P.timeline } : Object.assign({ stage: P.stage, timeline: -1 }, L[P.stage]);
      this.dispatchEvent(new CustomEvent('stage', { detail: d }));
    }

    /* ---------- the scene ---------- */
    scene(r, P, W, H) {
      const mobile = this._mobile;
      // scale: fit building (iso width = (32+24)*u) into the available width
      // iso extents: width (32+24)u, height 16u above the origin + 28u below -> centre is at oy + 6u
      const availW = mobile ? W * 0.9 : W * 0.46;
      const availH = mobile ? H * 0.52 : H * 0.76;
      const u = clamp(Math.min(availW / 56, availH / 44), 1.2, 4.5);
      const v = u;
      // camera: the building sits on the screen-left half (the copy is on the right in RTL); on mobile in the upper part
      const cx = mobile ? W * 0.5 : W * 0.3;
      const cyTarget = mobile ? H * 0.3 : H * 0.5;
      const camDown = P.cam * 7 * v;                 // foundation stage: look lower (the scene moves up)
      const oy = cyTarget - 6 * u - camDown;
      const planU = u * 1.15;
      const planCx = cx - 16 * planU, planCy = cyTarget - 12 * planU;
      const pl = P.plan;
      const iso = (x, y, z) => [cx + (x - y) * u, oy + (x + y) * u * 0.5 - z * v];
      const pr = (x, y, z) => {
        const a = iso(x, y, z);
        if (pl <= 0) return a;
        const b = [planCx + x * planU, planCy + y * planU];
        return [lerp(a[0], b[0], pl), lerp(a[1], b[1], pl)];
      };
      const L = (a, b, c, al, dash) => r.line(a[0], a[1], b[0], b[1], c, al, dash);
      const seg = (x0, y0, z0, x1, y1, z1, c, al, dash) => L(pr(x0, y0, z0), pr(x1, y1, z1), c, al, dash);
      const quad = (pts, c, al) => r.poly(pts.map((p) => pr(p[0], p[1], p[2])), c, al);

      const env = P.env, sys = P.sys, str = P.str, fnd = P.fnd;
      const solid = 1 - env;             // completed-building faces
      const lift = env * 26;             // envelope lift height (m)
      const slabLift = (i) => str * i * 5.5;
      const groundA = 1 - fnd;           // ground opacity

      /* --- ground plane + site grid --- */
      if (pl < 1) {
        const g0 = -10, g1x = 42, g1y = 34;
        quad([[g0, g0, 0], [g1x, g0, 0], [g1x, g1y, 0], [g0, g1y, 0]], C.ground, groundA * (1 - pl));
        for (let x = g0; x <= g1x; x += 8) seg(x, g0, 0, x, g1y, 0, C.grid, 0.9 * groundA * (1 - pl));
        for (let y = g0; y <= g1y; y += 8) seg(g0, y, 0, g1x, y, 0, C.grid, 0.9 * groundA * (1 - pl));
      }

      /* --- foundation (drawn before ground-level content so it reads as below) --- */
      if (fnd > 0) {
        const a = fnd;
        // basement box
        quad([[0, 0, BASE], [32, 0, BASE], [32, 24, BASE], [0, 24, BASE]], C.soil, a * 0.9);
        const bx = [[0, 0], [32, 0], [32, 24], [0, 24]];
        for (let i = 0; i < 4; i++) { const p = bx[i], q = bx[(i + 1) % 4]; seg(p[0], p[1], BASE, q[0], q[1], BASE, C.lineDim, a); }
        // retaining walls (vertical edges + visible faces)
        seg(0, 24, BASE, 0, 24, 0, C.lineDim, a); seg(32, 24, BASE, 32, 24, 0, C.lineDim, a); seg(32, 0, BASE, 32, 0, 0, C.lineDim, a); seg(0, 0, BASE, 0, 0, 0, C.lineDim, a);
        seg(0, 24, 0, 32, 24, 0, C.lineDim, a); seg(32, 0, 0, 32, 24, 0, C.lineDim, a);
        // ramp
        seg(RAMP.x0, 24, 0, RAMP.x1, 24, 0, C.line, a); seg(RAMP.x0, 24, 0, RAMP.x0, 18, BASE, C.line, a); seg(RAMP.x1, 24, 0, RAMP.x1, 18, BASE, C.line, a); seg(RAMP.x0, 18, BASE, RAMP.x1, 18, BASE, C.line, a);
        // foundation beams on grid
        for (const x of GX) seg(x, 0, BASE, x, 24, BASE, C.line, a * 0.9);
        for (const y of GY) seg(0, y, BASE, 32, y, BASE, C.line, a * 0.9);
        // piles - grow downward with fnd
        const pd = lerp(BASE, PILE_BOT, a);
        for (const x of GX) for (const y of GY) {
          seg(x, y, BASE, x, y, pd, C.amber, a);
          const p = pr(x, y, pd); r.px(p[0] - 1, p[1], C.amber, a); r.px(p[0] + 1, p[1], C.amber, a);
        }
        // basement columns
        for (const x of GX) for (const y of GY) seg(x, y, BASE, x, y, 0, C.line, a * 0.8);
      }

      /* --- structure: columns + slabs (always present; slabs lift in stage 3) --- */
      const slabA = 1;
      const drawSlab = (x0, y0, x1, y1, z, a, fill) => {
        if (fill) quad([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], C.faceTop, fill);
        seg(x0, y0, z, x1, y0, z, C.line, a); seg(x1, y0, z, x1, y1, z, C.line, a); seg(x1, y1, z, x0, y1, z, C.line, a); seg(x0, y1, z, x0, y0, z, C.line, a);
      };
      // columns: ground to roof on grid, inside office footprint above podium
      for (const x of GX) for (const y of GY) {
        seg(x, y, 0, x, y, LV[1] + slabLift(1), C.line, 0.85);
        const inOff = x >= OFF.x0 && x <= OFF.x1 && y >= OFF.y0 && y <= OFF.y1;
        if (inOff) { seg(x, y, LV[1] + slabLift(1), x, y, LV[3] + slabLift(3), C.line, 0.75); }
      }
      // interior beams at each slab (light) when envelope is lifted
      const beamsA = env * 0.6;
      if (beamsA > 0) {
        for (let i = 1; i < LV.length; i++) {
          const z = LV[i] + slabLift(i);
          const bx0 = i === 1 ? 0 : OFF.x0, bx1 = i === 1 ? 32 : OFF.x1, by0 = i === 1 ? 0 : OFF.y0, by1 = i === 1 ? 24 : OFF.y1;
          for (const x of GX) if (x >= bx0 && x <= bx1) seg(x, by0, z, x, by1, z, C.lineDim, beamsA);
          for (const y of GY) if (y >= by0 && y <= by1) seg(bx0, y, z, bx1, y, z, C.lineDim, beamsA);
        }
      }
      // core (stairs + elevators) - full height + shaft on roof
      const coreTop = LV[3] + slabLift(3);
      {
        const k = CORE, a = 0.9;
        seg(k.x0, k.y1, 0, k.x0, k.y1, coreTop, C.line, a); seg(k.x1, k.y1, 0, k.x1, k.y1, coreTop, C.line, a); seg(k.x1, k.y0, 0, k.x1, k.y0, coreTop, C.line, a); seg(k.x0, k.y0, 0, k.x0, k.y0, coreTop, C.line, 0.5);
      }

      /* --- MEP systems (stage 2): on podium ceiling + L1 ceiling, corridors along y=12 and x=16 --- */
      if (sys > 0) {
        const a = sys;
        const dashOf = (speed, o) => ({ p: 6, on: 3, o: Math.floor(P.flow * speed + o) });
        const levels = [LV[1] - 1.2, LV[2] - 1.0];
        levels.forEach((z, i) => {
          // supply duct (blue) along the long corridor
          seg(1, 12, z, 31, 12, z, C.blue, a, dashOf(10, i * 2)); seg(1, 12.6, z, 31, 12.6, z, C.blue, a * 0.5);
          // branches
          for (const x of [6, 12, 20, 26]) seg(x, 12, z, x, i === 0 ? 3 : 4, z, C.blue, a * 0.8, dashOf(8, x));
          // plumbing (green) across
          seg(16, 1, z - 0.6, 16, 23, z - 0.6, C.green, a, dashOf(7, 3)); seg(16, 1, z - 0.6, 16, 1, z - 3, C.green, a * 0.8);
          // electrical trays (amber) around core
          seg(3, 20, z - 0.3, 29, 20, z - 0.3, C.amber, a, dashOf(12, 5)); seg(29, 20, z - 0.3, 29, 6, z - 0.3, C.amber, a, dashOf(12, 9));
        });
        // clash point: duct meets plumbing at (16,12) on podium ceiling -> blinking marker
        const blink = (Math.sin(P.flow * 9) > 0 ? 1 : 0.25) * a;
        const cp = pr(16, 12, levels[0]);
        r.rect(cp[0] - 2, cp[1] - 2, 5, 5, C.amberDeep, blink * 0.9); r.rect(cp[0] - 1, cp[1] - 1, 3, 3, C.bg, blink); r.px(cp[0], cp[1], C.amber, blink);
        r.line(cp[0] + 4, cp[1] - 4, cp[0] + 10, cp[1] - 10, C.amber, a * 0.9); r.line(cp[0] + 10, cp[1] - 10, cp[0] + 16, cp[1] - 10, C.amber, a * 0.9);
      }

      /* --- slabs (filled when solid, outlines always; lift in stage 3) --- */
      for (let i = LV.length - 1; i >= 1; i--) {
        const z = LV[i] + slabLift(i);
        const isPod = i === 1;
        const x0 = isPod ? 0 : OFF.x0, x1 = isPod ? 32 : OFF.x1, y0 = isPod ? 0 : OFF.y0, y1 = isPod ? 24 : OFF.y1;
        // when lifted: draw as thin slab outline with quantity tick
        drawSlab(x0, y0, x1, y1, z, slabA, solid * (i === 3 ? 1 : 0.85));
        if (str > 0) {
          const p = pr(x1, y1, z); const l = 6 + Math.round(4 * str);
          r.line(p[0] + 2, p[1], p[0] + 2 + l, p[1], C.amber, str); r.px(p[0] + 2 + l, p[1] - 1, C.amber, str); r.px(p[0] + 2 + l, p[1] + 1, C.amber, str);
        }
      }
      // ground slab outline
      drawSlab(0, 0, 32, 24, 0, 1, 0);

      /* --- envelope: podium (colonnade + shopfront) and office curtain wall. Lifts up and fades in stage 1 --- */
      const envA = 1 - env;
      if (envA > 0.01 && pl < 1) {
        const zl = lift;
        // podium faces (front y=24 and side x=32), solid with openings
        const pz0 = POD.z0 + zl, pz1 = POD.z1 + zl;
        quad([[0, 24, pz0], [32, 24, pz0], [32, 24, pz1], [0, 24, pz1]], C.faceA, envA);
        quad([[32, 0, pz0], [32, 24, pz0], [32, 24, pz1], [32, 0, pz1]], C.faceB, envA);
        // shopfront glass between columns on the front face
        for (let i = 0; i < 4; i++) {
          const x0 = GX[i] + 1.2, x1 = GX[i + 1] - 1.2;
          const lit = this._rnd[i] > 0.4;
          quad([[x0, 24, pz0 + 0.6], [x1, 24, pz0 + 0.6], [x1, 24, pz1 - 1.6], [x0, 24, pz1 - 1.6]], lit ? C.glassLitDim : C.glass, envA);
        }
        // side glass
        for (let i = 0; i < 3; i++) {
          const y0 = GY[i] + 1.2, y1 = GY[i + 1] - 1.2;
          quad([[32, y0, pz0 + 0.6], [32, y1, pz0 + 0.6], [32, y1, pz1 - 1.6], [32, y0, pz1 - 1.6]], C.glass, envA);
        }
        // colonnade columns (front) stand proud
        for (const x of GX) { seg(x, 24.6, pz0, x, 24.6, pz1, C.line, envA); seg(x, 24.6, pz0, x, 24, pz0, C.line, envA * 0.6); }
        seg(0, 24, pz1, 32, 24, pz1, C.line, envA); seg(32, 0, pz1, 32, 24, pz1, C.line, envA); seg(0, 24, pz0, 32, 24, pz0, C.line, envA); seg(32, 0, pz0, 32, 24, pz0, C.line, envA);
        seg(32, 24, pz0, 32, 24, pz1, C.line, envA); seg(0, 24, pz0, 0, 24, pz1, C.line, envA); seg(32, 0, pz0, 32, 0, pz1, C.line, envA);
        // canopy line above shopfront
        seg(-0.5, 25, pz0 + 4.2, 32.5, 25, pz0 + 4.2, C.line, envA * 0.8);

        // podium roof top face (the ring around the office setback), before the office block
        quad([[0, 0, LV[1] + zl], [32, 0, LV[1] + zl], [32, 24, LV[1] + zl], [0, 24, LV[1] + zl]], C.faceTop, envA * 0.9);
        seg(0, 24, LV[1] + zl, 32, 24, LV[1] + zl, C.line, envA); seg(32, 0, LV[1] + zl, 32, 24, LV[1] + zl, C.line, envA);
        seg(0, 0, LV[1] + zl, 32, 0, LV[1] + zl, C.line, envA * 0.4); seg(0, 0, LV[1] + zl, 0, 24, LV[1] + zl, C.line, envA * 0.4);
        // office curtain wall (2 floors), front y=22 and side x=30
        const oz0 = LV[1] + zl * 1.25, oz1 = PAR + zl * 1.25;
        quad([[OFF.x0, OFF.y1, oz0], [OFF.x1, OFF.y1, oz0], [OFF.x1, OFF.y1, oz1], [OFF.x0, OFF.y1, oz1]], C.faceA, envA);
        quad([[OFF.x1, OFF.y0, oz0], [OFF.x1, OFF.y1, oz0], [OFF.x1, OFF.y1, oz1], [OFF.x1, OFF.y0, oz1]], C.faceB, envA);
        // glass modules: 2 m wide, per floor, lit at random (twinkle slowly)
        let k = 0;
        for (let f = 0; f < 2; f++) {
          const z0 = LV[1 + f] + zl * 1.25 + 0.9, z1 = LV[2 + f] + zl * 1.25 - 0.5;
          for (let x = OFF.x0; x < OFF.x1; x += 2) {
            const rr = this._rnd[(k++) % 512], lit = rr < 0.28 || (rr < 0.4 && Math.sin(P.twinkle * 0.7 + k) > 0.6);
            quad([[x + 0.3, OFF.y1, z0], [x + 1.7, OFF.y1, z0], [x + 1.7, OFF.y1, z1], [x + 0.3, OFF.y1, z1]], lit ? C.glassLit : C.glass, envA * (lit ? 0.85 : 1));
          }
          for (let y = OFF.y0; y < OFF.y1; y += 2) {
            const rr = this._rnd[(k++) % 512], lit = rr < 0.22;
            quad([[OFF.x1, y + 0.3, z0], [OFF.x1, y + 1.7, z0], [OFF.x1, y + 1.7, z1], [OFF.x1, y + 0.3, z1]], lit ? C.glassLitDim : C.glass, envA);
          }
        }
        // floor bands + edges
        for (let f = 1; f <= 3; f++) { const z = LV[f] + zl * 1.25; seg(OFF.x0, OFF.y1, z, OFF.x1, OFF.y1, z, C.line, envA); seg(OFF.x1, OFF.y0, z, OFF.x1, OFF.y1, z, C.line, envA); }
        seg(OFF.x0, OFF.y1, oz0, OFF.x0, OFF.y1, oz1, C.line, envA); seg(OFF.x1, OFF.y1, oz0, OFF.x1, OFF.y1, oz1, C.line, envA); seg(OFF.x1, OFF.y0, oz0, OFF.x1, OFF.y0, oz1, C.line, envA);
        seg(OFF.x0, OFF.y1, oz1, OFF.x1, OFF.y1, oz1, C.line, envA); seg(OFF.x1, OFF.y0, oz1, OFF.x1, OFF.y1, oz1, C.line, envA);
        // office roof top face + edge lines
        quad([[OFF.x0, OFF.y0, oz1 - 1], [OFF.x1, OFF.y0, oz1 - 1], [OFF.x1, OFF.y1, oz1 - 1], [OFF.x0, OFF.y1, oz1 - 1]], C.faceTop, envA * 0.9);
        seg(OFF.x0, OFF.y1, oz1 - 1, OFF.x1, OFF.y1, oz1 - 1, C.line, envA); seg(OFF.x1, OFF.y0, oz1 - 1, OFF.x1, OFF.y1, oz1 - 1, C.line, envA);
        seg(OFF.x0, OFF.y0, oz1 - 1, OFF.x1, OFF.y0, oz1 - 1, C.line, envA * 0.5); seg(OFF.x0, OFF.y0, oz1 - 1, OFF.x0, OFF.y1, oz1 - 1, C.line, envA * 0.5);
        // entrance door marker (amber) at the front, podium level
        quad([[15.2, 24, pz0], [16.8, 24, pz0], [16.8, 24, pz0 + 3], [15.2, 24, pz0 + 3]], C.amberDeep, envA * 0.9);
      }

      /* --- roof equipment (lifts with the roof slab, fades with envelope) --- */
      {
        const zr = LV[3] + slabLift(3), a = 1 - env * 0.5;
        for (const [hx, hy] of HVAC) {
          const b = { x0: hx, x1: hx + 3, y0: hy, y1: hy + 2, z0: zr, z1: zr + 1.6 };
          quad([[b.x0, b.y0, b.z1], [b.x1, b.y0, b.z1], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]], C.faceTop, solid * a);
          quad([[b.x0, b.y1, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x0, b.y1, b.z1]], C.faceA, solid * a);
          quad([[b.x1, b.y0, b.z0], [b.x1, b.y1, b.z0], [b.x1, b.y1, b.z1], [b.x1, b.y0, b.z1]], C.faceB, solid * a);
          seg(b.x0, b.y1, b.z0, b.x0, b.y1, b.z1, C.line, a); seg(b.x1, b.y1, b.z0, b.x1, b.y1, b.z1, C.line, a); seg(b.x1, b.y0, b.z0, b.x1, b.y0, b.z1, C.line, a);
          seg(b.x0, b.y1, b.z1, b.x1, b.y1, b.z1, C.line, a); seg(b.x1, b.y0, b.z1, b.x1, b.y1, b.z1, C.line, a); seg(b.x0, b.y0, b.z1, b.x1, b.y0, b.z1, C.line, a * 0.6); seg(b.x0, b.y0, b.z1, b.x0, b.y1, b.z1, C.line, a * 0.6);
        }
        // parapet
        const pz = zr + (PAR - LV[3]);
        seg(OFF.x0, OFF.y1, zr, OFF.x0, OFF.y1, pz, C.line, a); seg(OFF.x1, OFF.y1, zr, OFF.x1, OFF.y1, pz, C.line, a); seg(OFF.x1, OFF.y0, zr, OFF.x1, OFF.y0, pz, C.line, a);
        seg(OFF.x0, OFF.y1, pz, OFF.x1, OFF.y1, pz, C.line, a); seg(OFF.x1, OFF.y0, pz, OFF.x1, OFF.y1, pz, C.line, a); seg(OFF.x0, OFF.y0, pz, OFF.x1, OFF.y0, pz, C.line, a * 0.5); seg(OFF.x0, OFF.y0, pz, OFF.x0, OFF.y1, pz, C.line, a * 0.5);
      }

      /* --- core shaft above the roof (drawn after the envelope so it sits on top) --- */
      {
        const k = CORE, coreTop = LV[3] + slabLift(3);
        // shaft above roof
        const sh = { x0: 14, x1: 17, y0: 10, y1: 14 }, st = coreTop + (SHAFT_TOP - LV[3]);
        quad([[sh.x0, sh.y0, st], [sh.x1, sh.y0, st], [sh.x1, sh.y1, st], [sh.x0, sh.y1, st]], C.faceTop, solid);
        quad([[sh.x0, sh.y1, coreTop], [sh.x1, sh.y1, coreTop], [sh.x1, sh.y1, st], [sh.x0, sh.y1, st]], C.faceA, solid);
        quad([[sh.x1, sh.y0, coreTop], [sh.x1, sh.y1, coreTop], [sh.x1, sh.y1, st], [sh.x1, sh.y0, st]], C.faceB, solid);
        seg(sh.x0, sh.y1, coreTop, sh.x0, sh.y1, st, C.line, 1); seg(sh.x1, sh.y1, coreTop, sh.x1, sh.y1, st, C.line, 1); seg(sh.x1, sh.y0, coreTop, sh.x1, sh.y0, st, C.line, 1);
        seg(sh.x0, sh.y1, st, sh.x1, sh.y1, st, C.line, 1); seg(sh.x1, sh.y0, st, sh.x1, sh.y1, st, C.line, 1); seg(sh.x0, sh.y0, st, sh.x1, sh.y0, st, C.line, 1); seg(sh.x0, sh.y0, st, sh.x0, sh.y1, st, C.line, 1);
      }

      /* --- plan: grid labels and the Syncro symbol (stage 5) --- */
      if (pl > 0.05) {
        const a = pl;
        // numbered axes - ticks only (no digits in the pixel buffer)
        for (let i = 0; i < GX.length; i++) { const p = pr(GX[i], -3, 0); r.rect(p[0], p[1] - 3, 1, 3, C.amber, a); for (let j = 0; j <= i; j++) r.px(p[0] + 2 + j * 2, p[1] - 2, C.amber, a); }
        for (let i = 0; i < GY.length; i++) { const p = pr(-3, GY[i], 0); r.rect(p[0] - 3, p[1], 3, 1, C.amber, a); for (let j = 0; j <= i; j++) r.px(p[0] - 2, p[1] + 2 + j * 2, C.amber, a); }
        // grid dashed
        for (const x of GX) seg(x, -2, 0, x, 26, 0, C.grid, a, { p: 3, on: 2, o: 0 });
        for (const y of GY) seg(-2, y, 0, 34, y, 0, C.grid, a, { p: 3, on: 2, o: 0 });
        // symbol: three arcs, amber, bottom-start corner of the plan
        const sp = pr(36.5, 20.5, 0), R = Math.max(5, Math.round(3.2 * planU));
        const arc = (rad, frac) => { const a0 = Math.PI, a1 = Math.PI + Math.PI * 2 * frac; r.circle(sp[0], sp[1], rad, C.amber, a, a0, a1); };
        arc(R, 0.8); arc(Math.round(R * 0.66), 0.6); arc(Math.round(R * 0.33), 0.4);
      }
    }

    frame0() {
      const was = this._static; this._static = true; this.draw(0); this._static = was;
      return this.canvas.toDataURL('image/png');
    }
  }
  customElements.define('syncro-building-v3', SyncroBuildingV3);
})();
