/* ================================================================
   NEEL Lab · app.js  (v2)
   Renders the whole site from data/content.js (mirrored from the
   Google Site by sync/sync_site.py) + data/overrides.js (design texts).
   Hash router  →  #/professor  #/publication  #/news/research-news …
   Unknown Google-Sites pages fall back to a generic block renderer,
   so new pages/sections added on Google Sites still show up here.
   ================================================================ */
(function () {
  "use strict";

  const D = window.NEEL_DATA || { pages: {}, nav: [], stats: {} };
  const OV_DEFAULT = window.NEEL_OVERRIDES || {};
  let O = mergeOverrides();
  const LOGO = "assets/img/neel-logo.svg";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const jname = (p) => String((p && p.journal) || "").replace(/[\s,\u00a0]+(19|20)\d{2}\s*$/, "").trim(); // the Google Site writes "Journal 2025"; the year is shown on its own
  const txt = (h) => String(h || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").trim();
  const yearOf = (s) => { const m = String(s || "").match(/(19|20)\d\d/); return m ? m[0] : ""; };
  const PAL = [["#a8c6ff", "#5e5ce6", "#bf5af2"], ["#ffb3e6", "#bf5af2", "#5e5ce6"], ["#b4f4c8", "#34c759", "#00c7be"], ["#fff0a6", "#ff9500", "#ff2d55"], ["#a8c6ff", "#00c7be", "#34c759"], ["#ffc3a0", "#ff2d55", "#bf5af2"], ["#c6b3ff", "#0a84ff", "#00c7be"], ["#fff0a6", "#ffb3e6", "#bf5af2"]];
  const pal = (i) => { const p = PAL[i % PAL.length]; return `--c1:${p[0]};--c2:${p[1]};--c3:${p[2]}`; };
  const DIMS = D.image_dims || {};
  const aspectOf = (file, fallback) => { const d = DIMS[file]; return d && d[0] && d[1] ? d[0] / d[1] : (fallback || 1); };

  function mergeOverrides() {
    let draft = {};
    try { draft = JSON.parse(localStorage.getItem("neel-overrides-draft") || "{}"); } catch (e) { draft = {}; }
    const out = JSON.parse(JSON.stringify(OV_DEFAULT));
    Object.keys(draft).forEach((k) => { out[k] = Object.assign({}, out[k] || {}, draft[k]); });
    return out;
  }

  /* ---------------- i18n (UI chrome only; content stays as authored) ---------------- */
  let LANG = localStorage.getItem("neel-lang") || "";
  const T = {
    ko: {
      home: "홈", professor: "교수", research: "연구", members: "구성원", publication: "논문", "publication/cover": "표지논문", patent: "특허",
      presentation: "학회발표", project: "연구과제", award: "수상", course: "강의", program: "프로그램", news: "뉴스", "news/research-news": "연구뉴스", recap: "Recap",
      neelstagram: "#NEELstagram", contact: "문의 · 지원", "publicationin-prep": "준비 중인 논문", more: "더보기", join: "지원하기",
      explore: "연구 살펴보기 →", papers: "논문 보기 →", stat_pubs: "논문", stat_pat: "특허", stat_pres: "학회 발표", stat_award: "수상",
      stat_pubs_hint: "peer-reviewed · 최신 번호 기준", stat_pat_hint: "등록 + 출원", stat_pres_hint: "국내외 학회 · 초청강연", stat_award_hint: "수상 · 장학",
      latest_news: "최신 소식", whats_new: "새로운 소식", pi: "연구책임자", meet_prof: "교수님을 소개합니다.", view_profile: "프로필 전체 보기 →",
      research_areas: "연구 분야", research_title: "연구 주제", research_lead: "전기화학 · 광화학 · 계산과학을 오가며 지속가능한 에너지 시스템의 모든 층위를 연구합니다.",
      view_all: "전체 보기 →", recent_pubs: "최근 논문", pubs_title: "논문", pub_lead: "국제 학술지에 게재된 NEEL Lab의 연구 성과입니다.",
      cover_articles: "표지 논문", covers_lead: "저널 표지로 선정된 연구들", people: "사람들", members_title: "구성원", members_lead: "우리의 연구는 한 사람 한 사람의 호기심과 협업에서 시작됩니다.",
      alumni: "동문", current: "현재 구성원", gram_lead: "살아 숨쉬는 연구실의 순간들 · 날짜순 자동 정렬", join_neel: "함께하기", cta_title: "당신의 다음 질문을,<br>함께 던져봅시다.",
      details: "자세히 →", email: "이메일", affiliation: "소속", address: "주소", google_site: "구글 사이트(원본)", search: "검색", all: "전체", invited: "초청",
      conference: "학회", registered: "등록", application: "출원", inventors: "발명자", no_results: "검색 결과가 없습니다", results: "건", year: "연도",
      cover_only: "표지 논문만", press: "언론 보도", articles: "뉴스", research_news: "연구 뉴스", read_source: "기사 원문 →", show_details: "상세 보기", hide_details: "접기",
      main_author: "주저자", co_author: "공저자", education: "학력", experience: "경력", activities: "학술 활동", selected_pubs: "대표 논문", bio: "소개",
      goal: "목표", status: "현황", papers_out: "논문", patents_out: "특허", past_projects: "이전 과제", ongoing: "진행 과제", updated: "업데이트",
      certificates: "특허증 · 증서", topics_ko: "연구 주제", topics_en: "Research Areas (English)", rep_papers: "대표 논문", posts: "게시물", photos: "사진", since: "since",
      recent: "최근", source_note: "원본: Google Sites", generic_note: "이 페이지는 구글 사이트의 내용을 그대로 비춥니다.",
      in_prep: "준비 중 · 투고 중인 논문 목록 →", assistant_hello: "안녕하세요! NEEL Lab 안내 도우미입니다. 논문·구성원·수상·특허·연구주제를 검색하거나, ✨AI 모드로 자유롭게 질문해 보세요.",
      assistant_none: "관련 항목을 찾지 못했어요. 다른 키워드로 검색해 보세요. (예: 암모니아, 수전해, 2025, Cover)",
      assistant_found: "관련 항목을 찾았어요:", edit_title: "사이트 설정", edit_desc: "구글 사이트에 없는 디자인용 문구와 AI 어시스턴트 설정만 여기서 바꿉니다. 연구실 데이터(논문·구성원 등)는 구글 사이트에서 편집한 뒤 동기화하세요.",
      save_file: "파일로 저장 (data/overrides.js)", download: "다운로드", apply: "적용(미리보기)", reset: "초기화", close: "닫기", pw: "편집 비밀번호",
      saved: "저장되었습니다", downloaded: "overrides.js 를 다운로드했습니다 — data/ 폴더에 덮어쓰세요", applied: "적용되었습니다 (이 브라우저에만 임시 저장)",
      wrong_pw: "비밀번호가 틀렸습니다", pick_folder: "NEEL-Website 폴더를 선택하세요", lab_lines: "연구실", outputs: "성과", more_links: "더보기",
      ai_mode: "AI", search_mode: "검색", ai_setup: "AI 설정", ai_key: "Anthropic API 키 (이 브라우저에만 저장)", ai_endpoint: "프록시 주소 (선택 · 모두에게 AI를 열 때)",
      ai_model: "모델", ai_save: "저장", ai_test: "연결 테스트", ai_ok: "연결 성공 ✓", ai_fail: "연결 실패", ai_need: "AI 모드를 쓰려면 API 키 또는 프록시 주소를 설정하세요.",
      ai_thinking: "생각 중…", ai_related: "관련 자료", ai_save_answer: "답변 저장", ai_note: "답변은 이 홈페이지의 데이터(논문·구성원·수상·연구주제 등)를 근거로 생성됩니다.",
      ai_refused: "요청이 정책상 거절되었습니다. 다른 방식으로 질문해 주세요.", ai_pdf: "PDF 받기", ai_doi: "DOI", ai_clear: "대화 지우기",
    },
    en: {
      home: "Home", professor: "Professor", research: "Research", members: "Members", publication: "Publications", "publication/cover": "Covers", patent: "Patents",
      presentation: "Presentations", project: "Projects", award: "Awards", course: "Courses", program: "Programs", news: "News", "news/research-news": "Research News", recap: "Recap",
      neelstagram: "#NEELstagram", contact: "Contact · Join", "publicationin-prep": "In-prep papers", more: "More", join: "Join Us",
      explore: "Explore Research →", papers: "View Papers →", stat_pubs: "Publications", stat_pat: "Patents", stat_pres: "Presentations", stat_award: "Awards",
      stat_pubs_hint: "peer-reviewed · latest number", stat_pat_hint: "registered + applications", stat_pres_hint: "conferences · invited talks", stat_award_hint: "awards · scholarships",
      latest_news: "Latest News", whats_new: "What's New", pi: "Principal Investigator", meet_prof: "Meet the Professor.", view_profile: "Full profile →",
      research_areas: "Research Areas", research_title: "Research", research_lead: "Spanning electrochemistry, photochemistry and computation — every layer sustainable energy needs.",
      view_all: "View all →", recent_pubs: "Recent Papers", pubs_title: "Publications", pub_lead: "Peer-reviewed research output of NEEL Lab.",
      cover_articles: "Cover Articles", covers_lead: "Work selected for journal covers", people: "People", members_title: "Members", members_lead: "Our research begins with the curiosity and collaboration of every person here.",
      alumni: "Alumni", current: "Current members", gram_lead: "Moments from a living laboratory · sorted by date", join_neel: "Join NEEL", cta_title: "Let's ask your<br>next question together.",
      details: "Details →", email: "Email", affiliation: "Affiliation", address: "Address", google_site: "Google Site (source)", search: "Search", all: "All", invited: "Invited",
      conference: "Conference", registered: "Registered", application: "Application", inventors: "Inventors", no_results: "No results", results: "results", year: "Year",
      cover_only: "Cover articles only", press: "Press", articles: "News", research_news: "Research News", read_source: "Read source →", show_details: "Show details", hide_details: "Hide",
      main_author: "Main author", co_author: "Co-author", education: "Education", experience: "Experience", activities: "Academic Activities", selected_pubs: "Selected Publications", bio: "Biography",
      goal: "Goal", status: "Status", papers_out: "Papers", patents_out: "Patents", past_projects: "Past projects", ongoing: "Ongoing projects", updated: "updated",
      certificates: "Certificates", topics_ko: "Research Topics", topics_en: "Research Areas", rep_papers: "Representative papers", posts: "posts", photos: "photos", since: "since",
      recent: "Recent", source_note: "Source: Google Sites", generic_note: "This page mirrors the Google Site content as-is.",
      in_prep: "In-prep & submitted papers →", assistant_hello: "Hi! I'm the NEEL Lab guide. Search papers, members, awards, patents and topics — or switch to ✨AI mode and ask anything.",
      assistant_none: "Nothing found. Try another keyword (e.g. ammonia, electrolysis, 2025, cover).",
      assistant_found: "Here is what I found:", edit_title: "Site settings", edit_desc: "Only design texts that do not exist on the Google Site and the AI assistant settings are edited here. Lab data (papers, members…) is edited on Google Sites and then synced.",
      save_file: "Save to file (data/overrides.js)", download: "Download", apply: "Apply (preview)", reset: "Reset", close: "Close", pw: "Editor password",
      saved: "Saved", downloaded: "overrides.js downloaded — replace the one in data/", applied: "Applied (temporary, this browser only)",
      wrong_pw: "Wrong password", pick_folder: "Select the NEEL-Website folder", lab_lines: "Lab", outputs: "Outputs", more_links: "More",
      ai_mode: "AI", search_mode: "Search", ai_setup: "AI settings", ai_key: "Anthropic API key (stored in this browser only)", ai_endpoint: "Proxy URL (optional · to open AI to everyone)",
      ai_model: "Model", ai_save: "Save", ai_test: "Test connection", ai_ok: "Connected ✓", ai_fail: "Connection failed", ai_need: "Set an API key or a proxy URL to use AI mode.",
      ai_thinking: "Thinking…", ai_related: "Related items", ai_save_answer: "Save answer", ai_note: "Answers are grounded in this site's data (papers, members, awards, topics…).",
      ai_refused: "The request was declined by policy. Please rephrase.", ai_pdf: "Get PDF", ai_doi: "DOI", ai_clear: "Clear chat",
    },
  };
  const t = (k) => (T[LANG || "ko"] && T[LANG || "ko"][k] != null ? T[LANG || "ko"][k] : (T.ko[k] != null ? T.ko[k] : k));
  const L2 = (ko, en) => (LANG === "en" ? en : ko);
  // "2027.02.10" or "2026.12.06-08": true while the talk (its last day) is still ahead
  const isUpcoming = (d) => { const m = String(d || "").match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})(?:-(\d{1,2}))?/); return !!m && new Date(+m[1], +m[2] - 1, +(m[4] || m[3]), 23, 59) > new Date(); };
  const upTag = (d) => (isUpcoming(d) ? `<span class="tag green" style="margin-right:6px">${L2("예정", "Upcoming")}</span>` : "");

  /* ---------------- content translation (data/i18n.js, built by sync/i18n.py) ----------------
     The mirrored Google-Sites data keeps its original wording; on a language switch every displayed
     string is swapped for its translation (looked up by a hash of the original) and restored again. */
  const I18N = window.NEEL_I18N || { en: {}, ko: {} };
  const I18N_SKIP = new Set(["key", "ref", "file", "src", "href", "url", "doi", "pdf", "image", "images", "banner", "photo", "slides", "thumb", "id", "slug", "date", "name", "name_ko", "name_en", "nick", "title_ko", "title_en", "image_dims", "text_ko", "style_ko"]);
  const ENC = new TextEncoder(), HCACHE = new Map(), ORIG = new WeakMap();
  function hkey(s) {
    let h = HCACHE.get(s); if (h) return h;
    let x = 0x811c9dc5; for (const b of ENC.encode(String(s).replace(/\s+/g, " ").trim())) { x ^= b; x = Math.imul(x, 0x01000193) >>> 0; }
    h = x.toString(16).padStart(8, "0"); HCACHE.set(s, h); return h;
  }
  const tr = (s) => { const d = I18N[LANG === "en" ? "en" : "ko"] || {}; return (s && d[hkey(s)]) || s; };
  function applyLang() {
    const dict = I18N[LANG === "en" ? "en" : "ko"] || {};
    const swap = (o, k) => {
      let rec = ORIG.get(o); const orig = rec && k in rec ? rec[k] : o[k];
      const next = dict[hkey(orig)] || orig;
      if (next !== o[k]) { if (!rec) { rec = {}; ORIG.set(o, rec); } if (!(k in rec)) rec[k] = orig; o[k] = next; }
    };
    const walk = (o) => {
      if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (typeof v === "string") swap(o, i); else if (v && typeof v === "object") walk(v); } return; }
      for (const k of Object.keys(o)) { if (I18N_SKIP.has(k)) continue; const v = o[k]; if (typeof v === "string") swap(o, k); else if (v && typeof v === "object") walk(v); }
    };
    walk(D);
  }

  /* ---------------- data helpers ---------------- */
  const PUBS = (D.publications && D.publications.items) || [];
  const MEMBERS = D.members || [];
  const AWARDS = (D.awards && D.awards.items) || [];
  const PATS = D.patents || { registered: [], applications: [], images: [] };
  const PRES = (D.presentations && D.presentations.years) || [];
  const PROJ = (D.projects && D.projects.items) || [];
  const RES = D.research || { ko_topics: [], en_topics: [], intro: [], overview_images: [] };
  const NEWS = D.news || { latest: [], latest_images: [], press: [], articles: [] };
  const RNEWS = D.research_news || [];
  const GRAM = (D.neelstagram || []).slice().sort((a, b) => (b.recent ? 1 : 0) - (a.recent ? 1 : 0) || (b.date || "").localeCompare(a.date || "") || (a.order || 0) - (b.order || 0));
  const COVERS = D.covers || [];
  const PROF = D.professor || {};
  const JCR = (window.NEEL_JCR && window.NEEL_JCR.journals) || {}; // data/jcr.js — Journal Impact Factor (Clarivate JCR), one line per journal, edited by hand or sync/jcr_import.py
  const MET = window.NEEL_METRICS || null; // data/metrics.js — journal of each paper (OpenAlex), ORCID peer reviews, rankless.org field ranking · sync/metrics.py
  const HOME = D.home || {};
  const ST = D.stats || {};
  const currentGroups = MEMBERS.filter((g) => !/alumni/i.test(g.title));
  const alumniGroups = MEMBERS.filter((g) => /alumni/i.test(g.title));
  const pageTitle = (slug) => { const p = D.pages && D.pages[slug]; if (!p) return slug; for (const s of p.sections) for (const c of s.cols) for (const b of c.blocks) { if (b.t === "h" && b.level === 1) return txt(b.html); } return p.title || slug; };
  const hl = (s) => String(s || "").replace(/(Uk Sim|U\. Sim|Sim, U\.|Uk sim)/g, '<span class="self">$1</span>');
  const initials = (name) => name.replace(/^Dr\.\s*/, "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const slugify = (s) => txt(s).toLowerCase().replace(/[^a-z0-9가-힣]+/g, "-").replace(/^-|-$/g, "");
  const maxNum = (arr) => arr.reduce((m, x) => Math.max(m, x.num || 0), 0);
  const stats = {
    pubs: ST.publications || maxNum(PUBS) || PUBS.length,
    patsReg: ST.patents_registered || maxNum(PATS.registered || []) || (PATS.registered || []).length,
    patsApp: ST.patents_applications || maxNum(PATS.applications || []) || (PATS.applications || []).length,
    pres: ST.presentations || PRES.reduce((a, y) => Math.max(a, maxNum(y.items)), 0),
    awards: ST.awards || maxNum(AWARDS) || AWARDS.length,
    members: ST.members_current || currentGroups.reduce((a, g) => a + g.members.length, 0),
    alumni: alumniGroups.reduce((a, g) => a + g.members.length, 0),
    covers: COVERS.length,
    gramPosts: GRAM.length,
    gramPhotos: GRAM.reduce((a, p) => a + p.images.length + p.slides.length, 0),
  };
  stats.pats = stats.patsReg + stats.patsApp;
  const GROUP_PHOTO = (HOME.images && HOME.images[0]) || HOME.banner || "";

  /* ---- professor: KO/EN aware text ---- */
  // The Google Site heading reads "Dr. Uk Sim (…)"; on this site the PI is always shown as "Prof.".
  const profName = () => { const n = String(PROF.name || "Prof. Uk Sim").replace(/^\s*Dr\.?\s+/i, "Prof. "); return LANG === "en" ? n.replace(/\s*\([^)]*[가-힣][^)]*\)\s*$/, "") : n; };
  // Member-group headings come from the Google Site in English; KO mode shows a Korean label.
  const GROUP_KO = { "research professor & postdoctoral scholars": "연구교수 · 박사후연구원", "students": "학생", "researchers & research staffs": "연구원 · 연구직원", "alumni": "졸업생" };
  const groupTitle = (s) => (LANG !== "en" && GROUP_KO[String(s || "").trim().toLowerCase()]) || s;
  const dispName = (n) => (LANG === "en" ? String(n || "").replace(/\s*\([^)]*[가-힣][^)]*\)/g, "") : n);
  const memberNames = (m) => (LANG !== "en" && m.name_ko ? [m.name_ko, m.name_en] : [m.name_en, m.name_ko || m.nick || ""]);
  const koParen = (s) => { const m = String(s || "").match(/\(([^()]*[가-힣][^()]*)\)\s*$/); return m ? m[1].trim() : ""; };
  const stripKoParen = (s) => String(s || "").replace(/\s*\(([^()]*[가-힣][^()]*)\)\s*$/, "").trim();
  const koDegree = (s) => s.replace(/Ph\.?\s?D\.?/, "박사").replace(/M\.S\./, "석사").replace(/B\.S\./, "학사");
  const perLabel = (p) => (LANG !== "en" ? String(p || "").replace(/Present/i, "현재") : String(p || ""));
  function profBio() {
    const P = O.professor || {};
    if (LANG !== "en" && P.bio_ko) { const arr = (Array.isArray(P.bio_ko) ? P.bio_ko : String(P.bio_ko).split(/\n\s*\n/)).map((x) => x.trim()).filter(Boolean); if (arr.length) return arr.map(esc); }
    return PROF.bio || [];
  }
  function profTitle() { const P = O.professor || {}; return LANG !== "en" && P.title_ko ? esc(P.title_ko) : esc(PROF.title || ""); }
  function profAffil() { const P = O.professor || {}; return LANG !== "en" && P.affiliation_ko ? esc(P.affiliation_ko) : ((PROF.affiliation || []).slice(0, 1).join("")); }
  const stripPer = (h) => h.replace(/^\s*(?:19|20)\d\d[\d.\s\-–~]*(?:Present|present)?[.\s]*/, "").replace(/^[\s.,-]+/, "");
  function tlItem(e, kind) {
    const en = e.period ? stripPer(e.html) : e.html;
    const enText = txt(en);
    const ko = koParen(enText);
    if (LANG !== "en" && ko) {
      let title = ko;
      if (kind === "edu") { const deg = (enText.match(/^(Ph\.?\s?D\.?|M\.S\.|B\.S\.)/) || [""])[0]; if (deg) title = `${ko} · ${koDegree(deg)}`; }
      return `<div class="timeline-item"><div class="timeline-date">${esc(perLabel(e.period))}</div><div class="timeline-title">${esc(title)}</div><div class="timeline-sub">${esc(stripKoParen(enText))}</div></div>`;
    }
    return `<div class="timeline-item"><div class="timeline-date">${esc(perLabel(e.period))}</div><div class="timeline-title rich">${en}</div></div>`;
  }
  /* ---- research: pick the English write-up that matches a Korean topic (EN mode) ---- */
  const STOP = new Set(["development", "research", "reaction", "reactions", "system", "systems", "high", "efficiency", "production", "design", "application", "driving", "mechanism", "next", "generation", "using", "toward", "towards", "and", "for", "the", "of", "with", "based", "materials", "material", "electrochemical", "study", "studies"]);
  const words = (str) => txt(str).toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)).map((w) => w.slice(0, 7));
  function enTopicFor(tp) {
    const en = RES.en_topics || []; if (!en.length) return null;
    const tw = new Set(words(tp.title_en + " " + (tp.bullets || []).join(" ")));
    let best = null, bestS = 0;
    en.forEach((e) => { const titleW = words(e.title), bodyW = words((e.bullets || []).concat(e.desc || []).join(" ")); let sc = 0; titleW.forEach((w) => { if (tw.has(w)) sc += 2; }); bodyW.forEach((w) => { if (tw.has(w)) sc += 0.5; }); if (sc > bestS) { bestS = sc; best = e; } });
    return bestS >= 4 ? best : null;
  }
  function topicText(tp) {
    if (LANG === "en") {
      const ov = (O.research_en || {})[tp.title_en] || (O.research_en || {})[txt(tp.title_en).trim()];
      if (ov && (ov.desc || (ov.bullets && ov.bullets.length))) return { desc: ov.desc ? [esc(ov.desc)] : [], bullets: (ov.bullets || []).map(esc), en: true };
      const e = enTopicFor(tp); if (e) return { desc: e.desc || [], bullets: e.bullets || [], en: true };
    }
    return { desc: tp.desc || [], bullets: tp.bullets || [], en: false };
  }
  const aiAttr = (ref, label) => ` data-ai="${esc(ref)}" data-ai-label="${esc(String(label || "").slice(0, 70))}"`;

  /* ---------------- lightbox ---------------- */
  let LB = { list: [], i: 0, caps: [] };
  function openLightbox(list, i, caps) { LB = { list, i, caps: caps || [] }; showLb(); $("#lightbox").classList.add("show"); document.body.style.overflow = "hidden"; }
  function showLb() {
    $("#lb-img").src = LB.list[LB.i];
    $("#lb-count").textContent = (LB.i + 1) + " / " + LB.list.length;
    $("#lb-cap").textContent = LB.caps[LB.i] || "";
    $("#lb-prev").style.display = LB.list.length > 1 ? "" : "none";
    $("#lb-next").style.display = LB.list.length > 1 ? "" : "none";
  }
  function closeLb() { $("#lightbox").classList.remove("show"); document.body.style.overflow = ""; }
  function bindLightbox() {
    $("#lb-close").onclick = closeLb;
    $("#lightbox").onclick = (e) => { if (e.target.id === "lightbox") closeLb(); };
    $("#lb-prev").onclick = (e) => { e.stopPropagation(); LB.i = (LB.i - 1 + LB.list.length) % LB.list.length; showLb(); };
    $("#lb-next").onclick = (e) => { e.stopPropagation(); LB.i = (LB.i + 1) % LB.list.length; showLb(); };
    document.addEventListener("keydown", (e) => {
      if (!$("#lightbox").classList.contains("show")) return;
      if (e.key === "Escape") closeLb();
      if (e.key === "ArrowLeft") $("#lb-prev").click();
      if (e.key === "ArrowRight") $("#lb-next").click();
    });
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-lb]");
      if (!el) return;
      const group = el.getAttribute("data-lb");
      const all = $$(`[data-lb="${CSS.escape(group)}"]`);
      openLightbox(all.map((x) => x.getAttribute("data-src")), all.indexOf(el), all.map((x) => x.getAttribute("data-cap") || ""));
    });
  }

  /* ---------------- components ---------------- */
  const blobs = (a, b, c) => `<div class="blob ${a || "ba"}" style="width:560px;height:560px;top:-120px;left:-140px;"></div><div class="blob ${b || "bb"}" style="width:480px;height:480px;top:60px;right:-120px;"></div>${c ? `<div class="blob ${c}" style="width:420px;height:420px;bottom:-80px;left:40%;"></div>` : ""}`;
  function hero(o) {
    return `<section class="page-hero">
      ${o.photo ? `<div class="wash" style="background-image:url('${esc(o.photo)}')"></div>` : ""}
      ${blobs(o.b1, o.b2, o.b3 || "be")}<div class="grid-bg"></div>
      <div class="container">
        ${o.kicker ? `<p class="reveal kicker">${o.kicker}</p>` : ""}
        <h1 class="reveal d-1 display ink-grad">${o.title}</h1>
        ${o.lead ? `<p class="reveal d-2 lead">${o.lead}</p>` : ""}
        ${o.extra || ""}
      </div></section>`;
  }
  function secHead(kicker, title, lead, opts) {
    opts = opts || {};
    return `<div class="sec-head ${opts.center ? "center" : ""} ${opts.link ? "row" : ""}"><div>
      <p class="reveal kicker">${kicker}</p><h2 class="reveal d-1 display ink-grad">${title}</h2>${lead ? `<p class="reveal d-2 lead">${lead}</p>` : ""}</div>
      ${opts.link ? `<a href="${opts.link}" class="reveal d-2 btn btn-ghost">${opts.linkText || t("view_all")}</a>` : ""}</div>`;
  }
  function tile(src, opts) {
    opts = opts || {};
    if (!src) return `<div class="img-tile ${opts.cls || ""}" style="${pal(opts.i || 0)}"><span class="glyph">${esc(opts.glyph || "N")}</span></div>`;
    const lb = opts.lb ? ` data-lb="${esc(opts.lb)}" data-src="${esc(src)}" data-cap="${esc(opts.cap || "")}"` : "";
    return `<div class="img-tile ${opts.cls || ""} ${opts.lb ? "zoomable" : ""}" style="${pal(opts.i || 0)}"${lb}><img loading="lazy" decoding="async" src="${esc(src)}" alt="${esc(opts.alt || "")}"></div>`;
  }
  function gallery(imgs, group, opts) {
    opts = opts || {};
    if (!imgs || !imgs.length) return "";
    return `<div class="gallery ${opts.cls || ""}">${imgs.map((s, i) => `<div class="g" data-lb="${esc(group)}" data-src="${esc(s)}" data-cap="${esc((opts.caps || [])[i] || "")}"><img loading="lazy" decoding="async" src="${esc(s)}" alt=""></div>`).join("")}</div>`;
  }
  function statCards(cls) {
    const items = [
      ["#/publication", t("stat_pubs"), stats.pubs, GS ? L2(`인용 ${fmtN(GS.total)}회 · h-index ${GS.h}`, `${fmtN(GS.total)} citations · h-index ${GS.h}`) : CITES && CITES.total ? L2(`인용 ${fmtN(CITES.total)}회 · h-index ${CITES.h}`, `${fmtN(CITES.total)} citations · h-index ${CITES.h}`) : t("stat_pubs_hint")],
      ["#/patent", t("stat_pat"), stats.pats, t("stat_pat_hint")],
      ["#/presentation", t("stat_pres"), stats.pres, t("stat_pres_hint")],
      ["#/award", t("stat_award"), stats.awards, t("stat_award_hint")],
    ];
    const keys = ["pubs", "pats", "pres", "awards"];
    return `<div class="grid grid-4 ${cls || ""}">${items.map(([h, l, v, s], i) => `<a href="${h}" class="stat-card reveal d-${i + 1}"${aiAttr("stat:" + keys[i], l)}><div class="stat-label">${l}</div><div class="stat-value ink-grad" data-count="${v}">${v}</div><div class="stat-hint">${s}</div></a>`).join("")}</div>`;
  }

  /* ---------------- generic Google-Sites block renderer ---------------- */
  function renderBlocks(page) {
    if (!page) return `<div class="empty">—</div>`;
    let html = "";
    page.sections.forEach((sec, si) => {
      if (sec.is_title) return;
      const cols = sec.cols.filter((c) => c.blocks.length);
      if (!cols.length) return;
      const n = Math.min(cols.length, 4);
      html += `<div class="gs-section reveal"><div class="gs-cols n${n}">${cols.map((c) => `<div class="gs-col rich">${c.blocks.map((b) => blockHTML(b, `${page.slug}-${si}-${c.id}`)).join("")}</div>`).join("")}</div></div>`;
    });
    return html || `<div class="empty">—</div>`;
  }
  function blockHTML(b, group) {
    switch (b.t) {
      case "h": { const l = Math.min(3, Math.max(1, b.level)); return `<h${l}>${b.html}</h${l}>`; }
      case "p": return `<p>${b.html}</p>`;
      case "list": return `<${b.ordered ? "ol" : "ul"}>${b.items.map((i) => `<li>${i}</li>`).join("")}</${b.ordered ? "ol" : "ul"}>`;
      case "img": return b.ref ? `<div class="img-tile zoomable" data-lb="${esc(group)}" data-src="${esc(b.ref)}"><img loading="lazy" decoding="async" src="${esc(b.ref)}" alt="${esc(b.alt || "")}"></div>` : "";
      case "embed": return `<div class="embed"><iframe src="${esc(b.src)}" allowfullscreen loading="lazy"></iframe></div>`;
      case "table": return `<table>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>`;
      default: return "";
    }
  }

  /* ================================================================
     PAGES
     ================================================================ */
  /* ---------- home hero: 3D research-loop stage (assets/js/hero3d.js draws the scene) ---------- */
  const H3_COLORS = ["#64d2ff", "#bf5af2", "#0a84ff", "#30d158", "#ff2d55"];
  const H3_VER = "20261222d";
  function heroStage(H) {
    const CH = ((O.hero3d || {}).chapters || []).slice(0, 5);
    const n = CH.length;
    return `<section class="h3" id="hero3d-sec">
  <div class="h3-stage" role="img" aria-label="${esc(L2("NEEL 연구 흐름 3D 애니메이션: AI 설계, 원자 단위 합성, 반도체, 촉매, 에너지 저장", "3D animation of the NEEL research loop: AI design, atom-by-atom synthesis, semiconductors, catalysis, energy storage"))}"></div>
  <div class="h3-scrim"></div>
  <div class="h3-labels" aria-hidden="true"></div>
  <div class="container h3-inner">
    <div class="h3-copy">
      <a href="#/contact" class="reveal hero-chip"><span class="pulse-dot"></span><span>${L2(H.chip_ko, H.chip_en)}</span></a>
      <h1 class="reveal d-1 display h3-l1">${L2(H.line1_ko, H.line1_en)}</h1>
      <h1 class="reveal d-2 display rainbow h3-l2">${L2(H.line2_ko, H.line2_en)}</h1>
      <p class="reveal d-3 tagline">${L2(H.tagline_ko, H.tagline_en)}</p>
      <div class="reveal d-4 hero-actions"><a href="#/research" class="btn btn-pri btn-lg">${t("explore")}</a><a href="#/publication" class="btn btn-ghost btn-lg">${t("papers")}</a></div>
      ${yearChip()}
    </div>
    <div class="h3-focus" aria-hidden="true"></div>
    ${n ? `<div class="h3-ui reveal d-5">
      <div class="h3-caps">${CH.map((c, i) => `<div class="h3-cap${i ? "" : " on"}" data-h3-cap="${i}"><span class="k">${String(i + 1).padStart(2, "0")} <i>/ ${String(n).padStart(2, "0")}</i></span><h3>${esc(L2(c.title_ko, c.title_en))}</h3><p>${esc(L2(c.desc_ko, c.desc_en))}</p></div>`).join("")}</div>
      <div class="h3-bar">${CH.map((c, i) => `<button type="button" class="h3-ch${i ? "" : " on"}" data-h3-ch="${i}" style="--c:${H3_COLORS[i]}" aria-pressed="${i ? "false" : "true"}"><span class="dot"></span><span class="tx">${esc(L2(c.tab_ko, c.tab_en))}</span><span class="pg"><i></i></span></button>`).join("")}<button type="button" class="h3-play" data-h3-play aria-label="${L2("일시정지", "Pause")}"><svg class="i-pause" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg><svg class="i-play" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg></button></div>
    </div>` : ""}
  </div>
</section>`;
  }
  function mountHero3D() {
    const sec = document.getElementById("hero3d-sec"); if (!sec || !LANG) return; // no language yet: the stage belongs to the gate
    mount3D(sec, { lang: LANG === "en" ? "en" : "ko" });
  }
  function mount3D(sec, opts) {
    window.NEEL_HERO3D_PENDING = Object.assign({ sec }, opts);
    if (window.NEEL_HERO3D) { window.NEEL_HERO3D.mount(sec, window.NEEL_HERO3D_PENDING); return; }
    if (!document.getElementById("hero3d-js")) {
      const s = document.createElement("script"); s.type = "module"; s.id = "hero3d-js"; s.src = `assets/js/hero3d.js?v=${H3_VER}`;
      s.onerror = () => { $$("#hero3d-sec, #gate-scene").forEach((h) => h.classList.add("h3-nogl")); };
      document.head.appendChild(s);
    }
  }
  function mountHome() { mountAlbum(); mountHero3D(); mountYear(); }
  /* dark menu bar while the dark hero is under it */
  function navTone() {
    const h = document.getElementById("hero3d-sec") || document.getElementById("yh-hero");
    const dark = !!h && h.getBoundingClientRect().bottom > 60;
    if (document.body.classList.contains("nav-dark") === dark) return;
    document.body.classList.toggle("nav-dark", dark);
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", dark || !LANG ? "#060913" : "#fbfbfd");
  }

  function pageHome() {
    const H = O.hero || {}, P = O.philosophy || {};
    const latest = PUBS[0];
    const newsCards = newsHighlights();
    return `
${heroStage(H)}

<section class="sec tight hero-after">
  <div class="container">
    <div class="hero-stats">${statCards("")}</div>
    <div class="reveal d-2 hero-frame">
      <div class="lg lg-thick refract frame shine"><div class="img">${GROUP_PHOTO ? `<img src="${esc(GROUP_PHOTO)}" alt="NEEL Lab" loading="lazy">` : ""}</div></div>
      ${latest ? `<div class="lg spec float" style="top:-18px;left:-22px;--r:-3deg"><div class="lbl">${L2("최신 논문", "Latest paper")}</div><div class="val ink-grad" style="font-size:16px;line-height:1.3">${esc(jname(latest))}</div><div class="sub">${latest.year} · #${latest.num}</div></div>` : ""}
      <div class="lg spec float" style="bottom:-22px;right:-18px;--r:2deg;animation-delay:-2s"><div class="lbl">${t("cover_articles")}</div><div class="val green-grad">${stats.covers}</div><div class="sub">${L2("저널 표지", "journal covers")}</div></div>
      <div class="lg spec float" style="top:44%;right:-30px;--r:4deg;animation-delay:-4s;width:160px"><div class="lbl">${t("members")}</div><div class="val blue-grad">${stats.members}</div><div class="sub">${L2("현재 구성원", "current")}</div></div>
    </div>
  </div>
</section>

<section class="sec" style="padding-top:40px">
  <div class="blob be" style="width:520px;height:520px;top:10%;left:-10%;"></div><div class="blob bd" style="width:440px;height:440px;bottom:0;right:-5%;"></div>
  <div class="container narrow" style="text-align:center">
    <p class="reveal kicker">${esc(L2(P.kicker_ko || "연구 철학", P.kicker || "Our Philosophy"))}</p>
    <p class="reveal d-1 display ink-grad" style="font-size:clamp(30px,5vw,68px);margin:16px 0 0">${L2(P.title1_ko, P.title1_en)}</p>
    <p class="reveal d-2 display" style="font-size:clamp(30px,5vw,68px);margin:4px 0 0;color:rgba(29,29,31,.34)">${L2(P.title2_ko, P.title2_en)}</p>
    <p class="reveal d-3 rich" style="margin:40px auto 0;font-size:17px;line-height:1.75;color:var(--ink-2);max-width:760px">${LANG === "en" ? (HOME.intro || []).join(" ") : esc(P.body_ko || "")}</p>
  </div>
</section>

${newsCards.length ? `<section class="sec tight">
  <div class="blob bd" style="width:480px;height:480px;top:10%;right:-8%;"></div>
  <div class="container">
    ${secHead(t("latest_news"), t("whats_new"), "", { link: "#/news" })}
    ${yearBanner(YR_LIVE)}
    <div class="album-wrap reveal"><div class="album-container" id="album"></div>
      <div class="album-nav"><button class="album-nav-btn" id="album-prev">‹</button><div class="album-dots" id="album-dots"></div><button class="album-nav-btn" id="album-next">›</button></div></div>
  </div></section>` : ""}

<section class="sec alt">
  <div class="blob ba" style="width:520px;height:520px;top:5%;right:-10%;"></div><div class="blob bc" style="width:420px;height:420px;bottom:10%;left:-5%;"></div>
  <div class="container">
    ${secHead(t("pi"), t("meet_prof"))}
    <div class="split even">
      <div class="reveal"><div class="lg lg-thick refract prof-photo lift" style="max-width:440px"${aiAttr("professor:0", profName())}>${tile(PROF.photo, { cls: "portrait", glyph: "US", alt: "Prof. Uk Sim", lb: "prof" })}
        <div style="padding:18px 10px 8px"><h3 class="subhead" style="font-size:24px;margin:0">${esc(profName())}</h3><p class="muted small" style="margin:4px 0 0">${profTitle()} · ${L2((O.contact || {}).affiliation_ko, (O.contact || {}).affiliation_en)}</p><p class="small" style="margin:6px 0 0"><a href="mailto:${esc(PROF.email || (O.contact || {}).email)}" style="color:var(--blue)">${esc(PROF.email || (O.contact || {}).email)}</a></p></div></div></div>
      <div>
        <div class="reveal d-1 lg card flat rich" style="padding:30px"><p style="margin:0;font-size:16px;line-height:1.75;color:var(--ink-2)">${profBio().slice(0, 2).join("</p><p style='margin:12px 0 0;font-size:16px;line-height:1.75;color:var(--ink-2)'>")}</p></div>
        <div class="grid grid-2" style="margin-top:16px">
          <div class="reveal d-2 lg card flat"><p class="kicker" style="margin:0 0 10px">${t("education")}</p>${(PROF.education || []).map((e) => { const ko = koParen(e.text); const deg = (e.text.match(/^(Ph\.?\s?D\.?|M\.S\.|B\.S\.)/) || [""])[0]; return `<div class="small" style="margin:0 0 8px;line-height:1.5"><span class="mono" style="color:var(--blue);font-size:11px;font-weight:700">${esc(e.period)}</span><br>${LANG !== "en" && ko ? `${esc(ko)}<span class="muted"> · ${esc(koDegree(deg))}</span>` : `${esc(e.text.split(",")[0])}<span class="muted"> · ${esc(stripKoParen(e.text.split(",").slice(1, 3).join(",")))}</span>`}</div>`; }).join("")}</div>
          <div class="reveal d-3 lg card flat"><p class="kicker" style="margin:0 0 10px">${t("experience")}</p>${(PROF.experience || []).slice(0, 5).map((e) => { const ko = koParen(e.text); const en = e.text.replace(/^\s*(?:Present|present)?[.\s]*/, ""); return `<div class="small" style="margin:0 0 8px;line-height:1.5"><span class="mono" style="color:var(--blue);font-size:11px;font-weight:700">${esc(perLabel(e.period))}</span><br>${LANG !== "en" && ko ? esc(ko) : esc(stripKoParen(en))}</div>`; }).join("")}</div>
        </div>
        <div style="margin-top:18px"><a href="#/professor" class="reveal d-4 link-arrow">${t("view_profile")}</a></div>
      </div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="blob bc" style="width:480px;height:480px;top:10%;left:-5%;"></div><div class="blob bb" style="width:480px;height:480px;bottom:5%;right:-5%;"></div>
  <div class="container">
    ${secHead(t("research_areas"), `${RES.ko_topics.length}${L2("개의 연구 주제,<br>하나의 목표.", " topics,<br>one goal.")}`, t("research_lead"), { link: "#/research" })}
    <div class="grid grid-3">${RES.ko_topics.slice(0, 6).map((tp, i) => researchCard(tp, i)).join("")}</div>
  </div>
</section>

<section class="sec alt">
  <div class="blob be" style="width:480px;height:480px;top:-5%;right:-10%;"></div><div class="blob ba" style="width:420px;height:420px;bottom:5%;left:-5%;"></div>
  <div class="container">
    ${secHead(t("recent_pubs"), L2("최근 논문", "Latest publications."), "", { link: "#/publication", linkText: `${t("all")} ${stats.pubs} →` })}
    <div class="lg reveal d-2 pub-list" style="padding:6px 22px">${PUBS.slice(0, 6).map((p) => pubRow(p, true)).join("")}</div>
  </div>
</section>

${COVERS.length ? `<section class="sec tight" style="padding-top:64px">
  <div class="container">${secHead(t("cover_articles"), L2("표지를 장식한 연구.", "On the cover."), "", { link: "#/publication/cover" })}</div>
  <div style="overflow:hidden;padding:10px 0 20px"><div class="marquee-track">${COVERS.concat(COVERS).map((c) => `<div class="g" data-lb="covers-home" data-src="${esc(c)}" style="width:170px;aspect-ratio:3/4;border-radius:12px;overflow:hidden;flex-shrink:0;box-shadow:0 12px 30px -12px rgba(15,23,42,.35);cursor:zoom-in;background:#fff"><img loading="lazy" decoding="async" src="${esc(c)}" alt="cover"></div>`).join("")}</div></div>
</section>` : ""}

<section class="sec">
  <div class="blob bd" style="width:520px;height:520px;top:5%;left:-10%;"></div><div class="blob be" style="width:440px;height:440px;bottom:10%;right:-5%;"></div>
  <div class="container">
    ${secHead(t("people"), L2("사람이 곧 연구입니다.", "People are the research."), "", { link: "#/members" })}
    <div class="grid grid-4" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">${currentGroups.flatMap((g) => g.members).map((m, i) => memberMini(m, i)).join("")}</div>
  </div>
</section>

${GRAM.length ? `<section class="sec alt">
  <div class="blob bb" style="width:520px;height:520px;top:5%;right:-10%;"></div>
  <div class="container">
    ${secHead("#NEELstagram", L2("살아 숨쉬는 연구실.", "A living laboratory."), t("gram_lead"), { link: "#/neelstagram" })}
    ${gallery(GRAM.flatMap((p) => p.images.concat(p.slides)).slice(0, 12), "gram-home", { cls: "cols-6" })}
  </div></section>` : ""}

${visitsSection()}

${contactCTA()}`;
  }

  function newsHighlights() {
    const cards = [], art = (a, i) => cards.push({ tag: L2("뉴스", "NEWS"), title: a.title, img: a.images[0], date: [isFresh(a) ? a.date.replace(/-/g, ".") : "", photoCap(a)].filter(Boolean).join(" · "), href: "#/news#news-" + i, doc: /\/award-/.test(a.images[0]) });
    (NEWS.articles || []).forEach((a, i) => { if (isFresh(a) && a.images[0]) art(a, i); });
    (NEWS.articles || []).filter((x) => x.href && x.images[0] && !pinned(x)).forEach((x) => cards.push({ tag: L2("뉴스", "NEWS"), title: x.title, img: x.images[0], date: x.date, href: x.href }));
    ((NEWS.updates && NEWS.updates.items) || []).filter((u) => u.kind === "cover" && u.num).forEach((u) => { const p = PUBS.find((x) => x.num === u.num); const img = p && p.images && p.images[0]; if (img) cards.push({ tag: L2("표지", "COVER") + (jcrOf(p) ? ` · IF ${jcrOf(p).jif}` : ""), title: `${jname(p)} — ${txt(p.title || "").replace(/^"|"$/g, "")}`, img, date: u.date, href: "#/publication#pub-" + u.num }); });
    (NEWS.latest || []).forEach((cap, i) => { const img = NEWS.latest_images[i * 2] || NEWS.latest_images[i]; if (img) cards.push({ tag: L2("하이라이트", "HIGHLIGHT"), title: txt(cap), img, date: yearOf(cap), href: "#/news" }); });
    (NEWS.articles || []).forEach((a, i) => { if (a.images[0] && !a.href && !isFresh(a)) art(a, i); });
    RNEWS.slice(0, 4).forEach((a, i) => { if (a.images[0]) cards.push({ tag: L2("연구 성과", "RESEARCH"), title: a.title, img: a.images[0], date: "", href: "#/news/research-news#rn-" + i }); });
    return cards.slice(0, 8);
  }
  function mountAlbum() {
    const wrap = $("#album"); if (!wrap) return;
    const cards = newsHighlights(); let cur = 0;
    wrap.innerHTML = cards.map((c, i) => `<div class="album-card${c.doc ? " doc" : ""}" data-i="${i}" style="${pal(i)}"><div class="ph"><img loading="lazy" decoding="async" src="${esc(c.img)}" alt=""></div><div class="txt"><span class="album-tag">${esc(c.tag)}</span><h3 class="album-title">${esc(c.title)}</h3>${c.date ? `<p class="album-date">${esc(c.date)}</p>` : ""}</div></div>`).join("");
    $("#album-dots").innerHTML = cards.map((_, i) => `<i data-i="${i}"></i>`).join("");
    const els = $$(".album-card", wrap);
    function upd() {
      els.forEach((el, i) => { el.classList.remove("center", "left", "right"); const r = (i - cur + cards.length) % cards.length; if (r === 0) el.classList.add("center"); else if (r === 1) el.classList.add("right"); else if (r === cards.length - 1) el.classList.add("left"); });
      $$("#album-dots i").forEach((d, i) => d.classList.toggle("on", i === cur));
    }
    els.forEach((el, i) => el.addEventListener("click", () => { if (i === cur) location.hash = cards[i].href; else { cur = i; upd(); } }));
    $("#album-prev").onclick = () => { cur = (cur - 1 + cards.length) % cards.length; upd(); };
    $("#album-next").onclick = () => { cur = (cur + 1) % cards.length; upd(); };
    $$("#album-dots i").forEach((d) => d.onclick = () => { cur = +d.dataset.i; upd(); });
    upd();
  }
  function researchCard(tp, i) {
    const tags = (tp.papers || []).slice(0, 3).map((p) => p.journal).filter(Boolean);
    const tx = topicText(tp);
    return `<a href="#/research#topic-${i + 1}" class="rc reveal d-${(i % 3) + 1}"${aiAttr("research:" + i, LANG === "en" ? tp.title_en : tp.title_ko)}>${tile(tp.image, { i, glyph: String(i + 1).padStart(2, "0"), alt: tp.title_en })}
      <div class="rc-num">${String(i + 1).padStart(2, "0")}${tp.papers && tp.papers.some((p) => p.cover) ? ' · <span style="color:#d48800">★ cover</span>' : ""}</div>
      <div class="rc-title">${esc(LANG === "en" && tp.title_en ? tp.title_en : tp.title_ko)}</div>
      ${LANG === "en" ? "" : `<div class="rc-sub">${esc(tp.title_en)}</div>`}
      <div class="rc-desc rich">${(tx.desc || [])[0] || ""}</div>
      <div class="rc-tags">${tags.map((x) => `<span class="rc-tag">${esc(x)}</span>`).join("")}</div></a>`;
  }
  function memberMini(m, i) {
    return `<a href="#/members#mem-${slugify(m.name_en)}" class="lg card reveal d-${(i % 6) + 1}" style="padding:16px;text-align:center"><div class="mem-avatar" style="${pal(i)};width:64px;height:64px;font-size:20px;margin:0 auto 10px">${esc(initials(m.name_en))}</div><div class="mem-name" style="font-size:14px">${esc(memberNames(m)[0])}</div><div class="mem-ko" style="font-size:12px">${esc(memberNames(m)[1])}</div><div class="mem-role" style="font-size:9.5px;margin-top:6px">${txt((m.roles || [])[0] || "")}</div></a>`;
  }
  function contactCTA() {
    const C = O.contact || {};
    return `<section class="sec">
  <div class="blob bb" style="width:520px;height:520px;top:-10%;right:-5%;"></div><div class="blob be" style="width:480px;height:480px;bottom:-20%;left:-5%;"></div>
  <div class="container"><div class="lg lg-thick refract cta-box reveal shine" id="contact">
    <p class="kicker">${t("join_neel")}</p><h2 class="display ink-grad">${t("cta_title")}</h2>
    <div class="notice rich">${(HOME.notice || []).join("<br>")}</div>
    <div class="hero-actions"><a href="mailto:${esc(C.email)}" class="btn btn-pri btn-lg">✉ ${esc(C.email)}</a><a href="${esc(C.google_site)}" target="_blank" rel="noopener" class="btn btn-ghost btn-lg">${t("google_site")} ↗</a></div>
    <div class="info-grid">
      <div class="lg"><div class="lbl">${t("affiliation")}</div><div class="val">${L2(C.affiliation_ko, C.affiliation_en)}<br><a href="${esc(C.saint)}" target="_blank" rel="noopener" style="color:var(--blue)">saint.skku.edu ↗</a></div></div>
      <div class="lg"><div class="lbl">${t("email")}</div><div class="val"><a href="mailto:${esc(C.email)}" style="color:var(--blue)">${esc(C.email)}</a><br><span class="muted small">${L2("연구원 · 대학원생 지원 문의", "Researcher / graduate applications")}</span></div></div>
      <div class="lg"><div class="lbl">${t("address")}</div><div class="val">${L2(C.address_ko, C.address_en)}</div></div>
    </div>
  </div></div></section>`;
  }

  /* ---------- Professor ---------- */
  function pageProfessor() {
    const C = O.contact || {};
    const tl = (arr, kind) => `<div class="timeline">${arr.map((e) => tlItem(e, kind)).join("")}</div>`;
    return hero({ kicker: t("pi"), title: esc(profName()), lead: `${profTitle()}<br>${profAffil()}`, b1: "ba", b2: "bb" }) + `
<section class="sec tight" style="padding-top:20px">
  <div class="container"><div class="split">
    <div class="sticky reveal"><div class="lg lg-thick refract prof-photo"${aiAttr("professor:0", profName())}>${tile(PROF.photo, { cls: "portrait", glyph: "US", alt: "Prof. Uk Sim", lb: "prof" })}
      <div style="padding:18px 10px 8px"><h3 class="subhead" style="font-size:22px;margin:0">${esc(profName())}</h3><p class="muted small rich" style="margin:6px 0 0;line-height:1.55">${LANG !== "en" && (O.professor || {}).affiliation_ko ? `${profTitle()}<br>${profAffil()}<br>${(PROF.affiliation || []).slice(1).join("<br>")}` : (PROF.affiliation || []).join("<br>")}</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;padding:6px 10px 10px"><a href="mailto:${esc(PROF.email || C.email)}" class="btn btn-pri btn-sm">✉ ${esc(PROF.email || C.email)}</a><a href="#/publication" class="btn btn-ghost btn-sm">${t("publication")}</a></div></div></div>
    <div>
      <div class="reveal d-1"><p class="kicker">${t("bio")}</p>${profBio().map((b) => `<p class="rich" style="font-size:16px;line-height:1.75;color:var(--ink-2);margin:10px 0">${b}</p>`).join("")}${LANG !== "en" && (O.professor || {}).bio_ko ? `<details class="bio-en"><summary>English</summary>${(PROF.bio || []).map((b) => `<p class="rich small muted" style="line-height:1.7;margin:8px 0">${b}</p>`).join("")}</details>` : ""}</div>
      <div class="divider"></div>
      <div class="grid grid-2">
        <div class="reveal lg card flat"><p class="kicker" style="margin:0 0 16px">${t("education")}</p>${tl(PROF.education || [], "edu")}</div>
        <div class="reveal d-1 lg card flat"><p class="kicker" style="margin:0 0 16px">${t("experience")}</p>${tl(PROF.experience || [], "exp")}</div>
      </div>
      <div class="divider"></div>
      <p class="reveal kicker" style="margin:0 0 18px">${t("activities")}</p>
      <div class="grid grid-2">${(PROF.activities || []).map((g, i) => `<div class="reveal d-${i + 1} act-group"><h4>${esc(g.title || "")}</h4><ul>${g.items.map((it) => `<li><span class="per">${esc(perLabel(it.period))}</span><span class="rich">${it.period ? stripPer(it.html) : it.html}</span></li>`).join("")}</ul></div>`).join("")}</div>
      ${MET && (MET.rankless || MET.reviews) ? `<div class="divider"></div><p class="reveal kicker" style="margin:0 0 18px">${L2("연구 영향력 · 학계 기여", "Impact & service")}</p>${ranklessStrip({ card: true })}${reviewsBlock()}` : ""}
      <div class="divider"></div>
      <p class="reveal kicker" style="margin:0 0 18px">${t("selected_pubs")} · ${(PROF.selected_pubs || []).length}</p>
      <div class="lg pub-list reveal" style="padding:4px 22px">${(PROF.selected_pubs || []).map((p) => `<div class="pub-row"><div class="pub-num">${String(p.num).padStart(2, "0")}</div><div class="pub-body"><div class="rich" style="font-size:13.5px;line-height:1.6;color:var(--ink-2)">${hl(p.html)}</div>${p.cover ? `<div style="margin-top:6px"><span class="tag gold">★ Cover</span></div>` : ""}</div></div>`).join("")}</div>
    </div>
  </div></div>
</section>
<section class="sec"><div class="blob bb" style="width:520px;height:520px;top:10%;left:10%;"></div><div class="blob be" style="width:420px;height:420px;bottom:0;right:10%;"></div>
  <div class="container quote-block"><p class="reveal q display ink-grad">${L2("“ 재생 가능한 에너지는 소재에서 시작해,<br>원자 수준의 이해로 완성됩니다. ”", "“ Renewable energy begins with materials<br>and is completed through atomic-level understanding. ”")}</p><p class="reveal d-1 kicker" style="margin-top:24px">${L2("— 심욱 교수", "— Prof. Uk Sim")}</p></div></section>`;
  }

  /* ---------- Research ---------- */
  function pageResearch() {
    const ko = RES.ko_topics || [], en = RES.en_topics || [];
    return hero({ kicker: t("research_areas"), title: `${ko.length} ${L2("개의 연구 주제.", "Research Topics.")}`, lead: t("research_lead"), photo: RES.overview_images && RES.overview_images[0], b1: "bc", b2: "ba" }) + `
<section class="sec tight"><div class="container">
  ${RES.intro && RES.intro.length ? `<div class="lg card flat reveal rich" style="max-width:900px;margin:0 auto 40px;padding:28px;font-size:15.5px;line-height:1.75;color:var(--ink-2)">${LANG !== "en" && (O.philosophy || {}).body_ko ? `${esc(O.philosophy.body_ko)}<details class="bio-en"><summary>English</summary><p class="small muted" style="line-height:1.7;margin:8px 0 0">${RES.intro.join("<br><br>")}</p></details>` : RES.intro.join("<br><br>")}</div>` : ""}
  ${RES.overview_images && RES.overview_images[0] ? `<div class="reveal lg lg-thick refract" style="padding:10px;border-radius:30px;max-width:1000px;margin:0 auto 48px">${tile(RES.overview_images[0], { cls: "auto contain", lb: "res-ov" })}</div>` : ""}
  <div class="grid grid-3">${ko.map((tp, i) => researchCard(tp, i)).join("")}</div>
</div></section>
<section class="sec alt"><div class="container">
  <p class="reveal kicker" style="margin:0 0 14px">${t("topics_ko")}</p><h2 class="reveal d-1 display" style="font-size:clamp(30px,4vw,48px);margin:0 0 48px">${L2("세부 연구 내용", "Detailed topics")}</h2>
  ${ko.map((tp, i) => { const tx = topicText(tp); return `<div class="topic-detail reveal ${i % 2 ? "flip" : ""}" id="topic-${i + 1}"${aiAttr("research:" + i, LANG === "en" ? tp.title_en : tp.title_ko)}>
     <div class="img-side">${tile(tp.image, { cls: "auto contain", i, glyph: String(i + 1).padStart(2, "0"), lb: "topic-" + i, cap: tp.title_en })}</div>
     <div><div class="rc-num">${String(i + 1).padStart(2, "0")} / ${ko.length}</div><h3 class="display">${esc(LANG === "en" && tp.title_en ? tp.title_en : tp.title_ko)}</h3>${LANG === "en" ? "" : `<div class="en">${esc(tp.title_en)}</div>`}
       ${(tx.desc || []).map((d) => `<p class="desc rich">${d}</p>`).join("")}
       ${tx.bullets && tx.bullets.length ? `<ul class="bul">${tx.bullets.map((b) => `<li class="rich">${b}</li>`).join("")}</ul>` : ""}
       ${tp.papers && tp.papers.length ? `<p class="kicker" style="margin:18px 0 0;font-size:10px">${LANG === "en" ? t("rep_papers") : esc(tp.papers_label || t("rep_papers"))}</p><div class="paper-links">${tp.papers.map((p) => `<a href="${esc(p.url || "#")}" target="_blank" rel="noopener" class="${p.cover ? "cover" : ""}" title="${esc(txt(p.html))}">${esc(p.journal)}</a>`).join("")}</div>` : ""}
     </div></div>`; }).join("")}
</div></section>
${en.length && LANG === "en" ? `<section class="sec"><div class="container">
  <p class="reveal kicker" style="margin:0 0 14px">${t("topics_en")}</p><h2 class="reveal d-1 display" style="font-size:clamp(30px,4vw,48px);margin:0 0 40px">Research Areas</h2>
  <div class="grid grid-2">${en.map((tp, i) => `<div class="lg card flat reveal d-${(i % 2) + 1}" id="en-topic-${i + 1}">
     ${tp.images && tp.images.length ? `<div class="gallery cols-3" style="margin-bottom:16px;grid-template-columns:repeat(${Math.min(2, tp.images.length)},1fr)">${tp.images.map((s) => `<div class="g" style="aspect-ratio:16/10" data-lb="en-${i}" data-src="${esc(s)}"><img loading="lazy" decoding="async" src="${esc(s)}" alt=""></div>`).join("")}</div>` : ""}
     <h3 class="subhead" style="font-size:21px;margin:0 0 10px">${esc(tp.title)}</h3>${(tp.desc || []).map((d) => `<p class="rich small" style="color:var(--ink-2);line-height:1.7;margin:0 0 8px">${d}</p>`).join("")}
     ${tp.bullets && tp.bullets.length ? `<ul class="bul">${tp.bullets.map((b) => `<li class="rich">${b}</li>`).join("")}</ul>` : ""}</div>`).join("")}</div>
</div></section>` : ""}`;
  }

  /* ---------- Members ---------- */
  function pageMembers() {
    let html = hero({ kicker: t("people"), title: `${t("members_title")}.`, lead: t("members_lead"), photo: GROUP_PHOTO, b1: "bc", b2: "bb" });
    html += `<section class="sec tight"><div class="container"><div class="chips hscroll reveal" style="justify-content:center;margin-bottom:40px">${MEMBERS.map((g) => `<a href="#g-${slugify(g.title)}" class="chip">${esc(groupTitle(g.title))} · ${g.members.length}</a>`).join("")}</div>`;
    currentGroups.forEach((g, gi) => {
      html += `<div id="g-${slugify(g.title)}" style="margin-bottom:64px;scroll-margin-top:80px">
        <div class="sec-head row" style="margin-bottom:22px"><h2 class="reveal display" style="font-size:clamp(24px,3.4vw,38px);margin:0">${esc(groupTitle(g.title))}</h2><span class="mono muted small">${String(g.members.length).padStart(2, "0")}</span></div>
        <div class="grid grid-4" data-group="${gi}">${g.members.map((m, i) => memberCard(m, i, `${gi}-${i}`)).join("")}</div></div>`;
    });
    alumniGroups.forEach((g, gi) => {
      html += `<div id="g-${slugify(g.title)}" style="margin-bottom:64px;scroll-margin-top:80px">
        <div class="sec-head row" style="margin-bottom:12px"><h2 class="reveal display" style="font-size:clamp(24px,3.4vw,38px);margin:0">${esc(groupTitle(g.title))}</h2><span class="mono muted small">${g.members.length}</span></div>
        <div class="lg reveal" style="padding:6px 22px">${g.members.map((m, i) => `<div class="alumni-row" data-member="${slugify(m.name_en)}" id="mem-${slugify(m.name_en)}"${aiAttr("member:" + slugify(m.name_en), m.name_en)}><div class="mem-avatar" style="${pal(i)}">${esc(initials(m.name_en))}</div><div style="flex:1;min-width:0"><div class="nm">${m.order ? `<span class="mono muted" style="font-size:11px;margin-right:8px">${m.order}</span>` : ""}${esc(dispName(m.name))}</div><div class="rl rich">${(m.roles || []).filter((r, k) => !/^(goal|intro)$/.test(roleKind(m, k))).join(" · ")}</div></div><span class="mem-more">›</span></div>`).join("")}</div></div>`;
    });
    html += `</div></section>`;
    return html;
  }
  function memberCard(m, i, id) {
    const st = m.stats || {};
    // intro / goal lines are long → profile only; interests & positions stay on the card
    const kinds = (m.roles || []).map((r, k) => roleKind(m, k));
    const isTopic = (r, k) => kinds[k] === "interest" || kinds[k] === "now" || /interests|position|advisor|thesis/i.test(txt(origAt(m.roles, k)));
    const shown = (m.roles || []).map((r, k) => [r, k]).filter(([, k]) => kinds[k] !== "goal" && kinds[k] !== "intro");
    const roleLines = shown.filter(([r, k]) => !isTopic(r, k)).map(([r]) => r), topicLines = shown.filter(([r, k]) => isTopic(r, k)).map(([r]) => r);
    return `<div class="lg card mem-card reveal d-${(i % 4) + 1}" data-member="${slugify(m.name_en)}" id="mem-${slugify(m.name_en)}"${aiAttr("member:" + slugify(m.name_en), m.name_en)}><div class="mem-avatar" style="${pal(i)}">${esc(initials(m.name_en))}</div>
      <div><div class="mem-name">${esc(memberNames(m)[0])}</div><div class="mem-ko">${esc(memberNames(m)[1])}</div></div>
      <div class="mem-role rich">${roleLines.slice(0, 2).join("<br>")}</div>
      ${roleLines.slice(2).concat(topicLines).length ? `<div class="mem-topic rich">${roleLines.slice(2).concat(topicLines).join("<br>")}</div>` : ""}
      ${st.main != null || st.co != null ? `<div class="mem-stats">${st.main != null ? `<span class="tag">${t("main_author")} ${st.main}</span>` : ""}${st.co != null ? `<span class="tag gray">${t("co_author")} ${st.co}</span>` : ""}</div>` : ""}
      <span class="mem-more">${L2("프로필 보기", "View profile")} →</span></div>`;
  }
  /* ---------- People index: who is on which paper / patent / talk / award ----------
     Names are compared loosely (case, spaces, hyphens, Dr., common romanisation variants),
     so "Dae Joon Moon" on a paper and "Dae Jun Moon" on the members page are one person.
     Spellings a member underlined in their own Google-Sites record count as aliases too. */
  const canonName = (s) => { let c = txt(s).replace(/[†‡*#§¶]/g, "").replace(/^\s*(Dr|Prof)\.?\s+/i, "").toLowerCase().replace(/[^a-z]/g, ""); [["jeong", "jung"], ["yeong", "yong"], ["young", "yong"], ["oo", "u"]].forEach(([a, b]) => { c = c.split(a).join(b); }); return c; };
  const authorList = (s) => txt(s).split(/[“"]/)[0].split(/,|;|\band\b|&/).map((x) => x.trim()).filter(Boolean);
  const normTitle = (s) => txt(s).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
  const quotedTitle = (s) => { const m = txt(s).match(/[“"]([^”"]{20,})[”"]/); return m ? m[1] : ""; };
  const ROLE_KIND = [
    ["interest", /^\s*research\s+interests?\s*[:：]?/i],
    ["goal", /^\s*((research|future)\s+)?(goals?|vision|plans?|next\s+steps?)\s*[:：]|^\s*(연구\s*)?(목표|계획|비전)\s*[:：]/i],
    ["intro", /^\s*(about(\s+me)?|intro(duction)?|bio(graphy)?|self[- ]introduction)\s*[:：]|^\s*(자기\s*)?소개\s*[:：]/i],
    ["now", /^\s*current\s+position\s*[:：]/i],
  ];
  // the role lines are swapped for translations in KO mode → classify by the original wording
  const origAt = (arr, i) => { const r = ORIG.get(arr); return r && i in r ? r[i] : arr[i]; };
  const roleKind = (m, i) => { const o = txt(origAt(m.roles, i)); const k = ROLE_KIND.find(([, re]) => re.test(o)); return k ? k[0] : "role"; };
  const afterLabel = (h) => txt(h).replace(/^[^:：]{0,40}[:：]\s*/, "").trim();
  const splitList = (s) => s.split(/[,;·](?![^()]*\))/).map((x) => x.trim()).filter(Boolean);
  // research themes, read from paper titles (keyword rules; shown as "based on paper titles")
  const THEMES = [
    ["nh3", "암모니아 합성 · 질소/질산염 환원", "Ammonia synthesis · N₂/NO₃⁻ reduction", /ammonia|nitrate|nitrite|nitrogen reduction|\bNRR\b|\bNO3|NOx|N2 reduction|nitrogen fixation/i],
    ["water", "수전해 · 수소 생산", "Water electrolysis · H₂ production", /water[- ](electrolysis|splitting|oxidation)|hydrogen evolution|\bHER\b|oxygen evolution|\bOER\b|electrolys|electrolyz|\bhydrogen production/i],
    ["pec", "광전기화학 · 광촉매", "Photoelectrochemistry · photocatalysis", /photo(electro)?chem|photocataly|photoelectrode|photoanode|photocathode|solar[- ]driven|solar (hydrogen|fuel)/i],
    ["2d", "단원자 · 2차원 소재 촉매", "Single-atom & 2D catalysts", /single[- ]atom|MXene|graphene|two-dimensional|\b2D\b|MoS2|nanosheet|carbon nitride/i],
    ["batt", "이차전지 · 에너지 저장", "Batteries · energy storage", /batter|lithium|sodium[- ]ion|\bLi[- ]|zinc[- ]air|Zn-I|supercapacitor|energy storage/i],
    ["co2", "CO₂ 전환", "CO₂ conversion", /\bCO2\b|CO₂|carbon dioxide/i],
    ["hea", "고엔트로피 · 합금 촉매", "High-entropy & alloy catalysts", /high[- ]entropy|alloy/i],
    ["fc", "연료전지", "Fuel cells", /fuel cell/i],
    ["sea", "해수 전해", "Seawater electrolysis", /seawater/i],
    ["env", "환경 · 농업 응용", "Environment · agriculture", /agrivoltaic|crop|wastewater|pollut|urea|hydrazine/i],
    ["sense", "센서 · 바이오 응용", "Sensing · bio applications", /sensor|sensing|biosens|biomarker|cancer|therap|antibacterial|stem cell/i],
    ["semi", "반도체 공정 · 박막", "Semiconductor process · thin films", /interconnect|electrodeposition|thin film|atomic layer|\bALD\b|dielectric|\bTSV|semiconductor|quantum dot/i],
    ["comp", "계산 · 머신러닝", "Computation · machine learning", /machine learning|density functional|\bDFT\b|computational|first[- ]principles|deep learning|data[- ]driven/i],
    ["ceramic", "프로톤 전도 세라믹", "Proton-conducting ceramics", /proton[- ]conduct|protonic|solid oxide/i],
  ];
  let PEOPLE = null;
  function people() {
    if (PEOPLE) return PEOPLE;
    const list = [], bySlug = new Map(), byAlias = new Map(), pubPeople = new Map();
    MEMBERS.forEach((g, gi) => g.members.forEach((m, i) => {
      const p = { m, g, gi, i, alumni: /alumni/i.test(g.title), slug: slugify(m.name_en), pubs: [], pats: [], pres: [], awards: [] };
      const sur = m.name_en.split(/\s+/).pop().toLowerCase();
      const al = new Set([canonName(m.name_en)]);
      (m.details || []).forEach((d) => (String(d.html).match(/<(u|b)>(.*?)<\/\1>/g) || []).forEach((u) => {
        const s = txt(u).replace(/[†‡*,]/g, "").replace(/^\s*Dr\.?\s+/i, "").trim(); const w = s.split(/\s+/);
        if (w.length >= 2 && w.length <= 4 && s.length <= 32 && w.every((x) => /^[A-Z][A-Za-z'\-]+$/.test(x)) && w[w.length - 1].toLowerCase() === sur) al.add(canonName(s));
      }));
      al.forEach((a) => { if (!byAlias.has(a)) byAlias.set(a, p); });
      if (!bySlug.has(p.slug)) bySlug.set(p.slug, p);
      list.push(p);
    }));
    const find = (name) => byAlias.get(canonName(name));
    const addPub = (pb, p, role) => {
      const arr = pubPeople.get(pb.num) || []; if (arr.some((x) => x.p === p)) return; arr.push(Object.assign({ p }, role)); pubPeople.set(pb.num, arr);
      p.pubs.push(Object.assign({ pb }, role));
    };
    PUBS.forEach((pb) => {
      const au = authorList(pb.authors); const dag = au.some((a) => /[†‡]/.test(a));
      au.forEach((a, k) => { const p = find(a); if (p) addPub(pb, p, { first: dag ? /[†‡]/.test(a) : k === 0, corr: /\*/.test(a) }); });
    });
    // papers a member listed on their own record but whose author spelling we could not match
    const byTitle = new Map(); PUBS.forEach((pb) => { const k = normTitle(pb.title); if (k.length > 24 && !byTitle.has(k)) byTitle.set(k, pb); });
    list.forEach((p) => (p.m.details || []).forEach((d) => { const q = quotedTitle(d.html); const pb = q && byTitle.get(normTitle(q)); if (pb) addPub(pb, p, { first: false, corr: false }); }));
    (PATS.registered || []).concat(PATS.applications || []).forEach((pt) => { const seen = new Set(); authorList(pt.inventors).forEach((a) => { const p = find(a); if (p && !seen.has(p)) { seen.add(p); p.pats.push(pt); } }); });
    PRES.forEach((y) => y.items.forEach((it) => { const seen = new Set(); authorList(it.text).forEach((a) => { const p = find(a); if (p && !seen.has(p)) { seen.add(p); p.pres.push(Object.assign({ year: y.year }, { it })); } }); }));
    AWARDS.forEach((aw) => { const names = authorList(aw.recipient || String(aw.headline || "").split(/[,.]/)[0]); const seen = new Set(); names.forEach((a) => { const p = find(a); if (p && !seen.has(p)) { seen.add(p); p.awards.push(aw); } }); });
    list.forEach((p) => p.pubs.sort((a, b) => (+b.pb.year || 0) - (+a.pb.year || 0) || (b.pb.num || 0) - (a.pb.num || 0)));
    PEOPLE = { list, bySlug, pubPeople };
    return PEOPLE;
  }
  const personName = (p) => memberNames(p.m)[0];
  function personChip(x, opts) {
    const p = x.p || x, o = opts || {};
    const tag = o.count != null ? `<i>${o.count}</i>` : x.first ? `<i>${L2("1저자", "1st")}</i>` : "";
    return `<button type="button" class="person${p.alumni ? " alum" : ""}" data-member="${esc(p.slug)}" title="${esc(dispName(p.m.name))}${p.alumni ? " · " + esc(groupTitle("alumni")) : ""}"><span class="pav" style="${pal(p.i)}">${esc(initials(p.m.name_en))}</span><span class="pn">${esc(personName(p))}</span>${tag}</button>`;
  }
  function pubPeopleRow(pb) {
    const arr = people().pubPeople.get(pb.num) || []; if (!arr.length) return "";
    return `<div class="pub-people"><span class="lbl">${L2("참여 구성원", "NEEL authors")}</span>${arr.map((x) => personChip(x)).join("")}</div>`;
  }
  function personThemes(p) {
    const c = new Map(); p.pubs.forEach(({ pb }) => THEMES.forEach(([id, , , re]) => { if (re.test(pb.title || "")) c.set(id, (c.get(id) || 0) + 1); }));
    return THEMES.filter(([id]) => c.has(id)).map(([id, ko, en]) => ({ id, label: L2(ko, en), n: c.get(id) })).sort((a, b) => b.n - a.n);
  }
  // sections of the member's own Google-Sites record that exist nowhere else on the site
  function personRecords(p) {
    const out = { prep: [], before: [] }; let kind = null;
    (p.m.details || []).forEach((d) => {
      const tx = txt(d.html);
      if (/^\[.*\]$/.test(tx) || /^<.*>$/.test(tx) || d.k.startsWith("h")) { kind = /prep|submit|progress/i.test(tx) ? "prep" : /before/i.test(tx) && !/patent/i.test(tx) ? "before" : null; return; }
      if (kind && tx.length > 30) out[kind].push(d.html);
    });
    return out;
  }
  function profileHTML(p) {
    const m = p.m, kinds = (m.roles || []).map((r, i) => roleKind(m, i));
    const pick = (k) => (m.roles || []).filter((r, i) => kinds[i] === k);
    const roles = pick("role"), interests = pick("interest").flatMap((r) => splitList(afterLabel(r))), goals = pick("goal").map(afterLabel), intro = pick("intro").map(afterLabel), now = pick("now").map(afterLabel);
    const themes = personThemes(p), st = m.stats || {};
    const nPub = p.pubs.length, nFirst = p.pubs.filter((x) => x.first).length, nCover = p.pubs.filter((x) => x.pb.cover).length;
    const yrs = p.pubs.map((x) => +x.pb.year).filter(Boolean), y0 = Math.min(...yrs), y1 = Math.max(...yrs);
    const span = yrs.length ? (y0 === y1 ? String(y0) : `${y0}–${y1}`) : "";
    const top = themes.slice(0, 2).map((x) => x.label);
    // the member's own "Main author" count (Google Site) wins over the count computed from † marks
    const showFirst = nFirst && st.main == null;
    const summary = nPub ? L2(
      `${span}년 NEEL에서 논문 ${nPub}편에 ${top.length ? "참여했으며" : "참여했습니다"}${showFirst ? `(그중 ${nFirst}편은 1저자·공동 1저자)` : ""}${top.length ? `, 주로 <b>${esc(top.join(", "))}</b> 연구를 해 왔습니다` : ""}.`,
      `${nPub} NEEL paper${nPub > 1 ? "s" : ""} (${span})${showFirst ? `, ${nFirst} as first or co-first author` : ""}${top.length ? ` — mostly on <b>${esc(top.join(" and "))}</b>` : ""}.`) : "";
    const nCite = p.pubs.reduce((sum, x) => sum + citeN(x.pb), 0);
    const tiles = [[L2("NEEL 논문", "NEEL papers"), nPub], [L2("논문 인용", "Citations"), nCite ? fmtN(nCite) : 0], [t("main_author"), st.main != null ? st.main : nFirst], [t("co_author"), st.co != null ? st.co : 0], [L2("표지 논문", "Covers"), nCover], [t("stat_pat"), p.pats.length], [t("stat_pres"), p.pres.length], [t("stat_award"), p.awards.length]].filter((x) => x[1]);
    const collab = new Map(); p.pubs.forEach(({ pb }) => (people().pubPeople.get(pb.num) || []).forEach((x) => { if (x.p !== p) collab.set(x.p, (collab.get(x.p) || 0) + 1); }));
    const collabTop = Array.from(collab.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const rec = personRecords(p);
    const all = people().list, k = all.indexOf(p), prev = all[(k - 1 + all.length) % all.length], next = all[(k + 1) % all.length];
    const maxT = themes.length ? themes[0].n : 1;
    const pubLi = ({ pb, first, corr }) => `<li class="pf-pub"><div class="pf-pub-t">${pb.doi ? `<a href="${esc(pb.doi)}" target="_blank" rel="noopener">${esc(pb.title)}</a>` : esc(pb.title)}</div>
        <div class="pf-pub-m"><span class="journal">${esc(jname(pb))}</span><span class="mono">${esc(pb.year || "")}</span>${citeN(pb) ? (citeOf(pb) ? `<button type="button" class="tag" data-cite="${pb.num}" title="${L2("인용 분석 보기", "Citation analysis")}">${L2("인용", "cited")} ${fmtN(citeN(pb))}</button>` : `<a class="tag" href="${esc(gsOf(pb).u)}" target="_blank" rel="noopener" title="Google Scholar">${L2("인용", "cited")} ${fmtN(citeN(pb))}</a>`) : ""}${first ? `<span class="tag">${L2("1저자", "1st author")}</span>` : ""}${corr ? `<span class="tag pink">${L2("교신", "Corresp.")}</span>` : ""}${pb.cover ? `<span class="tag gold">★ Cover</span>` : ""}<a class="pf-num" href="#/publication#pub-${pb.num}">#${pb.num}</a></div></li>`;
    const acc = (title, n, body, open) => `<details class="pf-acc"${open ? " open" : ""}><summary><span>${title}</span><span class="mono muted">${n}</span></summary><div class="pf-acc-b">${body}</div></details>`;
    const LIM = 6;
    return `<div class="pf-top">
      <button class="pf-nav" data-member="${esc(prev.slug)}" aria-label="${L2("이전 구성원", "Previous member")}">‹</button>
      <span class="mono muted small">${esc(groupTitle(p.g.title))}${m.order ? ` · #${m.order}` : ""}</span>
      <button class="pf-nav" data-member="${esc(next.slug)}" aria-label="${L2("다음 구성원", "Next member")}">›</button>
      <button class="pf-close" id="pf-close" aria-label="${t("close")}">✕</button></div>
    <div class="pf-head"><div class="mem-avatar" style="${pal(p.i)}">${esc(initials(m.name_en))}</div>
      <div class="pf-id"><h3 class="display">${esc(memberNames(m)[0])}</h3><div class="mem-ko">${esc(memberNames(m)[1])}</div>
        ${roles.length ? `<div class="mem-role rich" style="margin-top:10px">${roles[0]}</div>${roles.slice(1).map((r) => `<div class="pf-sub rich">${r}</div>`).join("")}` : ""}
        ${now.length ? `<div class="pf-sub"><span class="tag green">${L2("현재", "Now")}</span> ${esc(now.join(" · "))}</div>` : ""}</div></div>
    ${intro.length ? `<p class="pf-intro">${esc(intro.join(" "))}</p>` : ""}
    ${summary ? `<p class="pf-summary">${summary}</p>` : ""}
    ${tiles.length ? `<div class="pf-tiles">${tiles.map(([l, v]) => `<div class="pf-tile"><div class="v">${v}</div><div class="l">${esc(l)}</div></div>`).join("")}</div>` : ""}
    ${interests.length ? `<div class="pf-sec"><p class="kicker">${L2("연구 관심 분야", "Research interests")}</p><div class="chips">${interests.map((x) => `<span class="chip blue static">${esc(x)}</span>`).join("")}</div></div>` : ""}
    ${goals.length ? `<div class="pf-sec"><p class="kicker">${L2("앞으로의 연구 목표", "What's next")}</p>${goals.map((g) => `<p class="pf-goal">${esc(g)}</p>`).join("")}</div>` : (!p.alumni && isAdmin() ? `<div class="pf-sec"><p class="kicker">${L2("앞으로의 연구 목표", "What's next")}</p><p class="muted small">${L2("구글 사이트 구성원 이름 아래에 “Research goal: …” 한 줄을 넣으면 여기에 표시됩니다. (관리자에게만 보이는 안내)", "Add a line “Research goal: …” under the name on the Google Site to show it here. (admin-only hint)")}</p></div>` : "")}
    ${themes.length ? `<div class="pf-sec"><p class="kicker">${L2("주로 해 온 연구", "Main research so far")}</p><div class="pf-bars">${themes.slice(0, 5).map((x) => `<div class="pf-bar" title="${esc(x.label)} · ${x.n}${L2("편", " papers")}"><span class="lb">${esc(x.label)}</span><span class="tr"><span style="width:${Math.max(6, Math.round(x.n / maxT * 100))}%"></span></span><span class="n mono">${x.n}</span></div>`).join("")}</div><p class="pf-note">${L2("NEEL 논문 제목의 키워드로 자동 분류했습니다.", "Auto-classified from the titles of NEEL papers.")}</p></div>` : ""}
    ${collabTop.length ? `<div class="pf-sec"><p class="kicker">${L2("자주 함께한 구성원", "Frequent NEEL co-authors")}</p><div class="pf-people">${collabTop.map(([q, n]) => personChip(q, { count: n })).join("")}</div></div>` : ""}
    ${nPub ? `<div class="pf-sec"><p class="kicker">${L2("NEEL 논문", "NEEL papers")} · ${nPub}</p><ol class="pf-pubs">${p.pubs.slice(0, LIM).map(pubLi).join("")}</ol>${nPub > LIM ? `<ol class="pf-pubs hidden" id="pf-more">${p.pubs.slice(LIM).map(pubLi).join("")}</ol><button class="btn btn-ghost pf-morebtn" id="pf-morebtn">${L2(`논문 ${nPub - LIM}편 더 보기`, `Show ${nPub - LIM} more`)} ▾</button>` : ""}</div>` : ""}
    <div class="pf-sec">
      ${p.pats.length ? acc(t("stat_pat"), p.pats.length, `<ul class="pf-list">${p.pats.map((x) => `<li><a href="#/patent#pat-${x.status}-${x.num}">${esc(x.title)}</a> <span class="tag ${x.status === "registered" ? "green" : "orange"}">${x.status === "registered" ? t("registered") : t("application")}</span></li>`).join("")}</ul>`) : ""}
      ${p.pres.length ? acc(t("stat_pres"), p.pres.length, `<ul class="pf-list">${p.pres.map(({ it, year }) => `<li><span class="mono muted">${esc(year)}</span> <a href="#/presentation#pres-${it.num}">${esc((quotedTitle(it.text) || it.text).slice(0, 160))}</a>${it.invited ? ` <span class="tag">${t("invited")}</span>` : ""}</li>`).join("")}</ul>`) : ""}
      ${p.awards.length ? acc(t("stat_award"), p.awards.length, `<ul class="pf-list">${p.awards.map((a) => `<li><span class="mono muted">${esc(a.year)}</span> <a href="#/award#award-${a.num}">${esc(a.headline)}</a></li>`).join("")}</ul>`) : ""}
      ${rec.prep.length ? acc(L2("투고 · 준비 중인 논문", "Submitted & in preparation"), rec.prep.length, `<ul class="pf-list rich">${rec.prep.map((h) => `<li>${hl(h)}</li>`).join("")}</ul>`) : ""}
      ${rec.before.length ? acc(L2("NEEL 이전 논문", "Before NEEL"), rec.before.length, `<ul class="pf-list rich">${rec.before.map((h) => `<li>${hl(h)}</li>`).join("")}</ul>`) : ""}
      ${m.details && m.details.length ? acc(L2("구글 사이트 원본 기록", "Original record (Google Site)"), "", memberDetails(m)) : ""}
    </div>
    <div class="pf-actions"><button class="btn btn-ghost" id="pf-ai">✨ ${L2("AI에게 이 사람에 대해 묻기", "Ask AI about this person")}</button></div>`;
  }
  let profileSlug = null;
  function openProfile(slug) {
    const p = people().bySlug.get(slug); if (!p) return;
    const panel = $("#profile-panel"), sheet = $("#profile-sheet"); if (!panel || !sheet) return;
    profileSlug = slug;
    sheet.innerHTML = profileHTML(p); sheet.scrollTop = 0;
    panel.classList.add("show"); document.body.style.overflow = "hidden";
    $("#pf-close").onclick = closeProfile;
    const mb = $("#pf-morebtn"); if (mb) mb.onclick = () => { $("#pf-more").classList.remove("hidden"); mb.remove(); };
    $("#pf-ai").onclick = () => { closeProfile(); askAbout("member:" + slug); };
  }
  function closeProfile() { const panel = $("#profile-panel"); if (!panel || !panel.classList.contains("show")) return; panel.classList.remove("show"); document.body.style.overflow = ""; profileSlug = null; }
  function bindProfile() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-member]"); if (!el || e.target.closest("a")) return;
      e.preventDefault(); openProfile(el.getAttribute("data-member"));
    });
    const bg = $("#profile-bg"); if (bg) bg.onclick = closeProfile;
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && profileSlug) closeProfile(); });
  }
  function memberDetails(m) {
    if (!m.details || !m.details.length) return `<div class="muted small">—</div>`;
    return `<div class="rich">${m.details.map((d) => {
      const tx = txt(d.html);
      if (/^\[.*\]$/.test(tx) || /^<.*>$/.test(tx)) return `<span class="lbl">${esc(tx.replace(/^[\[<]|[\]>]$/g, ""))}</span><br>`;
      if (d.k === "li") return `<li>${hl(d.html)}</li>`;
      if (d.k.startsWith("h")) return `<span class="lbl">${d.html}</span><br>`;
      return `<p>${hl(d.html)}</p>`;
    }).join("")}</div>`;
  }

  /* ---------- Publications ---------- */
  function pubRow(p, compact) {
    const link = p.doi || (p.links && p.links[0]) || "";
    const thumbs = p.images && p.images.length ? `<div class="pub-thumbs">${p.images.slice(0, 2).map((s) => `<div class="g" data-lb="pub-${p.num}" data-src="${esc(s)}" data-cap="#${p.num} ${esc(p.cover_info && s === p.cover_info.file ? `${p.cover_info.label} · ${p.cover_info.issue} — ${p.title}` : p.title)}"><img loading="lazy" decoding="async" src="${esc(s)}" alt="${esc(p.cover_info && s === p.cover_info.file ? p.cover_info.label : "")}"></div>`).join("")}</div>` : "";
    return `<div class="pub-row" id="pub-${p.num}"${aiAttr("pub:" + p.num, "#" + p.num + " " + (p.title || p.journal))}><div class="pub-num">#${String(p.num).padStart(3, "0")}</div><div class="pub-body">
      <div class="pub-title">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(p.title || txt(p.journal_html))}</a>` : esc(p.title || txt(p.journal_html))}${p.cover ? ` <span class="tag gold"${p.cover_info ? ` title="${esc(p.cover_info.label + " · " + p.cover_info.issue)}"` : ""}>★ ${esc((p.cover_info && p.cover_info.label) || "Cover")}</span>` : ""}${p.accepted ? ` <span class="tag green">Accepted</span>` : ""}</div>
      <div class="pub-authors rich">${hl(p.authors)}</div>
      ${compact ? "" : pubPeopleRow(p)}
      <div class="pub-meta"><span class="journal">${esc(jname(p))}</span><span class="year">${p.year || ""}</span>${jifMeta(p)}${p.publisher ? `<span>${esc(p.publisher)}</span>` : ""}${p.doi ? `<a href="${esc(p.doi)}" target="_blank" rel="noopener">DOI</a>` : ""}${p.cover_info && p.cover_info.doi ? `<a href="${esc(p.cover_info.doi)}" target="_blank" rel="noopener" title="${esc(p.cover_info.label + " · " + p.cover_info.issue)}">${L2("표지 DOI", "Cover DOI")}</a>` : ""}${p.pdf ? `<a href="${esc(p.pdf)}" target="_blank" rel="noopener">PDF</a>` : ""}${(p.links || []).filter((u) => !/doi\.org|drive\.google/.test(u) && !(p.news || []).some((n) => n.url === u)).slice(0, 1).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">Link</a>`).join("")}</div>
      ${!compact && ((p.ack && p.ack.length) || (p.notes && p.notes.length)) ? `<div class="pub-extra">${p.notes && p.notes.length ? `<div class="rich">${p.notes.join("<br>")}</div>` : ""}${p.ack && p.ack.length ? `<div><span class="lbl">Acknowledgment</span><span class="rich">${p.ack.join(" ")}</span></div>` : ""}</div>` : ""}
      ${!compact && p.news && p.news.length ? `<div class="pub-news">${p.news.map((n) => `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>`).join("")}</div>` : ""}
    </div>${thumbs}${citeBadge(p)}</div>`;
  }
  function pagePublication() {
    const years = Array.from(new Set(PUBS.map((p) => p.year).filter(Boolean))).sort((a, b) => b - a);
    const nIF = PUBS.filter((p) => jcrOf(p)).length, nTop = PUBS.filter((p) => { const x = jTop(jcrOf(p)); return x != null && x <= 10; }).length;
    const hdr = (D.publications && D.publications.header) || "";
    const inprep = D.publications && D.publications.in_prep_link ? (D.pages["publicationin-prep"] ? "#/publicationin-prep" : D.publications.in_prep_link) : "";
    return hero({ kicker: t("pubs_title"), title: `${stats.pubs} ${L2("편의 논문.", "Papers.")}`, lead: `${esc(hdr)}${inprep ? `<br><a href="${esc(inprep)}" class="link-arrow" style="margin-top:8px">${t("in_prep")}</a>` : ""}`, b1: "ba", b2: "be" }) + citeOverview() + `
<section class="sec tight"><div class="container">
  <div class="toolbar reveal"><div class="searchbar"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/></svg><input id="pub-q" type="text" placeholder="${t("search")} · title, author, journal, year…" autocomplete="off"></div>
    <div class="toolbar-r" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${CITES || nIF ? `<div class="seg-switch" id="pub-sort" role="group" aria-label="${L2("정렬", "Sort")}"><button type="button" data-sort="new" class="on">${L2("최신순", "Newest")}</button>${CITES ? `<button type="button" data-sort="cite">${L2("인용순", "Most cited")}</button>` : ""}${nIF >= 3 ? `<button type="button" data-sort="if" title="${esc(L2("저널의 최신 JCR Impact Factor 순", "by the journal's newest JCR Impact Factor"))}">${L2("IF순", "By IF")}</button>` : ""}</div>` : ""}
    ${nTop >= 3 ? `<label class="chip" id="pub-top" style="user-select:none" title="${esc(L2("최신 JCR 에서 분야 상위 10% 안에 드는 저널에 실린 논문", "papers in journals ranked in the top 10% of their JCR category (newest JCR)"))}"><input type="checkbox" id="pub-top-cb" style="margin:0"> ${L2("JCR 상위 10% 저널", "Top-10% journals")}</label>` : ""}
    <label class="chip" id="pub-cover" style="user-select:none"><input type="checkbox" id="pub-cover-cb" style="margin:0"> ★ ${t("cover_only")}</label></div></div>
  <div class="chips hscroll reveal d-1" id="pub-years" style="margin-bottom:32px"><button class="chip active" data-y="all">${t("all")}</button>${years.map((y) => `<button class="chip" data-y="${y}">${y}</button>`).join("")}</div>
  <div id="pub-host"></div><p class="count-note" id="pub-count"></p>
</div></section>`;
  }
  function mountPublication() {
    const host = $("#pub-host"); if (!host) return;
    const q = $("#pub-q"), cb = $("#pub-cover-cb"), tb = $("#pub-top-cb"); let year = "all", sortBy = "new";
    const params = new URLSearchParams((location.hash.split("?")[1] || "").split("#")[0]);
    if (params.get("q")) q.value = params.get("q");
    function render() {
      const terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let list = PUBS;
      if (year !== "all") list = list.filter((p) => String(p.year) === year);
      if (cb.checked) list = list.filter((p) => p.cover);
      if (tb && tb.checked) list = list.filter((p) => { const x = jTop(jcrOf(p)); return x != null && x <= 10; });
      if (terms.length) list = list.filter((p) => { const hay = (p.title + " " + txt(p.authors) + " " + p.journal + " " + p.year + " " + p.num).toLowerCase(); return terms.every((x) => hay.includes(x)); });
      if (sortBy === "if") {
        const jf = (p) => (jcrOf(p) || {}).jif, ranked = list.filter((p) => jf(p) != null).sort((a, b) => jf(b) - jf(a) || b.num - a.num), rest = list.filter((p) => jf(p) == null);
        host.innerHTML = ranked.length || rest.length ? `<div class="year-head"><h3 class="display">${L2("IF순", "By Impact Factor")}</h3><div class="line"></div><span class="cnt">${ranked.length} PAPERS</span></div><div class="lg pub-list" style="padding:6px 22px">${ranked.map((p) => pubRow(p)).join("")}</div>${rest.length ? `<div class="year-head"><h3 class="display" style="font-size:20px">${L2("JCR 값이 없는 저널", "Journals without a JCR value")}</h3><div class="line"></div><span class="cnt">${rest.length} PAPERS</span></div><div class="lg pub-list" style="padding:6px 22px">${rest.map((p) => pubRow(p)).join("")}</div>` : ""}` : `<div class="empty">${t("no_results")}</div>`;
        $("#pub-count").textContent = `${list.length} / ${PUBS.length}`;
        return;
      }
      if (sortBy === "cite") {
        const ranked = list.filter((p) => citeN(p)).sort((a, b) => citeN(b) - citeN(a) || b.num - a.num), rest = list.filter((p) => !citeN(p));
        host.innerHTML = ranked.length || rest.length ? `<div class="year-head"><h3 class="display">${L2("인용순", "Most cited")}</h3><div class="line"></div><span class="cnt">${ranked.length} PAPERS</span></div><div class="lg pub-list" style="padding:6px 22px">${ranked.map((p, i) => pubRow(p).replace('<div class="pub-num">', `<div class="pub-num" title="${L2("인용 순위", "citation rank")}"><b>${i + 1}</b>`).replace('class="pub-row"', 'class="pub-row rank-row"')).join("")}</div>${rest.length ? `<div class="year-head"><h3 class="display" style="font-size:20px">${L2("인용 정보 없음", "No citation data yet")}</h3><div class="line"></div><span class="cnt">${rest.length} PAPERS</span></div><div class="lg pub-list" style="padding:6px 22px">${rest.map((p) => pubRow(p)).join("")}</div>` : ""}` : `<div class="empty">${t("no_results")}</div>`;
        $("#pub-count").textContent = `${list.length} / ${PUBS.length}`;
        return;
      }
      const byYear = {};
      list.forEach((p) => { (byYear[p.year] = byYear[p.year] || []).push(p); });
      const ys = Object.keys(byYear).sort((a, b) => b - a);
      host.innerHTML = ys.map((y) => `<div class="year-head"><h3 class="display">${y}</h3><div class="line"></div><span class="cnt">${byYear[y].length} PAPERS</span></div><div class="lg pub-list" style="padding:6px 22px">${byYear[y].map((p) => pubRow(p)).join("")}</div>`).join("") || `<div class="empty">${t("no_results")}</div>`;
      $("#pub-count").textContent = `${list.length} / ${PUBS.length}`;
      scrollToHashAnchor();
    }
    q.addEventListener("input", render); cb.addEventListener("change", render); if (tb) tb.addEventListener("change", render);
    const ss = $("#pub-sort"); if (ss) ss.addEventListener("click", (e) => { const b = e.target.closest("button[data-sort]"); if (!b) return; $$("#pub-sort button").forEach((x) => x.classList.toggle("on", x === b)); sortBy = b.dataset.sort; render(); });
    $("#pub-years").addEventListener("click", (e) => { const b = e.target.closest(".chip[data-y]"); if (!b) return; $$("#pub-years .chip").forEach((c) => c.classList.remove("active")); b.classList.add("active"); year = b.dataset.y; render(); });
    render();
  }
  /* ---------- Citations · data/citations.js (summary) + data/cites/<num>.js (detail), built by sync/citations.py ---------- */
  const CITES = window.NEEL_CITES || null;
  const citeOf = (p) => (CITES && CITES.papers && p != null ? CITES.papers[String(typeof p === "object" ? p.num : p)] || null : null);
  const GS = window.NEEL_SCHOLAR && window.NEEL_SCHOLAR.total ? window.NEEL_SCHOLAR : null; // Google Scholar profile numbers · sync/scholar.py (SerpApi), refreshed every 3 days
  const gsOf = (p) => (GS && GS.papers && p != null ? GS.papers[String(typeof p === "object" ? p.num : p)] || null : null);
  const fromGS = (p) => { const g = gsOf(p); return !!(g && g.c); };
  /* the number shown for a paper: Google Scholar's count when the paper is in the Scholar profile, otherwise the citing documents found in OpenAlex */
  const citeN = (p) => (fromGS(p) ? gsOf(p).c : ((citeOf(p) || {}).c || 0));
  const gsDate = () => (GS && GS.updated ? GS.updated.slice(0, 10) : "");
  const fmtN = (n) => (n == null || n === "" ? "—" : Number(n).toLocaleString(LANG === "en" ? "en-US" : "ko-KR"));
  const CY = new Date().getFullYear();
  const flagOf = (cc) => (/^[A-Z]{2}$/.test(cc || "") ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐");
  let REGION = null;
  const countryName = (cc) => { try { if (!REGION || REGION.lang !== LANG) REGION = { lang: LANG, dn: new Intl.DisplayNames([LANG === "en" ? "en" : "ko"], { type: "region" }) }; return REGION.dn.of(cc) || cc; } catch (e) { return cc; } };
  const FIELD_KO = { "Agricultural and Biological Sciences": "농업·생명과학", "Arts and Humanities": "예술·인문학", "Biochemistry, Genetics and Molecular Biology": "생화학·분자생물학",
    "Business, Management and Accounting": "경영·회계", "Chemical Engineering": "화학공학", Chemistry: "화학", "Computer Science": "컴퓨터과학", "Decision Sciences": "의사결정과학",
    Dentistry: "치의학", "Earth and Planetary Sciences": "지구·행성과학", "Economics, Econometrics and Finance": "경제·금융", Energy: "에너지", Engineering: "공학",
    "Environmental Science": "환경과학", "Health Professions": "보건", "Immunology and Microbiology": "면역·미생물학", "Materials Science": "재료과학", Mathematics: "수학",
    Medicine: "의학", Neuroscience: "신경과학", Nursing: "간호학", "Pharmacology, Toxicology and Pharmaceutics": "약학·독성학", "Physics and Astronomy": "물리·천문학",
    Psychology: "심리학", "Social Sciences": "사회과학", Veterinary: "수의학" };
  const fieldName = (f) => (LANG !== "en" && FIELD_KO[f]) || f;
  // categorical slots in fixed order (validated default palette · dataviz skill); "other" folds into neutral gray
  const CAT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"], OTHER_C = "#c7c7cc";
  const ROLES = [["background", "배경·선행 연구로 소개", "Background / prior work"], ["method", "방법·절차를 따라 씀", "Method followed"],
    ["compare", "성능·결과를 비교", "Results compared"], ["mechanism", "메커니즘·원리의 근거", "Mechanism / rationale"]];
  const roleName = (k) => { const r = ROLES.find((x) => x[0] === k); return r ? L2(r[1], r[2]) : k; };
  const SECS = { intro: ["서론", "Introduction"], methods: ["실험·방법", "Methods"], results: ["결과·논의", "Results & discussion"], conclusion: ["결론·전망", "Conclusion & outlook"], body: ["본문(주제별 절)", "Body (topical sections)"] };
  const secName = (k) => (SECS[k] ? L2(SECS[k][0], SECS[k][1]) : k);
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
  const sIF = (s) => { const j = s && s.il ? jcrByIssn(s.il) : null; return j ? j.jif : s ? s.if : null; };
  const ifLabel = (s) => (s && sIF(s) != null ? `<span class="cv-if" title="${esc(L2("JCR Impact Factor (data/jcr.js · 최신 JCR, 없으면 연구실 논문 목록 기록)", "JCR Impact Factor (newest JCR in data/jcr.js, else the lab's paper list)"))}">IF ${sIF(s)}</span>`
    : s && s.c2 != null ? `<span class="cv-if soft" title="${esc(L2("OpenAlex 2년 평균 피인용 수 — Impact Factor 와 같은 방식(최근 2년 논문의 평균 인용)으로 계산한 공개 지표입니다. JCR 값과는 다를 수 있습니다.", "OpenAlex 2-year mean citedness — an open metric computed like the Impact Factor (mean citations of the last two years' papers); it can differ from JCR."))}">2Y ${s.c2}</span>` : "");
  const scholarUrl = (p) => (O.scholar && O.scholar.profile && !p ? O.scholar.profile : "https://scholar.google.com/scholar?q=" + encodeURIComponent('"' + (p ? p.title : "") + '"'));

  /* ---------- Journal Impact Factor · data/jcr.js (newest JCR per journal) joined to each paper by data/metrics.js (DOI → journal ISSN-L) ---------- */
  const normJ = (s) => String(s || "").replace(/<[^>]+>/g, " ").toLowerCase().replace(/&amp;/g, "&").replace(/&/g, " and ").replace(/\b(19|20)\d\d\b.*$/, "").replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
  let JCR_IDX = null;
  function jcrIndex() {
    if (JCR_IDX) return JCR_IDX;
    JCR_IDX = { issn: new Map(), name: new Map() };
    Object.entries(JCR).forEach(([k, j]) => { [k, ...(j.issn || [])].forEach((i) => JCR_IDX.issn.set(i, k)); [j.name, ...(j.alt || [])].forEach((n) => { if (n) JCR_IDX.name.set(normJ(n), k); }); });
    return JCR_IDX;
  }
  /* the journal entry of a paper (with or without a JIF) */
  function jcrEntry(p) {
    if (!p) return null;
    const ix = jcrIndex(), k = (MET && MET.papers && MET.papers[p.num]) || "";
    const key = (k && (JCR[k] ? k : ix.issn.get(k))) || ix.name.get(normJ(p.journal)) || "";
    return key ? Object.assign({ key }, JCR[key]) : null;
  }
  /* a paper's current JIF record, or null */
  function jcrOf(p) { const j = jcrEntry(p); return j && j.jif != null ? j : null; }
  const jcrByIssn = (issn) => { const k = issn && jcrIndex().issn.get(issn); return k && JCR[k] && JCR[k].jif != null ? JCR[k] : null; };
  const rankParts = (r) => { const m = String(r || "").match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/); return m && +m[2] ? [+m[1], +m[2]] : null; };
  /* "상위 x%": JCR's JIF percentile basis (100 − percentile), or (rank − 0.5) / n */
  function jTop(j) {
    if (!j) return null;
    if (j.pct != null) return Math.max(0.1, Math.round((100 - j.pct) * 10) / 10);
    const rp = rankParts(j.rank); return rp ? Math.max(0.1, Math.round((rp[0] - 0.5) / rp[1] * 1000) / 10) : null;
  }
  function jQ(j) { if (!j) return ""; if (j.q) return j.q; const rp = rankParts(j.rank); if (!rp) return ""; const f = rp[0] / rp[1]; return f <= .25 ? "Q1" : f <= .5 ? "Q2" : f <= .75 ? "Q3" : "Q4"; }
  const fmtTop = (x) => (x < 20 ? String(x) : String(Math.round(x)));  /* 10.3 must not read as "10" next to the top-10% filter */
  const SMALL = new Set(["and", "of", "the", "in", "for", "on", "&"]);
  const catName = (c) => String(c || "").toLowerCase().replace(/\b[a-z]+/g, (w, i) => (i && SMALL.has(w) ? w : w[0].toUpperCase() + w.slice(1)));
  const oldIF = (p) => { const m = String((p && p.impact) || "").match(/Impact Factor\s*([\d.]+)/i); return m ? parseFloat(m[1]) : null; };
  const ifTip = (j, p) => {
    const top = jTop(j), q = jQ(j), o = p ? oldIF(p) : null;
    return `<b>${esc(j.name || "")}</b><br>Journal Impact Factor <b>${j.jif}</b> (JCR ${j.y})${j.jif5 != null ? `<br>${L2("5년 IF", "5-year JIF")} ${j.jif5}` : ""}`
      + (j.cat ? `<br>${esc(catName(j.cat))}${j.rank ? ` · ${esc(j.rank)}` : ""}${q ? ` · ${q}` : ""}` : "")
      + (top != null ? `<br>${L2(`분야 상위 ${fmtTop(top)}%`, `top ${fmtTop(top)}% of the category`)}` : "")
      + (j.hist && Object.keys(j.hist).length ? `<br><span>${L2("이전", "Earlier")}: ${Object.entries(j.hist).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([y, v]) => `${y} ${v}`).join(" · ")}</span>` : "")
      + (o != null && p ? `<br><span>${L2("게재 당시 기록", "At publication")}: ${esc(p.impact)}</span>` : "")
      + `<br><span>${L2("출처", "Source")}: Clarivate JCR${j.src ? " · " + esc(j.src) : ""}</span>`;
  };
  const jcrLine = (p) => { const j = jcrOf(p); return j ? `Journal Impact Factor ${j.jif} (JCR ${j.y})${j.cat ? `, ${catName(j.cat)}${j.rank ? " " + j.rank : ""}` : ""}${jTop(j) != null ? `, top ${fmtTop(jTop(j))}% of the category` : ""}` : ""; };
  /* the IF part of a paper's meta line: newest JCR value (+ category rank) and, if different, the value written at publication */
  function jifMeta(p) {
    const j = jcrOf(p), old = p.impact || "";
    if (!j) return old ? `<span class="jif-old full">${esc(old)}</span>` : "";
    const top = jTop(j), o = oldIF(p);
    return `<span class="jif" tabindex="0" data-tip="${esc(ifTip(j, p))}">IF ${j.jif}<small>JCR ${j.y}</small></span>`
      + (top != null || j.rank ? `<span class="jtop${top != null && top <= 10 ? " t10" : jQ(j) === "Q1" ? " q1" : ""}">${j.cat ? `${esc(catName(j.cat))} ` : ""}${top != null && top > 50 ? esc(jQ(j)) : `${j.rank ? `${esc(j.rank)}` : ""}${top != null ? `${j.cat || j.rank ? " · " : ""}${L2("상위", "top")} ${fmtTop(top)}%` : ""}`}</span>` : "")
      + (o != null && Math.abs(o - j.jif) > 0.05 ? `<span class="jif-old" data-tip="${esc(`${L2("게재 당시 구글 사이트 기록", "Recorded at publication (Google Site)")}:<br>${esc(old)}`)}">${L2("게재 당시", "at pub.")} IF ${o}</span>` : "");
  }

  /* small inline sparkline: last 8 years, current year in the accent */
  function citeSpark(e) {
    const m = new Map(e.y || []), vals = []; for (let y = CY - 7; y <= CY; y++) vals.push(m.get(y) || 0);
    const mx = Math.max(1, ...vals);
    return `<span class="pc-spark" aria-hidden="true">${vals.map((v, i) => `<i style="height:${v ? Math.max(14, Math.round(v / mx * 100)) : 6}%"${i === vals.length - 1 ? ' class="now"' : ""}></i>`).join("")}</span>`;
  }
  function citeBadge(p) {
    const e = citeOf(p), n = citeN(p); if (!n) return "";
    const src = fromGS(p) ? "Google Scholar" : "OpenAlex";
    if (!e) return `<a class="pub-cite" href="${esc(gsOf(p).u)}" target="_blank" rel="noopener" title="${esc(L2(`Google Scholar 기준 ${fmtN(n)}회 인용 · Google Scholar 에서 보기`, `Cited ${fmtN(n)} times (Google Scholar) · open in Google Scholar`))}"><span class="pc-n">${fmtN(n)}</span><span class="pc-l">${L2("인용", "citations")}</span></a>`;
    return `<button class="pub-cite" type="button" data-cite="${p.num}" title="${esc(L2(`${src} 기준 ${fmtN(n)}회 인용 · 눌러서 인용 분석 보기`, `Cited ${fmtN(n)} times (${src}) · click for the citation analysis`))}" aria-label="${esc(L2(`${n}회 인용 — 인용 분석 열기`, `Cited ${n} times — open citation analysis`))}">
      <span class="pc-n">${fmtN(n)}</span><span class="pc-l">${L2("인용", "citations")}</span>${citeSpark(e)}${e.top1 ? `<span class="pc-top">TOP 1%</span>` : e.top10 ? `<span class="pc-top t10">TOP 10%</span>` : ""}</button>`;
  }

  /* column chart: citations per year (single series → no legend; per-column tooltip; current year marked as in progress) */
  function yearColumns(pairs, opts) {
    opts = opts || {};
    if (!pairs || !pairs.length) return "";
    pairs = Object.entries(pairs.reduce((o, [y, n]) => { const k = Math.min(y, CY); o[k] = (o[k] || 0) + n; return o; }, {})).map(([y, n]) => [+y, n]); // issues dated next year count as this year
    const m = new Map(pairs), y0 = Math.min(...pairs.map((x) => x[0])), y1 = Math.max(CY, ...pairs.map((x) => x[0]));
    const ys = []; for (let y = y0; y <= y1; y++) ys.push([y, m.get(y) || 0]);
    const mx = Math.max(1, ...ys.map((x) => x[1]));
    const step = mx <= 5 ? 1 : Math.pow(10, Math.floor(Math.log10(mx / 2))) * ([1, 2, 2.5, 5, 10].find((k) => mx / (Math.pow(10, Math.floor(Math.log10(mx / 2))) * k) <= 4) || 10);
    const top = Math.ceil(mx / step) * step, ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    const every = ys.length > 14 ? (ys.length > 24 ? 5 : 2) : 1;
    let total = 0;
    return `<div class="cv-cols${opts.tall ? " tall" : ""}" role="img" aria-label="${esc(L2("연도별 인용 수", "Citations per year"))}: ${esc(ys.map(([y, n]) => `${y} ${n}`).join(", "))}">
      <div class="cv-grid">${ticks.map((v) => `<div class="cv-gl" style="bottom:${v / top * 100}%"><span>${fmtN(v)}</span></div>`).join("")}</div>
      <div class="cv-plot">${ys.map(([y, n], i) => { total += n; return `<div class="cv-col${y === CY ? " now" : ""}${y > CY ? " future" : ""}" data-tip="${esc(`<b>${y}</b> · ${fmtN(n)}${L2("회", "")}${y === CY ? ` <span>${L2("(진행 중)", "(in progress)")}</span>` : ""}<br><span>${L2("누적", "cumulative")} ${fmtN(total)}</span>`)}"><i style="height:${n ? Math.max(1.5, n / top * 100) : 0}%"></i><em>${i % every === 0 || i === ys.length - 1 ? `'${String(y).slice(2)}` : ""}</em></div>`; }).join("")}</div>
    </div>`;
  }
  /* horizontal bar rows (single series). rows: [{label, n, sub, key, tip}] */
  function hbars(rows, opts) {
    opts = opts || {};
    const mx = Math.max(1, ...rows.map((r) => r.n));
    return `<div class="cv-hbars${opts.stack ? " stack" : ""}">${rows.map((r) => `<${r.key != null ? "button type=\"button\"" : "div"} class="cv-hb"${r.key != null ? ` data-filt="${esc(r.key)}"` : ""} data-tip="${esc(r.tip || `<b>${esc(r.label)}</b> · ${fmtN(r.n)}`)}">
        <span class="lb">${r.pre || ""}<span class="nm">${esc(r.label)}</span>${r.sub || ""}</span>
        <span class="tr"><i style="width:${Math.max(2.5, r.n / mx * 100)}%"></i></span><span class="n">${fmtN(r.n)}${opts.share ? `<small>${pct(r.n, opts.share)}%</small>` : ""}</span></${r.key != null ? "button" : "div"}>`).join("")}</div>`;
  }
  /* one whole split into parts (thin segmented bar + legend with values) */
  function segBar(parts, total) {
    const shown = parts.filter((p) => p.n > 0);
    return `<div class="cv-seg" role="img" aria-label="${esc(shown.map((p) => `${p.label} ${pct(p.n, total)}%`).join(", "))}">${shown.map((p) => `<i style="flex:${p.n};background:${p.c}" data-tip="${esc(`<b>${esc(p.label)}</b> · ${fmtN(p.n)} (${pct(p.n, total)}%)`)}"></i>`).join("")}</div>
      <div class="cv-legend">${shown.map((p) => `<span${p.key ? ` data-filt="${esc(p.key)}" role="button" tabindex="0"` : ""}><i style="background:${p.c}"></i>${esc(p.label)} <b>${pct(p.n, total)}%</b></span>`).join("")}</div>`;
  }


  /* what the citation count includes / leaves out (sync/citations.py: ent.k kinds, ent.x excluded types) */
  const KINDS = [["p", "학술지·학회 논문", "journal & conference papers"], ["t", "학위논문", "theses"], ["b", "책·책 챕터", "books & chapters"], ["r", "프리프린트", "preprints"], ["o", "기타 문서", "other documents"]];
  const XTYPES = { "supplementary-materials": ["논문 보충자료 파일", "supplementary files"], dataset: ["데이터셋", "datasets"], "peer-review": ["심사평", "peer reviews"], paratext: ["표지·목차 등", "front matter"], erratum: ["정오표", "errata"] };
  function sumKinds(list, key) { const o = {}; list.forEach((e) => Object.entries((e && e[key]) || {}).forEach(([k, n]) => { o[k] = (o[k] || 0) + n; })); return o; }
  function countBasis(total, k, x, gs, overall) {
    const parts = KINDS.filter(([key]) => (k || {})[key]).map(([key, ko, en]) => `${L2(ko, en)} <b>${fmtN(k[key])}</b>`);
    const xs = Object.entries(x || {}).filter(([, n]) => n);
    const gsLine = gs == null ? "" : overall ? L2(`Google Scholar 프로필 전체 ${fmtN(gs)}회 가운데 ${fmtN(total)}건(${pct(total, gs)}%)을 공개 데이터베이스에서 찾아 아래에서 분석합니다. 나머지는 특허·국내 학술지·학회 초록처럼 공개 데이터베이스에 없는 문서이거나, 이 목록에 없는 Google Scholar 프로필 항목의 인용입니다.`, `${fmtN(total)} (${pct(total, gs)}%) of the ${fmtN(gs)} citations in the Google Scholar profile were found in open databases and are analysed below; the rest are documents open databases do not hold (patents, national journals, conference abstracts) or citations of Scholar profile items not on this list.`)
      : gs > total ? L2(`Google Scholar ${fmtN(gs)}회 중 ${fmtN(total)}건(${pct(total, gs)}%)을 공개 데이터베이스에서 찾아 아래에서 분석합니다. 나머지 ${fmtN(gs - total)}건은 특허·국내 학술지·학회 초록처럼 공개 데이터베이스에 없는 문서입니다.`, `${fmtN(total)} of Google Scholar's ${fmtN(gs)} (${pct(total, gs)}%) were found in open databases and are analysed below; the other ${fmtN(gs - total)} are documents open databases do not hold, such as patents, national journals and conference abstracts.`)
      : gs < total ? L2(`공개 데이터베이스에서는 Google Scholar(${fmtN(gs)}회)보다 많은 ${fmtN(total)}건을 이미 찾았습니다. Google Scholar 집계가 아직 갱신되지 않은 경우입니다.`, `Open databases already list ${fmtN(total)} citing documents, more than Google Scholar's ${fmtN(gs)}; Google Scholar has not caught up yet.`)
      : L2(`Google Scholar 의 ${fmtN(gs)}회를 공개 데이터베이스에서 모두 찾아 분석합니다.`, `All ${fmtN(gs)} of Google Scholar's citations were found in open databases and are analysed below.`);
    return `<div class="cv-basis"><p class="eq">${gs != null ? `${L2("분석한 인용 문서", "Citing documents analysed")} <b>${fmtN(total)}</b>${L2("건", "")}` : `<b>${fmtN(total)}</b>${L2("회", "")}`} = ${parts.join(" + ") || "—"}</p>${gsLine ? `<p class="gs">${gsLine}</p>` : ""}
      ${xs.length ? `<p class="ex">${L2("제외", "Left out")}: ${xs.map(([tp, n]) => `${esc(L2((XTYPES[tp] || [tp])[0], (XTYPES[tp] || [tp, tp])[1]))} ${fmtN(n)}`).join(" · ")}</p>` : ""}
      <details class="cv-rule"><summary>${L2("어떤 것을 세고, 어떤 것을 빼나요?", "What is counted and what is left out?")}</summary>
        <div class="cv-rule-grid"><div><p class="h in">${L2("포함", "Counted")}</p><ul>
          <li>${L2("학술지 논문 (연구 논문·리뷰·레터·사설)", "Journal papers (articles, reviews, letters, editorials)")}</li>
          <li>${L2("학회 논문", "Conference papers")}</li>
          <li>${L2("책·책 챕터", "Books and book chapters")}</li>
          <li>${L2("학위논문 (대학 저장소에 올라간 석·박사 논문)", "Theses (master's and PhD theses in university repositories)")}</li>
          <li>${L2("프리프린트 (arXiv·ChemRxiv 등)", "Preprints (arXiv, ChemRxiv, …)")}</li>
          <li>${L2("자기 인용 (심욱 교수님이 공저자인 논문) — 목록에 '자기 인용'으로 표시되고, 목록에서 뺄 수 있습니다", "Self-citations (papers co-authored by Prof. Sim) — marked in the list and can be hidden")}</li></ul></div>
        <div><p class="h out">${L2("미포함", "Not counted")}</p><ul>
          <li>${L2("논문 보충자료(Supporting Information) 파일 — 그 논문 본문이 이미 한 번 세어지므로 중복", "Supplementary (SI) files — the paper itself is already counted once")}</li>
          <li>${L2("데이터셋 · 심사평 · 정오표 · 표지·목차", "Datasets, peer reviews, errata, front matter")}</li>
          <li>${L2("OpenAlex 에 없는 문서: 특허, 강의자료, 보고서·일반 웹문서 등 — Google Scholar 는 이런 것도 세기 때문에 보통 숫자가 조금 더 큽니다", "Documents not in OpenAlex: patents, slides, reports and web pages — Google Scholar counts some of these, so its numbers are usually a little higher")}</li></ul></div></div>
        <p class="note">${GS ? L2("크게 표시한 인용 수·h-index 는 Google Scholar 프로필 숫자입니다(3일마다 갱신, Google Scholar 프로필에 없는 논문만 OpenAlex 숫자). ", "The headline counts and h-index are Google Scholar's (refreshed every 3 days; papers missing from the Scholar profile show the OpenAlex count). ") : ""}${L2("분석 기준 데이터베이스: OpenAlex (3일마다 갱신). 함께 표시한 Crossref·Semantic Scholar 숫자는 각 데이터베이스 자체 집계라 수록 범위에 따라 다릅니다. 연도·저널·주제·국가 분석과 아래 목록은 모두 위 인용 문서로 집계합니다. 단, 국가·기관은 공동저자 나라·기관마다 1편씩 세고, 주제는 분류된 문서만, 저널은 학위논문을 빼고 셉니다. OpenAlex 가 논문 정보에 따로 적어 두는 인용 수는 갱신이 하루~며칠 늦거나 보충자료 파일까지 세어 1~2 차이가 날 수 있어, 이 사이트는 실제로 확인한 인용 문서 수를 보여 줍니다.", "Analysis database: OpenAlex (refreshed every 3 days). Crossref and Semantic Scholar numbers are those databases' own counts. The year, journal, topic and country analyses and the list below are all counted from these citing documents; countries and institutions count each co-author's country once, topics only classified documents, journals exclude theses. OpenAlex's own per-paper count can lag by a day or more or include SI files, so it may differ by 1–2; this site shows the citing documents actually found.")}</p>
      </details></div>`;
  }
  /* ---------- overview on the Publications page ---------- */
  /* ---------- rankless.org field ranking + ORCID peer reviews (data/metrics.js) ---------- */
  const SUBFIELD_KO = { "Renewable Energy, Sustainability and the Environment": "재생에너지·지속가능성·환경", Catalysis: "촉매", "Materials Chemistry": "재료화학",
    "Electronic, Optical and Magnetic Materials": "전자·광학·자성 재료", "Energy Engineering and Power Technology": "에너지공학·전력기술", "Electrical and Electronic Engineering": "전기·전자공학",
    "Inorganic Chemistry": "무기화학", Electrochemistry: "전기화학", "Physical and Theoretical Chemistry": "물리·이론화학", "Process Chemistry and Technology": "공정화학·기술",
    "Surfaces, Coatings and Films": "표면·코팅·박막", "Biomaterials": "생체재료", "Polymers and Plastics": "고분자", "Environmental Chemistry": "환경화학", "Water Science and Technology": "수자원과학",
    "General Chemistry": "일반화학", "Condensed Matter Physics": "응집물질물리", "Fuel Technology": "연료기술", "Mechanics of Materials": "재료역학", "Ceramics and Composites": "세라믹·복합재료" };
  const subfieldName = (f) => (LANG !== "en" && SUBFIELD_KO[f]) || f;
  function ranklessStrip(opts) {
    const R = MET && MET.rankless; if (!R || !R.fields || !R.fields.length) return "";
    const tip = (f) => esc(`<b>${esc(f.f)}</b><br>${L2(`이 분야 논문들이 심욱 교수님 논문을 ${fmtN(f.c)}회 인용 → 전 세계 연구자 중 상위 ${f.top}%`, `cited ${fmtN(f.c)} times by papers in this field → top ${f.top}% of all authors`)}<br><span>rankless.org · OpenAlex · ${esc(R.checked || "")}</span>`);
    return `<div class="rk-strip${opts && opts.card ? " card" : ""}"><span class="rk-k">${L2("분야별 영향력", "Field impact")}</span>${R.fields.map((f) => `<a class="rk-f${f.top <= 1 ? " hi" : ""}" href="${esc(R.url)}" target="_blank" rel="noopener" data-tip="${tip(f)}"><b>${L2("상위", "Top")} ${f.top}%</b><span>${esc(subfieldName(f.f))}</span></a>`).join("")}
      <a class="rk-src" href="${esc(R.url)}" target="_blank" rel="noopener" title="${esc(L2("rankless.org — OpenAlex 데이터로 분야별 인용 영향력을 전 세계 연구자와 비교한 순위", "rankless.org — field-level citation impact compared with all authors, from OpenAlex data"))}">Rankless ↗</a></div>`;
  }
  function reviewsBlock() {
    const R = MET && MET.reviews; if (!R || !R.total) return "";
    const thisY = (R.years || []).find((x) => x[0] === CY), lastY = (R.years || []).find((x) => x[0] === CY - 1);
    const js = (R.journals || []).slice(0, 8), withIF = (R.journals || []).filter((j) => jcrByIssn(j.k) || jcrByIssn(j.issn));
    const ifs = withIF.map((j) => (jcrByIssn(j.k) || jcrByIssn(j.issn)).jif).sort((a, b) => a - b);
    return `<div class="lg card flat rv-card reveal"><div class="rv-head"><p class="kicker" style="margin:0">${L2("논문 심사 이력", "Peer review")}</p><a class="link-arrow small" href="${esc(R.url)}" target="_blank" rel="noopener">${L2("ORCID 공개 기록 ↗", "ORCID record ↗")}</a></div>
      <div class="cov-tiles rv-tiles"><div class="cov-tile"><div class="l">${L2("심사한 논문", "Reviews")}</div><div class="v">${fmtN(R.total)}</div><div class="s">${L2(`${(R.years[0] || [])[0] || ""}년부터`, `since ${(R.years[0] || [])[0] || ""}`)}</div></div>
        <div class="cov-tile"><div class="l">${L2("학술지", "Journals")}</div><div class="v">${fmtN(R.n_journals)}</div><div class="s">${esc(js[0] ? js[0].n : "")}${js[0] ? ` ${js[0].c}${L2("건", "")}` : ""}</div></div>
        <div class="cov-tile"><div class="l">${L2(`${CY}년`, `In ${CY}`)}</div><div class="v">${fmtN(thisY ? thisY[1] : 0)}</div><div class="s">${lastY ? L2(`${CY - 1}년 ${lastY[1]}건`, `${lastY[1]} in ${CY - 1}`) : ""}</div></div></div>
      <div class="rv-cols">${yearColumns(R.years || [])}</div>
      <p class="cov-k" style="margin:16px 0 10px">${L2("많이 심사한 학술지", "Journals reviewed for most")}</p>
      ${hbars(js.map((j) => { const jj = jcrByIssn(j.k) || jcrByIssn(j.issn); return { label: j.n, n: j.c, sub: jj ? `<span class="cv-if">IF ${jj.jif}</span>` : j.c2 != null ? `<span class="cv-if soft">2Y ${j.c2}</span>` : "", tip: `<b>${esc(j.n)}</b><br>${fmtN(j.c)}${L2("건 심사", " reviews")}${j.last ? `<br>${L2("최근", "latest")} ${j.last}` : ""}${jj ? `<br>JCR IF ${jj.jif} (${jj.y})` : ""}${j.org ? `<br><span>${esc(j.org)}</span>` : ""}` }; }))}
      <p class="cov-note">${L2(`ORCID 에 공개된 심사 기록만 셉니다 (${esc(R.checked || "")} 확인, 3일마다 자동 갱신). 학술지가 ORCID 로 보내지 않은 심사는 빠집니다.`, `Counts only reviews published on ORCID (checked ${esc(R.checked || "")}, refreshed every 3 days); reviews a journal did not report to ORCID are not included.`)}${ifs.length >= 5 ? L2(` · IF 가 있는 ${ifs.length}개 학술지의 중앙값 IF ${ifs[Math.floor(ifs.length / 2)]}`, ` · median IF of the ${ifs.length} journals with one: ${ifs[Math.floor(ifs.length / 2)]}`) : ""}</p></div>`;
  }
  /* where NEEL publishes: newest JCR value of each journal */
  function venueCard() {
    const rows = PUBS.map((p) => ({ p, j: jcrOf(p) })).filter((x) => x.j);
    if (rows.length < 10) return "";
    const top = (x) => jTop(x.j), n10 = rows.filter((x) => top(x) != null && top(x) <= 10).length, nRank = rows.filter((x) => jQ(x.j)).length;
    const nQ1 = rows.filter((x) => jQ(x.j) === "Q1").length, nIF10 = rows.filter((x) => x.j.jif >= 10).length, yr = Math.max(...rows.map((x) => x.j.y || 0));
    const by = new Map(); rows.forEach(({ j }) => { const e = by.get(j.key) || { j, n: 0 }; e.n++; by.set(j.key, e); });
    const list = [...by.values()].sort((a, b) => b.n - a.n || b.j.jif - a.j.jif).slice(0, 8), best = [...by.values()].sort((a, b) => b.j.jif - a.j.jif)[0];
    const B = [[L2("IF 20 이상", "IF ≥ 20"), (j) => j.jif >= 20], ["IF 10–20", (j) => j.jif >= 10 && j.jif < 20], ["IF 5–10", (j) => j.jif >= 5 && j.jif < 10], [L2("IF 5 미만", "IF < 5"), (j) => j.jif < 5]];
    const parts = B.map(([label, f], i) => ({ label, n: rows.filter((x) => f(x.j)).length, c: CAT[i] }));
    return `<div class="cov-card wide venue-card"><p class="cov-k">${L2(`NEEL 논문이 실린 저널 · JCR ${yr}`, `Where NEEL publishes · JCR ${yr}`)}</p>
      <div class="vn-row"><div class="vn-tiles">
        ${nRank ? `<div class="vn-t"><b>${n10}</b><span>${L2("JCR 분야 상위 10% 저널", "in top-10% journals")}</span></div><div class="vn-t"><b>${nQ1}</b><span>${L2(`Q1 저널 (${pct(nQ1, nRank)}%)`, `in Q1 journals (${pct(nQ1, nRank)}%)`)}</span></div>` : ""}
        <div class="vn-t"><b>${nIF10}</b><span>${L2("IF 10 이상 저널", "in IF ≥ 10 journals")}</span></div>
        <div class="vn-t" data-tip="${esc(ifTip(best.j))}"><b>${best.j.jif}</b><span>${L2("가장 높은 IF", "highest IF")} · ${esc(best.j.name)}</span></div></div>
        <div class="vn-dist"><p class="cov-note" style="margin:0 0 8px">${L2("논문 수 · 저널 IF 구간", "Papers by journal IF")}</p>${segBar(parts, rows.length)}</div></div>
      <p class="cov-k" style="margin:18px 0 10px">${L2("가장 많이 실은 저널", "Journals NEEL publishes in most")}</p>
      ${hbars(list.map((e) => ({ label: e.j.name, n: e.n, sub: `<span class="cv-if">IF ${e.j.jif}</span>${jTop(e.j) != null ? `<span class="cv-if soft">${jTop(e.j) > 50 ? esc(jQ(e.j)) : `${L2("상위", "top")} ${fmtTop(jTop(e.j))}%`}</span>` : ""}`, tip: ifTip(e.j) })), { stack: true })}
      <p class="cov-note">${L2(`Impact Factor 는 Clarivate JCR 의 저널별 최신 값입니다 (${rows.length}/${PUBS.length}편 · JCR 미등재 저널·책·국내지는 빠짐). 논문을 낸 해의 값은 논문 줄의 ‘게재 당시’에 남겨 두었습니다. JCR 은 매년 6월 말에 새로 나옵니다.`, `Impact Factors are each journal's newest Clarivate JCR value (${rows.length}/${PUBS.length} papers; journals not in JCR, books and national journals are left out). The value at publication stays on each paper's line. JCR is released every late June.`)}</p></div>`;
  }

  function citeOverview() {
    if (!CITES || !CITES.total) return "";
    const C = CITES, papers = PUBS.filter((p) => citeOf(p) && citeN(p)).sort((a, b) => citeN(b) - citeN(a));
    const gy = (GS && GS.years) || [], gThis = gy.find((x) => x[0] === CY), gLast = gy.find((x) => x[0] === CY - 1);
    const lastFull = (C.years || []).find((x) => x[0] === CY - 1), thisY = [CY, (C.years || []).filter((x) => x[0] >= CY).reduce((s, x) => s + x[1], 0)];
    const tiles = GS ? [[L2("총 인용", "Citations"), fmtN(GS.total), `Google Scholar · ${L2(`${GS.since_year}년 이후 ${fmtN(GS.since)}회`, `${fmtN(GS.since)} since ${GS.since_year}`)}`],
      ["h-index", GS.h, L2(`${GS.h}편이 ${GS.h}회 이상 인용`, `${GS.h} papers cited ≥ ${GS.h}×`)], ["i10-index", GS.i10, L2("10회 이상 인용된 논문", "papers cited ≥ 10×")],
      [L2(`${CY}년 인용`, `Citations in ${CY}`), fmtN(gThis ? gThis[1] : 0), gLast ? L2(`${CY - 1}년 ${fmtN(gLast[1])}회`, `${fmtN(gLast[1])} in ${CY - 1}`) : ""]]
      : [[L2("총 인용", "Citations"), fmtN(C.total), L2(`${fmtN(C.papers_with_data)}편 기준`, `across ${fmtN(C.papers_with_data)} papers`)],
      ["h-index", C.h, L2(`${C.h}편이 ${C.h}회 이상 인용`, `${C.h} papers cited ≥ ${C.h}×`)], ["i10-index", C.i10, L2("10회 이상 인용된 논문", "papers cited ≥ 10×")],
      [L2(`${CY}년 인용`, `Citations in ${CY}`), fmtN(thisY ? thisY[1] : 0), lastFull ? L2(`${CY - 1}년 ${fmtN(lastFull[1])}회`, `${fmtN(lastFull[1])} in ${CY - 1}`) : ""]];
    tiles.push(
      [L2("인용한 논문", "Citing papers"), fmtN(C.citing_unique), L2(`${fmtN(C.n_journals)}개 저널`, `in ${fmtN(C.n_journals)} journals`)],
      [L2("인용 국가", "Countries"), fmtN(C.n_countries), (C.countries || []).slice(0, 5).map((x) => flagOf(x[0])).join(" ")]);
    const fields = (C.fields || []), ftotal = fields.reduce((s, x) => s + x[1], 0);
    const fparts = fields.slice(0, 6).map((f, i) => ({ label: fieldName(f[0]), n: f[1], c: CAT[i] }));
    if (fields.length > 6) fparts.push({ label: L2("기타", "Other"), n: fields.slice(6).reduce((s, x) => s + x[1], 0), c: OTHER_C });
    const upd = (C.updated || "").slice(0, 10);
    return `<section class="sec tight cite-ov-sec"><div class="container">
    <div class="lg cite-ov reveal" id="cite-overview">
      <div class="cov-head"><div><p class="kicker">${L2("인용 지표", "Citation insights")}</p><h3 class="display">${L2("전 세계 연구자들이 NEEL의 논문을 이렇게 인용하고 있습니다.", "How researchers worldwide cite NEEL's work.")}</h3></div>
        ${O.scholar && O.scholar.profile ? `<a class="link-arrow small" href="${esc(O.scholar.profile)}" target="_blank" rel="noopener">${L2("Google Scholar 프로필 ↗", "Google Scholar profile ↗")}</a>` : ""}</div>
      <div class="cov-tiles">${tiles.map(([l, v, s]) => `<div class="cov-tile"><div class="l">${l}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join("")}</div>
      ${ranklessStrip()}
      ${countBasis(C.total, sumKinds(Object.values(C.papers || {}), "k"), sumKinds(Object.values(C.papers || {}), "x"), GS ? GS.total : null, true)}
      <div class="cov-grid">
        <div class="cov-card wide"><p class="cov-k">${L2("연도별 인용", "Citations per year")}${gy.length ? " · Google Scholar" : ""}</p>${yearColumns(gy.length ? gy : C.years, { tall: true })}</div>
        <div class="cov-card"><p class="cov-k">${L2("가장 많이 인용된 논문", "Most-cited papers")}</p><ol class="cov-top">${papers.slice(0, 6).map((p, i) => { const e = citeOf(p); return `<li><button type="button" data-cite="${p.num}"><span class="rk">${i + 1}</span><span class="tt"><b>${esc(p.title)}</b><small>${esc(jname(p))} · ${p.year}${e.top1 ? ` · <em>TOP 1%</em>` : ""}</small></span><span class="cn">${fmtN(citeN(p))}</span></button></li>`; }).join("")}</ol></div>
        <div class="cov-card"><p class="cov-k">${L2("가장 많이 인용한 저널", "Journals citing NEEL most")}</p>${hbars((C.journals || []).slice(0, 8).map((s) => ({ label: s.n, n: s.cnt, sub: ifLabel(s), tip: `<b>${esc(s.n)}</b><br>${fmtN(s.cnt)}${L2("편이 인용", " citing papers")}${sIF(s) != null ? `<br>IF ${sIF(s)}` : s.c2 != null ? `<br>2Y ${s.c2}` : ""}${s.pub ? `<br><span>${esc(s.pub)}</span>` : ""}` })), { stack: true })}</div>
        <div class="cov-card"><p class="cov-k">${L2("인용한 나라", "Where citing authors are")}</p>${hbars((C.countries || []).slice(0, 8).map(([cc, n]) => ({ label: countryName(cc), pre: `<span class="fl">${flagOf(cc)}</span>`, n, tip: `<b>${flagOf(cc)} ${esc(countryName(cc))}</b><br>${fmtN(n)}${L2("편", " papers")}` })))}<p class="cov-note">${L2(`외 ${Math.max(0, C.n_countries - 8)}개국`, `+${Math.max(0, C.n_countries - 8)} more countries`)}</p></div>
        <div class="cov-card wide"><p class="cov-k">${L2("인용한 연구 분야", "Fields of the citing papers")}</p>${segBar(fparts, ftotal)}
          <div class="cov-topics">${(C.topics || []).slice(0, 8).map((tp) => `<span class="chip blue static" title="${esc(tp.sf + " · " + fieldName(tp.f))}">${esc(tp.t)} <b>${fmtN(tp.cnt)}</b></span>`).join("")}</div></div>
        ${venueCard()}
      </div>
      <p class="cov-src">${GS ? L2(`인용 수·h-index·연도별 인용: Google Scholar (${gsDate()} 갱신). 인용 분석: ${esc(C.source)} · ${upd} 갱신. 논문을 누르면 누가·어디서·어떤 내용으로 인용했는지 볼 수 있습니다.`,
        `Citation counts, h-index and citations per year: Google Scholar (updated ${gsDate()}). Citation analysis: ${esc(C.source)} · updated ${upd}. Click a paper to see who cites it, where and for what.`)
        : L2(`출처: ${esc(C.source)} · ${upd} 갱신. 논문을 누르면 누가·어디서·어떤 내용으로 인용했는지 볼 수 있습니다. 수치는 Google Scholar 와 조금 다를 수 있습니다(데이터베이스마다 수집 범위가 다름).`,
        `Sources: ${esc(C.source)} · updated ${upd}. Click a paper to see who cites it, where and for what. Counts can differ slightly from Google Scholar (each database indexes differently).`)}</p>
    </div></div></section>`;
  }

  /* ---------- per-paper detail panel ---------- */
  const CITE_CACHE = new Map(), CITE_WAIT = new Map();
  window.NEEL_CITE_PUT = (num, d) => { CITE_CACHE.set(String(num), d); const w = CITE_WAIT.get(String(num)); if (w) { w.forEach((f) => f(d)); CITE_WAIT.delete(String(num)); } };
  function loadCite(num) {
    num = String(num);
    if (CITE_CACHE.has(num)) return Promise.resolve(CITE_CACHE.get(num));
    return new Promise((res, rej) => {
      const first = !CITE_WAIT.has(num); CITE_WAIT.set(num, (CITE_WAIT.get(num) || []).concat(res));
      if (!first) return;
      const s = document.createElement("script");
      s.src = `data/cites/${num}.js?v=${encodeURIComponent((CITES && CITES.updated) || "")}`;
      s.onerror = () => { CITE_WAIT.delete(num); rej(new Error("load")); };
      document.head.appendChild(s);
    });
  }
  let citeNum = null, CV = null;
  function citeOrder() { return PUBS.filter((p) => citeOf(p) && citeN(p)).sort((a, b) => citeN(b) - citeN(a)); }
  function citeSummary(d, p) {
    const top = d.topics.slice(0, 2).map((x) => x.t), j = d.sources[0], peak = d.years.reduce((m, x) => (x[1] > m[1] ? x : m), [0, 0]);
    const selfP = pct(d.self, d.listed), cc = d.countries.length, nj = d.sources.length;
    return L2(`${d.listed > 1 ? `<b>${fmtN(d.listed)}편</b>의 논문이 <b>${cc}개국 · ${nj}개 저널</b>에서 이 논문을 인용했습니다. ` : ""}${top.length ? `주로 <b>${top.map(esc).join("</b>·<b>")}</b> 연구에서 인용되었고, ` : ""}${j ? `가장 많이 인용한 저널은 <b>${esc(j.n)}</b>(${fmtN(j.cnt)}회)입니다. ` : ""}${peak[1] ? `인용이 가장 많았던 해는 <b>${peak[0]}년</b>(${fmtN(peak[1])}회)${d.reviews ? `, 인용한 논문 중 <b>${fmtN(d.reviews)}편</b>은 리뷰 논문` : ""}입니다. ` : ""}${selfP ? `자기 인용(심욱 교수 공저)은 ${selfP}%입니다.` : "자기 인용은 없습니다."}`,
      `${d.listed > 1 ? `<b>${fmtN(d.listed)} papers</b> in <b>${cc} countries and ${nj} journals</b> cite this work. ` : ""}${top.length ? `It is cited mostly in <b>${top.map(esc).join("</b> and <b>")}</b> research` : ""}${j ? `${top.length ? ", and the" : "The"} journal citing it most is <b>${esc(j.n)}</b> (${fmtN(j.cnt)}). ` : ". "}${peak[1] ? `Citations peaked in <b>${peak[0]}</b> (${fmtN(peak[1])})${d.reviews ? `; <b>${fmtN(d.reviews)}</b> of the citing papers are reviews` : ""}. ` : ""}${selfP ? `Self-citations (co-authored by Prof. Sim): ${selfP}%.` : "No self-citations."}`);
  }
  function markCite(s) { return esc(s).replace(/⟦([^⟧]*)⟧/g, '<mark>$1</mark>'); }
  function ctxCard(d, c) {
    const w = d.works[c.w] || {}, s = d.sources[(d.sources.findIndex((x) => x.k === w.s))] || {};
    return `<figure class="cv-ctx"><blockquote>${markCite(c.s)}</blockquote>
      <figcaption><span class="tags">${c.b ? `<span class="tag gray">${esc(secName(c.b))}${c.sec && c.b === "body" ? ` · ${esc(c.sec.slice(0, 40))}` : ""}</span>` : ""}<span class="tag" style="background:${CAT[ROLES.findIndex((r) => r[0] === c.r)]}1f;color:var(--ink)">${esc(roleName(c.r))}</span></span>
      <a href="${w.d ? "https://doi.org/" + esc(w.d) : "https://openalex.org/" + esc(w.id)}" target="_blank" rel="noopener">${esc(w.t || "")}</a><span class="m">${esc(w.a || "")} · ${esc(s.n || "")} · ${w.y || ""}</span></figcaption></figure>`;
  }
  function workRow(d, w) {
    const s = d.sources.find((x) => x.k === w.s) || {}, tp = d.topics.find((x) => x.k === w.tp);
    return `<li class="cv-w"><div class="t"><a href="${w.d ? "https://doi.org/" + esc(w.d) : "https://openalex.org/" + esc(w.id)}" target="_blank" rel="noopener">${esc(w.t)}</a></div>
      <div class="m"><span class="a">${esc(w.a)}</span>${s.n ? `<span class="j">${esc(s.n)}</span>${ifLabel(s)}` : ""}<span class="y">${w.y || ""}</span>${w.f.includes("T") ? `<span class="tag">${L2("학위논문", "Thesis")}</span>` : ""}${w.f.includes("R") ? `<span class="tag">${L2("리뷰", "Review")}</span>` : ""}${w.f.includes("S") ? `<span class="tag gray">${L2("자기 인용", "Self-cite")}</span>` : ""}${w.f.includes("O") ? `<span class="tag green">OA</span>` : ""}${w.cc && w.cc.length ? `<span class="fl" title="${esc(w.cc.map(countryName).join(", "))}">${w.cc.slice(0, 4).map(flagOf).join("")}</span>` : ""}${tp ? `<span class="tp">${esc(tp.t)}</span>` : ""}</div>
      <div class="c" title="${esc(L2("이 논문이 받은 인용 수", "citations this paper has received"))}">${fmtN(w.c)}<small>${L2("인용", "cited")}</small></div></li>`;
  }
  function citeHTML(p, d) {
    const e = citeOf(p) || {}, nShow = citeN(p), gsOn = fromGS(p), gsE = gsOf(p), order = citeOrder(), k = order.indexOf(p), prev = order[(k - 1 + order.length) % order.length], next = order[(k + 1) % order.length];
    const head = `<div class="pf-top"><button class="pf-nav" data-cite-go="${prev ? prev.num : ""}" aria-label="${L2("이전 논문", "Previous paper")}">‹</button>
      <span class="mono muted small">#${String(p.num).padStart(3, "0")} · ${esc(jname(p))} ${p.year}${k >= 0 ? ` · ${L2(`인용 ${k + 1}위`, `#${k + 1} most cited`)}` : ""}</span>
      <button class="pf-nav" data-cite-go="${next ? next.num : ""}" aria-label="${L2("다음 논문", "Next paper")}">›</button><button class="pf-close" id="cv-close" aria-label="${t("close")}">✕</button></div>`;
    const badges = [e.top1 ? `<span class="cv-badge gold">${L2("상위 1% 피인용", "Top 1% cited")}</span>` : e.top10 ? `<span class="cv-badge">${L2("상위 10% 피인용", "Top 10% cited")}</span>` : "",
      e.fwci != null ? `<span class="cv-badge soft" title="${esc(L2("Field-Weighted Citation Impact: 같은 해·같은 분야·같은 유형 논문의 평균 인용을 1로 둔 값", "Field-Weighted Citation Impact: 1 = the average of papers of the same year, field and type"))}">FWCI ${e.fwci}${e.fwci >= 1 ? L2(` · 분야 평균의 ${e.fwci}배`, ` · ${e.fwci}× field average`) : ""}</span>` : "",
      e.pct != null ? `<span class="cv-badge soft" title="${esc(L2("같은 해·같은 분야 논문 중 피인용 백분위", "Citation percentile among papers of the same year and field"))}">${L2(`백분위 ${e.pct}`, `Percentile ${e.pct}`)}</span>` : ""].join("");
    const others = [gsOn && e.c != null ? `OpenAlex ${fmtN(e.c)}` : "", e.cr != null ? `Crossref ${fmtN(e.cr)}` : "", e.s2 != null ? `Semantic Scholar ${fmtN(e.s2)}` : ""].filter(Boolean).join(" · ");
    const top = `<div class="cv-head"><div class="cv-id"><h3>${esc(p.title)}</h3><div class="pub-authors rich">${hl(p.authors)}</div>
        <div class="pub-meta"><span class="journal">${esc(jname(p))}</span><span class="year">${p.year}</span>${p.impact ? `<span>${esc(p.impact)}</span>` : ""}${p.doi ? `<a href="${esc(p.doi)}" target="_blank" rel="noopener">DOI</a>` : ""}<a href="${esc(gsE && gsE.u ? gsE.u : scholarUrl(p))}" target="_blank" rel="noopener">${gsE && gsE.u ? L2("Google Scholar 인용 목록 ↗", "Google Scholar citations ↗") : "Google Scholar ↗"}</a>${e.oa ? `<a href="https://openalex.org/${esc(e.oa)}" target="_blank" rel="noopener">OpenAlex ↗</a>` : ""}</div></div>
      <div class="cv-big" title="${esc(gsOn ? L2("Google Scholar 기준 인용 수입니다(3일마다 갱신). 아래 분석은 이 가운데 공개 데이터베이스(OpenAlex)에서 찾은 인용 문서로 합니다.", "Google Scholar's citation count (refreshed every 3 days). The analysis below uses the citing documents found in the open database OpenAlex.") : L2("인용 수 = 이 창에서 분석한 인용 문서 수(학술지·학회 논문, 책, 학위논문 · OpenAlex 기준). 아래 연도·저널·주제·목록이 모두 이 문서들로 집계됩니다.", "Citations = the citing documents analysed in this panel (journal and conference papers, books, theses · OpenAlex). The years, journals, topics and list below are all counted from them."))}"><div class="v">${fmtN(nShow)}</div><div class="l">${L2("회 인용", "citations")}${gsOn ? " · Google Scholar" : ""}</div>${others ? `<div class="o" title="${esc(L2("다른 데이터베이스의 집계입니다. 수록하는 학술지·학위논문 범위가 달라 숫자가 조금씩 다릅니다.", "Counts in other databases; each indexes a different set of journals and theses, so the numbers differ a little."))}">${L2("다른 DB", "Other DBs")}: ${others}</div>` : ""}</div></div>
      ${badges ? `<div class="cv-badges">${badges}</div>` : ""}${e.k ? countBasis(e.c, e.k, e.x, gsOn ? nShow : null) : ""}`;
    if (!d) return head + top + `<div class="cv-loading mm-wait"><span class="spin"></span>${L2("인용 데이터를 불러오는 중…", "Loading citation data…")}</div>`;
    const nav = [["cv-years", L2("연도", "Years")], ["cv-where", L2("저널", "Journals")], ["cv-topics", L2("주제", "Topics")], ["cv-what", L2("인용 내용", "What is cited")], ["cv-who", L2("국가·기관", "Countries")], ["cv-list", L2("인용 논문", "Citing papers")]];
    const fields = d.fields, ftot = fields.reduce((s, x) => s + x[1], 0);
    const fparts = fields.slice(0, 5).map((f, i) => ({ label: fieldName(f[0]), n: f[1], c: CAT[i], key: "f:" + f[0] }));
    if (fields.length > 5) fparts.push({ label: L2("기타", "Other"), n: fields.slice(5).reduce((s, x) => s + x[1], 0), c: OTHER_C });
    const hiIF = d.sources.filter((s) => (sIF(s) != null ? sIF(s) : s.c2 != null ? s.c2 : 0) >= 10).reduce((s, x) => s + x.cnt, 0);
    const roleTot = Object.values(d.roles || {}).reduce((s, x) => s + x, 0), secTot = Object.values(d.secs || {}).reduce((s, x) => s + x, 0);
    const kwMax = Math.max(1, ...d.mykw.map((x) => x[1]));
    const LIM = 5;
    return head + top + mindHTML() + `
      <p class="pf-summary">${citeSummary(d, p)}</p>
      <div class="cv-nav">${nav.map(([id, l]) => `<button type="button" data-jump="${id}">${l}</button>`).join("")}</div>
      <div class="pf-sec" id="cv-years"><p class="kicker">${L2("언제 인용되었나", "When it is cited")}</p>${yearColumns(d.years)}${(() => { const u = (e.c || 0) - d.years.reduce((sum, x) => sum + x[1], 0); return u > 0 ? `<p class="pf-note">${L2(`발행 연도 정보가 없는 인용 문서 ${u}편은 막대에서 빠졌습니다(인용 수에는 포함).`, `${u} citing document(s) without a publication year are not in the bars (they are in the count).`)}</p>` : ""; })()}</div>
      <div class="pf-sec" id="cv-where"><p class="kicker">${L2("어디에서 인용되었나 · 저널", "Where it is cited · journals")}</p>
        ${hiIF ? `<p class="cv-lead">${L2(`IF(또는 2년 평균 피인용) 10 이상 저널에서 <b>${fmtN(hiIF)}회</b>(${pct(hiIF, d.listed)}%) 인용되었습니다.`, `<b>${fmtN(hiIF)}</b> citations (${pct(hiIF, d.listed)}%) come from journals with IF (or 2-year citedness) ≥ 10.`)}</p>` : ""}
        ${hbars(d.sources.slice(0, 10).map((s) => ({ label: s.n || "—", n: s.cnt, key: "s:" + s.k, sub: ifLabel(s), tip: `<b>${esc(s.n)}</b><br>${fmtN(s.cnt)}${L2("회 인용", " citations")} (${pct(s.cnt, d.listed)}%)${sIF(s) != null ? `<br>JCR IF ${sIF(s)}` : ""}${s.c2 != null ? `<br>${L2("2년 평균 피인용", "2-yr mean citedness")} ${s.c2}` : ""}${s.h ? `<br>h-index ${s.h}` : ""}${s.pub ? `<br><span>${esc(s.pub)}</span>` : ""}<br><span>${L2("눌러서 이 저널의 인용 논문 보기", "click to list them")}</span>` })), { share: d.listed })}
        <p class="pf-note">${L2("IF = JCR Impact Factor(연구실 논문 목록에 있는 저널) · 2Y = OpenAlex 2년 평균 피인용(IF와 같은 방식의 공개 지표). 학위논문은 저널이 아니어서 저널 집계에서 뺐습니다.", "IF = JCR Impact Factor (journals in the lab's own list) · 2Y = OpenAlex 2-year mean citedness (an open metric computed like the IF). Theses are not journals and are left out here.")}</p></div>
      <div class="pf-sec" id="cv-topics"><p class="kicker">${L2("어떤 주제로 인용되었나", "In which research it is cited")}</p>
        ${segBar(fparts, ftot)}
        <div style="margin-top:16px">${hbars(d.topics.slice(0, 8).map((x) => ({ label: x.t, n: x.cnt, key: "t:" + x.k, tip: `<b>${esc(x.t)}</b><br>${esc(x.sf)} · ${esc(fieldName(x.f))}<br>${fmtN(x.cnt)}${L2("편", " papers")} (${pct(x.cnt, d.listed)}%)` })), { share: d.listed })}</div>
        <p class="pf-note">${L2("인용한 논문마다 OpenAlex 가 붙인 대표 주제(topic) 하나씩 기준이며, 주제가 분류되지 않은 문서는 빠집니다. 막대를 누르면 그 주제의 인용 논문만 보여 줍니다.", "Each citing paper's one primary OpenAlex topic; documents without a topic are left out. Click a bar to list those papers.")}</p></div>
      <div class="pf-sec" id="cv-what"><p class="kicker">${L2("어떤 내용이 인용되었나", "What is cited")}</p>
        ${d.mykw.length ? `<p class="cv-sub">${L2("이 논문의 핵심어가 인용 논문의 제목·키워드에 나온 비율", "How often this paper's key terms appear in the citing papers")}</p>
          <div class="pf-bars">${d.mykw.map(([kw, n]) => `<div class="pf-bar" data-tip="${esc(`<b>${esc(kw)}</b><br>${fmtN(n)} / ${fmtN(d.listed)}${L2("편", "")}`)}"><span class="lb">${esc(kw)}</span><span class="tr"><span style="width:${Math.max(3, Math.round(n / kwMax * 100))}%"></span></span><span class="n mono">${pct(n, d.listed)}%</span></div>`).join("")}</div>` : ""}
        ${d.newkw.length ? `<p class="cv-sub" style="margin-top:18px">${L2("이 논문을 발판으로 인용 논문들이 다룬 새 주제", "New directions the citing papers took")}</p><div class="chips">${d.newkw.map(([kw, n]) => `<span class="chip static" title="${fmtN(n)}">${esc(kw)} <b>${fmtN(n)}</b></span>`).join("")}</div>` : ""}
        ${d.nctx ? `<p class="cv-sub" style="margin-top:22px">${L2(`실제 인용 문장 ${fmtN(d.nctx)}개 — 공개 전문에서 이 논문을 인용한 문장`, `${fmtN(d.nctx)} real citing sentences — from open full texts`)}</p>
          <div class="cv-two">${roleTot ? `<div><p class="cv-mini">${L2("어떻게 인용했나", "How it is used")}</p>${segBar(ROLES.map((r, i) => ({ label: L2(r[1], r[2]), n: (d.roles || {})[r[0]] || 0, c: CAT[i] })), roleTot)}</div>` : ""}
            ${secTot ? `<div><p class="cv-mini">${L2("인용 논문의 어느 부분에서", "Where in the citing paper")}</p>${segBar(Object.keys(SECS).map((s, i) => ({ label: secName(s), n: (d.secs || {})[s] || 0, c: CAT[i] })), secTot)}</div>` : ""}</div>
          <div class="cv-ctxs">${d.ctx.slice(0, LIM).map((c) => ctxCard(d, c)).join("")}</div>
          ${d.ctx.length > LIM ? `<div class="cv-ctxs hidden" id="cv-ctx-more">${d.ctx.slice(LIM).map((c) => ctxCard(d, c)).join("")}</div><button class="btn btn-ghost pf-morebtn" id="cv-ctx-btn">${L2(`인용 문장 ${d.ctx.length - LIM}개 더 보기`, `Show ${d.ctx.length - LIM} more`)} ▾</button>` : ""}
          <p class="pf-note">${L2("문장 분류(배경·방법·비교·메커니즘)는 문장 속 표현으로 자동 분류했습니다. 인용 문장은 Europe PMC 공개 전문과 Semantic Scholar 에서 가져옵니다(출판사가 전문을 공개한 논문만).", "Roles are auto-classified from wording. Sentences come from Europe PMC open full texts and Semantic Scholar (only where publishers share full text).")}</p>`
          : `<p class="pf-note">${L2("공개 전문에서 인용 문장을 아직 찾지 못했습니다(대부분 출판사 비공개 전문). 위의 키워드·주제 분석과 아래 인용 논문 목록으로 확인할 수 있습니다.", "No citing sentences found in open full texts yet (most are behind publishers). See the key-term and topic analysis above and the list below.")}</p>`}
        <div class="pf-actions" style="margin-top:14px"><button class="btn btn-ghost" id="cv-ai">✨ ${L2("AI에게 이 논문의 인용 흐름 요약 요청", "Ask AI to summarize how this paper is cited")}</button></div></div>
      <div class="pf-sec" id="cv-who"><p class="kicker">${L2("누가 인용했나 · 국가와 기관", "Who cites it · countries & institutions")}</p>
        <div class="cv-two"><div>${hbars(d.countries.slice(0, 10).map(([cc, n]) => ({ label: countryName(cc), pre: `<span class="fl">${flagOf(cc)}</span>`, n, key: "c:" + cc, tip: `<b>${flagOf(cc)} ${esc(countryName(cc))}</b><br>${fmtN(n)}${L2("편", " papers")} (${pct(n, d.listed)}%)` })), { share: d.listed })}${d.countries.length > 10 ? `<p class="cov-note">${L2(`외 ${d.countries.length - 10}개국`, `+${d.countries.length - 10} more`)}</p>` : ""}<p class="pf-note">${L2("한 논문에 여러 나라·기관 저자가 있으면 나라·기관마다 1편씩 셉니다. 그래서 합계가 인용 수보다 클 수 있습니다.", "A paper with authors in several countries or institutions counts once for each, so the totals can exceed the citation count.")}</p></div>
          <div><ol class="cv-insts">${d.insts.slice(0, 10).map(([nm, cc, n]) => `<li><span class="fl">${flagOf(cc)}</span><span class="nm">${esc(nm)}</span><span class="n">${fmtN(n)}</span></li>`).join("")}</ol></div></div></div>
      <div class="pf-sec" id="cv-list"><p class="kicker">${L2("인용한 논문", "Citing papers")} · ${fmtN(d.listed)}</p>
        <div class="cv-filter"><div class="searchbar"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/></svg><input id="cv-q" type="text" placeholder="${L2("제목·저자·저널 검색", "Search title, author, journal")}" autocomplete="off"></div>
          <select id="cv-sort" aria-label="${L2("정렬", "Sort")}"><option value="c">${L2("많이 인용된 순", "Most cited")}</option><option value="y">${L2("최신순", "Newest")}</option></select>
          <label class="chip" style="user-select:none"><input type="checkbox" id="cv-noself" style="margin:0"> ${L2("자기 인용 제외", "Hide self-citations")}</label></div>
        <div id="cv-active"></div><ol class="cv-works" id="cv-works"></ol><button class="btn btn-ghost pf-morebtn hidden" id="cv-more"></button></div>
      <p class="cov-src">${L2(`출처: OpenAlex (CC0) · Crossref · Semantic Scholar · Europe PMC · ${esc(((CITES && CITES.updated) || "").slice(0, 10))} 갱신. OpenAlex 가 찾은 인용 논문 ${fmtN(d.listed)}편을 분석했습니다.`, `Sources: OpenAlex (CC0) · Crossref · Semantic Scholar · Europe PMC · updated ${esc(((CITES && CITES.updated) || "").slice(0, 10))}. ${fmtN(d.listed)} citing papers found by OpenAlex were analysed.`)}</p>`;
  }
  /* ---------- citation mind map: the paper in the middle, six branches that unfold around it ---------- */
  function mindBranches(d, lim) {
    const B = [], roleTot = Object.values(d.roles || {}).reduce((s, x) => s + x, 0);
    const srcOf = (w) => (d.sources.find((x) => x.k === w.s) || {}).n || "";
    const add = (k, c, label, sub, leaves) => {
      if (!leaves.length) return;
      const m = Math.max(1, ...leaves.map((l) => l.n));
      leaves.forEach((l) => { l.w = Math.max(4, Math.round(l.n / m * 100)); });
      B.push({ k, c, label, sub, leaves });
    };
    add("topics", CAT[0], L2("연구 주제", "Topics"), L2(`${fmtN(d.topics.length)}개 주제`, `${fmtN(d.topics.length)} topics`),
      d.topics.slice(0, lim).map((x) => ({ label: x.t, n: x.cnt, filt: "t:" + x.k, tip: `<b>${esc(x.t)}</b><br>${esc(x.sf)} · ${esc(fieldName(x.f))}<br>${fmtN(x.cnt)}${L2("편", " papers")} (${pct(x.cnt, d.listed)}%)<br><span>${L2("눌러서 이 주제의 인용 논문 보기", "click to list them")}</span>` })));
    add("journals", CAT[1], L2("인용 저널", "Journals"), L2(`${fmtN(d.sources.length)}개 저널`, `${fmtN(d.sources.length)} journals`),
      d.sources.slice(0, lim).map((s) => ({ label: s.n || "—", n: s.cnt, badge: sIF(s) != null ? "IF " + sIF(s) : s.c2 != null ? "2Y " + s.c2 : "", soft: sIF(s) == null, filt: "s:" + s.k,
        tip: `<b>${esc(s.n)}</b><br>${fmtN(s.cnt)}${L2("회 인용", " citations")}${sIF(s) != null ? `<br>JCR IF ${sIF(s)}` : s.c2 != null ? `<br>${L2("2년 평균 피인용", "2-yr mean citedness")} ${s.c2}` : ""}${s.pub ? `<br><span>${esc(s.pub)}</span>` : ""}` })));
    add("countries", CAT[2], L2("인용 국가", "Countries"), L2(`${fmtN(d.countries.length)}개국`, `${fmtN(d.countries.length)} countries`),
      d.countries.slice(0, lim).map(([cc, n]) => ({ pre: flagOf(cc), label: countryName(cc), n, filt: "c:" + cc, tip: `<b>${flagOf(cc)} ${esc(countryName(cc))}</b><br>${fmtN(n)}${L2("편", " papers")} (${pct(n, d.listed)}%)` })));
    add("papers", CAT[3], L2("주요 인용 논문", "Citing papers"), L2(`${fmtN(d.listed)}편 중 · 피인용순`, `most cited of ${fmtN(d.listed)}`),
      d.works.slice(0, lim).map((w) => ({ label: w.t, n: w.c || 0, href: w.d ? "https://doi.org/" + w.d : "https://openalex.org/" + w.id,
        tip: `<b>${esc(w.t)}</b><br>${esc(w.a)} · ${esc(srcOf(w))} · ${w.y || ""}<br>${L2(`이 논문도 ${fmtN(w.c)}회 인용됨`, `itself cited ${fmtN(w.c)} times`)}` })));
    if (roleTot >= 3) add("roles", CAT[4], L2("인용 방식", "How it is cited"), L2(`인용 문장 ${fmtN(d.nctx)}개`, `${fmtN(d.nctx)} sentences`),
      ROLES.map((r) => ({ label: L2(r[1], r[2]), n: (d.roles || {})[r[0]] || 0, jump: "cv-what", tip: `<b>${esc(L2(r[1], r[2]))}</b><br>${fmtN((d.roles || {})[r[0]] || 0)}${L2("문장", " sentences")} (${pct((d.roles || {})[r[0]] || 0, roleTot)}%)` })).filter((l) => l.n).sort((a, b) => b.n - a.n).slice(0, lim));
    else add("kw", CAT[4], L2("이어진 핵심어", "Key terms carried"), L2("인용 논문 속 비율", "share of citing papers"),
      d.mykw.filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, lim).map(([kw, n]) => ({ label: kw, n, nTxt: pct(n, d.listed) + "%", jump: "cv-what", tip: `<b>${esc(kw)}</b><br>${fmtN(n)} / ${fmtN(d.listed)}${L2("편의 제목·키워드에 등장", " citing papers mention it")}` })));
    add("fields", CAT[5], L2("연구 분야", "Fields"), L2(`${fmtN(d.fields.length)}개 분야`, `${fmtN(d.fields.length)} fields`),
      d.fields.slice(0, lim).map(([f, n]) => ({ label: fieldName(f), n, filt: "f:" + f, tip: `<b>${esc(fieldName(f))}</b><br>${fmtN(n)}${L2("편", " papers")}` })));
    return B;
  }
  function mindHTML() {
    return `<div class="mm" id="cv-mind"><div class="mm-bar"><p class="kicker">${L2("인용 마인드맵", "Citation mind map")}</p><button type="button" class="mm-replay">↻ ${L2("다시 펼치기", "Replay")}</button></div>
      <div class="mm-stage" role="group" aria-label="${esc(L2("인용 마인드맵", "Citation mind map"))}"></div>
      <p class="mm-hint">${L2("가지 이름을 누르면 접고 펼칠 수 있고, 항목을 누르면 아래 목록에 그 인용 논문만 모아 보여 줍니다.", "Tap a branch to fold it; tap an item to list just those citing papers below.")}</p></div>`;
  }
  function drawMind(p, d, still) {
    const st = $("#cv-mind .mm-stage"); if (!st || !d) return;
    const W = Math.floor(st.clientWidth); if (!W) return;
    const wide = W >= 780, B = mindBranches(d, wide ? 4 : 3), e = citeOf(p) || {};
    if (!B.length) { $("#cv-mind").remove(); return; }
    const LH = 32, LG = 6, nodes = [], paths = [];
    const tagOf = (l) => (l.href ? "a" : l.filt || l.jump ? "button" : "div");
    const curve = (x0, y0, x1, y1) => { const mx = (x0 + x1) / 2; return `M${x0.toFixed(1)} ${y0.toFixed(1)} C${mx.toFixed(1)} ${y0.toFixed(1)} ${mx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    const path = (cls, i, delay, dd) => paths.push(`<path class="${cls}" data-b="${i}" pathLength="1" style="--d:${Math.round(delay)}ms;stroke:${B[i].c}" d="${dd}"/>`);
    const pos = (x, y, w, h, delay, fx, fy) => `left:${Math.round(x)}px;top:${Math.round(y)}px;width:${Math.round(w)}px;height:${h}px;--d:${Math.round(delay)}ms;--fx:${Math.round(fx)}px;--fy:${Math.round(fy)}px`;
    const center = (x, y, w, h, row) => `<div class="mm-node mm-center${row ? " row" : ""}" style="${pos(x, y, w, h, 0, 0, 0)}"><div class="v">${fmtN(citeN(p))}</div><div class="l">${L2("회 인용", "citations")}${e.top1 ? ` · <em>TOP 1%</em>` : e.top10 ? ` · <em>TOP 10%</em>` : ""}</div><div class="t">${esc(p.title)}</div><div class="j">${esc(jname(p))} · ${p.year}</div></div>`;
    const branch = (b, i, x, y, w, delay, fx, fy) => `<button type="button" class="mm-node mm-branch" data-b="${i}" data-fold="${i}" aria-expanded="true" style="${pos(x, y, w, 46, delay, fx, fy)};--c:${b.c}"><span class="dot"></span><span class="tx"><b>${esc(b.label)}</b><small>${esc(b.sub)}</small></span><span class="fold-n">+${b.leaves.length}</span></button>`;
    const leaf = (b, i, l, x, y, w, delay, fx, fy, left) => { const tg = tagOf(l);
      return `<${tg}${tg === "button" ? ' type="button"' : ""} class="mm-node mm-leaf${left ? " left" : ""}" data-b="${i}"${l.href ? ` href="${esc(l.href)}" target="_blank" rel="noopener"` : ""}${l.filt ? ` data-filt="${esc(l.filt)}"` : ""}${l.jump ? ` data-jump="${l.jump}"` : ""} data-tip="${esc(l.tip || "")}" style="${pos(x, y, w, LH, delay, fx, fy)};--c:${b.c}">
        <span class="r">${l.pre ? `<span class="pre">${l.pre}</span>` : ""}<span class="lb">${esc(l.label)}</span>${l.badge ? `<span class="cv-if${l.soft ? " soft" : ""}">${esc(l.badge)}</span>` : ""}<span class="n">${l.nTxt || fmtN(l.n)}</span></span><span class="bar"><i style="width:${l.w}%"></i></span></${tg}>`; };
    let H;
    if (wide) {
      const cx = W / 2, CH = 156, CW = 164, BW = 132, BX = 102, LX = 258, LW = Math.min(300, W / 2 - LX - 2);
      const half = Math.ceil(B.length / 2), sides = [B.slice(0, half), B.slice(half)];
      const bandH = (b) => Math.max(46, b.leaves.length * (LH + LG) - LG);
      const sideH = (bs) => bs.reduce((s, b) => s + bandH(b), 0) + 24 * Math.max(0, bs.length - 1);
      H = Math.max(CH + 24, sideH(sides[0]), sideH(sides[1])) + 8;
      const cy = H / 2;
      let bi = 0;
      sides.forEach((bs, si) => {
        const dir = si === 0 ? 1 : -1; let y = cy - sideH(bs) / 2;
        bs.forEach((b) => {
          const i = B.indexOf(b), h = bandH(b), by = y + h / 2, bcx = cx + dir * (BX + BW / 2), t0 = bi * 80;
          path("trunk", i, 140 + t0, curve(cx + dir * 40, cy, bcx, by));
          nodes.push(branch(b, i, bcx - BW / 2, by - 23, BW, 240 + t0, (cx - bcx) * 0.55, (cy - by) * 0.55));
          const top = by - (b.leaves.length * (LH + LG) - LG) / 2;
          b.leaves.forEach((l, j) => {
            const ly = top + j * (LH + LG) + LH / 2, lx = dir > 0 ? cx + LX : cx - LX - LW, t1 = 470 + t0 + j * 55;
            path("twig", i, t1, curve(bcx + dir * 30, by, dir > 0 ? lx + 10 : lx + LW - 10, ly));
            nodes.push(leaf(b, i, l, lx, ly - LH / 2, LW, t1 + 70, (bcx - (lx + LW / 2)) * 0.5, (by - ly) * 0.5, dir < 0));
          });
          y += h + 24; bi++;
        });
      });
      nodes.unshift(center(cx - CW / 2, cy - CH / 2, CW, CH));
    } else {
      const CH = 104, SX = 20, BXn = 36, LXn = 70, BWn = Math.min(W - BXn, 240);
      nodes.push(center(0, 0, W, CH, true));
      let y = CH + 20;
      B.forEach((b, i) => {
        const by = y, t0 = i * 80;
        path("trunk", i, 140 + t0, `M${SX} ${CH - 12} V${by + 23 - 12} Q${SX} ${by + 23} ${SX + 12} ${by + 23} H${BXn + 16}`);
        nodes.push(branch(b, i, BXn, by, BWn, 240 + t0, -14, -Math.min(60, (by - CH) * 0.3)));
        let ly = by + 46 + 8;
        b.leaves.forEach((l, j) => {
          const t1 = 470 + t0 + j * 55;
          path("twig", i, t1, `M${BXn + 18} ${by + 40} V${ly + LH / 2 - 10} Q${BXn + 18} ${ly + LH / 2} ${BXn + 28} ${ly + LH / 2} H${LXn + 10}`);
          nodes.push(leaf(b, i, l, LXn, ly, W - LXn, t1 + 70, -18, -Math.min(40, (ly - by) * 0.4), false));
          ly += LH + 6;
        });
        y = ly + 14;
      });
      H = y - 6;
    }
    st.classList.toggle("still", !!still);
    st.classList.toggle("narrow", !wide);
    st.style.height = Math.ceil(H) + "px";
    st.innerHTML = `<svg class="mm-svg" width="${W}" height="${Math.ceil(H)}" viewBox="0 0 ${W} ${Math.ceil(H)}" aria-hidden="true">${paths.join("")}</svg>${nodes.join("")}`;
    st._hl = null;
  }
  function mountCiteList(d, p) {
    CV = { d, p, filt: null, shown: 25 };
    const q = $("#cv-q"), sort = $("#cv-sort"), noself = $("#cv-noself");
    const label = (f) => { const [k, v] = [f.slice(0, 1), f.slice(2)];
      if (k === "s") { const s = d.sources.find((x) => String(x.k) === v); return s ? s.n : v; }
      if (k === "t") { const x = d.topics.find((y) => String(y.k) === v); return x ? x.t : v; }
      if (k === "c") return flagOf(v) + " " + countryName(v);
      if (k === "f") return fieldName(v);
      return v; };
    function list() {
      const terms = (q.value || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
      let ws = d.works.slice();
      if (CV.filt) { const [k, v] = [CV.filt.slice(0, 1), CV.filt.slice(2)];
        ws = ws.filter((w) => (k === "s" ? String(w.s) === v : k === "t" ? String(w.tp) === v : k === "c" ? (w.cc || []).includes(v) : k === "f" ? ((d.topics.find((x) => x.k === w.tp) || {}).f === v) : true)); }
      if (noself.checked) ws = ws.filter((w) => !w.f.includes("S"));
      if (terms.length) ws = ws.filter((w) => { const s = d.sources.find((x) => x.k === w.s) || {}; const hay = (w.t + " " + w.a + " " + (s.n || "") + " " + w.y).toLowerCase(); return terms.every((x) => hay.includes(x)); });
      if (sort.value === "y") ws.sort((a, b) => (b.y || 0) - (a.y || 0) || (b.c || 0) - (a.c || 0));
      return ws;
    }
    function draw() {
      const ws = list();
      $("#cv-active").innerHTML = CV.filt ? `<button class="chip active" id="cv-clear" type="button">${esc(label(CV.filt))} · ${fmtN(ws.length)} ✕</button>` : "";
      $("#cv-works").innerHTML = ws.slice(0, CV.shown).map((w) => workRow(d, w)).join("") || `<li class="empty">${t("no_results")}</li>`;
      const mb = $("#cv-more"); const left = ws.length - CV.shown;
      mb.classList.toggle("hidden", left <= 0); mb.textContent = L2(`${fmtN(Math.min(50, left))}편 더 보기 (남은 ${fmtN(left)}편)`, `Show ${fmtN(Math.min(50, left))} more (${fmtN(left)} left)`) + " ▾";
      const cl = $("#cv-clear"); if (cl) cl.onclick = () => { CV.filt = null; CV.shown = 25; draw(); };
    }
    CV.draw = draw;
    CV.setFilter = (f) => { CV.filt = f; CV.shown = 25; draw(); const el = $("#cv-list"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
    q.addEventListener("input", () => { CV.shown = 25; draw(); }); sort.addEventListener("change", draw); noself.addEventListener("change", () => { CV.shown = 25; draw(); });
    $("#cv-more").onclick = () => { CV.shown += 50; draw(); };
    draw();
  }
  function openCite(num, opts) {
    const p = PUBS.find((x) => String(x.num) === String(num)); if (!p || !citeOf(p)) return;
    const panel = $("#cite-panel"), sheet = $("#cite-sheet"); if (!panel || !sheet) return;
    citeNum = String(num);
    const paint = (d) => {
      if (citeNum !== String(num)) return;
      sheet.innerHTML = citeHTML(p, d);
      $("#cv-close").onclick = closeCite;
      if (!d) return;
      mountCiteList(d, p);
      requestAnimationFrame(() => drawMind(p, d, opts && opts.keepScroll));
      const mb = $("#cv-ctx-btn"); if (mb) mb.onclick = () => { $("#cv-ctx-more").classList.remove("hidden"); mb.remove(); };
      $("#cv-ai").onclick = () => { closeCite(); askAbout("cite:" + num); };
    };
    paint(CITE_CACHE.get(String(num)) || null);
    if (!(opts && opts.keepScroll)) sheet.scrollTop = 0;
    panel.classList.add("show"); document.body.style.overflow = "hidden";
    try { history.replaceState(null, "", location.hash.replace(/[?&]cite=\d+/, "").replace(/(#\/[^#?]*)(\?[^#]*)?/, (m, a, b) => a + (b ? b + "&" : "?") + "cite=" + num)); } catch (e) { /* file:// */ }
    if (!CITE_CACHE.has(String(num))) loadCite(num).then(paint, () => { if (citeNum === String(num)) $(".cv-loading", sheet).innerHTML = L2("인용 상세 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.", "Could not load the citation details. Please try again later."); });
  }
  function closeCite() {
    const panel = $("#cite-panel"); if (!panel || !panel.classList.contains("show")) return;
    panel.classList.remove("show"); document.body.style.overflow = $("#profile-panel.show") ? "hidden" : ""; citeNum = null; hideTip();
    try { history.replaceState(null, "", location.hash.replace(/([?&])cite=\d+&?/, "$1").replace(/[?&](?=#|$)/, "")); } catch (e) { /* file:// */ }
  }
  /* shared tooltip for every chart mark (hover + keyboard focus) */
  let tipEl = null;
  function showTip(el) {
    const html = el.getAttribute("data-tip"); if (!html) return;
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.className = "cv-tip"; tipEl.setAttribute("role", "tooltip"); document.body.appendChild(tipEl); }
    tipEl.innerHTML = html; tipEl.classList.add("show");
    const r = el.getBoundingClientRect(), tr = tipEl.getBoundingClientRect();
    let x = r.left + r.width / 2 - tr.width / 2, y = r.top - tr.height - 8;
    if (y < 8) y = r.bottom + 8;
    x = Math.max(8, Math.min(window.innerWidth - tr.width - 8, x));
    tipEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }
  function hideTip() { if (tipEl) tipEl.classList.remove("show"); }
  function bindCite() {
    document.addEventListener("click", (e) => {
      const go = e.target.closest("[data-cite-go]"); if (go) { e.preventDefault(); const n = go.getAttribute("data-cite-go"); if (n) openCite(n); return; }
      const el = e.target.closest("[data-cite]"); if (el && !e.target.closest("a")) { e.preventDefault(); openCite(el.getAttribute("data-cite")); return; }
      const jp = e.target.closest("[data-jump]"); if (jp) { const el2 = document.getElementById(jp.getAttribute("data-jump")); if (el2) el2.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
      const fo = e.target.closest("#cv-mind [data-fold]");
      if (fo) { const st = $("#cv-mind .mm-stage"), b = fo.getAttribute("data-fold"), open = fo.getAttribute("aria-expanded") !== "true";
        fo.setAttribute("aria-expanded", String(open)); fo.classList.toggle("folded", !open);
        $$(`.mm-leaf[data-b="${b}"], path.twig[data-b="${b}"]`, st).forEach((x) => x.classList.toggle("folded", !open)); return; }
      if (e.target.closest("#cv-mind .mm-replay")) { if (CV && CV.d) drawMind(CV.p, CV.d, false); return; }
      const f = e.target.closest("#cite-panel [data-filt]"); if (f && CV && CV.setFilter) { CV.setFilter(f.getAttribute("data-filt")); }
    });
    // hovering a branch or one of its items lights that branch up and dims the rest
    document.addEventListener("mouseover", (e) => {
      const st = $("#cv-mind .mm-stage"); if (!st) return;
      const n = e.target.closest && e.target.closest("#cv-mind [data-b]"), b = n ? n.getAttribute("data-b") : null;
      if (st._hl === b) return; st._hl = b;
      $$("[data-b]", st).forEach((x) => x.classList.toggle("dim", b != null && x.getAttribute("data-b") !== b));
    });
    let rsz = 0, lastW = 0;
    window.addEventListener("resize", () => { clearTimeout(rsz); rsz = setTimeout(() => { const st = $("#cv-mind .mm-stage"); if (!st || !CV || !CV.d || !citeNum) return; const w = st.clientWidth; if (Math.abs(w - lastW) < 4) return; lastW = w; drawMind(CV.p, CV.d, true); }, 160); });
    document.addEventListener("mouseover", (e) => { const el = e.target.closest && e.target.closest("[data-tip]"); if (el) showTip(el); });
    document.addEventListener("mouseout", (e) => { const el = e.target.closest && e.target.closest("[data-tip]"); if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) hideTip(); });
    document.addEventListener("focusin", (e) => { const el = e.target.closest && e.target.closest("[data-tip]"); if (el) showTip(el); else hideTip(); });
    window.addEventListener("scroll", hideTip, { passive: true, capture: true });
    const bg = $("#cite-bg"); if (bg) bg.onclick = closeCite;
    document.addEventListener("keydown", (e) => { if (citeNum && e.key === "Escape") closeCite(); if (citeNum && (e.key === "ArrowLeft" || e.key === "ArrowRight") && !/input|select|textarea/i.test((e.target.tagName || ""))) { const b = $(`#cite-sheet .pf-nav[aria-label="${e.key === "ArrowLeft" ? L2("이전 논문", "Previous paper") : L2("다음 논문", "Next paper")}"]`); if (b) b.click(); } });
  }
  function pageCovers() {
    return hero({ kicker: t("cover_articles"), title: `${COVERS.length} ${L2("개의 표지.", "Covers.")}`, lead: t("covers_lead"), photo: COVERS[0], b1: "bd", b2: "bb" }) +
      `<section class="sec tight"><div class="container reveal">${gallery(COVERS, "covers", { cls: "covers" })}</div></section>`;
  }

  /* ---------- Patents ---------- */
  function patRow(p) {
    return `<div class="row-item" id="pat-${p.status}-${p.num}"${aiAttr("patent:" + p.status + "-" + p.num, p.title)}><div class="row-date">${String(p.num).padStart(3, "0")}</div><div class="row-body">
      <div class="row-title">${esc(p.title)} ${p.status === "registered" ? `<span class="tag green">${t("registered")}</span>` : `<span class="tag orange">${t("application")}</span>`}</div>
      <div class="row-sub rich"><span class="muted">${t("inventors")}:</span> ${hl(p.inventors)}</div>
      <div class="row-sub" style="margin-top:4px">${(p.numbers || []).map((n) => `<span class="mono" style="font-size:12px;display:inline-block;margin-right:14px">${esc(n.text)}</span>`).join("")}${(p.extra || []).map((x) => `<div class="rich small">${x}</div>`).join("")}</div>
    </div>${p.images && p.images[0] ? `<div class="row-thumb" data-lb="pat-${p.num}" data-src="${esc(p.images[0])}"><img loading="lazy" decoding="async" src="${esc(p.images[0])}" alt=""></div>` : ""}</div>`;
  }
  function pagePatent() {
    return hero({ kicker: t("patent"), title: `${stats.pats} ${L2("건의 특허.", "Patents.")}`, lead: `${t("registered")} ${stats.patsReg} · ${t("application")} ${stats.patsApp}`, b1: "bd", b2: "ba" }) + `
<section class="sec tight"><div class="container">
  ${PATS.images && PATS.images.length ? `<p class="reveal kicker" style="margin:0 0 14px">${t("certificates")}</p>${gallery(PATS.images, "pat-certs", { cls: "cols-6 contain" })}<div class="divider"></div>` : ""}
  <div class="chips reveal" id="pat-tabs" style="margin-bottom:24px"><button class="chip active" data-k="registered">${t("registered")} · ${PATS.registered.length}</button><button class="chip" data-k="applications">${t("application")} · ${PATS.applications.length}</button></div>
  <div class="lg reveal d-1" style="padding:6px 22px" id="pat-host"></div>
</div></section>`;
  }
  function mountPatent() {
    const host = $("#pat-host"); if (!host) return;
    const render = (k) => { host.innerHTML = (PATS[k] || []).map(patRow).join("") || `<div class="empty">—</div>`; };
    $("#pat-tabs").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; $$("#pat-tabs .chip").forEach((c) => c.classList.remove("active")); b.classList.add("active"); render(b.dataset.k); });
    render("registered");
  }

  /* ---------- Presentations ---------- */
  function pagePresentation() {
    return hero({ kicker: t("presentation"), title: `${stats.pres} ${L2("건의 발표.", "Presentations.")}`, lead: L2("국내외 학회 발표와 초청 강연 목록입니다.", "Conference presentations and invited talks."), b1: "be", b2: "bc" }) + `
<section class="sec tight"><div class="container">
  <div class="toolbar reveal"><div class="searchbar"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/></svg><input id="pres-q" type="text" placeholder="${t("search")} · presenter, title, venue…" autocomplete="off"></div>
    <div class="chips" id="pres-type"><button class="chip active" data-k="all">${t("all")}</button><button class="chip" data-k="invited">★ ${t("invited")}</button><button class="chip" data-k="conf">${t("conference")}</button></div></div>
  ${presRoles()}
  <div id="pres-host"></div><p class="count-note" id="pres-count"></p>
</div></section>`;
  }
  function presRoles() {
    const R = (D.presentations && D.presentations.roles) || [];
    if (!R.length) return "";
    const role = (r) => LANG === "en" ? r.role : r.role.replace("Session Chair & Judge", "좌장 · 심사").replace("Session Chair", "좌장").replace("Poster Judge", "포스터 심사").replace("Judge", "심사").replace("Symposium Organizer", "심포지엄 조직");
    const who = (r) => r.who === "Uk Sim" ? L2("심욱 교수", "Prof. Uk Sim") : esc(r.who);
    return `<details class="lg card flat pres-roles reveal"><summary><span class="kicker">${L2("좌장 · 심사 · 조직", "Session chair · Judge · Organizer")}</span><span class="cnt">${R.length}</span></summary>${R.map((r) => `<div class="press-row"><span class="dt">${esc(r.date)}</span><span><span class="tag gray" style="margin-right:6px">${esc(role(r))}</span>${who(r)} — ${esc(r.event)}</span></div>`).join("")}</details>`;
  }
  function mountPresentation() {
    const host = $("#pres-host"); if (!host) return;
    const q = $("#pres-q"); let kind = "all";
    function render() {
      const terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let total = 0;
      host.innerHTML = PRES.map((y) => {
        let items = y.items;
        if (kind === "invited") items = items.filter((i) => i.invited);
        if (kind === "conf") items = items.filter((i) => !i.invited);
        if (terms.length) items = items.filter((i) => { const hay = (i.text + " " + i.type).toLowerCase(); return terms.every((x) => hay.includes(x)); });
        if (!items.length) return "";
        total += items.length;
        return `<div class="year-head"><h3 class="display">${y.year || "—"}</h3><div class="line"></div><span class="cnt">${items.length}</span></div><div class="lg" style="padding:6px 22px">${items.map((i) => `<div class="row-item" id="pres-${i.num}"${aiAttr("pres:" + i.num, i.text.slice(0, 60))}><div class="row-date">${String(i.num).padStart(3, "0")}</div><div class="row-body"><div class="row-sub rich" style="color:var(--ink);font-size:14px">${upTag(i.date)}${i.type ? `<span class="tag ${i.invited ? "gold" : "gray"}" style="margin-right:6px">${esc(i.type.replace(/Conference Presentation/, "Conference"))}</span>` : ""}${hl(i.html)}</div></div></div>`).join("")}</div>`;
      }).join("") || `<div class="empty">${t("no_results")}</div>`;
      $("#pres-count").textContent = `${total} / ${stats.pres}`;
    }
    q.addEventListener("input", render);
    $("#pres-type").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; $$("#pres-type .chip").forEach((c) => c.classList.remove("active")); b.classList.add("active"); kind = b.dataset.k; render(); });
    render();
  }

  /* ---------- Projects ---------- */
  function projCard(p, i) {
    const kpi = [];
    if (p.year) kpi.push(`<span class="tag">${esc(p.year)}</span>`);
    if (p.goal) kpi.push(`<span class="tag gray">${esc(p.goal)}</span>`);
    if (p.status) kpi.push(`<span class="tag green">${esc(p.status)}</span>`);
    const body = [];
    if (p.papers && p.papers.length) body.push(`<span class="lbl kicker" style="font-size:10px">${t("papers_out")} ${p.papers.length}</span>${p.papers.map((x) => `<p>${hl(x)}</p>`).join("")}`);
    if (p.patents && p.patents.length) body.push(`<span class="lbl kicker" style="font-size:10px">${t("patents_out")} ${p.patents.length}</span>${p.patents.map((x) => `<p>${x}</p>`).join("")}`);
    if (p.other && p.other.length) body.push(p.other.map((x) => `<p>${x}</p>`).join(""));
    return `<div class="lg card proj-card reveal d-${(i % 3) + 1}"${aiAttr("project:" + PROJ.indexOf(p), LANG === "en" ? p.title_en || tr(p.title_ko) : p.title_ko)}><div class="ttl">${esc(LANG === "en" ? p.title_en || tr(p.title_ko) : p.title_ko)}</div>${p.title_en && LANG !== "en" ? `<div class="en">${esc(p.title_en)}</div>` : ""}<div class="agency rich">${(p.meta || []).join("<br>")}</div>${kpi.length ? `<div class="kpi">${kpi.join("")}</div>` : ""}${body.length ? `<details><summary>${t("show_details")} ▾</summary><div class="rich">${body.join("")}</div></details>` : ""}</div>`;
  }
  function pageProject() {
    const ongoing = PROJ.filter((p) => p.year), past = PROJ.filter((p) => !p.year);
    return hero({ kicker: t("project"), title: `${PROJ.length} ${L2("개의 연구과제.", "Projects.")}`, lead: ((D.projects && D.projects.meta) || []).map(txt).join(" · "), b1: "bc", b2: "bd" }) + `
<section class="sec tight"><div class="container">
  ${ongoing.length ? `<p class="reveal kicker" style="margin:0 0 16px">${t("ongoing")} · ${ongoing.length}</p><div class="grid grid-3">${ongoing.map(projCard).join("")}</div>` : ""}
  ${past.length ? `<div class="divider"></div><p class="reveal kicker" style="margin:0 0 16px">${t("past_projects")} · ${past.length}</p><div class="grid grid-3">${past.map(projCard).join("")}</div>` : ""}
</div></section>`;
  }

  /* ---------- Awards ---------- */
  function pageAward() {
    return hero({ kicker: t("award"), title: `${stats.awards} ${L2("건의 수상.", "Awards.")}`, lead: L2("학생 · 연구원 · 교수의 수상 및 장학 내역", "Awards and scholarships of students, researchers and the PI"), b1: "bd", b2: "bf" }) + `
<section class="sec tight"><div class="container">
  <div class="toolbar reveal"><div class="searchbar"><svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/></svg><input id="aw-q" type="text" placeholder="${t("search")} · recipient, award, year…" autocomplete="off"></div>
    <div class="chips hscroll" id="aw-cat"><button class="chip active" data-k="all">${t("all")} · ${AWARDS.length}</button>${AW_CATS.filter(([k]) => AWARDS.some((a) => a.category === k)).map(([k, ko, en]) => `<button class="chip" data-k="${k}">${L2(ko, en)} · ${AWARDS.filter((a) => a.category === k).length}</button>`).join("")}</div></div>
  <div class="lg reveal d-1" style="padding:6px 22px" id="aw-host"></div><p class="count-note" id="aw-count"></p>
</div></section>`;
  }
  const AW_CATS = [["conference", "학회 발표상", "Conference awards", ""], ["academic", "학업 · 장학", "Academic & scholarships", "green"], ["research", "연구 · 공로", "Research & honors", "orange"], ["pi", "교수", "PI", "gold"]];
  function mountAward() {
    const host = $("#aw-host"); if (!host) return; const q = $("#aw-q"); let cat = "all";
    const catTag = (a) => { const c = AW_CATS.find(([k]) => k === a.category); return c ? `<span class="tag ${c[3]}" style="margin-right:8px">${L2(c[1], c[2])}</span>` : ""; };
    function render() {
      const terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const list = AWARDS.filter((a) => (cat === "all" || a.category === cat) && (!terms.length || terms.every((x) => (a.headline + " " + a.year + " " + a.details.map(txt).join(" ")).toLowerCase().includes(x))));
      host.innerHTML = list.map((a) => `<div class="row-item" id="award-${a.num}"${aiAttr("award:" + a.num, a.headline)}><div class="row-date">${esc(a.year)}<br><span class="muted">#${a.num}</span></div><div class="row-body"><div class="row-title rich">${catTag(a)}${a.headline_html}</div>${a.details.length ? `<div class="row-sub rich">${a.details.join("<br>")}</div>` : ""}${a.source ? `<a class="link-arrow small" href="${esc(a.source)}" target="_blank" rel="noopener">${L2("출처", "Source")} →</a>` : ""}</div>${a.images && a.images[0] ? `<div class="row-thumb" data-lb="award-${a.num}" data-src="${esc(a.images[0])}" data-cap="${esc(a.headline)}"><img loading="lazy" decoding="async" src="${esc(a.images[0])}" alt=""></div>` : ""}</div>`).join("") || `<div class="empty">${t("no_results")}</div>`;
      $("#aw-count").textContent = `${list.length} / ${AWARDS.length}`;
    }
    q.addEventListener("input", render);
    $("#aw-cat").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; $$("#aw-cat .chip").forEach((c) => c.classList.remove("active")); b.classList.add("active"); cat = b.dataset.k; render(); });
    render();
  }

  /* ---------- Courses / Programs ---------- */
  function pageCourse() {
    return hero({ kicker: t("course"), title: `${t("course")}.`, lead: L2("교수님이 개설한 학부 · 대학원 강의", "Undergraduate and graduate courses taught by Prof. Sim"), b1: "bc", b2: "be" }) +
      `<section class="sec tight"><div class="container">${coursesNow()}<div class="grid grid-3">${(D.courses || []).map((g, i) => `<div class="lg card course-card reveal d-${i + 1}"${aiAttr("course:" + i, g.institution)}><h3 class="subhead">${esc(g.institution)}</h3>${g.levels.map((l) => `<div class="lvl">${esc(l.name)}</div><ul>${l.courses.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>`).join("")}</div>`).join("")}</div></div></section>`;
  }
  function coursesNow() {
    const C = D.courses_now || [];
    if (!C.length) return "";
    const d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1;
    const cur = m >= 8 ? `${y} Fall` : m >= 3 ? `${y} Spring` : `${y - 1} Fall`;
    const termName = (tm) => { const [yy, ss] = tm.split(" "); return L2(`${yy}학년도 ${ss === "Fall" ? "2학기" : "1학기"}`, `${ss} ${yy}`); };
    const day = { MON: ["월", "Mon"], TUE: ["화", "Tue"], WED: ["수", "Wed"], THU: ["목", "Thu"], FRI: ["금", "Fri"], SAT: ["토", "Sat"], SUN: ["일", "Sun"] };
    const when = (w) => String(w || "").replace(/\b(MON|TUE|WED|THU|FRI|SAT|SUN)\b/g, (k) => L2(day[k][0], day[k][1]));
    const terms = Array.from(new Set(C.map((c) => c.term)));
    return `<div class="lg card course-now reveal">${terms.map((tm) => `<div class="cn-term"><p class="kicker">${tm === cur ? L2("이번 학기", "This semester") + " · " : ""}${termName(tm)}</p><ul>${C.filter((c) => c.term === tm).map((c) => `<li><span class="tag ${c.level === "UG" ? "" : "green"}">${c.level === "UG" ? L2("학부", "UG") : L2("대학원", "Grad")}</span><b>${esc(LANG === "en" ? c.name_en : c.name_ko)}</b>${(LANG === "en" ? c.style_en : c.style_ko) ? `<span class="muted"> · ${esc(LANG === "en" ? c.style_en : c.style_ko)}</span>` : ""}${c.when ? `<span class="mono muted cn-when">${esc(when(c.when))}</span>` : ""}</li>`).join("")}</ul></div>`).join("")}<p class="cn-src muted">${L2("SKKU SAINT · NEEL 캘린더 기준", "SKKU SAINT · from the NEEL calendar")}</p></div>`;
  }
  function pageProgram() {
    const first = ((D.programs || [])[0] || {}).images || [];
    return hero({ kicker: t("program"), title: `${t("program")}.`, lead: L2("연구실이 진행한 교육 · 인턴 프로그램", "Education and internship programs run by the lab"), photo: first[0], b1: "bd", b2: "bb" }) +
      `<section class="sec tight"><div class="container">${(D.programs || []).map((p, i) => `<div class="lg card flat reveal" style="margin-bottom:24px"><h3 class="subhead" style="font-size:22px;margin:0 0 6px">${esc(p.title)}</h3>${p.lines.length ? `<div class="rich muted" style="margin-bottom:14px">${p.lines.join(" · ")}</div>` : ""}${gallery(p.images, "prog-" + i, { cls: "cols-3", caps: p.images.map(() => p.title) })}</div>`).join("")}</div></section>`;
  }

  /* ---------- News ---------- */
  /* an article of the last 45 days gets the wide card on top of News and leads the home carousel */
  const isFresh = (a) => !a.href && !!a.date && Date.parse(TODAY) - Date.parse(a.date) < 45 * 864e5;
  const photoCap = (a) => (a.photo_ko ? L2(a.photo_ko, a.photo_en || a.photo_ko) : "");
  function freshNews(i) {
    const a = NEWS.articles[i]; if (!a) return "";
    return `<article class="lg card flat fresh reveal" id="news-${i}"${aiAttr("news:" + i, a.title)}><div class="fresh-img n${Math.min(3, a.images.length)}">${a.images.slice(0, 3).map((s) => `<div class="g" data-lb="news-${i}" data-src="${esc(s)}" data-cap="${esc(a.title)}"><img src="${esc(s)}" alt="" loading="lazy" decoding="async"></div>`).join("")}</div>
      <div class="fresh-tx"><p class="kicker">${L2("새 소식", "New")} · ${esc(String(a.date).replace(/-/g, "."))}</p><h2 class="display">${esc(a.title).replace(/·/g, "\u2060·\u2060")}</h2><div class="rich">${a.body.map((b) => `<p>${b}</p>`).join("")}</div>${a.source ? `<a href="${esc(a.source)}" target="_blank" rel="noopener" class="link-arrow small">${a.source_ko ? esc(L2(a.source_ko, a.source_en || a.source_ko)) : t("read_source")}</a>` : ""}</div></article>`;
  }
  function pageNews() {
    const hot = (NEWS.articles || []).findIndex(isFresh);
    const latestImgs = NEWS.latest_images || [];
    const caps = latestImgs.map((_, i) => txt(NEWS.latest[Math.floor(i / Math.max(1, latestImgs.length / Math.max(1, NEWS.latest.length)))] || ""));
    return hero({ kicker: t("news"), title: `${t("news")}.`, lead: esc(NEWS.latest_title || ""), photo: latestImgs[0], b1: "ba", b2: "bb" }) + `
<section class="sec tight"><div class="container">
  ${freshNews(hot)}
  ${yearBanner(YR_PIN)}
  ${newsUpdates()}
  ${latestImgs.length ? `<div class="reveal">${gallery(latestImgs, "news-latest", { caps })}<div class="grid grid-2" style="margin-top:14px">${(NEWS.latest || []).map((c) => `<div class="lg card flat rich small" style="padding:16px 18px">${c}</div>`).join("")}</div></div><div class="divider"></div>` : ""}
  ${NEWS.articles && NEWS.articles.length ? `<p class="reveal kicker" style="margin:0 0 16px">${t("articles")}</p><div class="grid grid-3" style="margin-bottom:56px">${NEWS.articles.map((a, i) => pinned(a) ? "" : a.href ? `<a href="${a.href}" class="lg card news-card reveal d-${(i % 3) + 1}"${aiAttr("news:" + i, a.title)}>${tile(a.images[0], { i, glyph: "N" })}<div class="body"><div class="ttl">${esc(a.title)}</div><div class="exc rich">${esc(a.body.join(" "))}</div></div></a>` : `<div class="lg card news-card reveal d-${(i % 3) + 1}"${i === hot ? "" : ` id="news-${i}"`} data-toggle="news-body-${i}"${aiAttr("news:" + i, a.title)}>${tile(a.images[0], { i, glyph: "N", lb: "news-" + i + (i === hot ? "-card" : ""), cap: photoCap(a) })}<div class="body"><div class="ttl">${esc(a.title)}</div>${a.photo_ko ? `<div class="sub" style="font-size:11.5px">${esc(photoCap(a))}</div>` : ""}<div class="exc rich" id="news-exc-${i}">${a.body.join(" ")}</div><div class="hidden rich small" id="news-body-${i}" style="color:var(--ink-2);line-height:1.7">${a.body.map((b) => `<p>${b}</p>`).join("")}${a.images.length > 1 ? gallery(a.images.slice(1), "news-" + i + "-more", { cls: "cols-3" }) : ""}</div>${a.source ? `<a href="${esc(a.source)}" target="_blank" rel="noopener" class="link-arrow small">${a.source_ko ? esc(L2(a.source_ko, a.source_en || a.source_ko)) : t("read_source")}</a>` : ""}</div></div>`).join("")}</div>` : ""}
  <div class="sec-head row" style="margin-bottom:16px"><div><p class="reveal kicker">${t("press")}</p><h2 class="reveal d-1 display" style="font-size:clamp(26px,3.6vw,40px)">${t("press")} · ${NEWS.press.length}</h2></div><a href="#/news/research-news" class="btn btn-ghost">${t("research_news")} →</a></div>
  <div class="lg reveal" style="padding:6px 22px">${(NEWS.press || []).map((p) => `<div class="press-row"><span class="dt">${esc(p.date)}</span><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a></div>`).join("")}</div>
</div></section>`;
  }
  const UP_KIND = { conference: ["학회", "Conference", "", "presentation"], talk: ["초청강연", "Invited talk", "gold", "presentation"], award: ["수상", "Award", "orange", "award"], academic: ["학업", "Academic", "green", "award"], cover: ["표지", "Cover", "gold", "publication"], press: ["언론", "Press", "gray", ""] };
  function newsUpdates() {
    const U = NEWS.updates;
    if (!U || !U.items || !U.items.length) return "";
    // the current year from April on; before that the year just finished
    const byY = U.years || {}, now = +TODAY.slice(0, 4), year = String(+TODAY.slice(5, 7) >= 4 && byY[now] ? now : Math.max(+(U.since || "2026").slice(0, 4), byY[now - 1] ? now - 1 : 0)), yy = byY[year] || {};
    const pres = PRES.filter((y) => String(y.year) === year).reduce((n, y) => n + y.items.length, 0);
    const talks = U.items.filter((u) => u.kind === "talk" && String(u.date).startsWith(year)).length;
    const aw = AWARDS.filter((a) => String(a.year).startsWith(year)).length;
    const tiles = [[yy.papers, L2("논문", "Papers"), "#/publication"], [yy.covers, L2("표지 논문", "Covers"), "#/publication/cover"], [pres, L2("학회 발표", "Presentations"), "#/presentation"], [talks, L2("교수 초청강연", "Invited talks"), "#/presentation"], [aw, L2("수상", "Awards"), "#/award"]].filter((x) => x[0]);
    const row = (u) => {
      const k = UP_KIND[u.kind] || ["", u.kind, "gray", ""];
      const text = LANG === "ko" && u.text_ko ? u.text_ko : u.text;
      const href = u.link || (u.num ? `#/publication#pub-${u.num}` : k[3] ? `#/${k[3]}` : "");
      const ext = /^https?:/.test(href);
      return `<div class="up-row"><span class="dt">${esc(u.date)}</span><span class="tag ${k[2]}">${L2(k[0], k[1])}</span>${href ? `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}>${upTag(u.date)}${esc(text)}</a>` : `<span>${upTag(u.date)}${esc(text)}</span>`}</div>`;
    };
    return `<div class="sec-head" style="margin-bottom:16px"><p class="reveal kicker">SKKU SAINT · ${esc(U.since.replace(".", "."))} –</p><h2 class="reveal d-1 display" style="font-size:clamp(26px,3.6vw,40px)">${L2("NEEL 소식", "Lab updates")}</h2></div>
  <div class="up-tiles reveal">${tiles.map(([n, l, h]) => `<a class="lg up-tile" href="${h}"><b>${fmtN(n)}</b><span>${l} · ${year}</span></a>`).join("")}</div>
  <div class="lg reveal up-list" style="padding:6px 22px">${U.items.map(row).join("")}</div>
  <p class="count-note">${L2("공용 시트 · NEEL 캘린더 · SAINT 소식을 매일 반영합니다", "Updated daily from the lab sheet, the NEEL calendar and SAINT news")}</p>
  <div class="divider"></div>`;
  }
  /* ---------- year in review (data/yearend.js, built by sync/yearend.py) ----------
     from … until: popup + home banner · … pin: top of News · afterwards an ordinary news article */
  const YEARS = Object.values((window.NEEL_YEARS || {}).years || {}).sort((a, b) => b.year - a.year);
  const TODAY = new Date(Date.now() + 324e5).toISOString().slice(0, 10); // Korean date
  const YR = YEARS.find((y) => y.from <= TODAY) || null;
  const YR_LIVE = !!YR && TODAY <= YR.until, YR_PIN = !!YR && TODAY <= YR.pin;
  const REC_VER = "20261222d";
  const RC = () => O.recap || {};
  const yTitle = (y) => `${y.title_ko} — ${y.sub_ko}`;
  { const en = (I18N.en = I18N.en || {}), list = NEWS.articles || (NEWS.articles = []);
    YEARS.filter((y) => y.from <= TODAY).reverse().forEach((y) => {
      list.unshift({ title: yTitle(y), images: [y.image].filter(Boolean), body: y.lead_ko.slice(), source: "", date: y.date, href: "#/" + y.slug, year: y.year });
      en[hkey(yTitle(y))] = `${y.title_en}: ${y.sub_en}`; y.lead_ko.forEach((x, i) => { if (y.lead_en[i]) en[hkey(x)] = y.lead_en[i]; });
    });
    YEARS.forEach((y) => { T.ko[y.slug] = `${y.year} 연구성과`; T.en[y.slug] = `${y.year} Highlights`; T.ko["recap-" + y.year] = T.en["recap-" + y.year] = `${y.year} Recap`; }); }
  const pinned = (a) => !!a.href && YR_PIN && a.year === YR.year && RC().banner !== false;
  const yearCtx = (y) => { const A = y.activity; return `[News ${y.date}] ${y.title_ko} — ${y.stats.map((s) => `${s[1]} ${s[0]}`).join(", ")}; 발표 ${A.pres}, 초청강연 ${A.talks}, 수상 ${A.awards}, 학회 ${A.confs}. ${y.sections.map((s) => `${s.ko} (${s.items.length}): ${s.items.map((x) => `${x.ko || x.title} [${x.journal}]`).join("; ")}`).join(" / ")}`; };
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  const yCover = (y, eager) => (y.cover ? `<img class="yv" src="${esc(y.cover)}" alt="" ${eager ? "" : 'loading="lazy" '}decoding="async">` : `<span class="yv yv-n" aria-hidden="true">${y.year}</span>`);
  function yearChip() {
    if (!YR_LIVE || RC().banner === false) return "";
    return `<div class="reveal d-5 yc"><button type="button" class="yc-play" data-recap="${YR.year}"><span class="yc-ic">${yCover(YR, true)}${PLAY}</span><span><b>${YR.year} NEEL Recap</b><small>${L2("1분으로 보는 우리의 한 해", "Our year in one minute")}</small></span></button><a href="#/${YR.slug}" class="yc-more">${L2(`연구성과 ${YR.stats[0][0]}편`, `${YR.stats[0][0]} papers`)} ›</a></div>`;
  }
  function yearBanner(on) {
    if (!on || !YR || RC().banner === false) return "";
    return `<div class="yb reveal">
    <button type="button" class="yb-rec" data-recap="${YR.year}">${yCover(YR)}<span class="yb-cap"><span><b>${YR.year} NEEL Recap</b><small>${L2("원자 하나에서 시작한 우리의 한 해", "Our year, from a single atom")}</small></span><span class="yb-play">${PLAY}<i>${L2("재생", "Play")}</i></span></span></button>
    <a class="yb-news" href="#/${YR.slug}"><span class="yb-img">${YR.image ? `<img src="${esc(YR.image)}" alt="" loading="lazy" decoding="async">` : ""}</span><span class="yb-tx"><span class="yb-dt">${L2("뉴스", "News")} · ${esc(YR.date)}</span><b>${esc(L2(YR.title_ko, YR.title_en))}</b><small>${esc(L2(YR.sub_ko, YR.sub_en || YR.sub_ko))}</small><span class="link-arrow small">${L2(`연구성과 ${YR.stats[0][0]}편과 올해의 기록 →`, `All ${YR.stats[0][0]} papers and the year's record →`)}</span></span></a>
  </div>`;
  }
  function loadRecap(cb) {
    if (window.NEEL_RECAP) return cb();
    let s = document.getElementById("recap-js");
    if (!s) { s = document.createElement("script"); s.id = "recap-js"; s.src = `assets/js/recap.js?v=${REC_VER}`; s.onerror = () => { s.remove(); }; document.head.appendChild(s); }
    s.addEventListener("load", cb, { once: true });
  }
  function mountYear() {
    const bs = $$("#app [data-recap]"); if (!bs.length) return;
    bs.forEach((b) => b.addEventListener("click", () => openRecap(b.dataset.recap)));
    if (LANG) loadRecap(() => {});
  }
  function openRecap(year) {
    const Y = YEARS.find((y) => y.year === +year) || YR; if (!Y) return;
    closePop(); popSeen("all", Y.year);
    loadRecap(() => window.NEEL_RECAP.open({ data: Y, lang: LANG === "en" ? "en" : "ko", photo: GROUP_PHOTO, toast, onClose: (why) => {
      if (why === "more") location.hash = "#/" + Y.slug;
      else if (/^recap/.test(parseHash().slug)) { history.replaceState(null, "", location.pathname + location.search + "#/news"); currentSlug = "news"; document.title = t("news") + " · NEEL Lab"; }
    } }));
  }
  /* popup on entering the home page, while the recap is live */
  const POP_KEY = "neel-recap-seen";
  function popSeen(how, year) { try { if (how === "visit") sessionStorage.setItem(POP_KEY, "1"); else localStorage.setItem(POP_KEY, year + ":" + (how === "all" ? "all" : TODAY)); } catch (e) {} }
  function popWanted() {
    if (!YR_LIVE || RC().popup === false) return false;
    try { const v = localStorage.getItem(POP_KEY) || ""; return !sessionStorage.getItem(POP_KEY) && v !== YR.year + ":all" && v !== YR.year + ":" + TODAY; } catch (e) { return true; }
  }
  let POP = null;
  function schedulePop(ms) {
    if (!popWanted() || new URLSearchParams(location.search).get("ask")) return;
    loadRecap(() => {}); if (YR.cover) { const im = new Image(); im.src = YR.cover; }
    setTimeout(() => { const s = parseHash().slug; if ((s === "" || s === "home") && !$("#recap") && !document.body.classList.contains("chat-open") && !document.body.style.overflow && popWanted()) openPop(); }, ms);
  }
  function openPop() {
    if (POP) return;
    const el = document.createElement("div"); el.id = "yp"; el.setAttribute("role", "dialog"); el.tabIndex = -1; el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", `${YR.year} NEEL Recap`);
    el.innerHTML = `<div class="yp-card">${yCover(YR, true)}<button type="button" class="yp-x" aria-label="${L2("닫기", "Close")}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="yp-b"><h2>${L2("올해의 NEEL,<br>같이 돌아볼까요?", "Look back on<br>NEEL's year with us")}</h2><p>${L2(`논문 ${YR.stats[0][0]}편, 발표 ${YR.activity.pres}건, 수상 ${YR.activity.awards}건. 1분이면 다 볼 수 있어요.`, `${YR.stats[0][0]} papers, ${YR.activity.pres} presentations, ${YR.activity.awards} awards, all in about a minute.`)}</p>
      <div class="yp-a"><button type="button" class="yp-go">${PLAY}${L2("Recap 재생", "Play Recap")}</button><a href="#/${YR.slug}">${L2("연구성과 읽기", "Read the highlights")}</a></div></div></div>
      <button type="button" class="yp-day">${L2("오늘 하루 보지 않기", "Don't show again today")}</button>`;
    document.body.appendChild(el);
    const back = document.activeElement, ov = document.body.style.overflow; document.body.style.overflow = "hidden";
    const key = (e) => {
      if (e.key === "Escape") closePop();
      else if (e.key === "Tab") { const f = [$(".yp-go", el), $(".yp-a a", el), $(".yp-day", el), $(".yp-x", el)]; const k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1) + (k < 0 && e.shiftKey ? 1 : 0)) % f.length].focus(); }
    };
    document.addEventListener("keydown", key);
    POP = () => { document.removeEventListener("keydown", key); document.body.style.overflow = ov; el.classList.remove("on"); el.inert = true; setTimeout(() => el.remove(), 350); if (back && back.isConnected && back.focus) back.focus({ preventScroll: true }); };
    popSeen("visit");
    $(".yp-go", el).onclick = () => openRecap(YR.year);
    $(".yp-a a", el).onclick = () => closePop();
    $(".yp-x", el).onclick = () => closePop();
    $(".yp-day", el).onclick = () => { popSeen("day", YR.year); closePop(); };
    el.addEventListener("click", (e) => { if (e.target === el) closePop(); });
    void el.offsetWidth; el.classList.add("on"); el.focus({ preventScroll: true });
  }
  function closePop() { const f = POP; POP = null; if (f) f(); }

  function yearItem(x) {
    const p = x.num ? PUBS.find((q) => q.num === x.num) : null, img = p && p.images && p.images[p.cover && p.images.length > 1 ? 1 : 0];
    const m = [x.if ? `IF ${x.if}` : "", x.top ? L2(`JCR 상위 ${x.top}%`, `JCR top ${x.top}%`) : x.q ? `JCR ${x.q}` : ""].filter(Boolean).join(" · ");
    const tags = [x.cover ? `<span class="tag gold">★ ${esc(x.cover)}</span>` : "", x.review ? `<span class="tag gray">Review</span>` : "", x.status ? `<span class="tag green">${L2("게재 확정", "Accepted")}</span>` : "", `<span class="tag">${x.role === "corr" ? L2("교신", "Corresponding") : L2("공동연구", "Joint research")}</span>`].join("");
    const told = !!x.ko;
    return `<article class="yh-item reveal"><div class="yh-t"><h3>${esc(told ? L2(x.ko, x.en || x.title) : x.title)}</h3>${told ? `<p>${esc(L2(x.desc_ko, x.desc_en || x.desc_ko))}</p>` : ""}</div>
      <div class="yh-p">${img ? `<div class="yh-fig zoomable${p.cover ? " cov" : ""}" data-lb="yh" data-src="${esc(img)}" data-cap="${esc(x.title)}"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"></div>` : ""}<div class="yh-pb"><p class="yh-j">${esc(x.journal)}</p>${m ? `<p class="yh-m">${m}</p>` : ""}${told ? `<p class="yh-n">${esc(x.title)}</p>` : ""}<div class="yh-g">${tags}</div>${p ? `<p class="yh-l"><a href="#/publication#pub-${x.num}">${L2("논문 목록에서 보기", "In our publication list")} #${x.num}</a>${p.doi ? `<a href="${esc(p.doi)}" target="_blank" rel="noopener">DOI ↗</a>` : ""}</p>` : ""}</div></div></article>`;
  }
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function yearRecord(Y) {
    const A = Y.activity; if (!A || !A.months.length) return "";
    const nums = [[A.pres, L2("발표", "Presentations"), "presentation"], [A.confs, L2("참가 학회", "Conferences"), "presentation"], [A.talks, L2("교수 초청강연·세미나", "Invited talks and seminars"), "presentation"], [A.awards, L2("수상", "Awards"), "award"], A.cites ? [A.cites.n, L2("올해 받은 인용", "Citations this year"), "publication"] : null, A.reviews ? [A.reviews, L2("교수 논문 심사", "Peer reviews by Prof. Sim"), "professor"] : null].filter((x) => x && x[0]);
    const ext = (h) => (/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : "");
    const row = (e) => { const k = UP_KIND[e.k] || ["", e.k, "gray"]; const tx = esc(LANG === "en" ? tr(e.en) : e.ko); return `<li><span class="tag ${k[2]}">${L2(k[0], k[1])}</span>${e.href ? `<a href="${esc(e.href)}"${ext(e.href)}>${tx}</a>` : `<span>${tx}</span>`}</li>`; };
    return `<section class="sec tight yh-rec" id="yh-record"><div class="container">
  <h2 class="reveal display yh-vt">${L2(`${Y.year}년의 기록`, `${Y.year}, month by month`)}</h2>
  <div class="yh-nums reveal">${nums.map(([n, l, h]) => `<a href="#/${h}"><b>${fmtN(n)}</b><span>${l}</span></a>`).join("")}</div>
  <div class="yh-tl">${A.months.map((m) => `<div class="yh-mo reveal"><h3>${L2(m.m + "월", MON[m.m - 1])}</h3><ul>${m.papers.length ? `<li><span class="tag">${L2("논문", "Papers")}</span><span>${m.papers.map((p) => `<a href="#/publication#pub-${p.n}">${esc(p.j)}</a>`).join(", ")}</span></li>` : ""}${m.ev.map(row).join("")}</ul></div>`).join("")}</div>
  ${A.award_list.length ? `<h3 class="reveal yh-ah">${L2(`수상 ${A.award_list.length}건`, `${A.award_list.length} awards`)}</h3><ul class="yh-aw reveal">${A.award_list.map((a) => `<li><a href="#/award#award-${a.n}">${esc(a.t)}</a></li>`).join("")}</ul>` : ""}
  <p class="yh-note">${L2(`${A.asof} 기준, 홈페이지 기록에서 자동 집계했습니다. 논문은 온라인 공개일 기준이며, ${A.early ? `전년도에 먼저 공개된 ${A.early}편과 ` : ""}아직 공개 전인 논문은 월별 목록에 없습니다.`, `Compiled automatically from this website as of ${A.asof}. Papers are listed by online publication date; ${A.early ? `${A.early} that appeared online the year before and ` : ""}papers not yet online are not in the monthly list.`)}${A.cites ? L2(` 인용 수는 Google Scholar(${A.cites.asof}) 값입니다.`, ` Citations from Google Scholar (${A.cites.asof}).`) : ""}</p>
</div></section>`;
  }
  function pageYear(Y) {
    const paras = (ko, en) => L2(ko || [], (en || []).every(Boolean) && (en || []).length ? en : ko || []);
    return `<section class="yh-hero" id="yh-hero">${Y.image ? `<div class="yh-bg" style="background-image:url('${esc(Y.image)}')"></div>` : ""}<div class="container">
      <p class="reveal yh-dt"><a href="#/news">${t("news")}</a> · ${esc(Y.date)}</p>
      <h1 class="reveal d-1 display">NEEL Research<br>Highlights ${Y.year}</h1>
      <p class="reveal d-2 yh-sub">${esc(L2(Y.sub_ko, Y.sub_en || Y.sub_ko))}</p>
      <div class="reveal d-3 yh-act"><button type="button" class="btn btn-lg" data-recap="${Y.year}">${PLAY} ${L2("Recap 재생", "Play Recap")}</button></div>
      <div class="reveal d-4 yh-stats">${Y.stats.map((s) => `<div><b data-count="${s[0]}">${s[0]}</b><span>${esc(L2(s[1], s[2]))}</span></div>`).join("")}</div>
    </div></section>
<section class="sec tight yh-lead"><div class="container"><div class="yh-col">${paras(Y.lead_ko, Y.lead_en).map((x, i) => `<p class="reveal${i ? "" : " first"}">${esc(x)}</p>`).join("")}
  ${Y.image && Y.caption_ko ? `<figure class="reveal"><div class="zoomable" data-lb="yh-c" data-src="${esc(Y.image)}" data-cap="${esc(L2(Y.caption_ko, Y.caption_en))}"><img src="${esc(Y.image)}" alt="" loading="lazy"></div><figcaption>${esc(L2(Y.caption_ko, Y.caption_en || Y.caption_ko))}</figcaption></figure>` : ""}</div>
  <div class="yh-toc reveal">${Y.sections.map((s, i) => `<a class="chip" href="#yh-${i + 1}">${esc(L2(s.short_ko, s.short_en))} <b>${s.items.length}</b></a>`).join("")}<a class="chip" href="#yh-record">${L2(`${Y.year}년의 기록`, "Month by month")}</a></div></div></section>
${Y.sections.map((s, i) => `<section class="sec tight yh-sec" id="yh-${i + 1}"><div class="container">
  <header class="reveal yh-sh${s.img ? "" : " plain"}" data-f="${esc(s.key || "")}">${s.img ? `<img src="${esc(s.img)}" alt="" loading="lazy" decoding="async">` : ""}<div><h2 class="display">${esc(L2(s.ko, s.en))}</h2><p>${L2(`논문 ${s.items.length}편`, `${s.items.length} papers`)}</p></div></header>
  ${s.items.map(yearItem).join("")}</div></section>`).join("")}
${yearRecord(Y)}
<section class="sec tight alt"><div class="container"><div class="yh-col">${Y.vision_ko && Y.vision_ko.length ? `<h2 class="reveal display yh-vt">${esc(L2(Y.vision_title_ko, Y.vision_title_en))}</h2>${paras(Y.vision_ko, Y.vision_en).map((x) => `<p class="reveal">${esc(x)}</p>`).join("")}` : `<div style="height:48px"></div>`}<p class="yh-note">${esc(L2(Y.note_ko, Y.note_en || Y.note_ko))}</p><div class="yh-end"><a href="#/publication" class="btn btn-pri">${L2("전체 논문 목록", "All publications")}</a><a href="#/news" class="btn btn-ghost">${L2("뉴스로 돌아가기", "Back to news")}</a></div></div></div></section>`;
  }
  function pageResearchNews() {
    return hero({ kicker: t("news"), title: `${t("research_news")}.`, lead: L2(`연구 성과 보도 · ${RNEWS.length}건`, `${RNEWS.length} research highlights`), photo: (RNEWS[0] || {}).images && RNEWS[0].images[0], b1: "bc", b2: "ba" }) + `
<section class="sec tight"><div class="container">
  <div class="grid grid-3" style="margin-bottom:56px">${RNEWS.map((a, i) => `<a href="#/news/research-news#rn-${i}" class="lg card news-card reveal d-${(i % 3) + 1}"${aiAttr("rnews:" + i, a.title)}>${tile(a.images[0], { i, glyph: "R" })}<div class="body"><div class="ttl">${esc(a.title)}</div>${a.subtitle ? `<div class="sub">${esc(a.subtitle)}</div>` : ""}<div class="exc rich">${txt((a.body || [])[0] || "")}</div></div></a>`).join("")}</div>
  <div class="divider"></div>
  ${RNEWS.map((a, i) => `<article class="article reveal" id="rn-${i}"${aiAttr("rnews:" + i, a.title)}>${a.images.length ? `<div class="img-tile zoomable" data-lb="rn-${i}" data-src="${esc(a.images[0])}"><img loading="lazy" decoding="async" src="${esc(a.images[0])}" alt=""></div>` : ""}<h3 class="display">${esc(a.title)}</h3>${a.subtitle ? `<div class="sub">${esc(a.subtitle)}</div>` : ""}<div class="body rich">${a.body.map((b) => `<p>${b}</p>`).join("")}</div>${a.refs.length ? `<div class="refs rich">${a.refs.map((r) => `<p>${r}</p>`).join("")}</div>` : ""}${a.source ? `<div class="src">${L2("출처", "Source")}: <a href="${esc(a.source)}" target="_blank" rel="noopener" style="color:var(--blue)">${esc(a.source)}</a></div>` : ""}${a.images.length > 1 ? gallery(a.images.slice(1), "rn-" + i + "-more", { cls: "cols-3" }) : ""}</article>`).join("")}
</div></section>`;
  }

  /* ---------- NEELstagram (instagram-style, date-sorted masonry) ---------- */
  const gramKey = (p) => (p.recent ? "recent" : String(p.year || ""));
  function pageGram() {
    const years = Array.from(new Set(GRAM.map((p) => p.year).filter(Boolean))).sort((a, b) => b - a);
    const hasRecent = GRAM.some((p) => p.recent);
    const firstYear = years.length ? years[years.length - 1] : "";
    return hero({ kicker: "Lab life", title: "#NEELstagram", lead: t("gram_lead"), photo: GROUP_PHOTO, b1: "bb", b2: "be" }) + `
<section class="sec tight"><div class="container">
  <div class="lg lg-thick refract ig-profile reveal">
    <div class="story-ring"><div><div class="logo"><img src="${LOGO}" alt="NEEL"></div></div></div>
    <div style="flex:1;min-width:0"><div class="ig-top"><div class="ig-handle">neel_lab_official</div><a class="btn btn-blue btn-sm" href="${esc((O.contact || {}).google_site || "#")}" target="_blank" rel="noopener">${L2("원본 보기", "Source")}</a><a class="btn btn-ghost btn-sm" href="#/contact">${L2("메시지", "Message")}</a></div>
      <div class="ig-stats"><span><b>${stats.gramPosts}</b> ${t("posts")}</span><span><b>${stats.gramPhotos}</b> ${t("photos")}</span>${firstYear ? `<span><b>${t("since")}</b> ${firstYear}</span>` : ""}</div>
      <div class="ig-bio"><b>NEEL Laboratory · ${esc((O.brand || {}).org || "SKKU SAINT")}</b><br>🔬 Nanomaterials for Energy & Environment<br>⚡ Green H₂ · NH₃ · Batteries · PEC<br>📧 ${esc((O.contact || {}).email || "")}</div>
      <div class="ig-highlights">${(hasRecent ? [{ k: "recent", l: t("recent"), s: "✦" }] : []).concat(years.slice(0, 8).map((y) => ({ k: String(y), l: String(y), s: String(y).slice(2) }))).map((h) => `<a href="#gram-${h.k}" class="hl"><span class="ring"><span>${h.s}</span></span><small>${h.l}</small></a>`).join("")}</div>
    </div>
  </div>
  <div class="chips hscroll reveal d-1" id="gram-years" style="margin:26px 0 8px"><button class="chip active" data-y="all">${t("all")} · ${GRAM.length}</button>${hasRecent ? `<button class="chip" data-y="recent">${t("recent")} · ${GRAM.filter((p) => p.recent).length}</button>` : ""}${years.map((y) => `<button class="chip" data-y="${y}">${y} · ${GRAM.filter((p) => p.year === y && !p.recent).length}</button>`).join("")}</div>
  <div id="gram-feed"></div>
</div></section>`;
  }
  function gramPost(p, i) {
    const imgs = p.images.concat(p.slides);
    const cap = p.caption.filter((c) => txt(c));
    if (!imgs.length && !cap.length) return "";
    const ar = Math.min(1.5, Math.max(0.8, aspectOf(imgs[0], 1)));
    const capText = cap.map(txt).join(" · ");
    const dateLabel = p.recent ? t("recent") : (p.date_label || "");
    const ph = imgs.length ? `<div class="ph" style="aspect-ratio:${ar.toFixed(3)}"><img loading="lazy" decoding="async" src="${esc(imgs[0])}" alt="" data-lb="gram-${i}" data-src="${esc(imgs[0])}" data-cap="${esc(capText)}">${imgs.length > 1 ? `<span class="multi">1/${imgs.length}</span><button class="arr l" data-dir="-1" aria-label="prev">‹</button><button class="arr r" data-dir="1" aria-label="next">›</button><div class="dots">${imgs.map((_, k) => `<i class="${k === 0 ? "on" : ""}"></i>`).join("")}</div>` : ""}</div>` : "";
    return `<article class="ig-post" data-imgs='${esc(JSON.stringify(imgs))}' data-cap="${esc(capText)}">
      <header class="ig-head"><img class="ig-av" src="${LOGO}" alt=""><div class="who"><b>neel_lab_official</b><span class="ig-date ${p.date_inferred && !p.recent ? "approx" : ""}">${esc(dateLabel)}</span></div></header>
      ${ph}
      ${cap.length ? `<div class="cap">${cap.map((c) => `<p class="rich">${c}</p>`).join("")}</div>` : ""}
    </article>`;
  }
  function mountGram() {
    const feed = $("#gram-feed"); if (!feed) return;
    let year = "all";
    let colsN = 0;
    function layout() {
      const list = GRAM.filter((p) => year === "all" || gramKey(p) === year);
      const w = feed.clientWidth || 1000;
      colsN = w > 980 ? 3 : (w > 620 ? 2 : 1);
      const colW = (w - 16 * (colsN - 1)) / colsN;
      const groups = [];
      list.forEach((p) => { const k = gramKey(p); let g = groups.find((x) => x.k === k); if (!g) { g = { k, posts: [] }; groups.push(g); } g.posts.push(p); });
      let html = "";
      groups.forEach((g) => {
        const cols = Array.from({ length: colsN }, () => ({ h: 0, items: [] }));
        g.posts.forEach((p) => {
          const imgs = p.images.concat(p.slides);
          const ar = imgs.length ? Math.min(1.5, Math.max(0.8, aspectOf(imgs[0], 1))) : 0;
          const capLen = p.caption.map(txt).join(" ").length;
          const est = 56 + (ar ? colW / ar : 0) + (capLen ? 30 + Math.ceil(capLen / 32) * 22 : 0);
          const c = cols.reduce((m, x) => (x.h < m.h ? x : m), cols[0]);
          c.items.push(p); c.h += est + 16;
        });
        html += `<div class="year-head" id="gram-${g.k}"><h3 class="display">${g.k === "recent" ? t("recent") : g.k}</h3><div class="line"></div><span class="cnt">${g.posts.length} POSTS</span></div>
          <div class="ig-cols" style="grid-template-columns:repeat(${colsN},1fr)">${cols.map((c) => `<div class="ig-col">${c.items.map((p) => gramPost(p, GRAM.indexOf(p))).join("")}</div>`).join("")}</div>`;
      });
      feed.innerHTML = html || `<div class="empty">${t("no_results")}</div>`;
      bindGramCards();
    }
    function bindGramCards() {
      $$(".ig-post", feed).forEach((post) => {
        const imgs = JSON.parse(post.getAttribute("data-imgs") || "[]");
        const ph = $(".ph", post); if (!ph) return;
        const img = $("img", ph), multi = $(".multi", ph), dots = $$(".dots i", ph);
        let i = 0;
        const go = (d) => { i = (i + d + imgs.length) % imgs.length; img.src = imgs[i]; img.setAttribute("data-src", imgs[i]); if (multi) multi.textContent = `${i + 1}/${imgs.length}`; dots.forEach((x, k) => x.classList.toggle("on", k === i)); };
        $$(".arr", ph).forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); go(+b.dataset.dir); }));
        img.addEventListener("click", (e) => { e.stopPropagation(); e.preventDefault(); openLightbox(imgs, i, imgs.map(() => post.getAttribute("data-cap") || "")); }, true);
        let sx = 0;
        ph.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
        ph.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40 && imgs.length > 1) go(dx < 0 ? 1 : -1); }, { passive: true });
      });
    }
    $("#gram-years").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; $$("#gram-years .chip").forEach((c) => c.classList.remove("active")); b.classList.add("active"); year = b.dataset.y; layout(); });
    let tmr = null;
    window.addEventListener("resize", () => { clearTimeout(tmr); tmr = setTimeout(() => { if (!document.body.contains(feed)) return; const w = feed.clientWidth; const n = w > 980 ? 3 : (w > 620 ? 2 : 1); if (n !== colsN) layout(); }, 150); });
    layout();
  }

  /* ---------- Contact ---------- */
  function pageContact() {
    return hero({ b1: "bb", b2: "be", kicker: t("join_neel"), title: t("contact"), lead: L2("연구원 · 대학원생 지원 문의는 이메일로 연락 주세요.", "Contact us by email for researcher and graduate-student applications."), photo: GROUP_PHOTO }) + contactCTA();
  }

  /* ---------- Generic mirror page ---------- */
  function pageGeneric(slug) {
    const page = D.pages && D.pages[slug];
    if (!page) return hero({ title: esc(slug), lead: "" }) + `<section class="sec tight"><div class="container"><div class="empty">Page not found</div></div></section>`;
    return hero({ kicker: t("source_note"), title: esc(pageTitle(slug)), lead: t("generic_note") }) +
      `<section class="sec tight"><div class="container">${renderBlocks(page)}</div></section>`;
  }

  /* ================================================================
     ROUTER / SHELL
     ================================================================ */
  const ROUTES = {
    "": pageHome, home: pageHome, professor: pageProfessor, research: pageResearch, members: pageMembers,
    publication: pagePublication, "publication/cover": pageCovers, patent: pagePatent, presentation: pagePresentation,
    project: pageProject, award: pageAward, course: pageCourse, program: pageProgram, news: pageNews,
    "news/research-news": pageResearchNews, recap: pageNews, neelstagram: pageGram, contact: pageContact,
  };
  const MOUNT = { publication: mountPublication, patent: mountPatent, presentation: mountPresentation, award: mountAward, neelstagram: mountGram, home: mountHome, "": mountHome, news: mountYear, recap: () => { mountYear(); if (LANG && YR) openRecap(YR.year); } };
  YEARS.forEach((y) => { ROUTES[y.slug] = () => pageYear(y); MOUNT[y.slug] = mountYear; ROUTES["recap-" + y.year] = pageNews; MOUNT["recap-" + y.year] = () => { mountYear(); if (LANG) openRecap(y.year); }; });
  const PRIMARY = ["professor", "research", "members", "publication", "news", "award", "neelstagram"];

  function parseHash() {
    let h = location.hash.replace(/^#\/?/, "");
    let anchor = "";
    const ai = h.indexOf("#"); if (ai >= 0) { anchor = h.slice(ai + 1); h = h.slice(0, ai); }
    const qi = h.indexOf("?"); if (qi >= 0) h = h.slice(0, qi);
    return { slug: h.replace(/\/$/, ""), anchor };
  }
  let currentSlug = null;
  function render(opts) {
    const keepY = opts && opts.keepScroll != null ? opts.keepScroll : null;
    const { slug } = parseHash();
    const fn = ROUTES[slug] || (D.pages && D.pages[slug] ? () => pageGeneric(slug) : null);
    const app = $("#app");
    if (window.NEEL_HERO3D) window.NEEL_HERO3D.unmount();
    app.innerHTML = fn ? fn() : pageGeneric(slug);
    if (keepY == null) { app.classList.remove("page-enter"); void app.offsetWidth; app.classList.add("page-enter"); }
    currentSlug = slug;
    document.title = (slug ? `${t(slug) === slug ? pageTitle(slug) : t(slug)} · ` : "") + "NEEL Lab";
    if (MOUNT[slug]) MOUNT[slug]();
    paintVisits();
    if (VPAGE[slug]) interest("", VPAGE[slug]);
    afterRender();
    navTone();
    if (profileSlug) openProfile(profileSlug); // language switch: redraw an open profile in the new language
    if (citeNum) openCite(citeNum, { keepScroll: true });
    else { const cm = location.hash.match(/[?&]cite=(\d+)/); if (cm) setTimeout(() => openCite(cm[1]), 150); } // shared link to a citation analysis
    setActiveNav(slug);
    setActiveTab(slug);
    if (keepY != null) {
      // language switch: stay where the reader was, with the visible blocks already shown
      window.scrollTo({ top: keepY, behavior: "instant" });
      $$(".reveal").forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight * 1.5) el.classList.add("in"); });
      return;
    }
    if (!parseHash().anchor) window.scrollTo({ top: 0, behavior: "instant" });
    scrollToHashAnchor();
  }
  function scrollToHashAnchor() {
    const { anchor } = parseHash(); if (!anchor) return;
    const el = document.getElementById(anchor); if (!el) return;
    setTimeout(() => { el.classList.add("in"); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "smooth" }); if (el.hasAttribute("data-toggle")) togglePanel(el.getAttribute("data-toggle"), true); if (el.hasAttribute("data-member")) openProfile(el.getAttribute("data-member")); }, 60);
  }
  function afterRender() {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.05, rootMargin: "0px 0px -4% 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
    setTimeout(() => $$(".reveal:not(.in)").forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight * 1.2) el.classList.add("in"); }), 2500);
    $$("[data-count]").forEach((el) => {
      const target = +el.getAttribute("data-count") || 0; const t0 = performance.now();
      const tick = (now) => { const p = Math.min(1, (now - t0) / 1100); el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); else el.textContent = target; };
      requestAnimationFrame(tick);
      setTimeout(() => { el.textContent = target; }, 1400);
    });
    $$("[data-toggle]").forEach((el) => el.addEventListener("click", (e) => { if (e.target.closest("a, [data-lb], .arr")) return; togglePanel(el.getAttribute("data-toggle")); }));
  }
  function togglePanel(id, force) {
    const p = document.getElementById(id); if (!p) return;
    const show = force === true ? true : p.classList.contains("hidden");
    p.classList.toggle("hidden", !show);
    const btn = document.querySelector(`[data-toggle="${id}"] .mem-more`); if (btn) btn.textContent = show ? t("hide_details") + " ▴" : t("show_details") + " ▾";
    const exc = document.getElementById(id.replace("news-body", "news-exc")); if (exc) exc.classList.toggle("hidden", show);
  }

  /* ---------- nav ---------- */
  function navLabel(n) { const k = n.slug === "home" ? "home" : n.slug; const v = t(k); return v === k ? n.title : v; }
  function buildNav() {
    const flat = []; (D.nav || []).forEach((n) => { flat.push(n); (n.children || []).forEach((c) => flat.push(Object.assign({}, c, { parent: n.slug }))); });
    const known = new Set(flat.map((n) => n.slug));
    const extra = Object.keys(D.pages || {}).filter((s) => !known.has(s)).map((s) => ({ slug: s, title: pageTitle(s), children: [] }));
    const prim = PRIMARY.map((s) => flat.find((n) => n.slug === s)).filter(Boolean);
    const more = flat.filter((n) => n.slug !== "home" && !PRIMARY.includes(n.slug)).concat(extra);
    const B = O.brand || {};
    $("#nav").innerHTML = `<div class="nav-inner">
      <a href="#/" class="brand"><img class="brand-logo" src="${LOGO}" alt="N"><span><span class="brand-text">${esc(B.name || "NEEL Lab")}</span><span class="brand-sub">${esc(B.org || "")}</span></span></a>
      <div class="nav-links">${prim.map((n) => `<a href="#/${n.slug}" data-slug="${n.slug}">${esc(navLabel(n))}</a>`).join("")}
        <div class="nav-more"><button>${t("more")} <svg fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6" stroke-linecap="round"/></svg></button>
          <div class="nav-drop">${more.map((n) => `<a href="#/${n.slug}" data-slug="${n.slug}">${esc(navLabel(n))}${n.parent ? `<small>${esc(navLabel({ slug: n.parent, title: n.parent }))}</small>` : ""}</a>`).join("")}<a href="#/contact" data-slug="contact">${t("contact")}</a></div></div>
        <span class="nav-indicator"></span></div>
      <div class="nav-right">
        <button class="nav-search" id="nav-search" aria-label="Search"><svg fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35" stroke-linecap="round"/></svg></button>
        <div class="lang-toggle ${LANG === "en" ? "en" : ""}"><span class="thumb"></span><button data-set-lang="ko" class="${LANG !== "en" ? "on" : ""}">KO</button><button data-set-lang="en" class="${LANG === "en" ? "on" : ""}">EN</button></div>
        <a href="#/contact" class="btn btn-pri btn-sm nav-join" id="nav-join">${t("join")}</a>
        <button class="hamburger" id="hamburger" aria-label="Menu"><svg fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"/></svg></button>
      </div></div>`;
    $("#mobile-menu").innerHTML = [{ slug: "home", title: "Home" }].concat(prim, more).map((n) => `<a href="#/${n.slug === "home" ? "" : n.slug}" class="${n.parent ? "sub" : ""}">${esc(navLabel(n))}</a>`).join("") + `<a href="#/contact">${t("contact")}</a>`;
    $("#hamburger").onclick = () => $("#mobile-menu").classList.toggle("show");
    $$("#mobile-menu a").forEach((a) => a.addEventListener("click", () => $("#mobile-menu").classList.remove("show")));
    $$("[data-set-lang]").forEach((b) => b.onclick = () => setLang(b.dataset.setLang));
    $("#nav-search").onclick = () => openChat("search");
    bindNavMore();
    const links = $$(".nav-links > a"), ind = $(".nav-indicator"), parent = $(".nav-links");
    const move = (el) => { if (!el) { ind.style.opacity = 0; return; } const r = el.getBoundingClientRect(), pr = parent.getBoundingClientRect(); ind.style.left = (r.left - pr.left) + "px"; ind.style.width = r.width + "px"; ind.style.opacity = 1; };
    links.forEach((l) => l.addEventListener("mouseenter", () => move(l)));
    parent.addEventListener("mouseleave", () => move(parent.querySelector(":scope > a.active")));
    window.addEventListener("resize", () => move(parent.querySelector(":scope > a.active")));
    setActiveNav(currentSlug || "");
  }
  /* "More" menu: hover opens it and leaving closes it only after a short delay (so the pointer can travel
     into the menu); click / tap / Enter toggles it; outside click, Escape, or picking an item closes it. */
  let moreTimer = 0, moreGlobal = false;
  function setMore(on) {
    const more = $(".nav-more"); if (!more) return;
    clearTimeout(moreTimer);
    more.classList.toggle("open", on);
    const b = more.querySelector(":scope > button"); if (b) b.setAttribute("aria-expanded", on ? "true" : "false");
  }
  function bindNavMore() {
    const more = $(".nav-more"); if (!more) return;
    const btn = more.querySelector(":scope > button");
    let lastPointer = "";
    btn.type = "button"; btn.setAttribute("aria-haspopup", "true"); btn.setAttribute("aria-expanded", "false");
    more.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") setMore(true); });
    more.addEventListener("pointerleave", (e) => { if (e.pointerType !== "mouse") return; clearTimeout(moreTimer); moreTimer = setTimeout(() => setMore(false), 450); });
    more.addEventListener("pointerdown", (e) => { lastPointer = e.pointerType; });
    // a mouse click on the button keeps the hover-opened menu open; touch / pen / keyboard toggle it
    btn.addEventListener("click", (e) => { e.preventDefault(); setMore(lastPointer === "mouse" ? true : !more.classList.contains("open")); lastPointer = ""; });
    $$(".nav-drop a", more).forEach((a) => a.addEventListener("click", () => setMore(false)));
    more.addEventListener("focusin", (e) => { if (e.target.closest(".nav-drop")) setMore(true); });
    more.addEventListener("focusout", (e) => { if (!more.contains(e.relatedTarget) && !more.matches(":hover")) setMore(false); });
    if (moreGlobal) return;
    moreGlobal = true;
    document.addEventListener("pointerdown", (e) => { const m = $(".nav-more"); if (m && m.classList.contains("open") && !m.contains(e.target)) setMore(false); }, true);
    document.addEventListener("keydown", (e) => { const m = $(".nav-more"); if (e.key === "Escape" && m && m.classList.contains("open")) { setMore(false); if (m.contains(document.activeElement)) m.querySelector(":scope > button").focus(); } });
  }
  function setActiveNav(slug) {
    $$(".nav-links a, .nav-drop a").forEach((a) => a.classList.toggle("active", a.dataset.slug === slug || (slug.startsWith(a.dataset.slug + "/") && a.dataset.slug)));
    const more = $(".nav-more"); if (more) more.classList.toggle("active", !!$(".nav-drop a.active"));
    const act = $(".nav-links > a.active"), ind = $(".nav-indicator"), parent = $(".nav-links");
    if (ind && parent) { if (act) { const r = act.getBoundingClientRect(), pr = parent.getBoundingClientRect(); ind.style.left = (r.left - pr.left) + "px"; ind.style.width = r.width + "px"; ind.style.opacity = 1; } else ind.style.opacity = 0; }
  }
  function buildFooter() {
    const C = O.contact || {}, B = O.brand || {};
    const flat = []; (D.nav || []).forEach((n) => { flat.push(n); (n.children || []).forEach((c) => flat.push(c)); });
    const col = (title, slugs) => `<div class="footer-col"><h4>${title}</h4>${slugs.map((s) => { const n = flat.find((x) => x.slug === s) || { slug: s, title: s }; return `<a href="#/${s}">${esc(navLabel(n))}</a>`; }).join("")}</div>`;
    $("#footer").innerHTML = `<div class="blob ba" style="width:520px;height:520px;bottom:-120px;right:-160px;opacity:.28"></div><div class="blob be" style="width:480px;height:480px;top:-80px;left:-140px;opacity:.22"></div>
      <div class="container"><div class="footer-grid">
        <div class="footer-col brandcol"><a href="#/" class="brand" style="margin-bottom:14px"><img class="brand-logo" src="${LOGO}" alt="N"><span class="brand-text" style="font-size:16px">${esc(B.full || "NEEL Laboratory")}</span></a>
          <p class="small muted" style="margin:0 0 12px;max-width:320px;line-height:1.65">${L2("지속 가능한 미래를 위한 나노 에너지 과학의 최전선.", "At the frontier of nano-energy science for a sustainable future.")}</p>
          <p class="small" style="margin:0">📧 <a href="mailto:${esc(C.email)}" style="color:var(--blue)">${esc(C.email)}</a></p></div>
        ${col(t("lab_lines"), ["professor", "research", "members", "course", "program"])}
        ${col(t("outputs"), ["publication", "publication/cover", "patent", "presentation", "project", "award"])}
        ${col(t("more_links"), ["news", "news/research-news", "neelstagram", "contact"])}
      </div><div class="footer-bottom"><span>© ${new Date().getFullYear()} NEEL Laboratory · Prof. Uk Sim · ${esc(B.org || "")}</span><span><span id="foot-visits" class="foot-visits"></span><a href="${esc(C.google_site)}" target="_blank" rel="noopener">${t("google_site")} ↗</a> · <a href="#" id="edit-open" title="${t("edit_title")}">✎</a></span></div></div>`;
    $("#edit-open").onclick = (e) => { e.preventDefault(); openEditor(); };
    paintVisits();
  }

  /* ================================================================
     VISITORS  (deploy/stats-worker + data/search.js)
     One anonymous hit per page load; interest is sent as ids from the fixed list below, never as typed text.
     Nothing is shown when the server is not set or does not answer.
     ================================================================ */
  const VT = [ // [id, ko, en, words] · the same ids are listed in deploy/stats-worker/src/index.js
    ["ammonia", "암모니아 합성", "Ammonia synthesis", /ammonia|nitrate|nitrite|nitrogen reduc|no3rr|\bnrr\b|암모니아|질산|질소\s*환원/i],
    ["hydrogen", "수전해 · 그린수소", "Green hydrogen", /hydrogen evolution|water[- ]?(splitting|electroly|oxidation)|overall water|electroly[sz]er|electrolysis|oxygen evolution|\bher\b|\boer\b|green hydrogen|수전해|물\s*분해|수소/i],
    ["seawater", "해수전해", "Seawater electrolysis", /sea\s?water|해수/i],
    ["co2", "CO₂ 전환", "CO₂ conversion", /co2|co₂|carbon dioxide|이산화탄소/i],
    ["battery", "전지 · 에너지 저장", "Batteries & storage", /batter|capacitor|zinc|potassium|sodium[- ]ion|iodine|energy storage|전지|배터리|커패시터|에너지\s*저장/i],
    ["fuelcell", "연료전지", "Fuel cells", /fuel cell|oxygen reduction|\borr\b|연료\s*전지/i],
    ["photo", "광전극 · 태양광", "Photoelectrodes & solar", /photo(electro|cathode|anode|catal|volt)|solar|silicon|perovskite|광전|광촉매|태양/i],
    ["single", "단일원자 촉매", "Single-atom catalysts", /single[- ]atom|atomically dispersed|단일\s*원자/i],
    ["hea", "고엔트로피 · 다원소 소재", "High-entropy materials", /high[- ]entropy|multi[- ]?(metal|element)|quaternary|고엔트로피|다원소/i],
    ["twod", "2D 소재 · MXene", "2D materials & MXene", /mxene|graphene|mos2|two[- ]dimensional|\b2d\b|dichalcogenide|그래핀|맥신/i],
    ["ai", "AI 소재설계", "AI materials design", /machine[- ]learning|\bai\b|interatomic potential|deep learning|\bdft\b|머신러닝|인공지능|기계\s*학습/i],
    ["qd", "양자점 · 반도체", "Quantum dots & semiconductors", /quantum dot|semiconduct|nanocrystal|nanogap|양자점|반도체/i],
    ["sensor", "센서", "Sensors", /sensor|sensing|센서/i],
    ["cover", "표지 논문", "Cover articles", /표지|\bcovers?\b/i], ["patent", "특허", "Patents", /특허|patent/i], ["award", "수상", "Awards", /수상|\bawards?\b/i],
    ["course", "강의", "Courses", /강의|수업|\bcourses?\b|lecture/i], ["join", "대학원 지원", "Joining the lab", /지원|입학|모집|인턴|대학원|\bapply|\bjoin|graduate student|intern/i]];
  const VSRC = { direct: ["직접 방문", "Direct"], google: ["Google", "Google"], naver: ["네이버", "Naver"], daum: ["다음", "Daum"], bing: ["Bing", "Bing"], scholar: ["Google Scholar", "Google Scholar"], skku: ["성균관대 · SAINT", "SKKU · SAINT"],
    gsites: ["연구실 구글 사이트", "Lab Google Site"], aichat: ["AI 검색 (ChatGPT 등)", "AI search (ChatGPT …)"], kakao: ["카카오톡", "KakaoTalk"], social: ["SNS", "Social media"], research: ["ORCID · ResearchGate", "ORCID · ResearchGate"], github: ["GitHub", "GitHub"], other: ["기타 사이트", "Other sites"] };
  const VPAGE = { "publication/cover": "cover", patent: "patent", award: "award", course: "course", contact: "join" };
  const vEnd = () => String((O.visits || {}).endpoint || "").replace(/\/$/, "");
  let VS = null, vReady = false, vQ = [], vTimer = 0;
  const vSent = new Set();
  function visitSource() {
    let h = "", q = "";
    try { if (document.referrer) { const u = new URL(document.referrer); if (u.host !== location.host) { h = u.hostname; if (/(^|\.)(google|naver|daum|bing|yahoo|zum|duckduckgo)\./.test(h)) q = u.searchParams.get("q") || u.searchParams.get("query") || u.searchParams.get("p") || ""; } } } catch (e) { /* unreadable referrer */ }
    const ua = navigator.userAgent, is = (r) => r.test(h);
    const src = !h ? (/KAKAOTALK/i.test(ua) ? "kakao" : /NAVER\(inapp/i.test(ua) ? "naver" : /Instagram|FBAN|FBAV/i.test(ua) ? "social" : "direct")
      : is(/^scholar\.google\./) ? "scholar" : is(/^sites\.google\./) ? "gsites" : is(/^gemini\.google|chatgpt|openai|perplexity|claude\.ai|copilot/) ? "aichat" : is(/(^|\.)google\./) ? "google" : is(/naver\./) ? "naver" : is(/daum\.net/) ? "daum" : is(/bing\.com/) ? "bing"
      : is(/skku\.(edu|ac\.kr)/) ? "skku" : is(/kakao/) ? "kakao" : is(/instagram|facebook|linkedin|lnkd|twitter|^t\.co$|x\.com$|youtube|threads/) ? "social" : is(/orcid|researchgate|rankless|openalex|semanticscholar/) ? "research" : is(/github/) ? "github" : "other";
    return { src, q: q.slice(0, 60) };
  }
  async function visitHit() {
    // the site editor's own browser and automated browsers are not visitors
    if (!vEnd() || (navigator.webdriver && !window.NEEL_VISIT_TEST) || isAdmin()) { if (vEnd()) visitLoad(); return; }
    try {
      const r = await fetch(vEnd() + "/hit", { method: "POST", body: JSON.stringify(Object.assign({ first: true }, visitSource())) });
      if (!r.ok) throw new Error(r.status);
      VS = await r.json(); vReady = true; paintVisits(); visitFlush();
    } catch (e) { visitLoad(); }
  }
  async function visitLoad() { try { const r = await fetch(vEnd() + "/stats"); if (r.ok) { VS = await r.json(); paintVisits(); } } catch (e) { /* no server: the block stays hidden */ } }
  /* what a visitor is interested in: words of an opened paper / topic / search → ids */
  function interest(text, id) {
    if (!vEnd()) return;
    const ids = (id ? [id] : VT.filter((v) => v[3].test(String(text || ""))).slice(0, 2).map((v) => v[0])).filter((x) => !vSent.has(x));
    ids.forEach((x) => { vSent.add(x); vQ.push(x); });
    if (vQ.length) { clearTimeout(vTimer); vTimer = setTimeout(visitFlush, 1500); }
  }
  function visitFlush() {
    if (!vReady) return;
    while (vQ.length) { const b = JSON.stringify({ t: vQ.splice(0, 4) }); try { if (!(navigator.sendBeacon && navigator.sendBeacon(vEnd() + "/hit", b))) fetch(vEnd() + "/hit", { method: "POST", body: b, keepalive: true }).catch(() => {}); } catch (e) { /* counting never disturbs the page */ } }
  }
  function bindVisits() {
    document.addEventListener("click", (e) => {
      const x = (s) => e.target.closest(s); let m;
      if (x(".pub-row") && x("a, [data-cite], [data-lb]")) { m = x(".pub-row").id.match(/\d+/); const p = m && PUBS.find((q) => q.num === +m[0]); if (p) interest(p.title); }
      else if (x(".rc")) interest(txt(x(".rc").innerHTML));
      else if (x(".hit")) interest(x(".hit").textContent);
      else if (x('a[href^="mailto:"]')) interest("", "join");
    }, true);
    let tm = 0;
    document.addEventListener("input", (e) => { if (!/^(pub|aw|pat|pres)-q$/.test(e.target.id || "")) return; clearTimeout(tm); const v = e.target.value; tm = setTimeout(() => interest(v), 1200); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") visitFlush(); });
  }
  function visitColumns(days, since) {
    // every day of the last two weeks since counting began, days without visitors included
    const m = new Map(days), out = [], end = Date.parse(VS.date + "T00:00:00Z");
    for (let i = 13; i >= 0; i--) { const d = new Date(end - i * 864e5).toISOString().slice(0, 10); if (d >= since) out.push([d, m.get(d) || 0]); }
    if (out.length < 3) return "";
    const mx = Math.max(1, ...out.map((x) => x[1])), md = (d) => `${+d.slice(5, 7)}.${+d.slice(8)}`;
    return `<div class="cv-cols vs-cols" role="img" aria-label="${esc(L2("날짜별 방문자 수", "Visitors per day"))}: ${esc(out.map(([d, n]) => `${md(d)} ${n}`).join(", "))}"><div class="cv-plot">${out.map(([d, n], i) => `<div class="cv-col${d === VS.date ? " now" : ""}" data-tip="${esc(`<b>${md(d)}</b> · ${fmtN(n)}${L2("명", "")}${d === VS.date ? ` <span>${L2("(오늘, 집계 중)", "(today, so far)")}</span>` : ""}`)}"><i style="height:${n ? Math.max(3, n / mx * 100) : 0}%"></i><em>${i === 0 || i === out.length - 1 ? md(d) : ""}</em></div>`).join("")}</div></div>`;
  }
  /* search words that led here: Google Search Console (data/search.js) first, then the few engines that still pass them on */
  function inflowWords() {
    const G = window.NEEL_SEARCH, o = new Map();
    ((G && G.q) || []).forEach(([w, n]) => o.set(w, (o.get(w) || 0) + n));
    ((VS && VS.queries) || []).forEach(([w, n]) => o.set(w, (o.get(w) || 0) + n));
    return [...o].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }
  function visitsSection() { return vEnd() ? `<section class="sec tight" id="visits" hidden></section>` : ""; }
  function paintVisits() {
    if (!VS || VS.total == null || !LANG) return;
    const f = $("#foot-visits");
    if (f) f.innerHTML = `${L2("오늘", "Today")} <b>${fmtN(VS.today)}</b> · ${L2("전체", "Total")} <b>${fmtN(VS.total)}</b> · `;
    const el = $("#visits"); if (!el) return;
    const tp = (VS.topics || []).map(([id, n]) => { const v = VT.find((x) => x[0] === id); return v ? [L2(v[1], v[2]), n] : null; }).filter(Boolean).slice(0, 10), words = inflowWords();
    const mx = Math.max(1, ...tp.map((x) => x[1])), mw = Math.max(1, ...words.map((x) => x[1]));
    const chips = (list, m, c) => `<div class="vs-chips">${list.map(([w, n]) => `<span class="chip static ${c}" style="font-size:${(12.5 + 4.5 * Math.sqrt(n / m)).toFixed(1)}px" data-tip="${esc(`<b>${esc(w)}</b> · ${fmtN(n)}${L2("명", "")}`)}">${esc(w)}<small>${fmtN(n)}</small></span>`).join("")}</div>`;
    const wait = `<p class="vs-wait">${L2("지금부터 모으고 있습니다.", "Collecting from now on.")}</p>`;
    const src = (VS.sources || []).slice(0, 5).map(([k, n]) => ({ label: L2(...(VSRC[k] || VSRC.other)), n }));
    const since = String(VS.since || VS.date).replace(/-/g, ".");
    el.innerHTML = `<div class="container">${secHead(L2("방문 현황", "Visitors"), L2("함께 보고 있습니다.", "Who's reading along."))}
      <div class="vs-grid reveal in">
        <div class="lg card flat vs-main"><div class="vs-nums"><div><span>${L2("오늘 방문", "Today")}</span><b>${fmtN(VS.today)}</b></div><div><span>${L2("전체 방문", "Total visits")}</span><b>${fmtN(VS.total)}</b></div></div>
          ${visitColumns(VS.days || [], VS.since || VS.date)}<p class="vs-note">${L2(`${since} 집계 시작 · 하루에 한 사람은 한 번만 셉니다`, `Counting since ${since} · each person counts once a day`)}</p></div>
        <div class="lg card flat"><p class="kicker">${L2("관심 키워드", "Topics of interest")}</p>${tp.length ? chips(tp, mx, "blue") : wait}<p class="vs-note">${L2("많이 열어 본 논문 · 연구주제 · 검색어 기준", "From papers and topics opened, and searches on this site")}</p></div>
        <div class="lg card flat"><p class="kicker">${L2("유입 키워드", "Search words")}</p>${words.length ? chips(words, mw, "green") : wait}
          <p class="kicker" style="margin-top:20px">${L2("유입 경로", "Where from")}</p>${src.length ? hbars(src, {}) : wait}</div>
      </div><p class="count-note vs-priv">${L2("쿠키와 IP 주소를 저장하지 않는 익명 집계입니다.", "Anonymous counts — no cookies, no IP addresses stored.")}</p></div>`;
    el.hidden = false;
    $$(".reveal", el).forEach((x) => x.classList.add("in"));
  }

  /* ---------- language ---------- */
  function setLang(l) {
    const first = !LANG;
    if (l === LANG) return;
    const y = window.scrollY;
    $$(".lang-toggle").forEach((tg) => { tg.classList.toggle("en", l === "en"); $$("button", tg).forEach((b) => b.classList.toggle("on", b.dataset.setLang === l)); });
    LANG = l; try { localStorage.setItem("neel-lang", l); } catch (e) {}
    document.documentElement.lang = l;
    applyLang(); INDEX = null;
    // keep a shared ?lang= link in sync so a reload doesn't flip the language back
    const u = new URL(location.href); if (u.searchParams.has("lang")) { u.searchParams.set("lang", l); history.replaceState(null, "", u); }
    if (first) { leaveGate(); return; }
    setTimeout(() => { buildNav(); buildFooter(); buildTabbar(); render({ keepScroll: y }); buildChat(); }, 160);
  }
  /* first visit: the gate shows the home stage; on home the same canvas moves into the hero and keeps flying */
  function openGate() {
    const g = $("#lang-modal"), picks = $$(".lang-choice", g);
    document.documentElement.classList.add("gate");
    picks.forEach((b, i) => {
      const lean = (on) => window.NEEL_HERO3D && window.NEEL_HERO3D.nudge(on ? (i ? -0.22 : 0.22) : 0);
      b.onclick = () => setLang(b.dataset.lang);
      b.onpointerenter = b.onfocus = () => lean(true); b.onpointerleave = b.onblur = () => lean(false);
    });
    g.onkeydown = (e) => { if (/^Arrow|^Tab$/.test(e.key)) { e.preventDefault(); picks[document.activeElement === picks[0] ? 1 : 0].focus(); } };
    if (window.NEEL_GATE_PICK) { setLang(window.NEEL_GATE_PICK); return; }
    mount3D($("#gate-scene"), { gate: true });
    picks[/^ko/i.test(navigator.language || "") ? 0 : 1].focus({ preventScroll: true });
  }
  function leaveGate() {
    const g = $("#lang-modal");
    if (window.NEEL_HERO3D_PENDING) window.NEEL_HERO3D_PENDING = null;
    buildNav(); buildFooter(); buildTabbar(); render(); buildChat();
    g.classList.add("leaving"); if ($("#hero3d-sec")) g.classList.add("into-hero");
    g.inert = true; document.documentElement.classList.remove("gate");
    setTimeout(() => { g.style.display = "none"; }, 1000);
    schedulePop(4200); // after the camera has landed on the hero
  }

  /* ================================================================
     ASSISTANT  (offline search  +  Claude AI mode)
     ================================================================ */
  function buildIndex() {
    const idx = [];
    PUBS.forEach((p) => idx.push({ k: "publication", label: `#${p.num} · ${p.journal} ${p.year}`, title: p.title || txt(p.journal_html), hay: `${p.title} ${txt(p.authors)} ${p.journal} ${p.year} ${p.num} ${p.cover ? "__cover__" : ""}`, href: `#/publication#pub-${p.num}`, pdf: p.pdf, doi: p.doi,
      ctx: `[Paper #${p.num}] "${p.title}" — ${txt(p.authors)}. ${p.journal}, ${p.year}.${jcrLine(p) ? " " + jcrLine(p) + "." : ""}${p.impact ? " At publication: " + p.impact + "." : ""}${p.cover ? " (Cover article" + (p.cover_info ? ": " + p.cover_info.label + ", " + p.cover_info.issue + ", " + p.cover_info.doi : "") + ")" : ""}${p.doi ? " DOI: " + p.doi : ""}${p.pdf ? " PDF: " + p.pdf : ""}` }));
    MEMBERS.forEach((g) => g.members.forEach((m) => idx.push({ k: "member", label: g.title, title: `${m.name_en} ${m.name_ko || ""}`, hay: `${m.name} ${m.name_ko} ${m.roles.map(txt).join(" ")} ${g.title}`, href: `#/members#mem-${slugify(m.name_en)}`,
      ctx: `[Member · ${g.title}] ${m.name}${m.name_ko ? " (" + m.name_ko + ")" : ""}: ${m.roles.map(txt).join("; ")}${m.stats && m.stats.main != null ? ` (main-author papers: ${m.stats.main}, co-author: ${m.stats.co || 0})` : ""}` })));
    AWARDS.forEach((a) => idx.push({ k: "award", label: `${a.year} · #${a.num}`, title: a.headline, hay: `${a.headline} ${a.year} ${a.details.map(txt).join(" ")}`, href: `#/award#award-${a.num}`, ctx: `[Award #${a.num}, ${a.year}] ${a.headline}${a.details.length ? " — " + a.details.map(txt).join(" ") : ""}` }));
    (PATS.registered || []).concat(PATS.applications || []).forEach((p) => idx.push({ k: "patent", label: `${p.status} · #${p.num}`, title: p.title, hay: `${p.title} ${txt(p.inventors)} ${p.numbers.map((n) => n.text).join(" ")}`, href: `#/patent#pat-${p.status}-${p.num}`, ctx: `[Patent ${p.status} #${p.num}] "${p.title}" — ${txt(p.inventors)}. ${p.numbers.map((n) => n.text).join("; ")}` }));
    PRES.forEach((y) => y.items.forEach((i) => idx.push({ k: "presentation", label: `${y.year} · #${i.num} ${i.type}`, title: i.text.slice(0, 140), hay: `${i.text} ${i.type} ${y.year}`, href: `#/presentation#pres-${i.num}`, ctx: `[Presentation #${i.num}, ${y.year}${i.type ? ", " + i.type : ""}] ${i.text}` })));
    PROJ.forEach((p) => idx.push({ k: "project", label: p.year || "project", title: LANG === "en" ? p.title_en || tr(p.title_ko) : p.title_ko, hay: `${p.title_ko} ${p.title_en} ${p.meta.map(txt).join(" ")}`, href: `#/project`, ctx: `[Project${p.year ? " " + p.year : ""}] ${p.title_ko}${p.title_en ? " (" + p.title_en + ")" : ""} — ${p.meta.map(txt).join("; ")}${p.goal ? " " + p.goal : ""}${p.status ? " " + p.status : ""}` }));
    (RES.ko_topics || []).forEach((tp, i) => idx.push({ k: "research", label: `topic ${i + 1}`, title: LANG === "en" ? tp.title_en || tp.title_ko : tp.title_ko, hay: `${tp.title_ko} ${tp.title_en} ${tp.desc.map(txt).join(" ")} ${tp.bullets.map(txt).join(" ")} ${tp.papers.map((p) => p.journal).join(" ")}`, href: `#/research#topic-${i + 1}`, ctx: `[Research topic ${i + 1}] ${tp.title_ko} / ${tp.title_en}: ${tp.desc.map(txt).join(" ")} Key directions: ${tp.bullets.map(txt).join("; ")}. Representative journals: ${tp.papers.map((p) => p.journal + (p.cover ? " (cover)" : "")).join(", ")}` }));
    (RES.en_topics || []).forEach((tp, i) => idx.push({ k: "research", label: `area ${i + 1}`, title: tp.title, hay: `${tp.title} ${tp.desc.map(txt).join(" ")} ${tp.bullets.map(txt).join(" ")}`, href: `#/research#en-topic-${i + 1}`, ctx: `[Research area] ${tp.title}: ${tp.desc.map(txt).join(" ")} ${tp.bullets.map(txt).join("; ")}` }));
    RNEWS.forEach((a, i) => idx.push({ k: "research news", label: "news", title: a.title, hay: `${a.title} ${a.subtitle} ${a.body.map(txt).join(" ")}`, href: `#/news/research-news#rn-${i}`, ctx: `[Research news] ${a.title}${a.subtitle ? " — " + a.subtitle : ""}: ${a.body.map(txt).join(" ").slice(0, 600)}` }));
    YEARS.filter((y) => y.from <= TODAY).forEach((y) => idx.push({ k: "news", label: y.date, title: `${y.title_ko} — ${L2(y.sub_ko, y.sub_en)}`, hay: `${y.year} recap highlights 연구성과 결산 올해 정리 리캡 하이라이트 ${y.sub_ko} ${y.sections.map((q) => q.ko + " " + q.en + " " + q.items.map((x) => (x.ko || "") + " " + (x.en || "")).join(" ")).join(" ")}`, href: "#/" + y.slug, ctx: yearCtx(y) }));
    (NEWS.press || []).forEach((p) => idx.push({ k: "press", label: p.date, title: p.title, hay: `${p.title} ${p.date}`, href: p.url, ext: true, ctx: `[Press ${p.date}] ${p.title} (${p.url})` }));
    (D.courses || []).forEach((g) => g.levels.forEach((l) => l.courses.forEach((c) => idx.push({ k: "course", label: g.institution, title: c, hay: `${c} ${g.institution} ${l.name}`, href: "#/course", ctx: `[Course] ${c} — ${l.name}, ${g.institution}` }))));
    idx.forEach((x) => x.hay = x.hay.toLowerCase());
    return idx;
  }
  let INDEX = null;
  const SEARCH_STOP = new Set(["알려줘", "알려", "해줘", "뭐야", "무엇", "어떻게", "그리고", "하나", "몇", "편", "있어", "대해", "대해서", "설명", "소개", "what", "how", "many", "the", "and", "tell", "about", "me", "is", "are", "of", "a", "an", "in", "on", "for", "please", "show"]);
  function search(q, limit) {
    if (!INDEX) INDEX = buildIndex();
    const terms = q.toLowerCase().replace(/[?？!.,]/g, " ")
      .replace(/표지\s*논문|커버\s*논문|\bcover\s+(?:articles?|papers?)\b|\bcovers?\b/g, " __cover__ ").replace(/특허/g, " 특허 patent ")
      .split(/\s+/)
      .map((x) => (/[가-힣]{2,}/.test(x) ? x.replace(/(이야|에서|으로|에게|은|는|이|가|을|를|의|도|야|요|와|과|로|에)$/, "") : x))
      .filter((x) => x.length > 1 && !SEARCH_STOP.has(x)); if (!terms.length) return [];
    const scored = [];
    INDEX.forEach((x) => { let s = 0, hits = 0; for (const tm of terms) { if (x.hay.includes(tm)) { hits++; s += (x.title.toLowerCase().includes(tm) ? 3 : 1); } } if (hits && (hits === terms.length || hits >= 2)) scored.push([s + hits * 2, x]); });
    scored.sort((a, b) => b[0] - a[0]);
    return scored.slice(0, limit || 10).map((x) => x[1]);
  }
  const SUG = { ko: ["암모니아 촉매", "수전해", "Cover", "최근 논문", "심준호", "2024 수상", "high entropy"], en: ["ammonia catalyst", "electrolysis", "cover", "recent papers", "Uk Sim", "awards 2024", "high entropy"] };
  const AI_SUG = { ko: ["연구실을 한 줄로 소개해줘", "암모니아 합성 관련 대표 논문 3개 알려줘", "표지 논문은 몇 편이야?", "대학원 지원은 어떻게 해?"], en: ["Summarize the lab in one line", "Top 3 papers on ammonia synthesis?", "How many cover articles?", "How do I apply as a graduate student?"] };
  let chatMode = "ai";
  let aiHistory = [];

  /* ---- resolve a data-ai reference ("pub:158") into an item ---- */
  function resolveItem(ref) {
    if (!ref) return null;
    const i = ref.indexOf(":"); const kind = ref.slice(0, i), id = ref.slice(i + 1);
    const link = (h, txtL) => `[${txtL}](${h})`;
    const pubLine = (p) => `- **${p.title || txt(p.journal_html)}** — ${p.journal}, ${p.year}${p.cover ? " ★cover" : ""}${p.doi ? " · " + link(p.doi, "DOI") : ""}${p.pdf ? " · " + link(p.pdf, "PDF") : ""}`;
    const byPerson = (name) => PUBS.filter((p) => txt(p.authors).toLowerCase().includes(name.toLowerCase())).slice(0, 5);
    switch (kind) {
      case "pub": { const p = PUBS.find((x) => String(x.num) === id); if (!p) return null;
        return { kind, label: `#${p.num} ${p.title}`, href: `#/publication#pub-${p.num}`, q: L2(`논문 #${p.num} "${p.title}"에 대해 설명해줘`, `Tell me about paper #${p.num} "${p.title}"`), ctx: `[Paper #${p.num}] "${p.title}" — ${txt(p.authors)}. ${p.journal}, ${p.year}. ${jcrLine(p) ? jcrLine(p) + ". " : ""}${p.impact ? "At publication: " + p.impact : ""}${citeN(p) ? ` Cited ${citeN(p)} times (${fromGS(p) ? "Google Scholar" : "OpenAlex"}).` : ""}${p.doi ? " DOI: " + p.doi : ""}${p.pdf ? " PDF: " + p.pdf : ""}${p.news && p.news.length ? " Press: " + p.news.map((n) => n.title).join(" / ") : ""}`,
          md: `### ${p.title}\n**${p.journal}** · ${p.year}${p.cover ? " · ★ " + (p.cover_info ? p.cover_info.label + " (" + p.cover_info.issue + ")" : "Cover article") : ""}${p.accepted ? " · Accepted" : ""}\n\n${txt(p.authors)}\n\n${jcrLine(p) ? `- ${jcrLine(p)}\n` : ""}${p.impact ? `- ${L2("게재 당시", "At publication")}: ${p.impact}\n` : ""}${p.publisher ? `- ${p.publisher}\n` : ""}${p.doi ? `- ${link(p.doi, "DOI · " + p.doi.replace("https://doi.org/", ""))}\n` : ""}${p.cover_info && p.cover_info.doi ? `- ${link(p.cover_info.doi, p.cover_info.label + " DOI · " + p.cover_info.doi.replace("https://doi.org/", ""))}\n` : ""}${p.pdf ? `- ${link(p.pdf, L2("📥 PDF 받기", "📥 Get PDF"))}\n` : ""}${p.ack && p.ack.length ? `- Acknowledgment: ${p.ack.map(txt).join(" ")}\n` : ""}${p.news && p.news.length ? `\n${L2("언론 보도", "Press")}:\n${p.news.map((n) => `- ${link(n.url, n.title)}`).join("\n")}\n` : ""}` }; }
      case "cite": { const p = PUBS.find((x) => String(x.num) === id), e = citeOf(p); if (!p || !e) return null; const d = CITE_CACHE.get(id);
        const ctx = `[Citation analysis · paper #${p.num}] "${p.title}" (${p.journal}, ${p.year}). Cited ${fromGS(p) ? `${citeN(p)} times in Google Scholar, ` : ""}${e.c} times in OpenAlex${e.cr != null ? `, ${e.cr} in Crossref` : ""}${e.s2 != null ? `, ${e.s2} in Semantic Scholar` : ""}.${e.top1 ? " Top 1% most-cited for its field and year." : e.top10 ? " Top 10% most-cited for its field and year." : ""}${e.fwci != null ? ` FWCI ${e.fwci}.` : ""}` + (d ? ` Citations per year: ${d.years.map((x) => x.join(": ")).join(", ")}. Journals citing it most: ${d.sources.slice(0, 8).map((s) => `${s.n} ×${s.cnt}${sIF(s) != null ? ` (IF ${sIF(s)})` : s.c2 != null ? ` (2-yr citedness ${s.c2})` : ""}`).join("; ")}. Research topics of the citing papers: ${d.topics.slice(0, 8).map((x) => `${x.t} ×${x.cnt}`).join("; ")}. Fields: ${d.fields.slice(0, 5).map((x) => `${x[0]} ×${x[1]}`).join(", ")}. Countries: ${d.countries.slice(0, 8).map((x) => `${x[0]} ×${x[1]}`).join(", ")}. This paper's key terms found in citing papers: ${d.mykw.map((x) => `${x[0]} ${x[1]}/${d.listed}`).join(", ")}. New directions taken by citing papers: ${d.newkw.map((x) => x[0]).join(", ")}. ${d.reviews} of ${d.listed} citing papers are reviews; ${d.self} are self-citations. Real citing sentences (from open full texts): ${d.ctx.slice(0, 14).map((c) => `"${c.s.replace(/[\u27e6\u27e7]/g, "")}" [${c.sec || "—"}]`).join(" | ") || "none found"}. Most-cited citing papers: ${d.works.slice(0, 6).map((w) => `${w.t} (${w.y}, cited ${w.c})`).join("; ")}.` : "");
        const md = `### ${L2("인용 분석", "Citation analysis")} · #${p.num}\n**${p.title}**\n\n- ${fromGS(p) ? L2(`Google Scholar 기준 ${fmtN(citeN(p))}회 인용 (공개 DB 에서 찾은 ${fmtN(e.c)}건 분석)`, `Cited ${fmtN(citeN(p))} times (Google Scholar; ${fmtN(e.c)} found in open databases analysed)`) : L2(`OpenAlex 기준 ${fmtN(e.c)}회 인용`, `Cited ${fmtN(e.c)} times (OpenAlex)`)}${e.top1 ? L2(" · 상위 1%", " · top 1%") : e.top10 ? L2(" · 상위 10%", " · top 10%") : ""}\n${d ? `- ${L2("많이 인용한 저널", "Top citing journals")}: ${d.sources.slice(0, 5).map((s) => `${s.n} (${s.cnt})`).join(", ")}\n- ${L2("주요 주제", "Main topics")}: ${d.topics.slice(0, 4).map((x) => x.t).join(", ")}\n- ${L2("주요 국가", "Main countries")}: ${d.countries.slice(0, 5).map((x) => flagOf(x[0]) + " " + countryName(x[0])).join(", ")}\n` : ""}\n[${L2("인용 분석 열기 →", "Open the citation analysis →")}](#/publication?cite=${p.num})`;
        return { kind, label: `#${p.num} ${L2("인용 분석", "citations")}`, href: `#/publication?cite=${p.num}`, q: L2(`논문 #${p.num} "${p.title}"은 주로 어떤 내용으로, 어떤 분야·저널에서 인용되나요? 인용 데이터를 근거로 정리해줘`, `How and where is paper #${p.num} "${p.title}" cited? Summarize from the citation data`), ctx, md }; }
      case "research": { const tp = RES.ko_topics[+id]; if (!tp) return null; const tx = topicText(tp);
        return { kind, label: LANG === "en" ? tp.title_en : tp.title_ko, href: `#/research#topic-${+id + 1}`, q: L2(`"${tp.title_ko}" 연구에 대해 설명해줘`, `Explain the research topic "${tp.title_en}"`), ctx: `[Research topic ${+id + 1}] ${tp.title_ko} / ${tp.title_en}: ${tp.desc.map(txt).join(" ")} Directions: ${tp.bullets.map(txt).join("; ")}. Papers: ${tp.papers.map((p) => p.journal + (p.cover ? " (cover)" : "") + (p.url ? " " + p.url : "")).join("; ")}`,
          md: `### ${LANG === "en" ? tp.title_en || tp.title_ko : `${tp.title_ko}\n*${tp.title_en}*`}\n\n${tx.desc.map(txt).join("\n\n")}\n\n${tx.bullets.length ? tx.bullets.map((b) => `- ${txt(b)}`).join("\n") + "\n" : ""}${tp.papers.length ? `\n${L2("대표 논문", "Representative papers")}:\n${tp.papers.slice(0, 8).map((p) => `- ${p.url ? link(p.url, p.journal) : p.journal}${p.cover ? " ★cover" : ""}`).join("\n")}\n` : ""}` }; }
      case "member": { let m = null, grp = ""; MEMBERS.forEach((g) => g.members.forEach((x) => { if (slugify(x.name_en) === id) { m = x; grp = g.title; } })); if (!m) return null;
        const person = people().bySlug.get(id); const pubs = person ? person.pubs.map((x) => x.pb).slice(0, 5) : byPerson(m.name_en);
        const pctx = person ? ` NEEL papers: ${person.pubs.length} (${person.pubs.filter((x) => x.first).length} as first/co-first author). Main themes (from titles): ${personThemes(person).slice(0, 4).map((x) => x.label + " ×" + x.n).join(", ") || "—"}. Patents: ${person.pats.length}, presentations: ${person.pres.length}, awards: ${person.awards.map((a) => a.year + " " + a.headline).join(" / ") || "—"}. Papers: ${person.pubs.slice(0, 25).map((x) => "#" + x.pb.num + " " + x.pb.title + " (" + x.pb.journal + " " + x.pb.year + (x.first ? ", first author" : "") + ")").join(" / ")}` : "";
        return { kind, label: m.name_en, href: `#/members#mem-${id}`, q: L2(`${m.name_en}(${m.name_ko || ""}) 연구원에 대해 알려줘`, `Tell me about ${m.name_en}`), ctx: `[Member · ${groupTitle(grp)}] ${dispName(m.name)}: ${m.roles.map(txt).join("; ")}.${pctx || ` Papers with this author: ${pubs.map((p) => "#" + p.num + " " + p.title).join(" / ")}`}`,
          md: `### ${dispName(m.name)}\n${groupTitle(grp)}\n\n${m.roles.map((r) => `- ${txt(r)}`).join("\n")}${m.stats && m.stats.main != null ? `\n- ${L2("주저자", "Main author")} ${m.stats.main} · ${L2("공저자", "Co-author")} ${m.stats.co || 0}` : ""}${pubs.length ? `\n\n${L2("최근 논문", "Recent papers")}:\n${pubs.map(pubLine).join("\n")}` : ""}\n\n${link(`#/members#mem-${id}`, L2("상세 보기 →", "Details →"))}` }; }
      case "award": { const a = AWARDS.find((x) => String(x.num) === id); if (!a) return null;
        return { kind, label: a.headline, href: `#/award#award-${a.num}`, q: L2(`수상 "${a.headline}"에 대해 알려줘`, `Tell me about the award "${a.headline}"`), ctx: `[Award #${a.num}, ${a.year}] ${a.headline} ${a.details.map(txt).join(" ")}`, md: `### ${a.headline}\n${a.year} · #${a.num}\n\n${a.details.map(txt).join("\n\n")}` }; }
      case "patent": { const p = (PATS.registered || []).concat(PATS.applications || []).find((x) => x.status + "-" + x.num === id); if (!p) return null;
        return { kind, label: p.title, href: `#/patent#pat-${id}`, q: L2(`특허 "${p.title}"에 대해 알려줘`, `Tell me about the patent "${p.title}"`), ctx: `[Patent ${p.status} #${p.num}] ${p.title} — ${txt(p.inventors)} ${p.numbers.map((n) => n.text).join("; ")}`, md: `### ${p.title}\n${p.status === "registered" ? L2("등록 특허", "Registered patent") : L2("출원 특허", "Patent application")} · #${p.num}\n\n${L2("발명자", "Inventors")}: ${txt(p.inventors)}\n\n${p.numbers.map((n) => `- ${n.text}`).join("\n")}` }; }
      case "pres": { let it = null, yr = ""; PRES.forEach((y) => y.items.forEach((x) => { if (String(x.num) === id) { it = x; yr = y.year; } })); if (!it) return null;
        return { kind, label: it.text.slice(0, 60), href: `#/presentation#pres-${it.num}`, q: L2(`발표 #${it.num}에 대해 알려줘`, `Tell me about presentation #${it.num}`), ctx: `[Presentation #${it.num}, ${yr}, ${it.type}] ${it.text}`, md: `### ${L2("학회 발표", "Presentation")} #${it.num} · ${yr}\n${it.type ? `*${it.type}*\n\n` : ""}${it.text}` }; }
      case "project": { const p = PROJ[+id]; if (!p) return null;
        return { kind, label: LANG === "en" ? p.title_en || tr(p.title_ko) : p.title_ko, href: "#/project", q: L2(`연구과제 "${p.title_ko}"에 대해 알려줘`, `Tell me about the project "${p.title_en || p.title_ko}"`), ctx: `[Project] ${p.title_ko} (${p.title_en}) ${p.meta.map(txt).join("; ")} ${p.goal} ${p.status} Papers: ${p.papers.map(txt).join(" / ")}`, md: `### ${LANG === "en" ? p.title_en || tr(p.title_ko) : p.title_ko}\n${p.title_en && LANG !== "en" ? `*${p.title_en}*\n\n` : "\n"}${p.meta.map((m) => `- ${txt(m)}`).join("\n")}${p.year ? `\n- ${p.year}` : ""}${p.goal ? `\n- ${p.goal}` : ""}${p.status ? `\n- ${p.status}` : ""}${p.papers.length ? `\n\n${L2("관련 논문", "Papers")}:\n${p.papers.map((x) => `- ${txt(x)}`).join("\n")}` : ""}` }; }
      case "news": { const a = NEWS.articles[+id]; if (!a) return null; return { kind, label: a.title, href: a.href || `#/news#news-${id}`, q: L2(`뉴스 "${a.title}" 요약해줘`, `Summarize the news "${a.title}"`), ctx: `[News] ${a.title}: ${a.body.map(txt).join(" ")}`, md: `### ${a.title}\n\n${a.body.map(txt).join("\n\n")}${a.source ? `\n\n${link(a.source, L2("기사 원문 →", "Source →"))}` : ""}` }; }
      case "rnews": { const a = RNEWS[+id]; if (!a) return null; return { kind, label: a.title, href: `#/news/research-news#rn-${id}`, q: L2(`연구 뉴스 "${a.title}" 요약해줘`, `Summarize the research news "${a.title}"`), ctx: `[Research news] ${a.title} ${a.subtitle}: ${a.body.map(txt).join(" ")} ${a.refs.map(txt).join(" ")}`, md: `### ${a.title}\n${a.subtitle ? `*${a.subtitle}*\n\n` : ""}${a.body.map(txt).join("\n\n")}${a.refs.length ? `\n\n${a.refs.map((r) => `- ${txt(r)}`).join("\n")}` : ""}${a.source ? `\n\n${link(a.source, L2("기사 원문 →", "Source →"))}` : ""}` }; }
      case "course": { const g = (D.courses || [])[+id]; if (!g) return null; return { kind, label: g.institution, href: "#/course", q: L2(`${g.institution.replace(/^At\s+/, "")} 강의 목록 알려줘`, `List the courses ${g.institution.toLowerCase()}`), ctx: `[Courses] ${g.institution}: ${g.levels.map((l) => l.name + ": " + l.courses.join(", ")).join(" | ")}`, md: `### ${g.institution}\n\n${g.levels.map((l) => `**${l.name}**\n${l.courses.map((c) => `- ${c}`).join("\n")}`).join("\n\n")}` }; }
      case "professor": return { kind, label: profName(), href: "#/professor", q: L2("심욱 교수님에 대해 소개해줘", "Introduce Prof. Uk Sim"), ctx: labFacts(), md: `### ${profName()}\n${profTitle()} · ${txt(profAffil())}\n\n${profBio().map(txt).join("\n\n")}\n\n- ✉ ${PROF.email || (O.contact || {}).email}\n- ${link("#/professor", L2("프로필 전체 보기 →", "Full profile →"))}` };
      case "stat": { const map = { pubs: [t("stat_pubs"), stats.pubs, "#/publication", L2("최근 논문", "Recent papers"), PUBS.slice(0, 5).map(pubLine).join("\n")], pats: [t("stat_pat"), stats.pats, "#/patent", L2("등록 · 출원", "Registered · applications"), `- ${L2("등록", "Registered")} ${stats.patsReg}\n- ${L2("출원", "Applications")} ${stats.patsApp}`], pres: [t("stat_pres"), stats.pres, "#/presentation", L2("연도별", "By year"), PRES.slice(0, 6).map((y) => `- ${y.year}: ${y.items.length}`).join("\n")], awards: [t("stat_award"), stats.awards, "#/award", L2("최근 수상", "Recent awards"), AWARDS.slice(0, 5).map((a) => `- ${a.year} · ${a.headline}`).join("\n")] }; const m = map[id]; if (!m) return null;
        return { kind, label: m[0], href: m[2], q: L2(`${m[0]} 현황을 알려줘`, `Give me an overview of ${m[0].toLowerCase()}`), ctx: labFacts(), md: `### ${m[0]}: ${m[1]}\n\n${m[3]}:\n${m[4]}\n\n${link(m[2], L2("전체 보기 →", "View all →"))}` }; }
    }
    return null;
  }

  /* ---- offline answer composer (works without any API key) ---- */
  function composeOffline(q, focus) {
    const ql = q.toLowerCase();
    const C = O.contact || {};
    const link = (h, l) => `[${l}](${h})`;
    const pubLine = (p) => `- **${p.title || txt(p.journal_html)}** — ${p.journal}, ${p.year}${p.cover ? " ★cover" : ""}${p.doi ? " · " + link(p.doi, "DOI") : ""}${p.pdf ? " · " + link(p.pdf, "PDF") : ""}`;
    if (focus && focus.md) return focus.md;
    const has = (re) => re.test(ql);
    if (has(/지원|입학|apply|admission|recruit|모집|연락|contact|이메일|e-?mail|주소|address|찾아/)) {
      return `${L2("**지원 · 문의 안내**", "**How to apply / contact**")}\n\n${(HOME.notice || []).map(txt).join("\n\n")}\n\n- ✉ ${C.email}\n- ${L2("소속", "Affiliation")}: ${L2(C.affiliation_ko, C.affiliation_en)}\n- ${L2("주소", "Address")}: ${L2(C.address_ko, C.address_en)}\n- ${link("#/contact", L2("문의 페이지 →", "Contact page →"))}`;
    }
    if (has(/몇 ?편|몇 ?개|몇 ?건|몇 ?명|how many|number of|count|통계|현황/)) {
      return `${L2("**NEEL Lab 현황**", "**NEEL Lab at a glance**")}\n\n- ${t("stat_pubs")}: **${stats.pubs}** (${L2("표지 논문", "cover articles")} ${stats.covers})\n- ${t("stat_pat")}: **${stats.pats}** (${L2("등록", "registered")} ${stats.patsReg} · ${L2("출원", "applications")} ${stats.patsApp})\n- ${t("stat_pres")}: **${stats.pres}**\n- ${t("stat_award")}: **${stats.awards}**\n- ${t("members")}: **${stats.members}** · ${t("alumni")} ${stats.alumni}\n- ${L2("연구 주제", "Research topics")}: ${RES.ko_topics.length} · ${L2("연구 과제", "Projects")}: ${PROJ.length}`;
    }
    if (has(/최근|latest|recent|new(est)?\b/) && has(/논문|paper|publication/)) {
      return `${L2("**최근 논문**", "**Latest papers**")}\n\n${PUBS.slice(0, 6).map(pubLine).join("\n")}\n\n${link("#/publication", L2("전체 논문 →", "All papers →"))}`;
    }
    if (has(/표지|cover/)) {
      const cv = PUBS.filter((p) => p.cover).slice(0, 8);
      return `${L2(`**표지 논문** — 표지 이미지 ${stats.covers}개, 표지 표시 논문 ${PUBS.filter((p) => p.cover).length}편`, `**Cover articles** — ${stats.covers} cover images, ${PUBS.filter((p) => p.cover).length} papers marked as cover`)}\n\n${cv.map(pubLine).join("\n")}\n\n${link("#/publication/cover", L2("표지 갤러리 →", "Cover gallery →"))}`;
    }
    if (has(/교수|professor|심욱|uk sim|pi\b|지도/)) return resolveItem("professor:0").md;
    if (has(/연구 ?분야|연구 ?주제|research (area|topic|field)|무슨 연구|what.*(research|study)|어떤 연구/)) {
      return `${L2("**연구 주제**", "**Research topics**")}\n\n${RES.ko_topics.map((tp, i) => `${i + 1}. ${link("#/research#topic-" + (i + 1), LANG === "en" ? tp.title_en : tp.title_ko)}${tp.papers.some((p) => p.cover) ? " ★" : ""}`).join("\n")}\n\n${(RES.intro || []).map(txt).join(" ")}`;
    }
    if (has(/구성원|members?|who (is|are)|누구|사람|학생|student/)) {
      return `${L2("**현재 구성원**", "**Current members**")}\n\n${currentGroups.map((g) => `**${g.title}**\n${g.members.map((m) => `- ${link("#/members#mem-" + slugify(m.name_en), m.name_en + (m.name_ko ? " (" + m.name_ko + ")" : ""))} — ${txt(m.roles[0] || "")}`).join("\n")}`).join("\n\n")}\n\n${L2("동문", "Alumni")}: ${stats.alumni}${L2("명", "")} · ${link("#/members", L2("구성원 페이지 →", "Members page →"))}`;
    }
    const hits = search(q, 12);
    if (!hits.length) return t("assistant_none");
    const groups = {};
    hits.forEach((h) => { (groups[h.k] = groups[h.k] || []).push(h); });
    const out = [L2(`**"${q}"** 관련 항목 ${hits.length}건을 찾았어요.`, `Found ${hits.length} items related to **"${q}"**.`)];
    Object.keys(groups).forEach((k) => { out.push(`\n**${k}**\n` + groups[k].slice(0, 5).map((h) => `- ${link(h.href, h.title)}${h.doi ? " · " + link(h.doi, "DOI") : ""}${h.pdf ? " · " + link(h.pdf, "PDF") : ""}`).join("\n")); });
    const top = hits[0];
    if (top && top.k === "publication") { const p = PUBS.find((x) => `#/publication#pub-${x.num}` === top.href); if (p) out.push("\n" + resolveItem("pub:" + p.num).md); }
    else if (top && top.k === "research") { const m = top.href.match(/topic-(\d+)/); if (m) out.push("\n" + resolveItem("research:" + (+m[1] - 1)).md); }
    return out.join("\n");
  }

  /* ---- "Ask AI" on page items: hover pill (mouse) + AI tap mode (touch and mouse) ---- */
  let pillRef = null, pillTimer = null, pillMute = null, lensOn = false;
  // The pill straddles the hovered item's top edge, so the way up to it never leaves the item
  // (it used to float above the item, over the item before it: moving toward it handed it to
  // that item, and for items whose top was scrolled away it landed on the nav bar). When the
  // item's top is hidden, the pill sits just inside the item's visible part, below the nav.
  function positionPill(el) {
    const pill = $("#ai-pill"); const r = el.getBoundingClientRect();
    const nav = $(".nav"); const navB = nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0;
    const w = pill.offsetWidth || 200, h = pill.offsetHeight || 36, vw = window.innerWidth, vh = window.innerHeight;
    let cy = r.top >= navB + h / 2 + 6 ? r.top : Math.max(r.top, navB) + h / 2 + 8;
    cy = Math.max(navB + h / 2 + 6, Math.min(cy, vh - h / 2 - 6));
    const half = w / 2 + 10; let cx = r.left + r.width / 2;
    if (r.width > w + 20) cx = Math.max(Math.max(r.left, 0) + half, Math.min(Math.min(r.right, vw) - half, cx));
    cx = Math.max(w / 2 + 8, Math.min(vw - w / 2 - 8, cx));
    pill.style.left = cx + "px"; pill.style.top = cy + "px";
  }
  let lensObs = null;
  function syncLensBadges() {
    if (!lensOn) { $$(".lens-badge").forEach((b) => b.remove()); return; }
    $$("#app [data-ai]").forEach((el) => { if (!el.querySelector(":scope > .lens-badge")) el.insertAdjacentHTML("beforeend", '<span class="lens-badge" aria-hidden="true">✨</span>'); });
  }
  function setLens(on) {
    lensOn = !!on;
    if (!lensObs) lensObs = new MutationObserver(() => requestAnimationFrame(syncLensBadges));
    if (lensOn) lensObs.observe($("#app"), { childList: true, subtree: true }); else lensObs.disconnect();
    syncLensBadges();
    document.body.classList.toggle("ai-lens", lensOn);
    $("#lens-bar").classList.toggle("show", lensOn);
    $("#lens-bar").innerHTML = `<span class="ai-spark">✨</span><span>${L2("궁금한 항목을 탭하면 AI가 설명해 드려요", "Tap any item and AI will explain it")}</span><button id="lens-off">${L2("끄기", "Done")}</button>`;
    $("#lens-off").onclick = () => setLens(false);
    const lt = $("#lens-toggle"); if (lt) lt.classList.toggle("on", lensOn);
    if (lensOn) closeChat();
  }
  function bindPill() {
    const pill = $("#ai-pill"); if (!pill) return;
    // AI tap mode: every [data-ai] item shows a ✨ badge and a tap asks the assistant about it
    document.addEventListener("click", (e) => {
      if (!lensOn || e.target.closest("#chat-panel, #tabbar, #lens-bar, .nav")) return;
      const el = e.target.closest("[data-ai]"); if (!el) return;
      e.preventDefault(); e.stopPropagation();
      el.classList.add("ai-hot"); setTimeout(() => el.classList.remove("ai-hot"), 600);
      askAbout(el.getAttribute("data-ai"));
    }, true);
    if (!window.matchMedia("(hover: hover)").matches) return;
    const hidePill = () => { clearTimeout(pillTimer); pill.classList.remove("show"); if (pillRef) pillRef.classList.remove("ai-hot"); pillRef = null; };
    // leaving the item or the pill only hides it after a pause, and not while the pointer is back on either
    const hideSoon = (ms) => { clearTimeout(pillTimer); pillTimer = setTimeout(() => { if (pill.matches(":hover") || (pillRef && pillRef.isConnected && pillRef.matches(":hover"))) return; hidePill(); }, ms); };
    document.addEventListener("mouseover", (e) => {
      if (lensOn || pill.contains(e.target)) return;
      const off = e.target.closest(".nav, #chat-panel, #tabbar, #profile-panel, #lightbox");
      const el = off ? null : e.target.closest("[data-ai]"); if (pillMute && el !== pillMute) pillMute = null;
      if (off) { if (pillRef) hidePill(); return; }
      if (!el || el === pillMute) return; // just asked about this item: no pill again until the pointer leaves it
      clearTimeout(pillTimer);
      if (el === pillRef && pill.classList.contains("show")) return; // moving inside the same item: keep the pill where it is
      if (pillRef && pillRef !== el) pillRef.classList.remove("ai-hot");
      pillRef = el; el.classList.add("ai-hot");
      $("#ai-pill-text").textContent = (LANG === "en" ? "Ask AI — " : "AI에게 물어보기 — ") + (el.getAttribute("data-ai-label") || "");
      positionPill(el); pill.classList.add("show");
    });
    document.addEventListener("mouseout", (e) => {
      const el = e.target.closest("[data-ai]"); if (!el || el !== pillRef) return;
      if (e.relatedTarget && (el.contains(e.relatedTarget) || pill.contains(e.relatedTarget))) return;
      hideSoon(600);
    });
    pill.addEventListener("mouseenter", () => clearTimeout(pillTimer));
    pill.addEventListener("mouseleave", (e) => { if (pillRef && e.relatedTarget && pillRef.contains(e.relatedTarget)) return; hideSoon(600); });
    pill.addEventListener("click", () => { if (!pillRef) return; const ref = pillRef.getAttribute("data-ai"); pillMute = pillRef; hidePill(); askAbout(ref); });
    window.addEventListener("scroll", () => { if (!pillRef || !pill.classList.contains("show")) return; if (!pillRef.isConnected) return hidePill(); positionPill(pillRef); }, { passive: true });
    window.addEventListener("hashchange", hidePill);
    window.addEventListener("blur", hidePill);
  }
  function askAbout(ref) {
    const item = resolveItem(ref); if (!item) return;
    interest(item.q);
    openChat("ai");
    askAI(item.q, item);
  }

  /* ---- AI config: the shared proxy (deploy/ai-worker) comes from overrides; a personal key lives only in this browser ---- */
  function aiCfg() {
    let local = {}; try { local = JSON.parse(localStorage.getItem("neel-ai") || "{}"); } catch (e) { local = {}; }
    const base = O.ai || {};
    return { key: local.key || "", endpoint: local.endpoint || base.endpoint || "", model: local.model || base.model || "claude-opus-5-5" };
  }
  function aiReady() { const c = aiCfg(); return !!(c.key || c.endpoint); }
  function saveAiCfg(c) { localStorage.setItem("neel-ai", JSON.stringify(c)); }
  // ⚙︎ (personal key / proxy URL) is for lab admins: shown when no shared proxy is set, or after the ✎ editor password
  function isAdmin() { try { return localStorage.getItem("neel-admin") === "1"; } catch (e) { return false; } }

  function buildChat() {
    $("#chat-sub").textContent = chatMode === "ai" ? (aiReady() ? t("ai_note") : L2("내장 답변 모드 · 홈페이지 데이터에서 바로 찾아 답합니다", "Built-in answers from this site's data")) : L2("논문 · 구성원 · 수상 · 특허 · 연구주제 검색", "Search papers · members · awards · patents · topics");
    $("#chat-input").placeholder = chatMode === "ai" ? L2("무엇이든 물어보세요… (예: 표지 논문이 몇 편이야?)", "Ask anything… (e.g. how many cover articles?)") : L2("검색어를 입력하세요…", "Type to search…");
    const sugs = chatMode === "ai" ? (LANG === "en" ? AI_SUG.en : AI_SUG.ko) : (LANG === "en" ? SUG.en : SUG.ko);
    $("#chat-sug").innerHTML = sugs.map((s) => `<button>${esc(s)}</button>`).join("") + (chatMode === "ai" ? `<button class="ghost" id="ai-clear">${t("ai_clear")}</button>` : "");
    $$("#chat-sug button").forEach((b) => b.onclick = () => (b.id === "ai-clear" ? clearChat() : ask(b.textContent)));
    const modes = $("#chat-modes");
    const showSetup = !(O.ai || {}).endpoint || isAdmin();
    modes.innerHTML = `<button class="${chatMode === "search" ? "on" : ""}" data-m="search">🔍 ${t("search_mode")}</button><button class="${chatMode === "ai" ? "on" : ""}" data-m="ai">✨ ${t("ai_mode")}</button>${showSetup ? `<button data-m="setup" title="${t("ai_setup")}">⚙︎</button>` : ""}`;
    $$("#chat-modes button").forEach((b) => b.onclick = () => { if (b.dataset.m === "setup") return openAiSetup(); chatMode = b.dataset.m; buildChat(); });
    const lt = $("#lens-toggle");
    lt.innerHTML = `<span>👆</span>${L2("화면에서 탭해 묻기", "Tap to ask")}`; lt.classList.toggle("on", lensOn);
    lt.onclick = () => setLens(!lensOn);
    const sc = $("#chat-scroll");
    // greeting follows the language until the visitor has actually asked something
    if (!sc.dataset.ready || (sc.dataset.lang !== (LANG || "ko") && !$(".msg.user", sc))) { sc.innerHTML = `<div class="msg bot">${t("assistant_hello")}</div>`; sc.dataset.ready = "1"; }
    sc.dataset.lang = LANG || "ko";
  }
  function clearChat() { aiHistory = []; $("#chat-scroll").innerHTML = `<div class="msg bot">${t("assistant_hello")}</div>`; }
  function hitHTML(h) {
    const dl = (h.pdf ? `<a class="dl" href="${esc(h.pdf)}" target="_blank" rel="noopener">📥 ${t("ai_pdf")}</a>` : "") + (h.doi ? `<a class="dl" href="${esc(h.doi)}" target="_blank" rel="noopener">🔗 ${t("ai_doi")}</a>` : "");
    return `<div class="hit" data-href="${esc(h.href)}" data-ext="${h.ext ? 1 : 0}"><span class="k">${esc(h.k)} · ${esc(h.label)}</span>${esc(h.title)}${dl ? `<div class="dls">${dl}</div>` : ""}</div>`;
  }
  function bindHits(root) {
    $$(".hit", root).forEach((el) => el.onclick = (e) => { if (e.target.closest("a.dl")) return; const href = el.dataset.href; if (el.dataset.ext === "1") window.open(href, "_blank"); else { closeChat(); location.hash = href; if (location.hash === href) render(); } });
  }
  function ask(q) {
    q = q.trim(); if (!q) return;
    interest(q);
    $("#chat-input").value = "";
    if (chatMode === "ai") return askAI(q);
    const sc = $("#chat-scroll");
    sc.insertAdjacentHTML("beforeend", `<div class="msg user">${esc(q)}</div>`);
    const hits = search(q);
    const html = hits.length ? `${t("assistant_found")}${hits.map(hitHTML).join("")}` : t("assistant_none");
    sc.insertAdjacentHTML("beforeend", `<div class="msg bot">${html}</div>`);
    bindHits(sc); sc.scrollTop = sc.scrollHeight;
  }

  /* ---- markdown-lite renderer for AI answers ---- */
  function md(s) {
    let h = esc(s);
    h = h.replace(/```([\s\S]*?)```/g, (_, c) => `<pre>${c}</pre>`);
    h = h.replace(/`([^`]+)`/g, "<code>$1</code>");
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.replace(/(^|[\s(])((https?:\/\/)[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    h = h.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/(^|\s)\*([^*\n]+)\*/g, "$1<i>$2</i>");
    const lines = h.split("\n"); let out = "", inList = null;
    const closeList = () => { if (inList) { out += `</${inList}>`; inList = null; } };
    lines.forEach((ln) => {
      const m1 = ln.match(/^\s*[-•*]\s+(.*)$/), m2 = ln.match(/^\s*\d+[.)]\s+(.*)$/), m3 = ln.match(/^\s*#{1,3}\s+(.*)$/);
      if (m1) { if (inList !== "ul") { closeList(); out += "<ul>"; inList = "ul"; } out += `<li>${m1[1]}</li>`; }
      else if (m2) { if (inList !== "ol") { closeList(); out += "<ol>"; inList = "ol"; } out += `<li>${m2[1]}</li>`; }
      else if (m3) { closeList(); out += `<h4>${m3[1]}</h4>`; }
      else if (!ln.trim()) { closeList(); out += "<br>"; }
      else { closeList(); out += `<p>${ln}</p>`; }
    });
    closeList();
    return out.replace(/(<br>){2,}/g, "<br>");
  }
  function labFacts() {
    const C = O.contact || {};
    return [
      `Lab: ${(O.brand || {}).full || "NEEL Laboratory"} (Nanomaterials for Energy & Environment Laboratory), ${C.affiliation_en || ""}. PI: ${profName()}, ${PROF.title || ""}. Email: ${C.email || ""}. Address: ${C.address_en || ""}. Website source: ${C.google_site || ""}.`,
      `Numbers: ${stats.pubs} peer-reviewed papers (latest #${PUBS[0] ? PUBS[0].num : ""}: "${PUBS[0] ? PUBS[0].title : ""}", ${PUBS[0] ? PUBS[0].journal + " " + PUBS[0].year : ""}), ${stats.covers} journal covers, ${stats.patsReg} registered + ${stats.patsApp} pending patents, ${stats.pres} presentations, ${stats.awards} awards/scholarships, ${stats.members} current members and ${stats.alumni} alumni, ${RES.ko_topics.length} research topics, ${PROJ.length} projects.`,
      GS ? `Google Scholar profile (${gsDate()}): ${GS.total} citations in total (${GS.since} since ${GS.since_year}), h-index ${GS.h}, i10-index ${GS.i10}. Per-paper citation counts on the site are Google Scholar's where the paper is in the Scholar profile.` : "",
      CITES && CITES.total ? `Citation analysis (OpenAlex, ${(CITES.updated || "").slice(0, 10)}): ${CITES.total} in total, h-index ${CITES.h}, i10-index ${CITES.i10}; ${CITES.citing_unique} citing papers from ${CITES.n_countries} countries. Most-cited papers: ${PUBS.filter((p) => citeN(p)).sort((a, b) => citeN(b) - citeN(a)).slice(0, 5).map((p) => `#${p.num} "${p.title}" (${p.journal} ${p.year}) ×${citeN(p)}`).join("; ")}.` : "",
      `Cover articles (journal covers, most recent first): ${PUBS.filter((p) => p.cover).slice(0, 6).map((p) => `#${p.num} "${p.title}" (${p.journal}, ${p.year}${p.doi ? ", " + p.doi : ""})`).join("; ")}.`,
      `Research topics: ${RES.ko_topics.map((tp, i) => `${i + 1}. ${tp.title_ko} (${tp.title_en})`).join("; ")}.`,
      `Current members: ${currentGroups.map((g) => g.title + ": " + g.members.map((m) => m.name_en + (m.name_ko ? "(" + m.name_ko + ")" : "")).join(", ")).join(" | ")}.`,
      `Recruiting notice: ${(HOME.notice || []).map(txt).join(" ")}`,
      `PI bio: ${(PROF.bio || []).map(txt).join(" ")}`,
    ].join("\n");
  }
  async function askAI(q, focus) {
    const sc = $("#chat-scroll");
    sc.insertAdjacentHTML("beforeend", `<div class="msg user">${esc(q)}</div>`);
    const hits = search(focus ? focus.label + " " + q : q, 14);
    if (!aiReady()) {
      const bubble = document.createElement("div"); bubble.className = "msg bot ai"; sc.appendChild(bubble);
      const ans = composeOffline(q, focus);
      const related = hits.slice(0, 4);
      bubble.innerHTML = md(ans) + (related.length ? `<div class="rel"><span class="k">${t("ai_related")}</span>${related.map(hitHTML).join("")}</div>` : "") +
        `<div class="tools"><button class="mini" data-save>📄 ${t("ai_save_answer")}</button>${focus && focus.href ? `<a class="mini" href="${esc(focus.href)}" data-go>${L2("페이지에서 보기 →", "Open on page →")}</a>` : ""}<span class="offline-note">${L2("내장 답변", "Built-in answer")}</span></div>`;
      bindHits(bubble); bindAnswerTools(bubble, q, ans, related);
      sc.scrollTop = sc.scrollHeight; return;
    }
    const recent = PUBS.slice(0, 5).map((p) => `[Paper #${p.num}] "${p.title}" — ${p.journal}, ${p.year}${p.doi ? " DOI: " + p.doi : ""}`).join("\n");
    const context = labFacts() + (focus ? "\n\nItem the user is asking about:\n" + focus.ctx : "") + "\n\nMost recent papers:\n" + recent + (hits.length ? "\n\nRelevant items for this question:\n" + hits.map((h) => h.ctx).join("\n") : "");
    const system = `You are the friendly assistant of the NEEL Lab website (Prof. Uk Sim, SKKU SAINT). Answer using ONLY the site data given in the user's <site_data> block; if something is not there, say you don't have that information and suggest where to look (a page of the site or the email ${(O.contact || {}).email || ""}). Reply in the language of the question (Korean or English). Be concise and well-formatted: short paragraphs, bullet lists for multiple items, bold for key names. When you cite a paper, give its title, journal, year and any DOI/PDF link as a markdown link. Never invent papers, numbers, names or links.`;
    const bubble = document.createElement("div"); bubble.className = "msg bot ai"; bubble.innerHTML = `<span class="typing"><i></i><i></i><i></i></span>`;
    sc.appendChild(bubble); sc.scrollTop = sc.scrollHeight;
    const userMsg = `<site_data>\n${context}\n</site_data>\n\nQuestion: ${q}`;
    const messages = aiHistory.slice(-8).concat([{ role: "user", content: userMsg }]);
    let answer = "", stop = "", note = "", sources = [];
    try {
      await streamClaude({ system, messages, onText: (tx) => { answer += tx; bubble.innerHTML = md(answer); sc.scrollTop = sc.scrollHeight; }, onStop: (s) => { stop = s; },
        onStatus: (st) => { if (!answer) { bubble.innerHTML = `<span class="status">${esc(st)}</span> <span class="typing"><i></i><i></i><i></i></span>`; sc.scrollTop = sc.scrollHeight; } },
        onSources: (items) => { sources = sources.concat(items).filter((x, i, a) => x.url && a.findIndex((y) => y.url === x.url) === i).slice(0, 8); } });
      if (stop === "refusal" && !answer) answer = t("ai_refused");
      if (!answer) answer = t("assistant_none");
      aiHistory.push({ role: "user", content: q }, { role: "assistant", content: answer });
    } catch (e) {
      // quota / network trouble: never leave the visitor with an error — fall back to the built-in answer
      console.warn("[NEEL AI]", e);
      if (!answer) answer = composeOffline(q, focus);
      note = e && e.status === 429 ? L2("질문이 많아 잠시 내장 답변으로 대신했어요. 1분 뒤 다시 시도해 주세요.", "Lots of questions right now — showing a built-in answer. Try again in a minute.") : L2("AI 연결이 원활하지 않아 내장 답변으로 대신했어요.", "AI is unavailable right now — showing a built-in answer.");
    }
    const related = hits.slice(0, 4);
    const srcHTML = sources.length ? `<div class="sources"><span class="k">${L2("웹 출처", "Web sources")}</span>${sources.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.url)}">${esc(x.title || x.url)}</a>`).join("")}</div>` : "";
    bubble.innerHTML = md(answer) + srcHTML + (related.length ? `<div class="rel"><span class="k">${t("ai_related")}</span>${related.map(hitHTML).join("")}</div>` : "") +
      `<div class="tools"><button class="mini" data-save>📄 ${t("ai_save_answer")}</button>${focus && focus.href ? `<a class="mini" href="${esc(focus.href)}" data-go>${L2("페이지에서 보기 →", "Open on page →")}</a>` : ""}${note ? `<span class="offline-note">${note}</span>` : ""}</div>`;
    bindHits(bubble); bindAnswerTools(bubble, q, answer, related);
    sc.scrollTop = sc.scrollHeight;
  }
  function bindAnswerTools(bubble, q, answer, related) {
    const sv = $("[data-save]", bubble); if (sv) sv.onclick = () => { const blob = new Blob([`# NEEL Lab AI\n\n**Q:** ${q}\n\n${answer}\n\n---\n${related.map((h) => `- ${h.title}${h.doi ? " " + h.doi : ""}${h.pdf ? " " + h.pdf : ""}`).join("\n")}\n`], { type: "text/markdown" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "neel-answer.md"; a.click(); };
    const go = $("[data-go]", bubble); if (go) go.onclick = (e) => { e.preventDefault(); const href = go.getAttribute("href"); closeChat(); location.hash = href; if (location.hash === href) render(); };
    $$(".msg.ai a[href^='#/']", bubble).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); const href = a.getAttribute("href"); closeChat(); location.hash = href; if (location.hash === href) render(); }));
  }
  /* Raw Messages-API streaming (this is a no-build static site, so no SDK bundle).
     Direct-from-browser calls need the `anthropic-dangerous-direct-browser-access` header;
     with a proxy endpoint (deploy/cloudflare-worker.js) the key never reaches the browser. */
  async function streamClaude({ system, messages, onText, onStop, onStatus, onSources, maxTokens }) {
    const c = aiCfg();
    const body = { model: c.model || "claude-opus-5-5", max_tokens: maxTokens || 4096, stream: true, system, messages, output_config: { effort: "low" }, fallbacks: "default" };
    const url = c.endpoint || "https://api.anthropic.com/v1/messages";
    const headers = { "Content-Type": "application/json" };
    if (!c.endpoint) { headers["x-api-key"] = c.key; headers["anthropic-version"] = "2023-06-01"; headers["anthropic-dangerous-direct-browser-access"] = "true"; headers["anthropic-beta"] = "server-side-fallback-2026-07-01"; }
    const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
    if (!res.ok) { let msg = res.status + " " + res.statusText; try { const j = await res.json(); msg = (j.error && j.error.message) || msg; } catch (e) {} const err = new Error(msg); err.status = res.status; throw err; }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf("\n\n")) >= 0) {
        const chunk = buf.slice(0, idx); buf = buf.slice(idx + 2);
        const dataLine = chunk.split("\n").find((l) => l.startsWith("data:")); if (!dataLine) continue;
        let ev; try { ev = JSON.parse(dataLine.slice(5).trim()); } catch (e) { continue; }
        if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") onText(ev.delta.text);
        else if (ev.type === "status" && onStatus) onStatus(ev.text);
        else if (ev.type === "sources" && onSources) onSources(ev.items || []);
        else if (ev.type === "content_block_start" && ev.content_block && ev.content_block.type === "server_tool_use" && onStatus) onStatus(L2("🔎 웹 검색 중…", "🔎 Searching the web…"));
        else if (ev.type === "content_block_start" && ev.content_block && ev.content_block.type === "web_search_tool_result" && Array.isArray(ev.content_block.content) && onSources) onSources(ev.content_block.content.filter((x) => x.url).map((x) => ({ title: x.title, url: x.url })));
        else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason && onStop) onStop(ev.delta.stop_reason);
        else if (ev.type === "error") throw new Error((ev.error && ev.error.message) || "stream error");
      }
    }
  }
  function openAiSetup() {
    const c = aiCfg();
    const sc = $("#chat-scroll");
    const old = $("#ai-setup", sc); if (old) old.remove();
    sc.insertAdjacentHTML("beforeend", `<div class="msg bot setup" id="ai-setup"><b>${t("ai_setup")}</b>
      <label>${t("ai_key")}</label><input type="password" id="ai-key" value="${esc(c.key)}" placeholder="sk-ant-…" autocomplete="off">
      <label>${t("ai_endpoint")}</label><input type="text" id="ai-ep" value="${esc(c.endpoint)}" placeholder="https://xxx.workers.dev">
      <label>${t("ai_model")}</label><select id="ai-model">${["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-4-5"].map((m) => `<option ${c.model === m ? "selected" : ""}>${m}</option>`).join("")}</select>
      <div class="tools"><button class="mini pri" id="ai-save">${t("ai_save")}</button><button class="mini" id="ai-test">${t("ai_test")}</button></div>
      <small class="muted">${L2("키는 이 브라우저(localStorage)에만 저장되며 파일이나 서버로 전송되지 않습니다. 방문자용 AI는 deploy/ai-worker 프록시가 담당합니다.", "The key is stored only in this browser (localStorage) and never written to files. Visitors use the shared deploy/ai-worker proxy.")}</small></div>`);
    sc.scrollTop = sc.scrollHeight;
    const collect = () => ({ key: $("#ai-key").value.trim(), endpoint: $("#ai-ep").value.trim(), model: $("#ai-model").value });
    $("#ai-save").onclick = () => { saveAiCfg(collect()); toast(t("saved")); if (aiReady()) { chatMode = "ai"; buildChat(); } $("#ai-setup").remove(); };
    $("#ai-test").onclick = async () => { saveAiCfg(collect()); const b = $("#ai-test"); b.textContent = "…"; try { let got = ""; await streamClaude({ system: "Reply with OK.", messages: [{ role: "user", content: "ping" }], onText: (x) => { got += x; }, maxTokens: 16 }); b.textContent = t("ai_ok"); toast(t("ai_ok") + " " + got.slice(0, 20)); } catch (e) { b.textContent = t("ai_fail"); toast(t("ai_fail") + ": " + e.message); } };
  }
  function openChat(mode) {
    if (mode && mode !== chatMode) { chatMode = mode; buildChat(); }
    $("#chat-panel").classList.add("show"); $("#chat-toggle").classList.add("open"); document.body.classList.add("chat-open");
    // phones: don't throw the keyboard over the suggestions; desktop: ready to type
    if (window.matchMedia("(hover: hover)").matches) setTimeout(() => $("#chat-input").focus(), 200);
  }
  function closeChat() { $("#chat-panel").classList.remove("show"); $("#chat-toggle").classList.remove("open"); document.body.classList.remove("chat-open"); }

  /* ---- phone tab bar (Home · Research · ✨AI · Papers · Members) ---- */
  const TAB_ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    research: '<path d="M9 3h6"/><path d="M10 3v6l-5.4 9.6A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.4-2.4L14 9V3"/><path d="M7.5 15h9"/>',
    publication: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',
    members: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5"/>',
    ai: '<path d="M12 3l1.9 4.9L19 9.8l-5.1 1.9L12 16.6l-1.9-4.9L5 9.8l5.1-1.9z"/><path d="M18.5 15l.8 2.1 2.2.9-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.9z"/>',
  };
  function buildTabbar() {
    const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${TAB_ICONS[k]}</svg>`;
    const tab = (slug, key) => `<a href="#/${slug}" class="tab" data-slug="${slug}">${ic(key)}<span>${esc(t(key))}</span></a>`;
    $("#tabbar").innerHTML = tab("", "home") + tab("research", "research") +
      `<button class="tab tab-ai" id="tab-ai" aria-label="AI"><span class="ai-orb">${ic("ai")}</span><span>AI</span></button>` +
      tab("publication", "publication") + tab("members", "members");
    $("#tab-ai").onclick = () => ($("#chat-panel").classList.contains("show") ? closeChat() : openChat("ai"));
    $$("#tabbar a.tab").forEach((a) => a.addEventListener("click", () => { closeChat(); if (a.getAttribute("href") === location.hash || (a.dataset.slug === "" && !parseHash().slug)) window.scrollTo({ top: 0, behavior: "smooth" }); }));
    setActiveTab(currentSlug || "");
  }
  function setActiveTab(slug) {
    $$("#tabbar a.tab").forEach((a) => { const s = a.dataset.slug; a.classList.toggle("active", s === "" ? !slug || slug === "home" : slug === s || slug.startsWith(s + "/")); });
  }
  function bindChat() {
    $("#chat-toggle").onclick = () => ($("#chat-panel").classList.contains("show") ? closeChat() : openChat());
    $("#chat-close").onclick = closeChat;
    $("#chat-send").onclick = () => ask($("#chat-input").value);
    $("#chat-input").addEventListener("keydown", (e) => { if (e.key === "Enter") ask($("#chat-input").value); });
    document.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openChat(); } if (e.key === "Escape" && $("#chat-panel").classList.contains("show")) closeChat(); });
    bindPill();
  }

  /* ================================================================
     EDITOR for design texts (data/overrides.js)
     ================================================================ */
  const FIELDS = [
    ["hero", "chip_ko", "Hero chip (KO)"], ["hero", "chip_en", "Hero chip (EN)"],
    ["hero", "line1_ko", "Hero line 1 (KO)"], ["hero", "line1_en", "Hero line 1 (EN)"],
    ["hero", "line2_ko", "Hero line 2 (KO)"], ["hero", "line2_en", "Hero line 2 (EN)"],
    ["hero", "tagline_ko", "Tagline (KO)", "ta"], ["hero", "tagline_en", "Tagline (EN)", "ta"],
    ["philosophy", "title1_ko", "Philosophy title 1 (KO)"], ["philosophy", "title1_en", "Philosophy title 1 (EN)"],
    ["philosophy", "title2_ko", "Philosophy title 2 (KO)"], ["philosophy", "title2_en", "Philosophy title 2 (EN)"],
    ["philosophy", "body_ko", "Philosophy body (KO)", "ta"],
    ["contact", "email", "Email"], ["contact", "google_site", "Google Site URL"],
    ["contact", "affiliation_ko", "Affiliation (KO)"], ["contact", "affiliation_en", "Affiliation (EN)"],
    ["contact", "address_ko", "Address (KO)"], ["contact", "address_en", "Address (EN)"],
    ["brand", "name", "Brand name"], ["brand", "org", "Organization"],
    ["professor", "title_ko", "교수 직함 (KO)"], ["professor", "affiliation_ko", "교수 소속 (KO)"], ["professor", "bio_ko", "교수 소개 (KO · 빈 줄로 문단 구분)", "ta"],
    ["scholar", "profile", "Google Scholar 프로필 주소 (https://scholar.google.com/citations?user=… · 논문 인용 지표 옆 링크)"],
    ["ai", "endpoint", "AI proxy URL (shared with all visitors · deploy/ai-worker)"], ["ai", "model", "Model for a personal API key in ⚙︎ (claude-opus-5-5 / claude-sonnet-5-5 / claude-haiku-4-5)"],
  ];
  function openEditor() {
    const pw = prompt(t("pw")); if (pw == null) return;
    if (pw !== (OV_DEFAULT.editor_password || "neel")) { toast(t("wrong_pw")); return; }
    try { localStorage.setItem("neel-admin", "1"); } catch (e) {}
    const sheet = $("#edit-sheet");
    sheet.innerHTML = `<h3>${t("edit_title")}</h3><p class="desc">${t("edit_desc")}</p>
      ${FIELDS.map(([g, k, label, ta]) => `<label>${esc(label)}</label>${ta ? `<textarea data-g="${g}" data-k="${k}">${esc(Array.isArray((O[g] || {})[k]) ? (O[g] || {})[k].join("\n\n") : ((O[g] || {})[k] || ""))}</textarea>` : `<input data-g="${g}" data-k="${k}" value="${esc((O[g] || {})[k] || "")}">`}`).join("")}
      <div class="actions"><button class="btn btn-ghost" id="ed-reset">${t("reset")}</button><button class="btn btn-ghost" id="ed-apply">${t("apply")}</button><button class="btn btn-ghost" id="ed-dl">${t("download")}</button><button class="btn btn-pri" id="ed-save">${t("save_file")}</button><button class="btn btn-ghost" id="ed-close">${t("close")}</button></div>`;
    $("#edit-panel").classList.add("show");
    const collect = () => { const out = JSON.parse(JSON.stringify(OV_DEFAULT)); $$("[data-g]", sheet).forEach((el) => { out[el.dataset.g] = out[el.dataset.g] || {}; out[el.dataset.g][el.dataset.k] = el.value; }); return out; };
    const fileText = (obj) => `/* NEEL Lab website · 사이트 설정 (홈페이지 ✎ 편집기로 저장됨 ${new Date().toISOString().slice(0, 16)}) */\nwindow.NEEL_OVERRIDES = ${JSON.stringify(obj, null, 2)};\n`;
    $("#ed-close").onclick = () => $("#edit-panel").classList.remove("show");
    $("#edit-bg").onclick = () => $("#edit-panel").classList.remove("show");
    $("#ed-reset").onclick = () => { localStorage.removeItem("neel-overrides-draft"); O = mergeOverrides(); rerenderAll(); $("#edit-panel").classList.remove("show"); };
    $("#ed-apply").onclick = () => { const obj = collect(); localStorage.setItem("neel-overrides-draft", JSON.stringify(obj)); O = mergeOverrides(); rerenderAll(); toast(t("applied")); };
    $("#ed-dl").onclick = () => { const obj = collect(); const blob = new Blob([fileText(obj)], { type: "text/javascript" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "overrides.js"; a.click(); toast(t("downloaded")); };
    $("#ed-save").onclick = async () => {
      const obj = collect();
      if (!window.showDirectoryPicker) { $("#ed-dl").click(); return; }
      try {
        toast(t("pick_folder"));
        const dir = await window.showDirectoryPicker({ mode: "readwrite" });
        const dataDir = await dir.getDirectoryHandle("data", { create: true });
        const fh = await dataDir.getFileHandle("overrides.js", { create: true });
        const w = await fh.createWritable(); await w.write(fileText(obj)); await w.close();
        localStorage.removeItem("neel-overrides-draft"); window.NEEL_OVERRIDES = obj; Object.assign(OV_DEFAULT, obj); O = mergeOverrides(); rerenderAll();
        toast(t("saved")); $("#edit-panel").classList.remove("show");
      } catch (e) { if (e && e.name !== "AbortError") { console.warn(e); $("#ed-dl").click(); } }
    };
  }
  function rerenderAll() { buildNav(); buildFooter(); render(); }
  let toastTimer = null;
  function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800); }

  /* ================================================================
     BOOT
     ================================================================ */
  function boot() {
    const qpLang = new URLSearchParams(location.search).get("lang");
    if (qpLang === "ko" || qpLang === "en") { LANG = qpLang; try { localStorage.setItem("neel-lang", LANG); } catch (e) {} }
    document.documentElement.lang = LANG || "ko";
    applyLang();
    document.addEventListener("mousemove", (e) => { const el = e.target.closest && e.target.closest(".lg, .card, .rc, .stat-card"); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%"); el.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%"); });
    let pTick = false;
    window.addEventListener("scroll", () => { if (pTick) return; pTick = true; requestAnimationFrame(() => { const y = window.scrollY; $$(".page-hero .blob, .home-hero .blob").forEach((b, i) => { b.style.transform = `translate3d(0, ${y * (((i % 3) + 1) * 0.05)}px, 0)`; }); navTone(); pTick = false; }); }, { passive: true });
    bindLightbox(); bindChat(); bindProfile(); bindCite(); bindVisits();
    buildNav(); buildFooter(); buildChat(); buildTabbar();
    window.addEventListener("hashchange", () => { closePop(); closeProfile(); closeCite(); const { slug } = parseHash(); if (slug !== currentSlug) render(); else { scrollToHashAnchor(); setActiveNav(slug); const m = location.hash.match(/[?&]cite=(\d+)/); if (m) openCite(m[1]); } });
    render();
    visitHit();
    if (!LANG) openGate(); else { $("#lang-modal").style.display = "none"; schedulePop(1600); }
    const askQ = new URLSearchParams(location.search).get("ask");
    if (askQ) setTimeout(() => { chatMode = "ai"; buildChat(); openChat(); ask(askQ); }, 300);
    document.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (!a) return; const href = a.getAttribute("href"); if (href.startsWith("#/")) return; if (href.length < 2) return; const el = document.getElementById(href.slice(1)); if (el) { e.preventDefault(); window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 76, behavior: "smooth" }); } });
  }
  document.addEventListener("DOMContentLoaded", boot);
})();
