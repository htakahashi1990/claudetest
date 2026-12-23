/*
 * LOVEITWORX — Showreel 2026
 * --------------------------
 * 20 seconds · 1920×1080 · 60 fps · 120 BPM (40 beats, 10 bars, one scene per bar)
 * WEB (IA / Design / Engineering / Writing) · BREAKING (toprock / footwork /
 * one-hand rabbit / acrobatics) · FPS.
 * Every frame is a pure function of time: REEL.drawFrame(t, samples).
 */
(function (global) {
  'use strict';

  const W = 1920, H = 1080, CX = W / 2, CY = H / 2;
  const FPS = 60, BPM = 120, B = 60 / BPM, BAR = 4 * B, BARS = 10, DUR = BARS * BAR;
  const SHUTTER = 0.5, TAU = Math.PI * 2;
  const C = {
    ink: '#0B0B0E', paper: '#F2EEE6', lime: '#C8FF2E', pink: '#FF2E88',
    grey: '#8C887F', slate: '#16161C',
  };
  const FD = '"Inter Display", "Inter", sans-serif';
  const FT = '"Inter", sans-serif';
  const FM = '"DejaVu Sans Mono", monospace';
  const FJ = '"IPAPGothic", "IPAGothic", sans-serif';

  // ───────────────────────────────────────────── math
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const spring = (t, decay, freq) => (t <= 0 ? 0 : Math.exp(-t * decay) * Math.sin(t * freq));
  const E = {
    linear: (t) => t,
    inCubic: (t) => t * t * t,
    outCubic: (t) => 1 - Math.pow(1 - t, 3),
    inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    inExpo: (t) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
    inOutExpo: (t) =>
      t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
    outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  };
  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };

  const rgbCache = new Map();
  function rgbOf(hex) {
    let c = rgbCache.get(hex);
    if (!c) { const n = parseInt(hex.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255]; rgbCache.set(hex, c); }
    return c;
  }
  const rgba = (hex, a) => { const c = rgbOf(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  function mixHex(h1, h2, t) {
    const a = rgbOf(h1), b = rgbOf(h2);
    return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
  }

  // ───────────────────────────────────────────── canvas helpers
  const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const font = (w, s, f = FD) => `${w} ${s}px ${f}`;
  const ifont = (w, s) => `italic ${w} ${s}px ${FD}`;
  function fill(ctx, color) { ctx.fillStyle = color; ctx.fillRect(-400, -400, W + 800, H + 800); }
  function disc(ctx, x, y, r, color) { if (r <= 0) return; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ring(ctx, x, y, r, color, lw) { if (r <= 0) return; ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
  function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  function poly(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function circ(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
  function diamond(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); }
  // condensed italic display type
  const CD = 0.86;
  function cond(ctx, x, y) { ctx.translate(x, y); ctx.scale(CD, 1); }

  const mcache = new Map();
  function measure(ctx, str) {
    const key = ctx.font + '|' + ctx.letterSpacing + '|' + str;
    let xs = mcache.get(key);
    if (!xs) { xs = []; for (let i = 0; i <= str.length; i++) xs.push(ctx.measureText(str.slice(0, i)).width); mcache.set(key, xs); }
    return xs;
  }
  function textX(ctx, str, x, align) {
    const w = measure(ctx, str)[str.length];
    return align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  }
  function revealText(ctx, str, x, y, size, u, o = {}) {
    const stagger = o.stagger ?? 0.03, dur = o.dur ?? 0.5, ease = o.ease || E.outExpo;
    const xs = measure(ctx, str), x0 = textX(ctx, str, x, o.align);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.beginPath(); ctx.rect(x0 - size, y - size * 1.02, xs[str.length] + size * 2, size * 1.28); ctx.clip();
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ' ') continue;
      const p = ease(prog(u, i * stagger, i * stagger + dur));
      if (p <= 0) continue;
      ctx.save();
      ctx.translate(x0 + xs[i], y + (1 - p) * size * 1.1);
      if (o.rot) ctx.rotate((1 - p) * o.rot);
      ctx.fillText(str[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
    return xs[str.length];
  }
  const GLYPHS = '!<>-_\\/[]{}=+*^?#ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function scramble(str, p, seed, t) {
    const n = str.length, done = Math.floor(p * n);
    let out = '';
    for (let i = 0; i < n; i++) {
      if (i < done || str[i] === ' ') out += str[i];
      else if (i < done + 4) out += GLYPHS[Math.floor(hash(i * 13.1 + seed + Math.floor(t * 40) * 7.7) * GLYPHS.length)];
    }
    return out;
  }
  const typed = (str, p) => str.slice(0, Math.floor(str.length * clamp(p) + 1e-6));
  const pad = (n, k) => String(n).padStart(k, '0');


  // ═════════════════════════════════════════════ shared bits
  function label(ctx, u, idx, title, sub, col = C.ink) {
    ctx.save();
    ctx.font = font(500, 16, FM); ctx.letterSpacing = '2px'; ctx.fillStyle = rgba(col, 0.6);
    ctx.fillText(typed(`${idx} — ${sub}`, prog(u, 0.02, 0.3)), 120, 168);
    ctx.fillStyle = col;
    cond(ctx, 120, 252);
    ctx.font = ifont(900, 86); ctx.letterSpacing = '-2px';
    revealText(ctx, title, 0, 0, 86, u - 0.05, { stagger: 0.02, dur: 0.45 });
    ctx.restore();
  }
  function bars(ctx, u, from, col, dir = 1) {
    for (let i = 0; i < 12; i++) {
      const p = E.inOutCubic(prog(u, from + i * 0.012, from + i * 0.012 + 0.16));
      if (p <= 0) continue;
      ctx.fillStyle = col;
      const w = W / 12 + 2, x = i * (W / 12);
      if (dir > 0) ctx.fillRect(x, -400 + (1 - p) * -1500, w, H + 800);
      else ctx.fillRect(x, H + 400 - p * (H + 800), w, H + 800);
    }
  }
  function wipeUp(ctx, u, from, col) {
    for (let i = 0; i < 12; i++) {
      const p = E.inOutCubic(prog(u, from + i * 0.012, from + i * 0.012 + 0.17));
      if (p <= 0) continue;
      ctx.fillStyle = col;
      const x = i * (W / 12), h = (H + 800) * p;
      ctx.fillRect(x, H + 400 - h, W / 12 + 2, h);
    }
  }

  // ═════════════════════════════════════════════ S1 — INTRO
  function s1(ctx, u) {
    fill(ctx, C.ink);
    const g = 2 * B;
    if (u < g) {
      const k = E.outBack(prog(u, 0.05, 0.3));
      const beat = Math.exp(-(u % B) * 9);
      disc(ctx, CX, CY, (10 + 8 * beat) * k, C.lime);
      ring(ctx, CX, CY, 30 + (u % B) * 300, rgba(C.lime, 0.5 * beat), 2);
      ctx.save(); ctx.font = font(500, 15, FM); ctx.textAlign = 'center'; ctx.letterSpacing = '8px';
      ctx.fillStyle = rgba(C.paper, 0.6 * prog(u, 0.2, 0.4));
      ctx.fillText(scramble('LOADING PORTFOLIO', prog(u, 0.2, 0.7), 1, u), CX + 4, CY + 80);
      ctx.restore();
    } else {
      const v = u - g;
      ring(ctx, CX, CY, 20 + E.outExpo(clamp(v / 0.6)) * 1200, rgba(C.lime, 1 - clamp(v / 0.6)), 24 * (1 - clamp(v / 0.6)));
      ctx.save();
      ctx.font = font(900, 210); ctx.letterSpacing = '-9px';
      const str = 'LOVEITWORX', xs = measure(ctx, str), x0 = CX - xs[str.length] / 2, y0 = CY + 70;
      ctx.beginPath(); ctx.rect(0, y0 - 230, W, 290); ctx.clip();
      for (let i = 0; i < str.length; i++) {
        const p = E.outExpo(prog(v, i * 0.025, i * 0.025 + 0.45));
        if (p <= 0) continue;
        ctx.fillStyle = i >= 4 && i < 6 ? C.lime : C.paper;
        ctx.fillText(str[i], x0 + xs[i], y0 + (1 - p) * 240 * (i % 2 ? 1 : -1));
      }
      ctx.restore();
      const tags = ['WEB', 'BREAKING', 'FPS'];
      ctx.save(); ctx.font = font(700, 22, FT); ctx.letterSpacing = '8px'; ctx.textAlign = 'center';
      tags.forEach((tg, i) => {
        const p = E.outBack(prog(v, 0.3 + i * 0.08, 0.6 + i * 0.08));
        if (p <= 0) return;
        const x = CX + (i - 1) * 280;
        ctx.save(); ctx.translate(x, CY + 170); ctx.scale(p, p);
        ctx.strokeStyle = C.lime; ctx.lineWidth = 2; ctx.strokeRect(-115, -30, 230, 50);
        ctx.fillStyle = C.paper; ctx.fillText(tg, 4, 4);
        ctx.restore();
      });
      ctx.restore();
    }
    bars(ctx, u, 3.5 * B, C.paper);
  }

  // ═════════════════════════════════════════════ S2 — IA
  const TREE = [
    { id: 'HOME', x: 0, y: 0, p: null },
    { id: 'ABOUT', x: -2, y: 1, p: 0 }, { id: 'WORKS', x: -1, y: 1, p: 0 }, { id: 'SERVICE', x: 0, y: 1, p: 0 },
    { id: 'JOURNAL', x: 1, y: 1, p: 0 }, { id: 'CONTACT', x: 2, y: 1, p: 0 },
    { id: 'CASE 01', x: -1.35, y: 2, p: 2 }, { id: 'CASE 02', x: -0.65, y: 2, p: 2 },
    { id: 'WEB', x: -0.3, y: 2.6, p: 3 }, { id: 'UI', x: 0.3, y: 2.6, p: 3 },
    { id: 'POST', x: 1, y: 2, p: 4 }, { id: 'FORM', x: 2, y: 2, p: 5 },
  ];
  function s2(ctx, u) {
    fill(ctx, C.paper);
    label(ctx, u, '01', 'INFORMATION ARCHITECTURE', 'WEB / IA');
    const ox = CX + 120, oy = 400, sx = 300, sy = 170;
    const pos = (n) => [ox + n.x * sx, oy + n.y * sy];
    const zoom = E.inExpo(prog(u, 3.4 * B, 4 * B));
    const wk = pos(TREE[2]);
    ctx.save();
    ctx.translate(wk[0], wk[1]); ctx.scale(1 + zoom * 18, 1 + zoom * 18); ctx.translate(-wk[0], -wk[1]);
    TREE.forEach((n, i) => {
      const t0 = 0.15 + n.y * 0.28 + Math.abs(n.x) * 0.04;
      if (n.p !== null) {
        const pp = pos(TREE[n.p]), q = pos(n);
        const lp = E.outCubic(prog(u, t0 - 0.12, t0 + 0.12));
        if (lp > 0) {
          ctx.strokeStyle = rgba(C.ink, 0.55); ctx.lineWidth = 2;
          const my = (pp[1] + q[1]) / 2;
          ctx.beginPath(); ctx.moveTo(pp[0], pp[1] + 24);
          const pts = [[pp[0], my], [q[0], my], [q[0], q[1] - 24]];
          const segs = [[pp[0], pp[1] + 24], ...pts];
          let L = 0; const ls = []; for (let k = 1; k < segs.length; k++) { const d = Math.hypot(segs[k][0] - segs[k - 1][0], segs[k][1] - segs[k - 1][1]); ls.push(d); L += d; }
          let rem = L * lp;
          for (let k = 1; k < segs.length && rem > 0; k++) {
            const f = Math.min(1, rem / (ls[k - 1] || 1));
            ctx.lineTo(lerp(segs[k - 1][0], segs[k][0], f), lerp(segs[k - 1][1], segs[k][1], f)); rem -= ls[k - 1];
          }
          ctx.stroke();
        }
      }
      const k = E.outBack(prog(u, t0, t0 + 0.3));
      if (k <= 0) return;
      const [x, y] = pos(n);
      const hot = n.id === 'WORKS';
      const pulse = 1 + 0.06 * Math.exp(-((u + 10) % B) * 10) * (hot ? 1 : 0);
      ctx.save(); ctx.translate(x, y); ctx.scale(k * pulse, k * pulse);
      ctx.fillStyle = hot ? C.ink : i === 0 ? C.lime : C.paper;
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
      ctx.fillRect(-92, -24, 184, 48); ctx.strokeRect(-92, -24, 184, 48);
      ctx.font = font(700, 17, FT); ctx.letterSpacing = '3px'; ctx.textAlign = 'center';
      ctx.fillStyle = hot ? C.lime : C.ink; ctx.fillText(n.id, 2, 6);
      ctx.font = font(400, 10, FM); ctx.letterSpacing = '1px'; ctx.textAlign = 'left'; ctx.fillStyle = hot ? rgba(C.paper, 0.6) : rgba(C.ink, 0.5);
      ctx.fillText(`${pad(i, 2)}`, -86, -12);
      ctx.restore();
    });
    ctx.restore();
    ctx.save();
    ctx.font = font(500, 14, FM); ctx.fillStyle = rgba(C.ink, 0.55 * (1 - zoom));
    ctx.fillText(typed('SITEMAP · 12 NODES · DEPTH 3 · USER FLOW → CONTACT', prog(u, 0.9, 1.5)), 120, 1000);
    ctx.restore();
    if (zoom > 0.6) fill(ctx, rgba(C.ink, (zoom - 0.6) / 0.4));
  }

  // ═════════════════════════════════════════════ S3 — DESIGN
  function s3(ctx, u) {
    fill(ctx, C.ink);
    const fl = Math.exp(-u * 12);
    // browser frame
    const bx = 520, by = 150, bw = 1280, bh = 800;
    const enter = E.outExpo(prog(u, 0, 0.45));
    ctx.save();
    ctx.translate(0, (1 - enter) * 120); ctx.globalAlpha = enter;
    ctx.fillStyle = C.paper; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#DAD5CB'; ctx.fillRect(bx, by, bw, 40);
    [0, 1, 2].forEach((i) => disc(ctx, bx + 24 + i * 22, by + 20, 6, i === 0 ? C.pink : '#AAA59B'));
    ctx.font = font(500, 13, FM); ctx.fillStyle = rgba(C.ink, 0.5); ctx.fillText('loveitworx.com', bx + 110, by + 25);
    const dz = E.inOutCubic(prog(u, B, B + 0.5)); // wireframe → design
    // grid overlay
    ctx.save(); ctx.globalAlpha = 0.35 * (1 - prog(u, 2.4 * B, 3 * B)) * prog(u, 0.2, 0.4);
    for (let c = 0; c < 12; c++) { ctx.fillStyle = rgba(C.pink, 0.25); ctx.fillRect(bx + 40 + c * 101, by + 40, 81, bh - 40); }
    ctx.restore();
    // nav
    const wf = '#C9C3B8';
    ctx.fillStyle = mixHex(wf, C.ink, dz); ctx.fillRect(bx + 40, by + 70, 140, 22);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = mixHex(wf, C.ink, dz); ctx.fillRect(bx + bw - 460 + i * 105, by + 76, 80, 10); }
    // hero
    const hx = bx + 40, hy = by + 120, hw = bw - 80, hh = 380;
    ctx.fillStyle = mixHex('#DDD8CE', C.ink, dz); ctx.fillRect(hx, hy, hw, hh);
    if (dz < 1) { ctx.strokeStyle = rgba(C.ink, 0.25 * (1 - dz)); ctx.lineWidth = 1.5; line(ctx, hx, hy, hx + hw, hy + hh); line(ctx, hx + hw, hy, hx, hy + hh); }
    if (dz > 0) {
      ctx.save(); ctx.globalAlpha = dz;
      ctx.beginPath(); ctx.rect(hx, hy, hw, hh); ctx.clip();
      ctx.font = font(900, 118); ctx.letterSpacing = '-5px'; ctx.fillStyle = C.paper;
      revealText(ctx, 'MAKE IT', hx + 56, hy + 170, 118, u - B - 0.1, { stagger: 0.025, dur: 0.4 });
      ctx.fillStyle = C.lime;
      revealText(ctx, 'WORK.', hx + 56, hy + 290, 118, u - B - 0.22, { stagger: 0.03, dur: 0.4 });
      // vector mark drawn with pen tool
      const pp = E.inOutCubic(prog(u, 1.6 * B, 3 * B));
      const P0 = [hx + 860, hy + 290], P1 = [hx + 900, hy + 40], P2 = [hx + 1150, hy + 360], P3 = [hx + 1120, hy + 80];
      const bez = (t) => [0, 1].map((k) => (1 - t) ** 3 * P0[k] + 3 * (1 - t) ** 2 * t * P1[k] + 3 * (1 - t) * t * t * P2[k] + t ** 3 * P3[k]);
      ctx.strokeStyle = C.lime; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.beginPath();
      for (let s = 0; s <= 60 * pp; s++) { const q = bez(s / 60); s ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
      if (pp > 0 && pp < 1) {
        ctx.strokeStyle = C.pink; ctx.lineWidth = 1.5;
        line(ctx, P0[0], P0[1], P1[0], P1[1]); line(ctx, P3[0], P3[1], P2[0], P2[1]);
        for (const q of [P1, P2]) { ctx.fillStyle = C.pink; ctx.fillRect(q[0] - 6, q[1] - 6, 12, 12); }
        const q = bez(pp);
        ctx.fillStyle = C.paper; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + 14, q[1] + 32); ctx.lineTo(q[0] + 4, q[1] + 26); ctx.lineTo(q[0] - 6, q[1] + 36); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // cards
    for (let i = 0; i < 3; i++) {
      const cx = hx + i * 405, cy = hy + hh + 40, cw = 380, ch = 220;
      const d = E.inOutCubic(prog(u, B + 0.15 + i * 0.07, B + 0.6 + i * 0.07));
      ctx.fillStyle = mixHex('#E3DED4', [C.lime, C.pink, '#2A2A33'][i], d); ctx.fillRect(cx, cy, cw, ch - 60);
      ctx.fillStyle = mixHex(wf, C.ink, d); ctx.fillRect(cx, cy + ch - 44, 220, 14); ctx.fillRect(cx, cy + ch - 22, 140, 8);
      if (d > 0) { ctx.save(); ctx.globalAlpha = d; ctx.font = font(900, 64); ctx.fillStyle = i === 2 ? C.lime : C.ink; ctx.fillText(['IA', 'UI', '</>'][i], cx + 24, cy + 110); ctx.restore(); }
    }
    ctx.restore();
    // left column: swatches + type specimen
    ctx.save();
    label(ctx, u, '02', 'DESIGN', 'WEB / VISUAL', C.paper);
    [C.ink, C.paper, C.lime, C.pink].forEach((c, i) => {
      const p = E.outBack(prog(u, 0.6 + i * 0.07, 0.9 + i * 0.07));
      if (p <= 0) return;
      ctx.save(); ctx.translate(150 + i * 80, 360); ctx.scale(p, p);
      disc(ctx, 0, 0, 30, c); ring(ctx, 0, 0, 30, rgba(C.paper, 0.4), 1.5); ctx.restore();
    });
    ctx.font = font(900, 190); ctx.fillStyle = C.paper; ctx.globalAlpha = prog(u, 0.8, 1.1);
    ctx.fillText('Aa', 120, 640);
    ctx.font = font(500, 14, FM); ctx.fillStyle = rgba(C.paper, 0.6);
    ctx.fillText('INTER DISPLAY 900 / 12 COL / 8PX', 124, 690);
    ctx.restore();
    if (fl > 0.01) fill(ctx, rgba(C.ink, fl));
    bars(ctx, u, 3.5 * B, C.slate, -1);
  }

  // ═════════════════════════════════════════════ S4 — ENGINEERING / WRITING
  const CODE = [
    [['kw', 'const '], ['id', 'site'], ['op', ' = '], ['fn', 'build'], ['op', '({']],
    [['id', '  ia'], ['op', ': '], ['str', "'clear'"], ['op', ',']],
    [['id', '  design'], ['op', ': '], ['str', "'bold'"], ['op', ',']],
    [['id', '  code'], ['op', ': '], ['str', "'fast'"], ['op', ',']],
    [['id', '  words'], ['op', ': '], ['str', "'honest'"], ['op', ',']],
    [['op', '});']],
    [['kw', 'await '], ['id', 'site'], ['op', '.'], ['fn', 'ship'], ['op', '();']],
  ];
  const CODECOL = { kw: C.pink, id: C.paper, op: '#8C887F', fn: C.lime, str: '#FFD37A' };
  function s4(ctx, u) {
    fill(ctx, C.slate);
    const split = CX;
    // left: editor
    ctx.save();
    ctx.beginPath(); ctx.rect(-400, -400, split + 400, H + 800); ctx.clip();
    label(ctx, u, '03', 'ENGINEERING', 'WEB / CODE', C.paper);
    ctx.font = font(400, 28, FM);
    const total = CODE.reduce((a, l) => a + l.reduce((b, t) => b + t[1].length, 0), 0);
    let budget = Math.floor(total * E.linear(prog(u, 0.25, 2.6 * B)));
    CODE.forEach((ln, i) => {
      const y = 380 + i * 52;
      ctx.fillStyle = rgba(C.paper, 0.25); ctx.fillText(pad(i + 1, 2), 120, y);
      let x = 180;
      for (const [k, txt] of ln) {
        if (budget <= 0) break;
        const s = txt.slice(0, budget); budget -= s.length;
        ctx.fillStyle = CODECOL[k]; ctx.fillText(s, x, y);
        x += ctx.measureText(s).width;
        if (budget <= 0 && Math.floor(u * 6) % 2 === 0) { ctx.fillStyle = C.lime; ctx.fillRect(x + 2, y - 26, 3, 32); }
      }
    });
    const ok = prog(u, 2.7 * B, 2.9 * B);
    if (ok > 0) {
      ctx.globalAlpha = ok; ctx.fillStyle = C.lime; ctx.font = font(700, 24, FM);
      ctx.fillText('✓ build 0.8s  ·  lighthouse 100', 180, 780);
    }
    ctx.restore();
    // right: writing
    ctx.save();
    const rx = split, rp = E.inOutExpo(prog(u, 0, 0.4));
    ctx.fillStyle = C.paper; ctx.fillRect(rx + (1 - rp) * (W - split), -400, W - split + 400, H + 800);
    ctx.beginPath(); ctx.rect(rx, -400, W, H + 800); ctx.clip();
    ctx.fillStyle = C.ink;
    ctx.font = font(500, 16, FM); ctx.letterSpacing = '2px'; ctx.fillStyle = rgba(C.ink, 0.6);
    ctx.fillText(typed('04 — WEB / COPY', prog(u, 0.3, 0.6)), rx + 100, 168);
    ctx.save(); cond(ctx, rx + 100, 252); ctx.font = ifont(900, 86); ctx.letterSpacing = '-2px'; ctx.fillStyle = C.ink;
    revealText(ctx, 'WRITING', 0, 0, 86, u - 0.35, { stagger: 0.02, dur: 0.45 }); ctx.restore();
    ctx.letterSpacing = '0px';
    const head = '伝わるまで、書く。';
    ctx.font = font(400, 64, FJ); ctx.fillStyle = C.ink;
    const hs = typed(head, prog(u, 0.5, 1.4));
    ctx.fillText(hs, rx + 100, 450);
    const body = ['Words that make people', 'click, read, and stay.'];
    ctx.font = font(400, 34, FD); ctx.fillStyle = rgba(C.ink, 0.75);
    body.forEach((b, i) => ctx.fillText(typed(b, prog(u, 1.3 + i * 0.3, 1.7 + i * 0.3)), rx + 100, 560 + i * 50));
    const hl = E.inOutCubic(prog(u, 2.6 * B, 3 * B));
    if (hl > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = C.lime; ctx.fillRect(rx + 96, 400, 560 * hl, 66); ctx.globalCompositeOperation = 'source-over'; }
    ctx.font = font(500, 14, FM); ctx.fillStyle = rgba(C.ink, 0.5);
    ctx.fillText(`WORDS ${Math.floor(14 * prog(u, 0.5, 2.3))} · READ TIME 4s · TONE: DIRECT`, rx + 100, 780);
    ctx.restore();
    ctx.fillStyle = C.lime; ctx.fillRect(split - 2, -400, 4, (H + 800) * E.outExpo(prog(u, 0, 0.5)));
    // shutter close → stage
    for (let i = 0; i < 2; i++) {
      const p = E.inOutExpo(prog(u, 3.5 * B, 4 * B));
      ctx.fillStyle = C.ink;
      if (i === 0) ctx.fillRect(-400, -400, (CX + 400) * p, H + 800); else ctx.fillRect(W + 400 - (CX + 400) * p, -400, (CX + 400) * p + 2, H + 800);
    }
  }

  // ═════════════════════════════════════════════ BREAKING — procedural dancer
  const LEN = { t: 1.0, ua: 0.62, la: 0.58, th: 0.8, sh: 0.76 };
  const dir = (a) => [Math.sin(a), Math.cos(a)];
  function mirror(p) {
    return { x: -(p.x || 0), y: p.y, rot: -(p.rot || 0), t: TAU - p.t, h: -(p.h || 0),
      lu: -p.ru, ll: -p.rl, ru: -p.lu, rl: -p.ll, lt: -p.rt, ls: -p.rs, rt: -p.lt, rs: -p.ls };
  }
  function mixPose(a, b, k) { const o = {}; for (const key of Object.keys(a)) o[key] = lerp(a[key] || 0, b[key] ?? a[key] ?? 0, k); return o; }
  function poseAt(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
      const [t0, p0] = keys[i - 1], [t1, p1, ease] = keys[i];
      return mixPose(p0, p1, (ease || E.inOutCubic)((t - t0) / (t1 - t0)));
    }
    return keys[keys.length - 1][1];
  }
  // forward kinematics; returns joints in units (hip at origin, y down)
  function fk(p) {
    const r = p.rot || 0;
    const add = (o, a, l) => { const d = dir(a + r); return [o[0] + d[0] * l, o[1] + d[1] * l]; };
    const hip = [0, 0];
    const neck = add(hip, p.t, LEN.t);
    const td = dir(p.t + r), pl = [td[1], -td[0]]; // perpendicular toward dancer's left
    const off = (o, k) => [o[0] + pl[0] * k, o[1] + pl[1] * k];
    const lsh = off(neck, 0.2), rsh = off(neck, -0.2), lhp = off(hip, 0.11), rhp = off(hip, -0.11);
    const head = add(neck, p.t + (p.h || 0), 0.34);
    const le = add(lsh, p.lu, LEN.ua), lh = add(le, p.ll, LEN.la);
    const re = add(rsh, p.ru, LEN.ua), rh = add(re, p.rl, LEN.la);
    const lk = add(lhp, p.lt, LEN.th), lf = add(lk, p.ls, LEN.sh);
    const rk = add(rhp, p.rt, LEN.th), rf = add(rk, p.rs, LEN.sh);
    return { hip, neck, head, lsh, rsh, lhp, rhp, le, lh, re, rh, lk, lf, rk, rf, td, pl };
  }
  // street outfit: flat-brim cap, white tee, quilted down vest, baggy cargos, sneakers
  const FIT = { skin: '#C68B63', tee: '#F2EEE6', teeS: '#CFC9BD', vest: '#C8FF2E', vestS: '#86AD12', pants: '#3E4256', pantsS: '#2A2D3B', shoe: '#F7F5F0', sole: '#FF2E88', cap: '#FF2E88' };
  function drawDancer(ctx, j, ox, oy, s, col, o = {}) {
    const P = (q) => [ox + q[0] * s, oy + q[1] * s];
    const F = (k) => (o.flat ? col : k === 'cap' && o.cap ? o.cap : FIT[k]);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (o.glow) { ctx.shadowColor = o.glow; ctx.shadowBlur = 30; }
    const seg = (a, b, w, c) => { const A = P(a), Bq = P(b); ctx.strokeStyle = c; ctx.lineWidth = w * s; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Bq[0], Bq[1]); ctx.stroke(); };
    const mid = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
    const poly = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); pts.map(P).forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill(); };
    const leg = (hp, k, f, side) => {
      seg(hp, k, 0.34, F('pants')); seg(k, f, 0.3, F('pants'));
      if (!o.flat) { ctx.globalAlpha *= 0.9; seg(mid(hp, k, 0.55), mid(hp, k, 0.8), 0.12, F('pantsS')); ctx.globalAlpha /= 0.9; }
      // sneaker: perpendicular to shin, toes pointing outward
      const d = [f[0] - k[0], f[1] - k[1]], L = Math.hypot(d[0], d[1]) || 1, n = [d[0] / L, d[1] / L];
      const toe = side < 0 ? [-n[1], n[0]] : [n[1], -n[0]];
      const heel = [f[0] - toe[0] * 0.06 + n[0] * 0.04, f[1] - toe[1] * 0.06 + n[1] * 0.04];
      const tip = [heel[0] + toe[0] * 0.3, heel[1] + toe[1] * 0.3];
      seg(heel, tip, 0.2, F('shoe'));
      seg([heel[0] + n[0] * 0.07, heel[1] + n[1] * 0.07], [tip[0] + n[0] * 0.07, tip[1] + n[1] * 0.07], 0.06, F('sole'));
    };
    const arm = (sh, e, h) => {
      seg(e, h, 0.13, F('skin'));
      seg(sh, mid(sh, e, 0.5), 0.23, F('tee'));
      seg(sh, mid(sh, e, 0.2), 0.27, F('vest'));
      const H = P(h); disc(ctx, H[0], H[1], 0.09 * s, F('skin'));
    };
    // legs
    leg(j.lhp, j.lk, j.lf, -1); leg(j.rhp, j.rk, j.rf, 1);
    // torso: tee hem + puffy vest
    const { pl, td } = j;
    const at = (k, w) => [j.hip[0] + td[0] * k + pl[0] * w, j.hip[1] + td[1] * k + pl[1] * w];
    poly([at(-0.1, 0.25), at(-0.1, -0.25), at(0.3, -0.27), at(0.3, 0.27)], F('tee'));
    seg(j.neck, at(1.12, 0), 0.13, F('skin'));
    poly([at(0.1, 0.3), at(0.1, -0.3), at(0.55, -0.33), at(0.98, -0.3), at(1.04, -0.12), at(0.86, 0), at(1.04, 0.12), at(0.98, 0.3), at(0.55, 0.33)], F('vest'));
    if (!o.flat) {
      poly([at(1.04, -0.12), at(0.86, 0), at(1.04, 0.12)], F('tee'));
      ctx.lineWidth = 0.035 * s; ctx.strokeStyle = F('vestS');
      for (const k of [0.3, 0.5, 0.7]) { const A = P(at(k, 0.3)), Bq = P(at(k, -0.3)); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(Bq[0], Bq[1]); ctx.stroke(); }
      seg(at(0.12, 0), at(0.86, 0), 0.03, '#1A1B20');
    }
    // arms
    arm(j.lsh, j.le, j.lh); arm(j.rsh, j.re, j.rh);
    // head + flat-brim cap (brim toward facing side)
    const hd = P(j.head), ha = Math.atan2(j.head[1] - j.neck[1], j.head[0] - j.neck[0]), R = 0.2 * s;
    disc(ctx, hd[0], hd[1], R, F('skin'));
    ctx.fillStyle = F('cap'); ctx.beginPath(); ctx.arc(hd[0], hd[1], R * 1.04, ha - Math.PI / 2 - 0.25, ha + Math.PI / 2 + 0.25, false); ctx.closePath(); ctx.fill();
    const face = o.face || 1, bx = Math.cos(ha + Math.PI / 2 * face), by = Math.sin(ha + Math.PI / 2 * face);
    const b0 = [hd[0] + Math.cos(ha) * R * 0.15, hd[1] + Math.sin(ha) * R * 0.15];
    ctx.strokeStyle = F('cap'); ctx.lineWidth = 0.07 * s; ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b0[0] + bx * R * 1.75, b0[1] + by * R * 1.75); ctx.stroke();
    ctx.restore();
  }
  const STAND = { x: 0, y: 0, rot: 0, t: Math.PI, h: 0, lu: -0.25, ll: -0.1, ru: 0.25, rl: 0.1, lt: -0.08, ls: -0.04, rt: 0.08, rs: 0.04 };
  // toprock two-step: cross-step in front with arms crossed (X) → step back out, arms open
  const XR = { x: 0.05, y: 0.06, rot: 0, t: Math.PI + 0.12, h: -0.15, lu: -0.55, ll: 2.0, ru: 0.55, rl: -2.0, lt: 0.12, ls: 0.02, rt: -0.42, rs: -0.12 };
  const XL = mirror(XR);
  const OPR = { x: -0.05, y: 0, rot: 0, t: Math.PI - 0.06, h: 0.1, lu: -1.6, ll: -2.25, ru: 1.6, rl: 2.25, lt: -0.25, ls: -0.08, rt: 0.42, rs: 0.18 };
  const OPL = mirror(OPR);
  const FLOOR = 840, SC = 175;

  function stage(ctx, u, word, idx, sub) {
    fill(ctx, C.ink);
    // spotlight
    const g = ctx.createRadialGradient(CX, FLOOR - 200, 40, CX, FLOOR - 200, 900);
    g.addColorStop(0, 'rgba(200,255,46,0.14)'); g.addColorStop(1, 'rgba(200,255,46,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // giant marquee word
    ctx.save(); ctx.font = font(900, 360); ctx.letterSpacing = '-8px';
    ctx.strokeStyle = rgba(C.paper, 0.12); ctx.lineWidth = 2;
    const w = measure(ctx, word + '  ')[word.length + 2];
    const off = -((u * 260) % w);
    for (let k = -1; k < 3; k++) ctx.strokeText(word + '  ', off + k * w, CY + 120);
    ctx.restore();
    // floor
    ctx.strokeStyle = rgba(C.paper, 0.35); ctx.lineWidth = 2; line(ctx, 0, FLOOR, W, FLOOR);
    ctx.save(); ctx.strokeStyle = rgba(C.paper, 0.08);
    for (let i = -12; i <= 12; i++) line(ctx, CX + i * 60, FLOOR, CX + i * 260, H + 40);
    ctx.restore();
    // labels
    ctx.save();
    ctx.font = font(500, 16, FM); ctx.letterSpacing = '2px'; ctx.fillStyle = rgba(C.paper, 0.6);
    ctx.fillText(typed(`${idx} — BREAKING / ${sub}`, prog(u, 0.02, 0.3)), 120, 168);
    ctx.restore();
  }
  function bigWord(ctx, u, word, t0, x = 120, y = 300, col = C.lime, size = 120) {
    const v = u - t0; if (v < 0) return;
    ctx.save(); cond(ctx, x, y);
    ctx.font = ifont(900, size); ctx.letterSpacing = '-3px'; ctx.fillStyle = col;
    revealText(ctx, word, 0, 0, size, v, { stagger: 0.022, dur: 0.4 });
    ctx.restore();
  }
  function dancerWithTrails(ctx, poseFn, u, anchorFn, o = {}) {
    for (let k = 5; k >= 1; k--) {
      const tu = u - k * 0.045;
      const p = poseFn(tu), j = fk(p), a = anchorFn(tu, p, j);
      ctx.save(); ctx.globalAlpha = 0.11 * (6 - k) / 5 * 2;
      drawDancer(ctx, j, a[0], a[1], SC, k % 2 ? C.lime : C.pink, { flat: true, face: o.face });
      ctx.restore();
    }
    const p = poseFn(u), j = fk(p), a = anchorFn(u, p, j);
    // shadow
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(a[0], FLOOR + 6, 150, 14, 0, 0, TAU); ctx.fill(); ctx.restore();
    drawDancer(ctx, j, a[0], a[1], SC, C.paper, { cap: o.cap, face: o.face });
    return { p, j, a };
  }
  const standAnchor = (u, p, j) => {
    // place lowest foot on the floor
    const low = Math.max(j.lf[1], j.rf[1]);
    return [CX + (p.x || 0) * SC, FLOOR - low * SC - (p.y || 0) * -SC];
  };

  // S5 — TOPROCK
  const TOP_KEYS = (() => {
    const k = [[0, STAND]];
    const seq = [XR, OPR, XL, OPL, XR, OPR, XL, OPL];
    seq.forEach((p, i) => k.push([0.1 + i * B / 2, p, E.outCubic]));
    return k;
  })();
  function s5(ctx, u) {
    stage(ctx, u, 'TOPROCK', '05', 'TOPROCK');
    bigWord(ctx, u, 'TOPROCK', 0.05);
    const bounce = (tu) => 0.06 * Math.abs(Math.sin(Math.PI * tu / (B / 2)));
    dancerWithTrails(ctx, (tu) => { const p = poseAt(TOP_KEYS, tu); return { ...p, y: (p.y || 0) - bounce(tu) }; }, u,
      (tu, p, j) => { const low = Math.max(j.lf[1], j.rf[1]); return [CX + 160 + (p.x || 0) * SC, FLOOR - low * SC - bounce(tu) * SC]; });
    // beat counter
    ctx.save(); ctx.font = font(900, 40, FM); ctx.fillStyle = C.lime; ctx.textAlign = 'right';
    ctx.fillText(`${Math.floor(u / B) % 4 + 1}&`, W - 120, 300);
    ctx.restore();
  }

  // S6 — FOOTWORK (procedural 6-step)
  // 6-step: support hand on floor, legs circle the hand in six positions
  const SIX = (() => {
    const base = { x: 0, y: 0, rot: 0, h: 0.35 };
    const s1 = { ...base, x: 0.15, t: Math.PI - 1.15, ru: 0.15, rl: 0.05, lu: -1.9, ll: -2.4, lt: -0.8, ls: -0.95, rt: 1.3, rs: -0.25 };            // L leg out wide, R tucked
    const s2 = { ...base, x: 0.05, t: Math.PI - 1.2, ru: 0.1, rl: 0.05, lu: -1.6, ll: -2.2, lt: 1.05, ls: 1.45, rt: 0.6, rs: -1.15 };              // L crosses in front of R
    const s3 = { ...base, x: -0.05, t: Math.PI - 1.0, ru: 0.1, rl: 0.0, lu: -1.9, ll: -2.4, lt: 1.4, ls: 0.45, rt: -1.5, rs: -0.5 };              // low frog squat on the hand (switch)
    return [s1, s2, s3, mirror(s1), mirror(s2), mirror(s3)];
  })();
  function footPose(tu) {
    const st = Math.max(0, tu) / (B / 2), i = Math.floor(st), f = st - i;
    return mixPose(SIX[i % 6], SIX[(i + 1) % 6], E.inOutCubic(clamp((f - 0.15) / 0.7)));
  }
  const lowest = (j) => Math.max(j.lf[1], j.rf[1], j.lh[1], j.rh[1]);
  function s6(ctx, u) {
    stage(ctx, u, 'FOOTWORK', '06', 'FOOTWORK');
    bigWord(ctx, u, 'FOOTWORK', 0.05);
    const anchor = (tu, p, j) => [CX + 140 + (p.x || 0) * SC, FLOOR - lowest(j) * SC];
    // foot trails on floor
    ctx.save(); ctx.lineCap = 'round';
    for (const [key, col] of [['lf', C.lime], ['rf', C.pink]]) {
      ctx.beginPath();
      for (let k = 0; k <= 30; k++) {
        const tu = u - 0.5 + (k / 30) * 0.5; const p = footPose(tu), j = fk(p), a = anchor(tu, p, j);
        const x = a[0] + j[key][0] * SC, y = Math.min(FLOOR, a[1] + j[key][1] * SC);
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 5; ctx.stroke();
    }
    ctx.restore();
    dancerWithTrails(ctx, footPose, u, anchor);
    // step counter
    const step = Math.floor(Math.max(0, u) / (B / 2)) % 6 + 1;
    ctx.save(); ctx.font = font(900, 40, FM); ctx.fillStyle = C.lime; ctx.textAlign = 'right';
    ctx.fillText(`STEP ${step}/6`, W - 120, 300); ctx.restore();
  }

  // S7 — ONE HAND RABBIT → ACROBAT (backflip)
  const RAB = { x: 0, y: 0, rot: Math.PI, t: Math.PI, h: 0, lu: -1.5, ll: -1.9, ru: Math.PI, rl: Math.PI, lt: 0.5, ls: 1.6, rt: -0.4, rs: -1.3 };
  const RAB2 = { ...RAB, lt: 0.2, ls: -0.6, rt: -0.7, rs: 0.9, lu: -1.2, ll: -2.4 };
  const TUCK = { x: 0, y: 0, rot: 0, t: Math.PI, h: 0.3, lu: 1.6, ll: 2.6, ru: -1.6, rl: -2.6, lt: 2.3, ls: 0.4, rt: 2.4, rs: 0.5 };
  const CROUCH = { ...STAND, t: Math.PI - 0.35, lu: 0.9, ll: 0.5, ru: 1.1, rl: 0.6, lt: 1.2, ls: -0.3, rt: 1.0, rs: -0.4 };
  const VICTORY = { ...STAND, lu: -2.6, ll: -2.9, ru: 2.6, rl: 2.9 };
  function rabbitPose(tu) {
    if (tu < 2.25 * B) {
      const ph = tu / (B / 2);
      const k = 0.5 - 0.5 * Math.cos(Math.PI * (ph % 1));
      return mixPose(Math.floor(ph) % 2 ? RAB2 : RAB, Math.floor(ph) % 2 ? RAB : RAB2, k);
    }
    return poseAt([
      [2.25 * B, RAB], [2.62 * B, { ...STAND, rot: TAU }], [2.8 * B, { ...CROUCH, rot: TAU }, E.outCubic],
      [3.0 * B, { ...TUCK, rot: TAU - 1.2 }], [3.35 * B, { ...TUCK, rot: TAU - 5.2 }, E.linear],
      [3.55 * B, { ...CROUCH, rot: 0 }, E.outCubic], [4 * B, { ...VICTORY, rot: 0 }, E.outBack],
    ], tu);
  }
  function rabbitAnchor(tu, p, j) {
    if (tu < 2.25 * B) {
      const hop = 0.28 * Math.abs(Math.sin(Math.PI * tu / (B / 2)));
      return [CX + 120 + Math.sin(tu * 3) * 30, FLOOR - j.rh[1] * SC - hop * SC];
    }
    const low = Math.max(j.lf[1], j.rf[1], j.lh[1], j.rh[1], j.head[1] + 0.2);
    const air = 2.4 * Math.sin(Math.PI * prog(tu, 2.85 * B, 3.5 * B));
    return [CX + 120 - 260 * E.inOutCubic(prog(tu, 2.6 * B, 3.5 * B)), FLOOR - low * SC - air * SC * 0.55];
  }
  function s7(ctx, u) {
    const acro = u > 2.25 * B;
    stage(ctx, u, acro ? 'ACROBAT' : 'ONE HAND RABBIT', '07', acro ? 'ACROBATICS' : 'ONE HAND RABBIT');
    if (!acro) bigWord(ctx, u, 'ONE HAND RABBIT', 0.05, 120, 300, C.lime, 104);
    else bigWord(ctx, u, 'ACROBAT', 2.3 * B, 120, 300, C.pink, 120);
    dancerWithTrails(ctx, rabbitPose, u, rabbitAnchor, { cap: acro ? C.pink : C.lime });
    // flip arc guide
    const ap = prog(u, 2.85 * B, 3.5 * B);
    if (ap > 0 && ap < 1) {
      ctx.save(); ctx.setLineDash([4, 10]); ctx.strokeStyle = rgba(C.pink, 0.6); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(CX - 20, FLOOR - 120, 260, Math.PI * 1.1, Math.PI * 1.1 + Math.PI * 0.8 * ap); ctx.stroke(); ctx.restore();
    }
    const land = u - 3.55 * B;
    if (land >= 0) ring(ctx, CX - 140, FLOOR, E.outExpo(clamp(land / 0.5)) * 500, rgba(C.lime, 1 - clamp(land / 0.5)), 6);
  }

  // ═════════════════════════════════════════════ S8 — FPS (flick shots)
  const TARGETS = [[-520, -60, 0.35], [610, -140, 0.6], [-260, 120, 0.85], [380, -20, 1.1], [-40, -180, 1.35], [700, 90, 1.6]];
  function viewAt(u) {
    let vx = 0, vy = 0;
    for (const [tx, ty, ts] of TARGETS) {
      const k = E.outExpo(prog(u, ts - 0.2, ts - 0.02));
      vx = lerp(vx, tx, k); vy = lerp(vy, ty, k);
    }
    return [vx, vy];
  }
  function s8(ctx, u) {
    fill(ctx, '#07080C');
    const [vx, vy] = viewAt(u);
    const rec = TARGETS.reduce((a, t) => { const d = u - t[2]; return a + (d >= 0 && d < 0.4 ? Math.exp(-d * 18) : 0); }, 0);
    const VPx = CX - vx * 0.6, VPy = CY - 60 - vy * 0.6 - rec * 16;
    // corridor
    ctx.save();
    ctx.strokeStyle = rgba(C.lime, 0.16); ctx.lineWidth = 1.5;
    for (let i = -10; i <= 10; i++) { line(ctx, VPx + i * 18, VPy, VPx + i * 260, H + 300); line(ctx, VPx + i * 18, VPy, VPx + i * 260, -900); }
    for (let k = 1; k < 14; k++) {
      const z = ((k + u * 2.2) % 14) / 14, s = Math.pow(z, 2.2) * 1.8;
      ctx.strokeStyle = rgba(C.lime, 0.05 + 0.2 * z);
      ctx.strokeRect(VPx - 1300 * s, VPy - 900 * s, 2600 * s, 1500 * s);
    }
    ctx.restore();
    // targets
    for (let i = 0; i < TARGETS.length; i++) {
      const [tx, ty, ts] = TARGETS[i];
      const pop = E.outBack(prog(u, ts - 0.4, ts - 0.25));
      const d = u - ts;
      if (pop <= 0 || d > 0.5) continue;
      const x = CX + tx - vx, y = CY + ty - vy - rec * 16;
      ctx.save(); ctx.translate(x, y);
      if (d < 0) {
        ctx.scale(pop, pop);
        ctx.strokeStyle = C.pink; ctx.lineWidth = 3; ctx.shadowColor = C.pink; ctx.shadowBlur = 20;
        ctx.fillStyle = '#1A0B14';
        ctx.beginPath(); ctx.roundRect(-30, 10, 60, 120, 26); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -12, 22, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.font = font(500, 12, FM); ctx.fillStyle = C.pink; ctx.shadowBlur = 0; ctx.textAlign = 'center';
        ctx.fillText(`TGT_${pad(i + 1, 2)} · ${14 + i * 3}M`, 0, -50);
      } else {
        for (let k = 0; k < 18; k++) {
          const an = hash(k + i * 9) * TAU, sp = 200 + hash(k * 3 + i) * 500;
          ctx.fillStyle = k % 2 ? C.pink : C.lime;
          const sz = 6 * (1 - d / 0.5);
          ctx.fillRect(Math.cos(an) * sp * d - sz / 2, -12 + Math.sin(an) * sp * d + 400 * d * d, sz, sz);
        }
        ring(ctx, 0, -12, 22 + d * 260, rgba(C.lime, 1 - d / 0.5), 3);
      }
      ctx.restore();
    }
    // gun (original design) + muzzle flash
    const gx = 1480 + rec * 40, gy = 1080 + rec * 50;
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(-0.55 - rec * 0.06);
    ctx.fillStyle = '#1C1C24'; ctx.fillRect(-60, -520, 120, 520);
    ctx.fillStyle = '#2C2C38'; ctx.fillRect(-60, -520, 40, 520);
    ctx.fillStyle = C.lime; ctx.fillRect(-62, -380, 124, 10); ctx.fillRect(-62, -300, 124, 4);
    ctx.fillStyle = C.pink; ctx.fillRect(30, -200, 12, 90);
    if (rec > 0.5) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, -560, 0, 0, -560, 180);
      g.addColorStop(0, 'rgba(255,255,230,0.95)'); g.addColorStop(0.4, 'rgba(200,255,46,0.5)'); g.addColorStop(1, 'rgba(200,255,46,0)');
      ctx.fillStyle = g; ctx.fillRect(-180, -740, 360, 360);
    }
    ctx.restore();
    // crosshair
    ctx.save(); ctx.strokeStyle = C.paper; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    const gap = 10 + rec * 14;
    for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; line(ctx, CX + Math.cos(a) * gap, CY + Math.sin(a) * gap, CX + Math.cos(a) * (gap + 14), CY + Math.sin(a) * (gap + 14)); }
    disc(ctx, CX, CY, 2.5, C.lime);
    for (const [, , ts] of TARGETS) {
      const d = u - ts; if (d < 0 || d > 0.15) continue;
      ctx.strokeStyle = rgba(C.pink, 1 - d / 0.15); ctx.lineWidth = 4;
      for (let q = 0; q < 4; q++) { const a = Math.PI / 4 + q * Math.PI / 2; line(ctx, CX + Math.cos(a) * 16, CY + Math.sin(a) * 16, CX + Math.cos(a) * 34, CY + Math.sin(a) * 34); }
    }
    ctx.restore();
    // HEADSHOT pop + feed + stats
    const last = TARGETS.filter((t) => u >= t[2]);
    if (last.length) {
      const d = u - last[last.length - 1][2];
      if (d < 0.4) {
        ctx.save(); cond(ctx, CX, CY + 130); const s = 1 + 0.4 * Math.exp(-d * 16); ctx.scale(s, s);
        ctx.globalAlpha = 1 - prog(d, 0.25, 0.4); ctx.font = ifont(900, 40); ctx.textAlign = 'center'; ctx.fillStyle = C.lime;
        ctx.fillText('HEADSHOT', 0, 0); ctx.restore();
      }
    }
    ctx.save(); ctx.textBaseline = 'middle';
    last.slice(-4).reverse().forEach((t, i) => {
      const a = E.outExpo(prog(u, t[2], t[2] + 0.25));
      const x1 = W - 100 + (1 - a) * 300, y = 120 + i * 44;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x1 - 380, y - 17, 380, 34);
      ctx.fillStyle = C.lime; ctx.fillRect(x1 - 380, y - 17, 4, 34);
      ctx.font = ifont(800, 20); ctx.fillStyle = C.paper; ctx.textAlign = 'left'; ctx.fillText('LOVEITWORX', x1 - 364, y + 1);
      ctx.fillStyle = C.lime; diamond(ctx, x1 - 170, y, 8); ctx.fill();
      ctx.fillStyle = C.pink; ctx.textAlign = 'right'; ctx.fillText(`TGT_${pad(TARGETS.indexOf(t) + 1, 2)}`, x1 - 14, y + 1);
    });
    ctx.restore();
    ctx.save();
    ctx.font = font(500, 16, FM); ctx.letterSpacing = '2px'; ctx.fillStyle = rgba(C.paper, 0.6);
    ctx.fillText(typed('08 — FPS / AIM', prog(u, 0.02, 0.3)), 120, 168);
    cond(ctx, 120, 252); ctx.font = ifont(900, 86); ctx.fillStyle = C.paper;
    revealText(ctx, 'FRAG OUT', 0, 0, 86, u - 0.05, { stagger: 0.02, dur: 0.45 });
    ctx.restore();
    ctx.save(); ctx.font = ifont(900, 54); ctx.fillStyle = C.paper; cond(ctx, 120, 980);
    ctx.fillText(`${pad(last.length, 2)}/06`, 0, 0);
    ctx.font = font(500, 14, FM); ctx.fillStyle = rgba(C.paper, 0.6); ctx.fillText('HEADSHOTS · ACC 100% · 0.18s AVG', 190, -4);
    ctx.restore();
    const fl = Math.exp(-u * 12); if (fl > 0.01) fill(ctx, rgba(C.ink, fl));
  }

  // ═════════════════════════════════════════════ S9 — BUILD. BREAK. FRAG.
  const snapC = mk(), snapX = snapC.getContext('2d');
  const CUTS = [[3.0, s3, 1.2], [3.125, s5, 0.9], [3.25, s2, 1.3], [3.375, s7, 1.6], [3.5, s8, 1.2], [3.625, s6, 0.8], [3.75, s4, 1.4], [3.875, s7, 0.6]];
  function s9(ctx, u) {
    if (u >= 3 * B) {
      let k = 0; for (let i = 0; i < CUTS.length; i++) if (u >= CUTS[i][0] * B) k = i;
      const [b0, fn, us] = CUTS[k], lu = u - b0 * B;
      snapX.save(); snapX.setTransform(1, 0, 0, 1, 0, 0); fn(snapX, us + lu); snapX.restore();
      ctx.drawImage(snapC, 0, 0);
      for (let s = 0; s < 6; s++) {
        const y = Math.floor(hash(k * 31 + s) * H), h = 10 + hash(k * 17 + s * 3) * 80;
        ctx.drawImage(snapC, 0, y, W, h, (hash(k * 7 + s * 11) - 0.5) * 240, y, W, h);
      }
      if (k % 2) { ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(-400, -400, W + 800, H + 800); ctx.restore(); }
      return;
    }
    const words = [['BUILD.', C.paper, C.ink], ['BREAK.', C.lime, C.ink], ['FRAG.', C.ink, C.lime]];
    const i = Math.min(2, Math.floor(u / B));
    const [wd, bg, fg] = words[i], v = u - i * B;
    fill(ctx, bg);
    const k = E.outExpo(clamp(v / 0.25));
    ctx.save(); ctx.translate(CX, CY + 130); ctx.scale(lerp(2.2, 1, k) * CD, lerp(2.2, 1, k)); ctx.rotate((1 - k) * -0.06);
    ctx.font = ifont(900, 420); ctx.letterSpacing = '-14px'; ctx.textAlign = 'center'; ctx.fillStyle = fg;
    ctx.fillText(wd, 0, 0);
    ctx.restore();
    ctx.save(); ctx.font = font(500, 18, FM); ctx.letterSpacing = '6px'; ctx.fillStyle = rgba(fg, 0.7); ctx.textAlign = 'center';
    ctx.fillText(['WEB · IA · DESIGN · CODE · COPY', 'TOPROCK · FOOTWORK · POWER · ACRO', 'AIM · FLICK · HEADSHOT'][i], CX, 900);
    ctx.restore();
  }

  // ═════════════════════════════════════════════ S10 — END
  const endC = mk(), endX = endC.getContext('2d');
  function endContent(ctx, u) {
    fill(ctx, C.ink);
    const sp = prog(u, 0, 0.7);
    if (sp < 1) ring(ctx, CX, CY, 60 + E.outExpo(sp) * 1100, rgba(C.lime, 1 - sp), 26 * (1 - sp));
    ctx.save();
    ctx.font = font(500, 16, FM); ctx.textAlign = 'center'; ctx.letterSpacing = '8px'; ctx.fillStyle = rgba(C.paper, 0.6);
    ctx.fillText(scramble('SHOWREEL 2026', prog(u, 0.1, 0.45), 4, u), CX + 4, 330);
    ctx.font = font(900, 230); ctx.letterSpacing = '-10px';
    const str = 'LOVEITWORX', xs = measure(ctx, str), x0 = CX - xs[str.length] / 2;
    ctx.textAlign = 'left';
    ctx.beginPath(); ctx.rect(0, 330, W, 280); ctx.clip();
    for (let i = 0; i < str.length; i++) {
      const p = E.outExpo(prog(u, 0.02 + i * 0.03, 0.6 + i * 0.03));
      ctx.fillStyle = i >= 4 && i < 6 ? C.lime : C.paper;
      ctx.fillText(str[i], x0 + xs[i], 560 + (1 - p) * 260);
    }
    ctx.restore();
    const b = E.outExpo(prog(u, 0.25, 0.7));
    ctx.fillStyle = C.lime; ctx.fillRect(CX - 620, 600, 1240 * b, 12);
    ctx.save(); ctx.textAlign = 'center';
    const tp = E.outExpo(prog(u, 0.35, 1.0));
    ctx.font = font(600, 26, FT); ctx.letterSpacing = `${lerp(30, 10, tp)}px`; ctx.fillStyle = rgba(C.paper, tp);
    ctx.fillText('WEB DESIGN & ENGINEERING · B-BOY · FPS', CX, 690);
    ctx.font = font(400, 26, FJ); ctx.letterSpacing = '6px'; ctx.fillStyle = rgba(C.paper, 0.65 * prog(u, 0.6, 1.0));
    ctx.fillText('つくる。踊る。撃ち抜く。', CX, 750);
    ctx.restore();
    ctx.save();
    const rp = E.outExpo(prog(u, 0.6, 1.1));
    ctx.fillStyle = rgba(C.paper, 0.3); ctx.fillRect(CX - 840 * rp, 948, 1680 * rp, 1);
    ctx.font = font(400, 14, FM); ctx.fillStyle = rgba(C.paper, 0.6 * rp); ctx.letterSpacing = '2px';
    ctx.fillText('IA · DESIGN · ENGINEERING · WRITING', 120, 984);
    ctx.textAlign = 'right'; ctx.fillText('20 SEC · 1200 FRAMES · 120 BPM', W - 120, 984);
    ctx.restore();
  }
  function s10(ctx, u) {
    const c0 = 3.1 * B;
    if (u < c0) endContent(ctx, u);
    else {
      endX.save(); endX.setTransform(1, 0, 0, 1, 0, 0); endContent(endX, u); endX.restore();
      fill(ctx, '#000');
      const p1 = prog(u, c0, c0 + 0.11), p2 = prog(u, c0 + 0.11, c0 + 0.22), p3 = prog(u, c0 + 0.22, c0 + 0.38);
      const sy = lerp(1, 0.006, E.inCubic(p1)), sx = lerp(1, 0.003, E.inCubic(p2));
      if (p2 < 1) {
        ctx.save(); ctx.translate(CX, CY); ctx.scale(sx, sy); ctx.translate(-CX, -CY); ctx.drawImage(endC, 0, 0); ctx.restore();
        ctx.fillStyle = rgba('#FFFFFF', E.inCubic(p1)); ctx.fillRect(CX - (W / 2) * sx, CY - Math.max(2, (H / 2) * sy), W * sx, Math.max(4, H * sy));
      }
      if (p2 > 0.8 && p3 < 1) { const a = 1 - E.inCubic(p3); disc(ctx, CX, CY, 30 * a, rgba(C.lime, 0.2 * a)); disc(ctx, CX, CY, 9 * a + 2, rgba(C.lime, a)); }
    }
    const fl = Math.exp(-u * 16); if (fl > 0.01) fill(ctx, rgba('#FFFFFF', fl * 0.85));
  }

  const SCENES = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10];
  const NAMES = ['LOVEITWORX', 'IA', 'DESIGN', 'ENGINEERING / WRITING', 'TOPROCK', 'FOOTWORK', 'ONE HAND RABBIT / ACRO', 'FPS', 'BUILD BREAK FRAG', 'END'];

  // ───────────────────────────────────────────── camera / post
  const IMPACTS = [[2 * B, 0.8], [BAR + 0.0, 0.2], [3 * BAR, 0.2], [4 * BAR, 0.3], [6 * BAR + 3.55 * B, 0.6],
    ...TARGETS.map((t) => [7 * BAR + t[2], 0.35]), [8 * BAR, 0.9], [8 * BAR + B, 0.9], [8 * BAR + 2 * B, 1.1],
    ...CUTS.map((c) => [8 * BAR + c[0] * B, 0.35]), [9 * BAR, 1.2], [9 * BAR + 3.1 * B, 0.3]];
  function shake(t) {
    let x = 0, y = 0, r = 0, z = 1;
    for (const [ti, s] of IMPACTS) {
      const tau = t - ti; if (tau < 0 || tau > 1.2) continue;
      const a = s * Math.exp(-tau * 9);
      x += a * 22 * noise1(tau * 36 + ti * 10); y += a * 22 * noise1(tau * 36 + ti * 10 + 57);
      r += a * 0.01 * noise1(tau * 28 + ti * 3 + 11); z += a * 0.025;
    }
    return { x, y, r, z };
  }
  function chromaAmt(t) { let a = 0; for (const [ti, s] of IMPACTS) { const tau = t - ti; if (tau >= 0 && tau < 1) a += s * 16 * Math.exp(-tau * 11); } return Math.min(a, 28); }
  const kickEnv = (t) => (t >= BAR && t < 8 * BAR ? Math.exp(-(t % B) * 10) : 0);

  let main, mctx, sc, sctx, tmp, tctx, chan, cctx, tiny, tyx, vignette;
  function renderScene(ctx, t) {
    const i = Math.min(BARS - 1, Math.floor(t / BAR)), u = t - i * BAR;
    const sh = shake(t), pulse = 1 + 0.006 * kickEnv(t);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.translate(CX + sh.x, CY + sh.y); ctx.rotate(sh.r); ctx.scale(pulse * sh.z, pulse * sh.z); ctx.translate(-CX, -CY);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.letterSpacing = '0px';
    SCENES[i](ctx, u);
    ctx.restore();
  }
  function chroma(amt) {
    if (amt < 0.6) return;
    tctx.globalCompositeOperation = 'copy'; tctx.drawImage(main, 0, 0); tctx.globalCompositeOperation = 'source-over';
    mctx.fillStyle = '#000'; mctx.fillRect(0, 0, W, H);
    for (const [col, dx, dy] of [['#FF0000', amt, 0], ['#00FF00', 0, 0], ['#0000FF', -amt, amt * 0.3]]) {
      cctx.globalCompositeOperation = 'copy'; cctx.drawImage(tmp, 0, 0);
      cctx.globalCompositeOperation = 'multiply'; cctx.fillStyle = col; cctx.fillRect(0, 0, W, H);
      mctx.globalCompositeOperation = 'lighter';
      mctx.drawImage(chan, -Math.abs(amt) + dx, -Math.abs(amt) + dy, W + 2 * Math.abs(amt), H + 2 * Math.abs(amt));
    }
    mctx.globalCompositeOperation = 'source-over';
  }
  function hud(t) {
    const si = Math.min(BARS - 1, Math.floor(t / BAR)), su = t - si * BAR;
    const a = si === BARS - 1 ? 1 - prog(su, 0, 0.1) : 1;
    if (a <= 0) return;
    tyx.drawImage(main, 0, 0, 48, 27);
    const d = tyx.getImageData(0, 0, 48, 27).data;
    const lumAt = (x, y) => { const i = (Math.min(26, Math.max(0, Math.floor((y / H) * 27))) * 48 + Math.min(47, Math.max(0, Math.floor((x / W) * 48)))) * 4; return (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; };
    const colAt = (x, y) => (lumAt(x, y) > 0.5 ? C.ink : C.paper);
    const boot = (d0) => prog(t, d0, d0 + 0.35);
    const ctx = mctx;
    ctx.save(); ctx.globalAlpha = a;
    const m = 40, l = 26; ctx.lineWidth = 2;
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) {
      const bp = E.outExpo(boot(0.02)); ctx.strokeStyle = colAt(x + sx * 10, y + sy * 10);
      ctx.beginPath(); ctx.moveTo(x, y + sy * l * bp); ctx.lineTo(x, y); ctx.lineTo(x + sx * l * bp, y); ctx.stroke();
    }
    ctx.font = font(600, 15, FT); ctx.letterSpacing = '3px'; ctx.textAlign = 'left'; ctx.fillStyle = colAt(150, 82);
    ctx.fillText(scramble('LOVEITWORX — SHOWREEL', boot(0.05), 1, t), 72, 84);
    ctx.font = font(400, 12, FM); ctx.letterSpacing = '1px'; ctx.globalAlpha = a * 0.6;
    ctx.fillText(scramble('WEB · BREAKING · FPS · 2026', boot(0.12), 2, t), 72, 106);
    ctx.globalAlpha = a;
    const f = Math.min(1199, Math.floor(t * FPS + 1e-4));
    ctx.textAlign = 'right'; ctx.font = font(400, 16, FM); ctx.fillStyle = colAt(W - 140, 82);
    ctx.fillText(scramble(`TC 00:00:${pad(Math.floor(f / FPS), 2)}:${pad(f % FPS, 2)}`, boot(0.08), 3, t), W - 72, 84);
    ctx.font = font(400, 12, FM); ctx.globalAlpha = a * 0.6; ctx.fillText(`FRAME ${pad(f + 1, 4)}/1200`, W - 92, 106);
    ctx.globalAlpha = a * boot(0.15); disc(ctx, W - 78, 102, 4.5, (t % B) < B / 2 ? C.lime : rgba(C.lime, 0.25));
    ctx.globalAlpha = a;
    ctx.textAlign = 'left'; ctx.fillStyle = colAt(160, H - 66);
    ctx.font = font(400, 13, FM); ctx.fillText(`${pad(si + 1, 2)}/10`, 72, H - 62);
    ctx.font = font(600, 15, FT); ctx.letterSpacing = '3px'; ctx.fillText(scramble(NAMES[si], prog(su, 0.02, 0.4), si * 5, t), 126, H - 62);
    ctx.textAlign = 'right'; ctx.fillStyle = colAt(W - 200, H - 66);
    ctx.font = font(400, 12, FM); ctx.letterSpacing = '1px'; ctx.globalAlpha = a * 0.7;
    ctx.fillText('1920×1080 · 60 FPS · 120 BPM', W - 72, H - 62);
    ctx.globalAlpha = a;
    const y = H - 40, x0 = 72, x1 = W - 72, pp = t / DUR, bpp = E.outExpo(boot(0.1));
    for (let c = 0; c < 48; c++) {
      const cx0 = Math.max(x0, (c / 48) * W), cx1 = Math.min(x1 * bpp + x0 * (1 - bpp), ((c + 1) / 48) * W);
      if (cx1 <= cx0) continue;
      ctx.fillStyle = colAt((cx0 + cx1) / 2, y); ctx.globalAlpha = a * 0.25; ctx.fillRect(cx0, y, cx1 - cx0, 1);
      const fx1 = Math.min(cx1, lerp(x0, x1, pp)); if (fx1 > cx0) { ctx.globalAlpha = a; ctx.fillRect(cx0, y - 1, fx1 - cx0, 3); }
      for (let k = 0; k <= 40; k++) { const tx = lerp(x0, x1, k / 40); if (tx < cx0 || tx >= cx1) continue; ctx.globalAlpha = a * (k % 4 === 0 ? 0.8 : 0.35); ctx.fillRect(tx, y - (k % 4 === 0 ? 7 : 3), 1, k % 4 === 0 ? 7 : 3); }
    }
    ctx.restore();
  }
  function drawFrame(t, samples = 1) {
    t = clamp(t, 0, DUR - 1e-6);
    if (samples <= 1) { renderScene(sctx, t); mctx.globalCompositeOperation = 'copy'; mctx.globalAlpha = 1; mctx.drawImage(sc, 0, 0); mctx.globalCompositeOperation = 'source-over'; }
    else {
      for (let k = 0; k < samples; k++) {
        const tt = clamp(t + ((k + 0.5) / samples - 0.5) * (SHUTTER / FPS), 0, DUR - 1e-6);
        renderScene(sctx, tt);
        mctx.globalCompositeOperation = k === 0 ? 'copy' : 'source-over'; mctx.globalAlpha = 1 / (k + 1); mctx.drawImage(sc, 0, 0);
      }
      mctx.globalAlpha = 1; mctx.globalCompositeOperation = 'source-over';
    }
    chroma(chromaAmt(t));
    mctx.fillStyle = vignette; mctx.fillRect(0, 0, W, H);
    hud(t);
  }
  async function init(canvas) {
    main = canvas; main.width = W; main.height = H; mctx = main.getContext('2d');
    sc = mk(); sctx = sc.getContext('2d'); tmp = mk(); tctx = tmp.getContext('2d'); chan = mk(); cctx = chan.getContext('2d');
    tiny = mk(48, 27); tyx = tiny.getContext('2d', { willReadFrequently: true });
    vignette = mctx.createRadialGradient(CX, CY, 420, CX, CY, 1180);
    vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,0.32)');
    const specs = [font(900, 100), ifont(900, 100), ifont(800, 100), font(700, 100, FT), font(600, 100, FT), font(500, 100, FT), font(400, 100, FM), font(400, 100, FJ), font(400, 100)];
    if (document.fonts) await Promise.all(specs.map((s) => document.fonts.load(s, 'AaあLOVEITWORX')));
  }
  global.REEL = { init, drawFrame, W, H, FPS, DUR, BPM, B, BAR, frames: Math.round(DUR * FPS), audio: 'dist/loveitworx-soundtrack.wav' };
})(window);
