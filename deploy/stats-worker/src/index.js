/* ================================================================
   NEEL Lab · visitor statistics (Cloudflare Worker + D1, free plan)
   ----------------------------------------------------------------
   POST /hit    {first, src, q, t:[topic ids]}   → counts; answers the public totals when first = true
   GET  /stats  public totals (what the home page shows)

   Privacy: no cookies, and no IP address or browser string is stored. To count a person once a day the
   Worker keeps a short hash of (random salt of the day + IP + browser); salt and hashes are deleted when
   the next day starts, so visits on different days cannot be linked. "Total" is the sum of daily visitors.
   Only the topic ids and sources listed here are accepted, and search words are kept only when they are
   about the lab, because the result is shown on a public page.
   ================================================================ */
export const TOPICS = ["ammonia", "hydrogen", "seawater", "co2", "battery", "fuelcell", "photo", "single", "hea", "twod", "ai", "qd", "sensor", "cover", "patent", "award", "course", "join"];
export const SOURCES = ["direct", "google", "naver", "daum", "bing", "scholar", "skku", "gsites", "aichat", "kakao", "social", "research", "github", "other"];
const TOPIC_SET = new Set(TOPICS), SOURCE_SET = new Set(SOURCES);
const BOT = /bot|crawl|spider|slurp|scrap|headless|lighthouse|preview|monitor|curl|wget|python|axios|phantom|puppeteer|playwright|externalhit|yeti|daumoa|inspectiontool/i;
const ABOUT_LAB = /심욱|uk\s*sim|usim|neel|닐|성균관|성대|skku|saint|켄텍|kentech|나노|nano|수소|hydrogen|암모니아|ammonia|질산|nitrate|촉매|catal|수전해|electroly|전기화학|electrochem|배터리|전지|batter|반도체|semiconduct|신소재|재료|material|에너지|energy|연구실|대학원|\blab\b/i;
const PERSONAL = /@|\d{3,}[-\s]?\d{3,}/;
const TOPICS_PER_DAY = 12;

const dayKST = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export function cleanQuery(q) {
  q = String(q || "").normalize("NFC").toLowerCase().replace(/[<>"'`\\\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();
  return q.length >= 2 && q.length <= 40 && ABOUT_LAB.test(q) && !PERSONAL.test(q) ? q : "";
}

async function visitorHash(env, d, request) {
  let row = await env.DB.prepare("SELECT s FROM salt WHERE d = ?").bind(d).first();
  if (!row) {
    const s = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO salt (d, s) VALUES (?, ?)").bind(d, s),
      env.DB.prepare("DELETE FROM salt WHERE d < ?").bind(d),
      env.DB.prepare("DELETE FROM seen WHERE d < ?").bind(d),
    ]);
    row = await env.DB.prepare("SELECT s FROM salt WHERE d = ?").bind(d).first();
  }
  const raw = new TextEncoder().encode([row.s, request.headers.get("CF-Connecting-IP") || "", request.headers.get("User-Agent") || ""].join("|"));
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", raw));
  return [...h.slice(0, 10)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hit(request, env) {
  let b;
  try { const raw = await request.text(); if (raw.length > 1000) return null; b = JSON.parse(raw); } catch (e) { return null; }
  if (!b || typeof b !== "object") return null;
  const d = dayKST(), h = await visitorHash(env, d, request), db = env.DB;
  const see = (k) => db.prepare("INSERT OR IGNORE INTO seen (d, h, k) VALUES (?, ?, ?)").bind(d, h, k);
  const count = (kind, t) => db.prepare("INSERT INTO term (d, kind, t, n) VALUES (?, ?, ?, 1) ON CONFLICT (kind, t, d) DO UPDATE SET n = n + 1").bind(d, kind, t);
  const next = [];
  if (b.first) {
    const fresh = (await see("visit").run()).meta.changes > 0;
    next.push(db.prepare("INSERT INTO day (d, uv, pv) VALUES (?, ?, 1) ON CONFLICT (d) DO UPDATE SET uv = uv + excluded.uv, pv = pv + 1").bind(d, fresh ? 1 : 0));
    if (fresh) next.push(count("src", SOURCE_SET.has(b.src) ? b.src : "other"));
    const q = cleanQuery(b.q);
    if (q && (await see("q:" + q).run()).meta.changes > 0) next.push(count("q", q));
  }
  const topics = [...new Set(Array.isArray(b.t) ? b.t : [])].filter((t) => TOPIC_SET.has(t)).slice(0, 4);
  if (topics.length) {
    // topics count only for someone already counted as a visitor today, and at most TOPICS_PER_DAY each
    const mine = await db.prepare("SELECT SUM(k = 'visit') AS v, SUM(k LIKE 't:%') AS n FROM seen WHERE d = ? AND h = ?").bind(d, h).first();
    if (mine && mine.v) {
      const res = await db.batch(topics.slice(0, Math.max(0, TOPICS_PER_DAY - (mine.n || 0))).map((t) => see("t:" + t)).concat(see("visit")));
      topics.forEach((t, i) => { if (i < res.length - 1 && res[i].meta.changes > 0) next.push(count("topic", t)); });
    }
  }
  if (next.length) await db.batch(next);
  return b;
}

async function stats(env) {
  const d = dayKST(), from = dayKST(Date.now() - 13 * 864e5);
  const top = "SELECT t, SUM(n) AS n FROM term WHERE kind = ? GROUP BY t ORDER BY n DESC, t LIMIT ?";
  const [sum, days, topics, queries, sources] = await env.DB.batch([
    env.DB.prepare("SELECT COALESCE(SUM(uv), 0) AS total, COALESCE(SUM(pv), 0) AS views, MIN(d) AS since, COALESCE(MAX(CASE WHEN d = ? THEN uv END), 0) AS today FROM day").bind(d),
    env.DB.prepare("SELECT d, uv FROM day WHERE d >= ? ORDER BY d").bind(from),
    env.DB.prepare(top).bind("topic", 12), env.DB.prepare(top).bind("q", 12), env.DB.prepare(top).bind("src", 8),
  ]);
  const pairs = (r) => r.results.map((x) => [x.t, x.n]);
  return { date: d, ...sum.results[0], days: days.results.map((x) => [x.d, x.uv]), topics: pairs(topics), queries: pairs(queries), sources: pairs(sources) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const cors = { "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" };
    const json = (o, status = 200, extra) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors, ...extra } });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      if (request.method === "GET" && url.pathname === "/stats") return json(await stats(env), 200, { "Cache-Control": "public, max-age=60" });
      if (request.method === "GET" && url.pathname === "/") return json({ ok: true });
      if (request.method !== "POST" || url.pathname !== "/hit") return json({ error: "not found" }, 404);
      if (!allowed.includes(origin)) return json({ error: "origin not allowed" }, 403);
      if (env.LIMITER && !(await env.LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") || "anon" })).success) return json({ error: "slow down" }, 429);
      const bot = BOT.test(request.headers.get("User-Agent") || "bot");
      const b = bot ? { first: true } : await hit(request, env);
      if (!b) return json({ error: "bad request" }, 400);
      return b.first ? json(await stats(env)) : new Response(null, { status: 204, headers: cors });
    } catch (e) {
      console.error("stats:", e && e.message);
      return json({ error: "temporarily unavailable" }, 503);
    }
  },
};
