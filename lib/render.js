// Server-side HTML shell + SEO for every IconRealms page.
// The browser app (assets/app.js) replaces #app after it loads; the
// pre-rendered markup here is what search engines and link previews see.
const config = require("../config.js");

const SITE = String(config.brand.siteUrl || "https://iconrealms.net").replace(/\/$/, "");
const NAME = config.brand.name;
const IP = config.brand.serverAddress;
const OG_IMAGE = `${SITE}/assets/og-image.jpg?v=ir2`;

const legal = require("../assets/legal.js");
const LEGAL_PAGES = new Set(["terms", "terms-of-sale", "privacy"]);
function legalDoc(key) {
  return legal.render(legal.build(config)[key], { tag: "div", className: "legal" });
}

const PAGES = {
  home: {
    path: "/",
    title: `${NAME} Minecraft Server | Gens, Box PvP, Kits & Dupe`,
    description: `${NAME} is a Minecraft Java server network with custom gens, dupe survival, box PvP and random-kit PvP. Join at ${IP}, check live server status, news and forums.`
  },
  news: { path: "/news/", title: `News & Updates | ${NAME}`, description: `Patch notes, season launches and the weekly newsletter for the ${NAME} Minecraft server.` },
  forums: { path: "/forums/", title: `Forums | ${NAME}`, description: `Talk with the ${NAME} community: announcements, rules, gamemode discussion, media and suggestions.` },
  gamemodes: { path: "/gamemodes/", title: `Gamemodes | ${NAME}`, description: `Every gamemode on the ${NAME} Minecraft network — IconGens, IconDupe, box PvP, kits and more — with live player counts.` },
  community: { path: "/community/", title: `Community & Discord | ${NAME}`, description: `Join the ${NAME} Discord and forums to chat with players, get support and follow server updates.` },
  staff: { path: "/staff/", title: `Staff Team | ${NAME}`, description: `Meet the owners, developers, builders and moderators who run the ${NAME} Minecraft server.` },
  supporters: { path: "/supporters/", title: `Supporters | ${NAME}`, description: `Thank you to the players who support ${NAME} through the store.` },
  store: { path: "/store/", title: `Store | ${NAME}`, description: `Buy ranks, keys and perks for every ${NAME} gamemode. Secure checkout, delivered in-game automatically.` },
  resources: { path: "/resources/", title: `Resources | ${NAME}`, description: `Projects from the ${NAME} team — Icon Listing (Minecraft server list) and IconBuilds (Skripts, plugins and builds) — and PulsedMC, the host behind ${NAME}.` },
  terms: { path: "/terms/", title: `Terms of Service | ${NAME}`, description: `The rules and terms for playing on the ${NAME} Minecraft servers and using the website, forums and Discord.` },
  "terms-of-sale": { path: "/terms-of-sale/", title: `Terms of Sale & Refund Policy | ${NAME}`, description: `Terms for purchases made on the ${NAME} store, including delivery, refunds and chargebacks.` },
  privacy: { path: "/privacy/", title: `Privacy Policy | ${NAME}`, description: `What personal information ${NAME} collects, how it is used and shared, and your privacy rights.` },
  login: { path: "/login/", title: `Log in | ${NAME}`, description: `Log in to your ${NAME} website account.`, noindex: true },
  signup: { path: "/signup/", title: `Create an account | ${NAME}`, description: `Link your Minecraft account to the ${NAME} website.`, noindex: true },
  profile: { path: "/profile/", title: `Player profile | ${NAME}`, description: `Player profile on ${NAME}.`, noindex: true },
  admin: { path: "/admin/", title: `Admin | ${NAME}`, description: `${NAME} administration.`, noindex: true }
};

function renderPage(name, url, db, assetVersion) {
  const page = PAGES[name];
  const meta = { ...page, canonical: SITE + page.path, status: 200, jsonLd: [] };
  let body = "";

  try {
    body = PRERENDER[name] ? PRERENDER[name](url, db, meta) : `<h1>${esc(page.title)}</h1>`;
  } catch (error) {
    console.error("prerender failed", name, error);
    body = `<h1>${esc(page.title)}</h1>`;
  }

  if (name === "home") meta.jsonLd.push(websiteLd(), organizationLd());
  if (name !== "home") meta.jsonLd.push(breadcrumbLd(name, meta));

  return { status: meta.status, html: shell(name, meta, body, assetVersion) };
}

function shell(name, meta, body, v) {
  const robots = meta.noindex ? "noindex, follow" : "index, follow, max-image-preview:large";
  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base href="/">
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.description)}">
  <meta name="robots" content="${robots}">
  <link rel="canonical" href="${esc(meta.canonical)}">
  <meta property="og:type" content="${meta.ogType || "website"}">
  <meta property="og:site_name" content="${esc(NAME)}">
  <meta property="og:title" content="${esc(meta.ogTitle || meta.title)}">
  <meta property="og:description" content="${esc(meta.description)}">
  <meta property="og:url" content="${esc(meta.canonical)}">
  <meta property="og:image" content="${OG_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(meta.ogTitle || meta.title)}">
  <meta name="twitter:description" content="${esc(meta.description)}">
  <meta name="twitter:image" content="${OG_IMAGE}">
  <meta name="theme-color" content="#0e1016">
  <link rel="icon" href="/favicon.ico?v=ir2" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png?v=ir2">
  <link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=ir2">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Rubik:wght@500;600;700;800&display=swap">
  <link rel="preload" as="image" href="/assets/banner-dark.webp" type="image/webp">
  <link rel="stylesheet" href="/assets/site.css?v=${v}">
  <script>try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
  <script src="/config.js?v=${v}"></script>
  <script>IconRealmsConfig.gamemodes=${JSON.stringify(config.gamemodes).replace(/</g, "\\u003c")};</script>
${LEGAL_PAGES.has(name) ? `  <script defer src="/assets/legal.js?v=${v}"></script>\n` : ""}  <script defer src="/assets/app.js?v=${v}"></script>
${meta.jsonLd.map((item) => `  <script type="application/ld+json">${JSON.stringify(item).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>
<body data-page="${name}">
  <div id="app">
    <div class="seo-fallback">
      <p><a href="/"><strong>${esc(NAME)}</strong></a> · Server IP: <strong>${esc(IP)}</strong></p>
      <nav>${config.nav.map(([label, href]) => `<a href="/${href.replace(/^\.\//, "")}">${esc(label)}</a>`).join(" · ")}</nav>
      ${body}
    </div>
  </div>
</body>
</html>`;
}

// ---------- per-page pre-rendered content ----------
const PRERENDER = {
  home(url, db) {
    const news = sortedThreads(db).filter((t) => t.announcement || t.boardId === "announcements").slice(0, 3);
    return `
      <h1>${esc(NAME)} — Minecraft Server</h1>
      <p>${esc(config.home.intro)}</p>
      <p>Join with Minecraft Java Edition ${esc(config.brand.minecraftVersion)} at <strong>${esc(IP)}</strong>.</p>
      <h2>Gamemodes</h2>
      <ul>${config.gamemodes.map((m) => `<li><a href="/gamemodes/?mode=${encodeURIComponent(m.id)}">${esc(m.name)}</a> (${esc(m.tag)}) — ${esc(m.description)}</li>`).join("")}</ul>
      ${news.length ? `<h2>Latest news</h2><ul>${news.map(threadLink).join("")}</ul>` : ""}`;
  },

  news(url, db) {
    const posts = sortedThreads(db).filter((t) => t.newsletter || t.boardId === "newsletter").slice(0, 20);
    return `<h1>News</h1>${posts.map((t) => `<article><h2><a href="${threadPath(t)}">${esc(plain(t.title))}</a></h2><p>${esc(excerpt(t.body, 400))}</p></article>`).join("") || "<p>No news yet.</p>"}`;
  },

  forums(url, db, meta) {
    const threadId = url.searchParams.get("thread");
    const boardId = url.searchParams.get("board");
    const boards = config.forumBoards;
    if (threadId) {
      const thread = (db?.threads || []).find((t) => t.id === threadId);
      if (!thread) {
        meta.status = 404;
        meta.noindex = true;
        meta.title = `Thread not found | ${NAME}`;
        return "<h1>Thread not found</h1>";
      }
      const board = boards.find((b) => b.id === thread.boardId);
      meta.title = `${plain(thread.title)} | ${board ? `${board.name} | ` : ""}${NAME} Forums`;
      meta.ogTitle = plain(thread.title);
      meta.description = excerpt(thread.body, 155) || meta.description;
      meta.canonical = `${SITE}${threadPath(thread)}`;
      meta.ogType = "article";
      meta.board = board;
      meta.thread = thread;
      meta.jsonLd.push(postingLd(thread, meta.canonical));
      return `
        <article>
          <h1>${esc(plain(thread.title))}</h1>
          <p>Posted by ${esc(thread.author)} on ${isoDate(thread.createdAt)}${board ? ` in <a href="/forums/?board=${esc(board.id)}">${esc(board.name)}</a>` : ""}</p>
          <div>${esc(thread.body).replace(/\n/g, "<br>")}</div>
        </article>
        ${(thread.replies || []).map((r) => `<article><p><strong>${esc(r.author)}</strong> replied:</p><div>${esc(r.body).replace(/\n/g, "<br>")}</div></article>`).join("")}`;
    }
    if (boardId) {
      const board = boards.find((b) => b.id === boardId);
      if (!board) {
        meta.status = 404;
        meta.noindex = true;
        return "<h1>Board not found</h1>";
      }
      meta.title = `${board.name} | ${NAME} Forums`;
      meta.description = `${board.description} — ${NAME} community forums.`;
      meta.canonical = `${SITE}/forums/?board=${encodeURIComponent(board.id)}`;
      meta.board = board;
      const threads = sortedThreads(db).filter((t) => t.boardId === board.id);
      return `<h1>${esc(board.name)}</h1><p>${esc(board.description)}</p><ul>${threads.map(threadLink).join("") || "<li>No threads yet.</li>"}</ul>`;
    }
    if (url.searchParams.has("search")) meta.noindex = true;
    return `<h1>${esc(NAME)} Forums</h1>${config.forumCategories.map((c) => `
      <h2>${esc(c.name)}</h2>
      <ul>${boards.filter((b) => b.categoryId === c.id).map((b) => `<li><a href="/forums/?board=${esc(b.id)}">${esc(b.name)}</a> — ${esc(b.description)}</li>`).join("")}</ul>`).join("")}`;
  },

  gamemodes(url, db, meta) {
    const modeId = url.searchParams.get("mode");
    if (modeId) {
      const mode = config.gamemodes.find((m) => m.id === modeId);
      if (!mode) {
        meta.status = 404;
        meta.noindex = true;
        return "<h1>Gamemode not found</h1>";
      }
      meta.title = `${mode.name} — ${mode.description.replace(/\.$/, "")} | ${NAME}`;
      meta.description = `${mode.name} on ${NAME}: ${mode.description} Status: ${mode.tag}. Live player count, TPS and uptime tracker. IP: ${mode.address || mode.ip}.`;
      meta.canonical = `${SITE}/gamemodes/?mode=${encodeURIComponent(mode.id)}`;
      meta.mode = mode;
      return `<h1>${esc(mode.name)}</h1><p>${esc(mode.description)}</p><p>Status: ${esc(mode.tag)}. Server IP: <strong>${esc(mode.address || mode.ip)}</strong></p>`;
    }
    return `<h1>Gamemodes</h1><ul>${config.gamemodes.map((m) => `<li><h2><a href="/gamemodes/?mode=${encodeURIComponent(m.id)}">${esc(m.name)}</a></h2><p>${esc(m.description)} (${esc(m.tag)})</p></li>`).join("")}</ul>`;
  },

  community() {
    return `<h1>Community</h1><p>Join the ${esc(NAME)} Discord server and forums to chat with players, get support and keep up with updates.</p><p><a href="/forums/">Forums</a> · <a href="/news/">News</a> · <a href="/staff/">Staff</a></p>`;
  },

  staff(url, db, meta) {
    if (url.searchParams.get("user")) meta.noindex = true;
    const staff = db?.staff?.length ? db.staff : config.defaultStaff;
    return `<h1>${esc(NAME)} Staff Team</h1>${config.staffRanks.map(([rank]) => {
      const people = staff.filter((p) => p.rank === rank);
      return people.length ? `<h2>${esc(rank)}</h2><ul>${people.map((p) => `<li>${esc(p.username)}</li>`).join("")}</ul>` : "";
    }).join("")}`;
  },

  supporters(url, db) {
    const data = db?.site?.supporters || config.supporters;
    return `<h1>${esc(data.title || "Supporters")}</h1><p>${esc(data.intro || "")}</p><ol>${(data.podium || []).map((p) => `<li>${esc(p.username)}</li>`).join("")}</ol>`;
  },

  privacy() { return legalDoc("privacy"); },
  "terms-of-sale"() { return legalDoc("sale"); },
  resources() {
    return `<h1>Resources</h1>${(config.resources || []).map((group) => `<h2>${esc(group.title)}</h2><ul>${group.items.map((item) => `<li><a href="${esc(item.url)}">${esc(item.name)}</a> — ${esc(item.description)}</li>`).join("")}</ul>`).join("")}`;
  },

  store(url, db, meta) {
    if (url.searchParams.has("checkout") || url.searchParams.has("server")) meta.noindex = url.searchParams.has("checkout");
    let products = [];
    try { products = require("./store").readStore().products.filter((p) => p.enabled !== false); } catch {}
    return `<h1>${esc(NAME)} Store</h1><p>Packages for every ${esc(NAME)} server, delivered in-game automatically after purchase. You need a registered account to buy.</p>${config.gamemodes.map((m) => {
      const items = products.filter((p) => p.serverId === m.id);
      return items.length ? `<h2>${esc(m.name)}</h2><ul>${items.map((p) => `<li>${esc(p.name)} — $${(p.priceCents / 100).toFixed(2)}${p.description ? `: ${esc(excerpt(p.description, 140))}` : ""}</li>`).join("")}</ul>` : "";
    }).join("")}`;
  },

  terms() { return legalDoc("terms"); },

  login() { return "<h1>Log in</h1>"; },
  signup() { return "<h1>Create an account</h1>"; },
  profile(url) {
    const user = url.searchParams.get("user");
    return user ? `<h1>${esc(user)}</h1>` : "<h1>Profile</h1>";
  },
  admin() { return "<h1>Admin</h1>"; }
};

// ---------- sitemap / robots ----------
function sitemap(db) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: "/", priority: "1.0", changefreq: "daily" },
    { loc: "/news/", priority: "0.8", changefreq: "daily" },
    { loc: "/gamemodes/", priority: "0.9", changefreq: "weekly" },
    { loc: "/forums/", priority: "0.8", changefreq: "daily" },
    { loc: "/community/", priority: "0.6", changefreq: "monthly" },
    { loc: "/staff/", priority: "0.5", changefreq: "weekly" },
    { loc: "/supporters/", priority: "0.4", changefreq: "weekly" },
    { loc: "/store/", priority: "0.8", changefreq: "weekly" },
    { loc: "/resources/", priority: "0.5", changefreq: "monthly" },
    { loc: "/terms/", priority: "0.2", changefreq: "yearly" },
    { loc: "/terms-of-sale/", priority: "0.2", changefreq: "yearly" },
    { loc: "/privacy/", priority: "0.2", changefreq: "yearly" },
    ...config.gamemodes.map((m) => ({ loc: `/gamemodes/?mode=${encodeURIComponent(m.id)}`, priority: "0.7", changefreq: "daily" })),
    ...config.forumBoards.map((b) => ({ loc: `/forums/?board=${encodeURIComponent(b.id)}`, priority: "0.5", changefreq: "weekly" })),
    ...sortedThreads(db).map((t) => ({ loc: threadPath(t), lastmod: isoDate(lastActivity(t)), priority: "0.6", changefreq: "weekly" }))
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(SITE + u.loc)}</loc><lastmod>${u.lastmod || today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}
</urlset>
`;
}

function robots() {
  return `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /login/
Disallow: /signup/

Sitemap: ${SITE}/sitemap.xml
`;
}

function manifest() {
  return JSON.stringify({
    name: NAME,
    short_name: NAME,
    description: config.brand.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#0e1016",
    theme_color: "#0e1016",
    icons: [
      { src: "/assets/icon-192.png?v=ir2", sizes: "192x192", type: "image/png" },
      { src: "/assets/icon-512.png?v=ir2", sizes: "512x512", type: "image/png" }
    ]
  }, null, 2);
}

// ---------- JSON-LD ----------
function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: NAME,
    alternateName: [`${NAME} Minecraft Server`, "Icon Realms"],
    url: `${SITE}/`,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE}/forums/?search={search_term_string}` },
      "query-input": "required name=search_term_string"
    }
  };
}

function organizationLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: NAME,
    url: `${SITE}/`,
    logo: `${SITE}/assets/icon-512.png?v=ir2`,
    description: config.brand.tagline,
    sameAs: [config.discord?.invite].filter(Boolean)
  };
}

function breadcrumbLd(name, meta) {
  const items = [{ name: NAME, url: `${SITE}/` }, { name: labelFor(name), url: SITE + PAGES[name].path }];
  if (meta.board) items.push({ name: meta.board.name, url: `${SITE}/forums/?board=${encodeURIComponent(meta.board.id)}` });
  if (meta.thread) items.push({ name: plain(meta.thread.title), url: meta.canonical });
  if (meta.mode) items.push({ name: meta.mode.name, url: meta.canonical });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url }))
  };
}

function postingLd(thread, url) {
  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: plain(thread.title).slice(0, 110),
    text: excerpt(thread.body, 1000),
    url,
    datePublished: thread.createdAt,
    author: { "@type": "Person", name: thread.author, url: `${SITE}/profile/?user=${encodeURIComponent(thread.author)}` },
    interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: (thread.replies || []).length },
    comment: (thread.replies || []).slice(0, 20).map((r) => ({
      "@type": "Comment",
      text: excerpt(r.body, 500),
      datePublished: r.createdAt,
      author: { "@type": "Person", name: r.author }
    }))
  };
}

// ---------- helpers ----------
function labelFor(name) {
  return { news: "News", forums: "Forums", gamemodes: "Gamemodes", community: "Community", staff: "Staff", supporters: "Supporters", privacy: "Privacy Policy", store: "Store", resources: "Resources", terms: "Terms of Service", "terms-of-sale": "Terms of Sale", login: "Log in", signup: "Sign up", profile: "Profile", admin: "Admin" }[name] || name;
}
function sortedThreads(db) {
  return [...(db?.threads || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
function lastActivity(thread) {
  const times = [thread.createdAt, ...(thread.replies || []).map((r) => r.createdAt)].map((d) => new Date(d).getTime()).filter(Boolean);
  return new Date(Math.max(...times, 0)).toISOString();
}
function threadPath(thread) { return `/forums/?thread=${encodeURIComponent(thread.id)}`; }
function threadLink(t) { return `<li><a href="${threadPath(t)}">${esc(plain(t.title))}</a> — ${esc(t.author)}, ${isoDate(t.createdAt)}</li>`; }
function isoDate(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10); }
function plain(value) {
  return String(value || "")
    .replace(/\[color=[^\]]*\]|\[\/color\]/gi, "")
    .replace(/\*\*|__|~~|\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function excerpt(value, max) {
  const text = plain(value);
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

module.exports = { PAGES, renderPage, sitemap, robots, manifest, SITE };
