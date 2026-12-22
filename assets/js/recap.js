/* ================================================================
   NEEL Lab · year-in-review player                       recap.js
   ----------------------------------------------------------------
   One cloud of particles ("atoms") rebuilds itself into every scene.
   Canvas 2D, no dependencies. NEEL_RECAP.open({ data, lang, photo, toast, onClose })
   data = one year of data/yearend.js (sync/yearend.py); a scene without data is left out.
   ================================================================ */
(function () {
  "use strict";
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const PALETTE = ["#64d2ff", "#0a84ff", "#5e5ce6", "#bf5af2", "#ff2d55", "#ff9f0a", "#30d158", "#ffffff", "#7f8bb0"];
  const CY = 0, BL = 1, IN = 2, PU = 3, PK = 4, OR = 5, GR = 6, WH = 7, DIM = 8;
  const reduced = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  let SPR = null;
  function sprites() {
    if (SPR) return SPR;
    SPR = PALETTE.map((hex) => {
      const c = document.createElement("canvas"); c.width = c.height = 48; const g = c.getContext("2d");
      const r = parseInt(hex.slice(1, 3), 16), gg = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
      const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(.16, `rgba(${r},${gg},${b},.95)`); gr.addColorStop(.4, `rgba(${r},${gg},${b},.28)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 48, 48); return c;
    });
    return SPR;
  }

  /* ---------- shapes: points in a box of half-width 1 ---------- */
  const textCache = {};
  function textPts(str) {
    if (textCache[str]) return textCache[str];
    const c = document.createElement("canvas"); c.width = 640; c.height = 300; const g = c.getContext("2d", { willReadFrequently: true });
    let fs = 300; const font = () => { g.font = `800 ${fs}px -apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif`; };
    font(); while (g.measureText(str).width > 610 && fs > 40) { fs -= 6; font(); }
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(str, 320, 158);
    const d = g.getImageData(0, 0, 640, 300).data, pts = [];
    for (let y = 0; y < 300; y += 3) for (let x = 0; x < 640; x += 3) if (d[(y * 640 + x) * 4 + 3] > 130) pts.push([(x - 320) / 320, (y - 150) / 320]);
    return (textCache[str] = pts);
  }
  const RAMP = [CY, BL, IN, PU, PK];
  function text(str, n, k) {
    const src = textPts(str), out = [];
    for (let i = 0; i < n; i++) { const p = src[(Math.random() * src.length) | 0]; const u = clamp((p[0] + 1) / 2 + (Math.random() - .5) * .16, 0, .999); out.push({ x: (p[0] + (Math.random() - .5) * .008) * (k || 1), y: (p[1] + (Math.random() - .5) * .008) * (k || 1), z: (Math.random() - .5) * .1, c: RAMP[(u * 5) | 0], s: 1, a: .95 }); }
    return { pts: out, sway: .22 };
  }
  const sph = (i, n) => { const y = 1 - (2 * (i + .5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  function gauges(rows, total, n) {
    const out = [], R = [.92, .7, .48], sum = R.reduce((a, b) => a + b, 0);
    rows.forEach((v, k) => { const m = Math.floor((n * R[k]) / sum); for (let i = 0; i < m; i++) { const u = (i + Math.random()) / m, on = u < v / total, a = -Math.PI / 2 + u * TAU, r = R[k] + (Math.random() - .5) * (on ? .1 : .05); out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: 0, c: on ? [OR, PU, CY][k] : DIM, s: on ? 1.05 : .7, a: on ? .95 : .3 }); } });
    return { pts: out, sway: .16 };
  }
  function halo(n) {
    const out = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = .75 + Math.pow(Math.random(), 1.6) * .75; out.push({ x: Math.cos(a) * r, y: (Math.random() - .5) * .5 + Math.sin(a * 3) * .1, z: Math.sin(a) * r, c: [PK, OR, PU][i % 3], s: .9, a: .7 }); }
    return { pts: out, spin: .35, tilt: .35 };
  }
  function bubbles(counts, n) {
    const P = [[-.34, -.2, 0], [.44, -.3, -.1], [.62, .4, .1], [.02, .5, .1], [-.62, .52, -.1]], C = [CY, PU, PK, OR, GR], total = counts.reduce((a, b) => a + b, 0), out = [];
    const order = counts.map((c, i) => i).sort((a, b) => counts[b] - counts[a]);
    order.forEach((ci, k) => { const m = Math.floor((n * counts[ci]) / total), r = .235 * Math.cbrt(counts[ci]); for (let i = 0; i < m; i++) { const q = sph(i, m); out.push({ x: P[k][0] + q[0] * r, y: P[k][1] + q[1] * r, z: P[k][2] + q[2] * r, c: C[ci], s: .95, a: .85 }); } });
    return { pts: out, sway: .4 };
  }
  function cycle(n) {
    const out = []; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, on = (a / TAU * 6) % 1 < .62, r = .9 + (Math.random() - .5) * (on ? .13 : .04); out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z: (Math.random() - .5) * .1, c: on ? [GR, CY][i % 2] : DIM, s: on ? 1.05 : .7, a: on ? .95 : .45 }); }
    return { pts: out, roll: .8 };
  }
  function globe(n) {
    const out = [], m = Math.floor(n * .72); for (let i = 0; i < m; i++) { const q = sph(i, m); out.push({ x: q[0] * .78, y: q[1] * .78, z: q[2] * .78, c: [BL, CY, IN][i % 3], s: .85, a: .8 }); }
    for (let i = m; i < n; i++) { const k = i % 2, a = Math.random() * TAU, r = .98, y = Math.sin(a) * (k ? .5 : -.42); out.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r * .86, c: k ? OR : PK, s: .95, a: .9 }); }
    return { pts: out, spin: .45, tilt: .28 };
  }
  function atom(n) {
    const out = [], m = Math.floor(n * .34); for (let i = 0; i < m; i++) { const q = sph(i, m), r = .24 + (i % 7 === 0 ? .03 : 0); out.push({ x: q[0] * r, y: q[1] * r, z: q[2] * r, c: [PK, OR, PU][i % 3], s: 1.15, a: .95 }); }
    for (let i = m; i < n; i++) { const k = i % 3, a = Math.random() * TAU, w = (Math.random() - .5) * .025, x = Math.cos(a) * (.95 + w), z = Math.sin(a) * (.95 + w), t = [0, 1.05, -1.05][k]; const e = Math.floor(a / TAU * 48) % 24 === 0; out.push({ x: x * Math.cos(t) - z * .34 * Math.sin(t), y: x * Math.sin(t) + z * .34 * Math.cos(t), z: z * .9, c: e ? WH : [CY, BL, PU][k], s: e ? 2 : .85, a: .9 }); }
    return { pts: out, spin: .5 };
  }

  /* ---------- particle field ---------- */
  function Field(canvas, n) {
    const g = canvas.getContext("2d"), P = [], S = { shape: {}, t: 0, ts: 0, W: 1, H: 1, cy: .36, scale: 1, still: reduced(), ang: 0 };
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = 1 + Math.random() * 1.6; const x = Math.cos(a) * r, y = Math.sin(a) * r * 1.3, z = (Math.random() - .5) * 2; P.push({ x, y, z, fx: x, fy: y, fz: z, tx: x, ty: y, tz: z, c: i % 5, nc: i % 5, s: .8, ns: .8, a: 0, fa: 0, ta: 0, d: Math.random() * .5, w: Math.random() * TAU, sx: (Math.random() - .5), sy: (Math.random() - .5), sz: (Math.random() - .5) }); }
    function resize() { const d = Math.min(window.devicePixelRatio || 1, 2), r = { width: canvas.clientWidth, height: canvas.clientHeight }; S.W = Math.max(1, r.width); S.H = Math.max(1, r.height); canvas.width = Math.round(S.W * d); canvas.height = Math.round(S.H * d); g.setTransform(d, 0, 0, d, 0, 0); }
    function set(shape) {
      // bake the current rotation into the start positions, so the new shape begins from what is on screen
      const pts = shape.pts;
      P.forEach((p, i) => { const q = view(p); p.fx = q[0]; p.fy = q[1]; p.fz = q[2]; p.fa = p.a; const t = pts[i % pts.length], extra = i >= pts.length; p.tx = t.x; p.ty = t.y; p.tz = t.z; p.nc = t.c; p.ns = t.s; p.ta = extra ? t.a * .6 : t.a; });
      S.shape = shape; S.ts = S.t; S.ang = 0;
    }
    function view(p) {
      const sh = S.shape, a = sh.spin ? S.ang * sh.spin : sh.sway ? Math.sin(S.ang * .7) * sh.sway : 0;
      let x = p.x, y = p.y, z = p.z;
      if (sh.roll) { const r = S.ang * sh.roll, c = Math.cos(r), s = Math.sin(r); [x, y] = [x * c - y * s, x * s + y * c]; }
      if (a) { const c = Math.cos(a), s = Math.sin(a); [x, z] = [x * c + z * s, z * c - x * s]; }
      if (sh.tilt) { const c = Math.cos(sh.tilt), s = Math.sin(sh.tilt); [y, z] = [y * c - z * s, z * c + y * s]; }
      return [x, y, z];
    }
    function step(dt) {
      S.t += dt; const e = S.t - S.ts, D = 1.25; if (!S.still) S.ang += dt * clamp((e - .5) / 1.2, 0, 1);
      g.clearRect(0, 0, S.W, S.H); g.globalCompositeOperation = "lighter"; const sp = sprites();
      const R = Math.min(S.W * .42, S.H * .3) * S.scale, cx = S.W / 2, cy = S.H * S.cy, base = clamp(R * .036, 3.4, 9);
      for (const p of P) {
        const u = S.still ? 1 : clamp((e - p.d) / D, 0, 1), k = ease(u), b = Math.sin(Math.PI * u) * .55;
        p.x = p.fx + (p.tx - p.fx) * k + p.sx * b; p.y = p.fy + (p.ty - p.fy) * k + p.sy * b; p.z = p.fz + (p.tz - p.fz) * k + p.sz * b;
        p.a = p.fa + (p.ta - p.fa) * k; if (u > .45) { p.c = p.nc; p.s = p.ns; }
        const q = view(p), f = 3.2 / (3.2 - q[2]), tw = S.still ? 1 : .82 + .18 * Math.sin(S.t * 2.2 + p.w), sz = base * p.s * f * (S.still ? 1 : .94 + .06 * tw);
        g.globalAlpha = clamp(p.a * tw * clamp(.45 + f * .55 - .1, .2, 1), 0, 1);
        g.drawImage(sp[p.c], cx + q[0] * R * f - sz, cy + q[1] * R * f - sz, sz * 2, sz * 2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
    }
    resize();
    return { set, step, resize, S };
  }

  function bars(vals, n) {                // one column per year, the last one lit
    const mx = Math.max(...vals), sum = vals.reduce((a, b) => a + b, 0), k = vals.length, w = 1.9 / k, out = [];
    vals.forEach((v, i) => { const m = Math.floor((n * v) / sum), h = 1.35 * v / mx, last = i === k - 1; for (let q = 0; q < m; q++) out.push({ x: -.95 + (i + .5 + (Math.random() - .5) * .62) * w, y: .7 - Math.random() * h, z: (Math.random() - .5) * .16, c: last ? [OR, PK][q % 2] : [BL, IN][q % 2], s: last ? 1.1 : .9, a: last ? .95 : .7 }); });
    return { pts: out, sway: .2 };
  }
  function drift(n) { const out = []; for (let i = 0; i < n; i++) out.push({ x: (Math.random() - .5) * 2.8, y: (Math.random() - .42) * 3.6, z: (Math.random() - .5) * 1.4, c: [CY, PU, PK, WH][i % 4], s: .7, a: i % 6 ? 0 : .6 }); return { pts: out, sway: .3 }; }

  /* ---------- the story: scenes appear only when that year has the data ---------- */
  const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function scenes(o) {
    const Y = o.data, A = Y.activity, en = o.lang === "en", L = (k, e) => (en && e ? e : k), st = Y.stats.map((s) => s[0]), total = st[0];
    const secs = Y.sections.map((s, i) => ({ n: s.items.length, t: L(s.short_ko, s.short_en), i })).sort((a, b) => b.n - a.n);
    const C = ["#64d2ff", "#bf5af2", "#ff2d55", "#ff9f0a", "#30d158"], R = Y.record;
    const num = (v) => `<b data-n="${v}">${Number(v).toLocaleString("en-US")}</b>`;
    const leg = (rows) => `<ul class="rc-leg">${rows.map(([c, v, t]) => `<li style="--c:${c}">${num(v)}<span>${esc(t)}</span></li>`).join("")}</ul>`;
    const d = A.asof.split(".").map(Number), days = Math.round((Date.UTC(d[0], d[1] - 1, d[2]) - Date.UTC(Y.year, 0, 0)) / 864e5), every = Math.round(Math.min(days, 366) / total);
    const names = [...new Set(Y.sections.flatMap((s) => s.items).filter((x) => x.cover).map((x) => x.journal))], nc = Y.covers.length;
    const out = [
      { c: "#5e5ce6", shape: Y.cover_tall ? drift : (n) => text(String(Y.year), n), stage: Y.cover_tall ? `<img class="rc-cv" src="${esc(Y.cover_tall)}" alt="${Y.year}">` : "", html: `<p class="k">NEEL RECAP</p><h2>${L("원자 하나에서 시작한<br>우리의 한 해", "A year that began<br>with a single atom")}</h2><p>${esc(L(Y.opening_ko || "", Y.opening_en))} ${L(`NEEL의 ${Y.year}년을 다시 만나보세요.`, `Here is NEEL's ${Y.year}, replayed.`)}</p>` },
      { c: "#0a84ff", shape: (n) => text(String(total), n, .86), html: `<p class="k">${L("올해의 논문", "Papers")}</p><h2>${L(`논문 ${total}편`, `${total} papers`)}</h2><p>${L(`평균 ${every}일에 한 편꼴로 새 연구를 내놓았습니다.`, `On average, a new paper every ${every} days.`)}<br><small>${L(`${A.asof} 기준, 게재 확정 포함`, `As of ${A.asof}, incl. accepted papers`)}</small></p>` },
      { c: "#bf5af2", shape: (n) => gauges([st[2], st[3], st[1]], total, n), html: `<p class="k">${L("어디에 실렸을까요", "Where they appeared")}</p><h2>${L(`상위 10% 학술지에<br>${st[2]}편`, `${st[2]} papers in<br>top 10% journals`)}</h2>${leg([["#ff9f0a", st[2], L("JCR 상위 10%", "JCR top 10%")], ["#bf5af2", st[3], L("IF 10 이상", "IF 10 or higher")], ["#64d2ff", st[1], L("JCR 상위 5%", "JCR top 5%")]])}` },
      nc && { c: "#ff2d55", shape: halo, stage: `<div class="rc-covers">${Y.covers.map((s, i) => `<img src="${esc(s)}" alt="" style="--i:${i};--o:${i - (nc - 1) / 2};--g:${nc > 3 ? 14 : 25};z-index:${10 - Math.round(Math.abs(i - (nc - 1) / 2) * 2)}">`).join("")}</div>`, html: `<p class="k">${L("올해의 표지", "On the cover")}</p><h2>${L(`학술지 표지를 장식한<br>연구 ${st[4]}편`, `${st[4]} ${st[4] > 1 ? "papers" : "paper"} made<br>the cover`)}</h2><p>${names.map(esc).join(", ")}</p>` },
      { c: "#64d2ff", shape: (n) => bubbles(Y.sections.map((s) => s.items.length), n), html: `<p class="k">${L("올해의 연구 분야", "Top fields")}</p><h2>${L("가장 많이 파고든 주제", "What we worked on most")}</h2><ol class="rc-bars">${secs.map((s, i) => `<li style="--c:${C[s.i]};--w:${(s.n / secs[0].n * 100).toFixed(1)}%;--i:${i}"><span>${esc(s.t)}</span><em><i></i></em><b>${s.n}</b></li>`).join("")}</ol>` },
      R && R.kind === "number" && { c: "#30d158", shape: cycle, stage: `<div class="rc-mid">${num(R.n)}<span>${esc(L(R.unit_ko, R.unit_en))}</span></div>`, html: `<p class="k">${L("올해의 기록", "Record of the year")}</p><h2>${esc(L(R.title_ko, R.title_en))}</h2><p>${esc(L(R.desc_ko, R.desc_en))}</p>` },
      R && R.kind === "paper" && { c: "#30d158", shape: halo, stage: `<div class="rc-photo fig"><img src="${esc(R.img)}" alt=""></div>`, html: `<p class="k">${L("올해의 대표 논문", "Paper of the year")}</p><h2>${esc(R.journal)}</h2><p>IF ${esc(R.if)}<br>${esc(R.title)}</p>` },
      A.cites && { c: "#ff9f0a", shape: (n) => bars(A.cites.years.map((y) => y[1]), n), html: `<p class="k">${L("세계가 읽은 NEEL", "Read around the world")}</p><h2>${L("올해 받은 인용<br>", "Cited this year<br>")}${num(A.cites.n)}${L("회", " times")}</h2><p>${A.cites.n > A.cites.prev ? L(`작년 한 해(${A.cites.prev.toLocaleString("en-US")}회)를 이미 넘어섰습니다.`, `Already past last year's ${A.cites.prev.toLocaleString("en-US")}.`) : L(`작년은 ${A.cites.prev.toLocaleString("en-US")}회였습니다.`, `Last year: ${A.cites.prev.toLocaleString("en-US")}.`)}<br><small>Google Scholar, ${A.cites.years[0][0]}–${Y.year}</small></p>` },
      A.busy && { c: "#ff2d55", shape: (n) => text(en ? MON[A.busy.m - 1].slice(0, 3) : A.busy.m + "월", n, .86), html: `<p class="k">${L("가장 바빴던 달", "Our busiest month")}</p><h2>${L(`${A.busy.m}월 한 달에<br>발표 ${A.busy.pres}건`, `${A.busy.pres} presentations<br>in ${MON[A.busy.m - 1]}`)}</h2><p>${L(`학회 ${A.busy.confs}곳에서 연구를 소개했습니다.`, `We shared our work at ${A.busy.confs} conferences.`)}</p>` },
      { c: "#0a84ff", shape: globe, html: `<p class="k">${L("연구실 밖에서", "Out in the world")}</p><h2>${A.places.length ? L(`해외 ${A.places.length}곳을 포함해<br>곳곳의 무대에`, `On stage at home<br>and abroad`) : L("무대 위의 NEEL", "NEEL on stage")}</h2>${A.places.length ? `<p>${A.places.map((p) => esc(L(p[0], p[1]))).join(", ")}</p>` : ""}${leg([["#64d2ff", A.pres, L("전체 발표", "Presentations")], ["#ff9f0a", A.talks, L("교수 초청강연", "Invited talks")], ["#ff2d55", A.awards, L("수상", "Awards")]])}` },
      Y.type && { c: "#ff9f0a", shape: atom, html: `<p class="k">${L(`${Y.year}년 NEEL의 유형은`, `NEEL's ${Y.year} type`)}</p><h2 class="rb">${esc(L(Y.type.ko, Y.type.en))}</h2><p>${esc(L(Y.type.desc_ko, Y.type.desc_en))}</p>` },
      { c: "#5e5ce6", d: 9, shape: (n) => text(String(Y.year + 1), n), cy: .2, sc: .72, stage: o.photo ? `<div class="rc-photo"><img src="${esc(o.photo)}" alt="NEEL Lab"></div>` : "", html: `<h2>${L("함께여서 가능했습니다", "We did it together")}</h2><p class="nm">${Y.people.map((p) => esc(L(p.ko, p.en))).join(", ")}</p><p>${L(`졸업생과 공동연구진 모두 고맙습니다. ${Y.year + 1}년에 만나요.`, `Thank you to our alumni and partners. See you in ${Y.year + 1}.`)}</p><div class="rc-cta"><button type="button" data-rc="more" class="p">${L(`연구성과 ${total}편 보기`, `See all ${total} papers`)}</button><button type="button" data-rc="again">${L("다시 보기", "Replay")}</button><button type="button" data-rc="share">${L("공유", "Share")}</button></div>` },
    ];
    return out.filter(Boolean).map((s) => Object.assign({ d: 6 }, s));
  }

  let CUR = null;
  function open(o) {
    if (CUR) close();
    const SC = scenes(o), en = o.lang === "en", L = (k, e) => (en ? e : k), still = reduced();
    const el = document.createElement("div"); el.id = "recap"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", o.data.year + " NEEL Recap"); el.lang = en ? "en" : "ko";
    el.innerHTML = `<div class="rc-amb"></div>
      <button type="button" class="rc-side" data-rc="prev" aria-label="${L("이전", "Previous")}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <div class="rc-card" tabindex="-1"><div class="rc-glow"></div><canvas aria-hidden="true"></canvas>
        <div class="rc-top"><div class="rc-seg">${SC.map(() => "<span><i></i></span>").join("")}</div>
          <div class="rc-hd"><img src="assets/img/neel-logo.svg" alt=""><b>${o.data.year} NEEL Recap</b><button type="button" data-rc="play" aria-label="${L("일시정지", "Pause")}"><svg class="a" viewBox="0 0 24 24"><rect x="6.5" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2"/></svg><svg class="b" viewBox="0 0 24 24"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg></button><button type="button" data-rc="close" aria-label="${L("닫기", "Close")}"><svg class="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></div>
        <div class="rc-scenes" aria-live="polite"></div></div>
      <button type="button" class="rc-side" data-rc="next" aria-label="${L("다음", "Next")}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>`;
    document.body.appendChild(el); document.body.classList.add("rc-open");
    const card = el.querySelector(".rc-card"), cv = el.querySelector("canvas"), box = el.querySelector(".rc-scenes"), segs = [...el.querySelectorAll(".rc-seg i")], playBtn = el.querySelector('[data-rc="play"]');
    const n = window.innerWidth < 760 ? 1000 : 1500, F = Field(cv, n);
    const back = document.activeElement, prevOv = document.body.style.overflow; document.body.style.overflow = "hidden";
    let i = -1, t = 0, paused = still, held = false, raf = 0, last = 0, down = null, timers = [];
    Y0();
    function Y0() { (o.data.covers || []).concat(o.photo || [], o.data.cover_tall || []).forEach((s) => { const im = new Image(); im.src = s; }); }
    function countUp(root) {
      root.querySelectorAll("[data-n]").forEach((b) => { const to = +b.dataset.n; if (still) return; const t0 = performance.now() + 450; b.textContent = "0"; const f = (now) => { if (!b.isConnected) return; const p = clamp((now - t0) / 1300, 0, 1); b.textContent = Math.round(to * (1 - Math.pow(1 - p, 4))).toLocaleString("en-US"); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    }
    function show(k) {
      k = clamp(k, 0, SC.length - 1); if (k === i) { t = 0; return; }
      i = k; t = 0; const s = SC[i];
      F.S.cy = s.cy || .345; F.S.scale = s.sc || 1; F.set(s.shape(n));
      el.style.setProperty("--ac", s.c);
      box.querySelectorAll(".rc-s").forEach((x) => { x.classList.add("out"); x.inert = true; timers.push(setTimeout(() => x.remove(), still ? 0 : 420)); });
      const d = document.createElement("div"); d.className = "rc-s"; d.innerHTML = `${s.stage ? `<div class="rc-stage">${s.stage}</div>` : ""}<div class="rc-txt">${s.html}</div>`; box.appendChild(d); countUp(d);
      segs.forEach((b, j) => { b.style.transform = `scaleX(${j < i ? 1 : 0})`; });
      el.querySelector('.rc-side[data-rc="prev"]').disabled = i === 0; el.querySelector('.rc-side[data-rc="next"]').disabled = i === SC.length - 1;
      if (still) F.step(5);
    }
    function ui() { playBtn.classList.toggle("paused", paused); playBtn.setAttribute("aria-label", paused ? L("재생", "Play") : L("일시정지", "Pause")); }
    function tick(now) {
      raf = requestAnimationFrame(tick); const dt = clamp((now - (last || now)) / 1000, 0, .05); last = now;
      if (!paused && !held) { t += dt; if (t >= SC[i].d) { if (i < SC.length - 1) show(i + 1); else t = SC[i].d; } segs[i].style.transform = `scaleX(${clamp(t / SC[i].d, 0, 1)})`; }
      else if (still) segs[i].style.transform = "scaleX(1)";
      if (!still) F.step(dt);
    }
    async function share() {
      const url = location.origin + location.pathname + "?lang=" + (en ? "en" : "ko") + "#/recap-" + o.data.year, title = o.data.year + " NEEL Recap";
      if (navigator.share) { try { await navigator.share({ title, url }); } catch (e) { /* cancelled */ } return; }
      try { await navigator.clipboard.writeText(url); o.toast && o.toast(L("링크를 복사했습니다", "Link copied")); } catch (e) { o.toast && o.toast(url); }
    }
    const act = { prev: () => show(i - 1), next: () => show(i + 1), close: () => close(), again: () => { paused = still; ui(); show(0); }, more: () => { close("more"); }, share, play: () => { paused = !paused; ui(); } };
    el.addEventListener("click", (e) => { const b = e.target.closest("[data-rc]"); if (b) { act[b.dataset.rc](); return; } if (e.target === el || e.target.classList.contains("rc-amb")) close(); });
    card.addEventListener("pointerdown", (e) => { if (e.button > 0 || e.target.closest("button")) return; down = { x: e.clientX, y: e.clientY, t: performance.now() }; held = true; });
    const up = (e) => { if (!down) return; const d = down; down = null; held = false; if (e.type !== "pointerup") return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (dy > 90 && Math.abs(dy) > Math.abs(dx)) { close(); return; } if (Math.abs(dx) > 50) { show(i + (dx < 0 ? 1 : -1)); return; } if (performance.now() - d.t < 280) { const r = card.getBoundingClientRect(); show(i + (e.clientX < r.left + r.width * .33 ? -1 : 1)); } };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); close(); } else if (e.key === "ArrowRight") act.next(); else if (e.key === "ArrowLeft") act.prev();
      else if (e.key === " " && !(e.target.closest && e.target.closest("button"))) { e.preventDefault(); act.play(); }
      else if (e.key === "Tab") { const f = [...el.querySelectorAll("button:not([disabled])")].filter((b) => b.offsetParent && !b.closest(".out")); const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === card)) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener("keydown", key);
    const nav = () => close("nav"); window.addEventListener("hashchange", nav);
    const ro = new ResizeObserver(() => { F.resize(); if (still) F.step(0); }); ro.observe(card);
    CUR = { done(why) {
      cancelAnimationFrame(raf); ro.disconnect(); timers.forEach(clearTimeout); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); document.removeEventListener("keydown", key); window.removeEventListener("hashchange", nav);
      document.body.style.overflow = prevOv; document.body.classList.remove("rc-open"); el.classList.remove("on"); el.inert = true; setTimeout(() => el.remove(), still ? 0 : 380);
      if (back && back.isConnected && back.focus && why !== "more") back.focus({ preventScroll: true }); if (o.onClose) o.onClose(why);
    }, show, get i() { return i; }, pause(v) { paused = v; ui(); } };
    show(0); ui(); raf = requestAnimationFrame(tick); requestAnimationFrame(() => el.classList.add("on")); card.focus({ preventScroll: true });
  }
  function close(why) { const c = CUR; CUR = null; if (c) c.done(why); }
  window.NEEL_RECAP = { open, close, get cur() { return CUR; } };
})();
