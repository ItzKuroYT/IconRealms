const config = window.IconRealmsConfig;
const page = document.body.dataset.page;
let activeDmUser = "";
let adTimer = 0;
let serverStatusRequest = null;
let state = {
  user: null,
  categories: config.forumCategories,
  boards: config.forumBoards,
  threads: [],
  staff: config.defaultStaff.map(withAvatar),
  staffOfMonth: null,
  accounts: [],
  users: [],
  dms: [],
  servers: [],
  supporters: config.supporters,
  ads: [],
  serverStatus: { online: false, host: config.brand.serverAddress }
};

document.addEventListener("DOMContentLoaded", start);

function assetUrl(value) {
  const raw = String(value || "");
  if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(raw)) return raw;
  return raw.replace(/^\.\//, "");
}

async function start() {
  document.documentElement.dataset.theme = localStorage.getItem("theme") || "dark";
  // Paint the real layout immediately, then re-render once live data arrives.
  renderLayout();
  renderPage();
  bindGlobalActions();
  await loadState();
  renderLayout();
  renderPage();
  bindGlobalActions();
  scheduleAd();
}

async function loadState() {
  try {
    const res = await fetch(apiUrl("/api/state"), { credentials: "include" });
    if (res.ok) state = await res.json();
    if (Array.isArray(state.gamemodes)) config.gamemodes = state.gamemodes;
  } catch {
    state.threads = [];
  }
}

function renderLayout() {
  const app = document.getElementById("app");
  const ip = config.brand.serverAddress;
  app.innerHTML = `
    <header class="site-header">
      <div class="hero ${page === "home" ? "hero-home" : ""}">
        <div class="hero-inner">
          <button class="hero-card hero-ip" type="button" data-copy-hero="${escapeAttribute(ip)}" title="Click to copy the server IP">
            <span class="hero-icon">${icon("play")}</span>
            <span class="hero-text">
              <strong data-copy-label>${escapeHtml(ip)}</strong>
              <small data-server-status>Checking status…</small>
            </span>
          </button>
          <a class="logo-link" href="${pageUrl("home")}" aria-label="${escapeAttribute(config.brand.name)} home">
            <img id="mainLogo" src="${assetUrl(config.brand.logo)}" alt="${escapeAttribute(config.brand.name)}" width="160" height="160">
            <span class="logo-fallback">${escapeHtml(config.brand.name)}</span>
          </a>
          <a class="hero-card hero-discord" href="${escapeAttribute(discordInvite())}" ${discordInvite().startsWith("http") ? `target="_blank" rel="noopener"` : ""}>
            <span class="hero-text">
              <strong>Join our Discord</strong>
              <small data-discord-count>Community chat &amp; support</small>
            </span>
            <span class="hero-icon">${icon("discord")}</span>
          </a>
        </div>
      </div>
      <nav class="navbar" aria-label="Main">
        <div class="navbar-inner">
          <button class="nav-toggle" id="navToggle" type="button" aria-label="Menu" aria-expanded="false">${icon("menu")}</button>
          <div class="nav" id="mainNav">
            ${config.nav.map(([label, href]) => `<a class="${active(label)}" href="${href}">${label}</a>`).join("")}
            ${state.user?.isAdmin ? `<a class="${page === "admin" ? "active" : ""}" href="${pageUrl("admin")}">Admin</a>` : ""}
          </div>
          <div class="actions">
            <form class="search" id="searchForm" role="search">
              ${icon("search")}
              <input id="searchInput" placeholder="Search forums" aria-label="Search forums">
            </form>
            ${state.user ? `<button class="icon-button notify-button ${unreadNotifications().length ? "has-alert" : ""}" id="notificationToggle" type="button" title="Notifications" aria-label="Notifications">${icon("bell")}</button>` : ""}
            <button class="icon-button settings-button" id="settingsToggle" type="button" title="Settings" aria-label="Settings">${icon("gear")}</button>
            ${state.user
              ? `<a class="account-button" href="${pageUrl("profile")}"><img src="${avatar(state.user.username, 32)}" alt="" width="22" height="22">${escapeHtml(state.user.username)}</a>`
              : `<a class="account-button" href="${pageUrl("login")}">Log in</a>`}
          </div>
        </div>
      </nav>
    </header>
    <main class="page">
      ${page === "home" ? "" : `<nav class="direct-bar site-direct" aria-label="Breadcrumb">${directTrail()}</nav>`}
      <div id="pageContent"></div>
    </main>
    <footer class="footer">
      <div class="footer-inner">
        <div class="footer-brand">
          <img class="footer-logo" src="${assetUrl(config.brand.logo)}" alt="${escapeAttribute(config.brand.name)}" width="88" height="88" loading="lazy">
          <p>${escapeHtml(config.brand.tagline || "")}</p>
          <button class="copy-ip" type="button" data-copy-ip="${escapeAttribute(ip)}">${escapeHtml(ip)}</button>
        </div>
        <div class="footer-col">
          <h3>Server</h3>
          <a href="${pageUrl("gamemodes")}">Gamemodes</a>
          <a href="${pageUrl("store")}">Store</a>
          <a href="${pageUrl("supporters")}">Supporters</a>
          <a href="${pageUrl("staff")}">Staff team</a>
        </div>
        <div class="footer-col">
          <h3>Community</h3>
          <a href="${pageUrl("news")}">News</a>
          <a href="${pageUrl("forums")}">Forums</a>
          <a href="${pageUrl("community")}">Discord</a>
          <a href="${pageUrl("forums")}?board=rules">Rules</a>
        </div>
        <div class="footer-col">
          <h3>Account</h3>
          ${state.user ? `<a href="${pageUrl("profile")}">My profile</a>` : `<a href="${pageUrl("login")}">Log in</a><a href="${pageUrl("signup")}">Create account</a>`}
          <a href="${pageUrl("terms")}">Terms of sale</a>
          <a href="${pageUrl("privacy")}">Privacy policy</a>
        </div>
      </div>
      <div class="footer-bottom">
        <span>&copy; ${new Date().getFullYear()} ${escapeHtml(config.brand.name)}. All rights reserved.</span>
        <span>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</span>
      </div>
    </footer>
    ${settingsPanel()}
    ${state.user ? notificationPanel() + dmDock() : ""}
    ${adShell()}
  `;

  setBanner();
  const logo = document.getElementById("mainLogo");
  const fallback = document.querySelector(".logo-fallback");
  logo.addEventListener("error", () => {
    logo.style.display = "none";
    fallback.style.display = "block";
  });
  document.querySelector(".footer-logo").addEventListener("error", (event) => {
    event.currentTarget.style.display = "none";
  });
  loadDiscordCount();
}

function discordInvite() {
  return config.discord?.invite || pageUrl("community");
}

async function loadDiscordCount() {
  const target = document.querySelector("[data-discord-count]");
  if (!target || !config.discord?.guildId) return;
  try {
    const res = await fetch(`https://discord.com/api/guilds/${config.discord.guildId}/widget.json`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.instant_invite && !config.discord.invite) {
      const link = document.querySelector(".hero-discord");
      link.href = data.instant_invite;
      link.target = "_blank";
      link.rel = "noopener";
    }
    if (typeof data.presence_count === "number") target.textContent = `${data.presence_count.toLocaleString()} members online`;
  } catch {}
}

function icon(name) {
  const paths = {
    play: '<path d="M8 5v14l11-7z"/>',
    discord: '<path d="M19.6 5.3A16.5 16.5 0 0 0 15.5 4l-.5 1a15 15 0 0 0-6 0l-.5-1a16.4 16.4 0 0 0-4.1 1.3C1.8 9.2 1.1 13 1.4 16.7A16.6 16.6 0 0 0 6.5 19l1-1.6c-.6-.2-1.1-.5-1.6-.8l.4-.3a11.8 11.8 0 0 0 11.4 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16.5 16.5 0 0 0 5.1-2.3c.4-4.3-.7-8-3-11.4ZM8.7 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Z"/>',
    menu: '<path d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z"/>',
    search: '<path d="M10 2a8 8 0 0 1 6.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/>',
    bell: '<path d="M12 22a2.5 2.5 0 0 0 2.5-2.5h-5A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.8V3a1.5 1.5 0 0 0-3 0v1.2A7 7 0 0 0 5 11v5l-2 2v1h18v-1Z"/>',
    gear: '<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.5 7.5 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.5 7.5 0 0 0-1.7 1l-2.5-1-2 3.5L6.5 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.5 7.5 0 0 0 1.7 1L11 21h4l.4-2.7a7.5 7.5 0 0 0 1.7-1l2.5 1 2-3.5ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" transform="translate(-1 0)"/>',
    mail: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm9 7.2L4.3 7H4v.6l8 5.4 8-5.4V7h-.3Z"/>',
    chat: '<path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 1-2Z"/>',
    lock: '<path d="M17 9V7A5 5 0 0 0 7 7v2H5v13h14V9Zm-8 0V7a3 3 0 0 1 6 0v2Z"/>',
    news: '<path d="M4 4h13v16H5a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1Zm15 4h2v10a2 2 0 0 1-4 0V8ZM6 7v4h8V7Zm0 6v2h8v-2Zm0 3v1.5h8V16Z"/>'
  };
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${paths[name] || ""}</svg>`;
}

function settingsPanel() {
  const allowFriendRequests = state.user?.settings?.allowFriendRequests !== false;
  return `
    <aside class="floating-panel settings-panel" id="settingsPanel">
      <h2>Settings</h2>
      <div class="settings-row">
        <span>Theme</span>
        <div class="segmented">
          <button type="button" data-theme-choice="dark">Dark</button>
          <button type="button" data-theme-choice="light">Light</button>
        </div>
      </div>
      ${state.user ? `<label class="toggle-row"><input id="friendRequestToggle" type="checkbox" ${allowFriendRequests ? "checked" : ""}> <span>Allow friend requests</span></label>` : `<p>Login to manage account settings.</p>`}
    </aside>
  `;
}

function notificationPanel() {
  const notifications = allNotifications();
  return `
    <aside class="floating-panel notification-panel" id="notificationPanel">
      <div class="notification-head">
        <h2>Notifications</h2>
        ${notifications.length ? `<button class="btn secondary notification-clear" id="clearNotifications" type="button">Clear</button>` : ""}
      </div>
      <div class="notification-list">
        ${notifications.length ? notifications.map((item) => item.type === "dm" ? `<button type="button" data-open-dm="${escapeHtml(item.user || "")}"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></button>` : `<a href="${item.href}"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></a>`).join("") : `<p>No notifications yet.</p>`}
      </div>
    </aside>
  `;
}

function dmDock() {
  return `
    <button class="dm-launcher ${unreadDmCount() ? "has-alert" : ""}" id="dmLauncher" type="button" title="Direct messages" aria-label="Direct messages">${icon("mail")}</button>
    <aside class="dm-drawer" id="dmDrawer">
      <header>
        <button class="btn secondary dm-back" id="dmBack" type="button">Back</button>
        <strong id="dmTitle">Direct Messages</strong>
        <button class="btn secondary" id="dmClose" type="button">Close</button>
      </header>
      <div class="dm-body" id="dmBody"></div>
      <form class="dm-compose" id="dmCompose">
        <textarea id="dmInput" placeholder="Message a friend"></textarea>
        <button class="btn" id="dmSend" type="button">Send</button>
      </form>
    </aside>
  `;
}

function adShell() {
  return `<aside class="ad-popup" id="adPopup" aria-live="polite"></aside>`;
}

function bindGlobalActions() {
  document.getElementById("settingsToggle")?.addEventListener("click", () => {
    document.getElementById("settingsPanel")?.classList.toggle("open");
    document.getElementById("notificationPanel")?.classList.remove("open");
  });
  document.querySelectorAll("[data-theme-choice]").forEach((button) => button.addEventListener("click", () => {
    const next = button.dataset.themeChoice;
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setBanner();
  }));
  document.getElementById("friendRequestToggle")?.addEventListener("change", async (event) => {
    await api("/api/user/settings", { allowFriendRequests: event.currentTarget.checked });
    await loadState();
    renderLayout();
    renderPage();
    bindGlobalActions();
  });
  document.getElementById("notificationToggle")?.addEventListener("click", async () => {
    document.getElementById("notificationPanel")?.classList.toggle("open");
    document.getElementById("settingsPanel")?.classList.remove("open");
    await api("/api/user/notifications", { action: "mark-read" });
    state.user.lastNotificationSeenAt = new Date().toISOString();
    document.getElementById("notificationToggle")?.classList.remove("has-alert");
  });
  document.getElementById("clearNotifications")?.addEventListener("click", async () => {
    const result = await api("/api/user/notifications", { action: "clear" });
    if (result.ok) {
      state.user.lastNotificationSeenAt = result.notificationClearedAt;
      state.user.notificationClearedAt = result.notificationClearedAt;
      renderLayout();
      renderPage();
      bindGlobalActions();
    }
  });
  document.getElementById("dmLauncher")?.addEventListener("click", async () => {
    await openDmDrawer();
  });
  document.getElementById("dmClose")?.addEventListener("click", closeDmDrawer);
  document.getElementById("dmBack")?.addEventListener("click", () => renderDmList());
  document.getElementById("dmSend")?.addEventListener("click", sendDrawerDm);
  document.getElementById("dmInput")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendDrawerDm();
    }
  });
  document.querySelectorAll("[data-open-dm]").forEach((button) => button.addEventListener("click", async () => {
    await openDmDrawer(button.dataset.openDm);
  }));
  document.getElementById("themeToggle")?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setBanner();
  });
  document.getElementById("navToggle")?.addEventListener("click", (event) => {
    const nav = document.getElementById("mainNav");
    const open = nav.classList.toggle("open");
    event.currentTarget.setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll("[data-copy-hero]").forEach((button) => button.addEventListener("click", async () => {
    const label = button.querySelector("[data-copy-label]");
    try { await navigator.clipboard?.writeText(button.dataset.copyHero); } catch {}
    label.textContent = "IP copied!";
    setTimeout(() => { label.textContent = button.dataset.copyHero; }, 1400);
  }));
  document.addEventListener("click", (event) => {
    if (event.target.closest(".floating-panel, #settingsToggle, #notificationToggle")) return;
    document.querySelectorAll(".floating-panel.open").forEach((panel) => panel.classList.remove("open"));
  });
  document.getElementById("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const q = document.getElementById("searchInput").value.trim();
    location.href = q ? `${pageUrl("forums")}?search=${encodeURIComponent(q)}` : pageUrl("forums");
  });
}

function scheduleAd(delayMs = null) {
  clearTimeout(adTimer);
  const popup = document.getElementById("adPopup");
  if (!popup) return;
  const ad = nextAd();
  const delay = delayMs ?? (ad ? Math.max(1000, Number(ad.appearDelayMs || 1800)) : 30000);
  adTimer = setTimeout(() => {
    const current = ad || nextAd();
    if (current) showAd(current);
    else scheduleAd(30000);
  }, delay);
}

function nextAd() {
  const ads = (state.ads || []).filter((ad) => ad.enabled !== false);
  if (!ads.length) return null;
  const now = Date.now();
  const eligible = ads.filter((ad) => {
    const last = Number(localStorage.getItem(`iconrealms_ad_${ad.id}`) || 0);
    const interval = Math.max(60, Number(ad.intervalSeconds || 600)) * 1000;
    return now - last >= interval;
  });
  eligible.sort((a, b) => Number(localStorage.getItem(`iconrealms_ad_${a.id}`) || 0) - Number(localStorage.getItem(`iconrealms_ad_${b.id}`) || 0));
  return eligible[0] || null;
}

function showAd(ad) {
  const popup = document.getElementById("adPopup");
  if (!popup) return;
  const closeDelay = Math.max(1, Number(ad.closeDelaySeconds || 1));
  popup.className = `ad-popup open ${escapeAttribute(ad.placement || "bottom-right")}`;
  popup.innerHTML = `
    <div class="ad-card">
      <div class="ad-top">
        <span>Sponsored</span>
        <button class="ad-close" id="adCloseBtn" type="button" disabled aria-label="Close ad">x</button>
      </div>
      ${adMedia(ad)}
      ${ad.text ? `<p class="ad-text">${escapeHtml(ad.text)}</p>` : ""}
      ${ad.linkUrl ? `<a class="btn secondary ad-link" href="${escapeAttribute(ad.linkUrl)}" target="_blank" rel="noopener">Open Link</a>` : ""}
    </div>
  `;
  localStorage.setItem(`iconrealms_ad_${ad.id}`, String(Date.now()));
  const close = document.getElementById("adCloseBtn");
  setTimeout(() => {
    if (!close) return;
    close.disabled = false;
    close.title = "Close";
  }, closeDelay * 1000);
  close?.addEventListener("click", () => {
    if (close.disabled) return;
    popup.classList.remove("open");
    popup.innerHTML = "";
    scheduleAd(30000);
  });
}

function adMedia(ad) {
  if (!ad.mediaUrl) return "";
  const type = ad.mediaType === "auto" ? mediaType(ad.mediaUrl) : ad.mediaType;
  const url = escapeAttribute(ad.mediaUrl);
  if (type === "video") return `<video class="ad-media" src="${url}" controls playsinline></video>`;
  if (type === "audio") return `<audio class="ad-audio" src="${url}" controls></audio>`;
  return `<img class="ad-media" src="${url}" alt="">`;
}

function mediaType(url) {
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return "video";
  if (/\.(mp3|wav|m4a|aac|oga)(\?.*)?$/i.test(url)) return "audio";
  return "image";
}

function setBanner() {
  const isLight = document.documentElement.dataset.theme === "light";
  const banner = assetUrl(isLight ? config.brand.lightBanner : config.brand.darkBanner);
  document.querySelector(".hero")?.style.setProperty("--banner", `url("${new URL(banner, document.baseURI).href}")`);
}

function renderPage() {
  const views = { home, login, signup, forums, news, gamemodes, community, supporters, staff, profile, admin, privacy, notfound, store, terms };
  document.getElementById("pageContent").innerHTML = (views[page] || home)();
  bindPageActions();
  if (page === "store") renderStore();
  if (page === "admin" && state.user?.isAdmin) renderAdminStore();
  if (page === "admin" && state.user?.isAdmin) startAdminConsole();
  loadServerStatus();
  loadGamemodePing();
}

function home() {
  const latest = feedPosts("homeLatest");
  const h = config.home;
  return `
    <section class="home-intro panel">
      <div>
        ${h.welcome ? `<p class="eyebrow">${escapeHtml(h.welcome)}</p>` : ""}
        <h1>${escapeHtml(h.headline)}</h1>
        <p>${escapeHtml(h.intro)}</p>
        <div class="button-row">
          <button class="btn" type="button" data-copy-ip="${escapeAttribute(config.brand.serverAddress)}">Copy IP: ${escapeHtml(config.brand.serverAddress)}</button>
          <a class="btn secondary" href="${pageUrl("gamemodes")}">Browse gamemodes</a>
          <a class="btn secondary" href="${pageUrl("store")}">Visit store</a>
        </div>
      </div>
      <dl class="quick-facts">
        <div><dt>Java IP</dt><dd>${escapeHtml(config.brand.serverAddress)}</dd></div>
        <div><dt>Version</dt><dd>${escapeHtml(config.brand.minecraftVersion)}</dd></div>
        <div><dt>Status</dt><dd data-server-status>Checking…</dd></div>
      </dl>
    </section>
    <section class="layout">
      <div class="stack">
        <div class="block-head"><h2>Latest news</h2><a href="${pageUrl("news")}">All news &rarr;</a></div>
        ${latest.length ? latest.map(newsCard).join("") : `<article class="panel composer"><p>No announcements yet.</p></article>`}
        <div class="block-head"><h2>Gamemodes</h2><a href="${pageUrl("gamemodes")}">View all &rarr;</a></div>
        <div class="mode-strip">${config.gamemodes.map(modeCard).join("")}</div>
      </div>
      <aside class="stack sidebar">
        ${serverBox("Checking…")}
        ${discordFrame()}
      </aside>
    </section>
  `;
}

function modeStatus(mode) {
  return mode.status || (/released|live|open/i.test(mode.tag || "") ? "released" : "development");
}

function modeTagClass(mode) {
  return { released: "live", maintenance: "maintenance" }[modeStatus(mode)] || "";
}

function modeCard(mode) {
  const released = modeStatus(mode) === "released";
  return `<a class="panel mode-card" href="${pageUrl("gamemodes")}?mode=${encodeURIComponent(mode.id || slug(mode.name))}">
    <span class="mode-tag ${modeTagClass(mode)}">${escapeHtml(mode.tag)}</span>
    <h3>${escapeHtml(mode.name)}</h3>
    <p>${escapeHtml(mode.description)}</p>
    <span class="mode-open">${released ? "View live tracker" : "View details"} &rarr;</span>
  </a>`;
}

function notfound() {
  return `<section class="panel composer" style="max-width:560px;margin:20px auto;text-align:center"><h1>Page not found</h1><p>That page doesn't exist or was moved.</p><p><a class="btn" href="${pageUrl("home")}">Back to home</a></p></section>`;
}

function login() {
  return `
    <article class="panel form-card">
      <h1>Log in</h1>
      <p class="form-lead">Use your Minecraft username and the password you set with <code>/register</code> in-game.</p>
      <form class="form-body" id="loginForm">
        <label><span>Minecraft Username</span><input name="username" autocomplete="username" required></label>
        <label><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>
        <button class="btn">Log in</button>
        <p class="message" id="formMessage"></p>
      </form>
    </article>
    <p class="form-note">No account yet? Join <strong>${escapeHtml(config.brand.serverAddress)}</strong> and run <code>/register &lt;email&gt; &lt;password&gt;</code>, then log in here.</p>
  `;
}

function signup() {
  return `
    <article class="panel form-card">
      <h1>Create your account</h1>
      <p class="form-lead">Run <code>/register &lt;email&gt; &lt;password&gt;</code> on the server first, then finish here.</p>
      <form class="form-body" id="signupForm">
        <label><span>Minecraft Username</span><input name="username" autocomplete="username" required></label>
        <label><span>Email</span><input name="email" type="email" autocomplete="email" required></label>
        <label><span>Password</span><input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
        <button class="btn">Create account</button>
        <p class="message" id="formMessage"></p>
      </form>
    </article>
    <p class="form-note">If <strong>/register</strong> already said registered, you can <a href="${pageUrl("login")}">login here</a>.</p>
  `;
}

function forums() {
  const params = new URLSearchParams(location.search);
  const threadId = params.get("thread");
  const boardId = params.get("board");
  if (threadId) return threadView(threadId);
  if (boardId) return boardView(boardId);

  const query = (params.get("search") || "").toLowerCase();
  const threads = state.threads.filter((thread) => !query || `${thread.title} ${thread.body}`.toLowerCase().includes(query));
  return `
    <section class="section-head"><h1>Forums</h1><p>${query ? `Results for “${escapeHtml(query)}”` : "Discuss gamemodes, share media and suggest ideas."}</p></section>
    ${state.categories.map((category) => `
      <section class="panel forum-section">
        <h2>${escapeHtml(category.name)}</h2>
        ${state.boards.filter((board) => board.categoryId === category.id).map((board) => boardRow(board, threads)).join("")}
      </section>
    `).join("")}
  `;
}

function boardView(boardId) {
  const board = state.boards.find((item) => item.id === boardId);
  const threads = state.threads.filter((thread) => thread.boardId === boardId);
  return `
    <section class="section-head">
      <h1>${escapeHtml(board?.name || "Forum")}</h1>
      <p>${escapeHtml(board?.description || "")}${board?.locked ? " This board is locked." : ""}</p>
    </section>
    ${state.user && (!board?.locked || state.user.isAdmin) ? `
      <section class="panel forum-section">
        <form class="composer" id="threadForm">
          <input name="title" placeholder="Thread title" required>
          <textarea name="body" placeholder="Start a discussion" required></textarea>
          ${mediaField("images")}
          <input type="hidden" name="boardId" value="${escapeHtml(boardId)}">
          <button class="btn">Post Thread</button>
        </form>
      </section>
    ` : ""}
    <section class="panel forum-section">
      ${threads.length ? threads.map(threadRow).join("") : `<div class="composer"><p>No threads yet.</p></div>`}
    </section>
  `;
}

function threadView(threadId) {
  const thread = state.threads.find((item) => item.id === threadId);
  if (!thread) return `<section class="panel composer"><h1>Thread not found</h1><a class="btn" href="${pageUrl("forums")}">Back to forums</a></section>`;
  const canDelete = state.user && (state.user.isAdmin || sameUser(state.user.username, thread.author));
  return `
    <section class="section-head thread-head">
      <h1>${escapeHtml(stripMarks(thread.title))}</h1>
      <p>Started by <a href="${profileHref(thread.author)}">${escapeHtml(thread.author)}</a> · ${formatLongDate(thread.createdAt)} · ${(thread.replies || []).length} replies${thread.locked ? " · Locked" : ""}</p>
    </section>
    <div class="post-list">
      ${forumPost({ ...thread, isOp: true }, canDelete ? `<button class="btn danger small" data-delete-thread="${thread.id}">Delete thread</button>` : "")}
      ${(thread.replies || []).map((reply) => forumPost(reply)).join("")}
    </div>
    ${state.user && !thread.locked ? `
      <section class="panel post-reply">
        <h2>Write a reply</h2>
        <form class="composer" id="replyForm">
          <textarea name="body" placeholder="Write a reply…" required></textarea>
          ${mediaField("images")}
          <input type="hidden" name="threadId" value="${escapeHtml(thread.id)}">
          <button class="btn">Post reply</button>
        </form>
      </section>
    ` : !state.user ? `<p class="form-note"><a href="${pageUrl("login")}">Log in</a> to reply to this thread.</p>` : ""}
  `;
}

function forumPost(post, extra = "") {
  const author = registeredUser(post.author);
  const staffMember = (state.staff || []).find((person) => sameUser(person.username, post.author));
  const rank = staffMember?.rank || author?.rank || "Member";
  const color = config.staffRanks.find(([name]) => name === rank)?.[1];
  return `
    <article class="panel forum-post">
      <aside class="post-author">
        <a href="${profileHref(post.author)}"><img src="${avatar(post.author, 96)}" alt="" width="72" height="72" loading="lazy"></a>
        <a class="post-name" href="${profileHref(post.author)}">${escapeHtml(post.author)}</a>
        <span class="rank-pill" ${color ? `style="background:${color}"` : ""}>${escapeHtml(rank)}</span>
      </aside>
      <div class="post-content">
        <div class="post-meta"><small>${post.createdAt ? formatLongDateTime(post.createdAt) : ""}</small>${post.isOp ? `<small class="op-tag">Original post</small>` : ""}</div>
        <div class="rich-text">${renderRichText(post.body)}</div>
        ${imageGrid(post.images)}
        ${extra ? `<div class="post-actions">${extra}</div>` : ""}
      </div>
    </article>
  `;
}

function news() {
  const posts = feedPosts("newsPage");
  const pageConfig = config.newsPage || {};
  return `
    <section class="section-head"><h1>${escapeHtml(pageConfig.title || "News")}</h1></section>
    <div class="stack" style="width:min(1040px,100%);margin:0 auto">${posts.map(newsCard).join("") || `<article class="panel composer"><p>${escapeHtml(pageConfig.emptyText || "No news yet.")}</p></article>`}</div>
  `;
}

function gamemodes() {
  const modeId = new URLSearchParams(location.search).get("mode");
  if (modeId) return gamemodeTracker(modeId);
  return `
    <section class="section-head"><h1>Gamemodes</h1><p>Everything running on the IconRealms network, and what's coming next.</p></section>
    <section class="grid-cards">
      ${config.gamemodes.map(modeCard).join("")}
    </section>
  `;
}

function gamemodeTracker(modeId) {
  const mode = config.gamemodes.find((item) => (item.id || slug(item.name)) === modeId);
  if (!mode) return `<section class="panel composer"><h1>Gamemode not found</h1><a class="btn" href="${pageUrl("gamemodes")}">Back to gamemodes</a></section>`;
  const tracker = trackerFor(mode);
  const players = tracker?.players || [];
  const online = Boolean(tracker?.online);
  // No live IconStats heartbeat: loadGamemodePing() fills the status in from a direct ping.
  const pingId = online ? "" : (mode.id || slug(mode.name));
  return `
    <section class="section-head">
      <p class="kicker"><span class="mode-tag ${modeTagClass(mode)}">${escapeHtml(mode.tag)}</span></p>
      <h1>${escapeHtml(mode.name)} Tracker</h1>
      ${modeStatus(mode) === "maintenance" ? `<p class="admin-note">This server is in maintenance right now. Check back soon.</p>` : ""}
      <p>${escapeHtml(mode.description)}</p>
    </section>
    <section class="tracker-grid">
      <article class="panel tracker-hero" ${pingId ? `data-mode-ping="${escapeHtml(pingId)}"` : ""}>
        <div>
          <p class="kicker" data-ping-kicker>${online ? "Server Online" : "Server Offline"}</p>
          <h2>${escapeHtml(tracker?.name || mode.serverName || mode.name)}</h2>
          <button class="copy-ip" type="button" data-copy-ip="${escapeHtml(mode.address || mode.ip || tracker?.ip || config.brand.serverAddress)}">${escapeHtml(mode.address || mode.ip || tracker?.ip || config.brand.serverAddress)}</button>
        </div>
        <div class="status-dot ${online ? "online" : ""}" data-ping-dot>${online ? "Online" : "Offline"}</div>
      </article>
      ${trackerStat("Players", `${players.length}${tracker?.maxPlayers ? ` / ${tracker.maxPlayers}` : ""}`).replace("<strong>", "<strong data-ping-players>")}
      ${trackerStat("Peak Players", tracker?.maxPlayersEver ?? 0)}
      ${trackerStat("TPS", tracker?.tps && tracker.tps > 0 ? tracker.tps.toFixed(2) : "Waiting")}
      ${trackerStat("Ping", tracker?.pingMs ? `${tracker.pingMs}ms API / ${tracker.averagePlayerPingMs || 0}ms avg` : "Waiting")}
      ${trackerStat("Uptime", tracker?.uptimeMs ? formatDuration(tracker.uptimeMs) : "Waiting")}
      ${trackerStat("Last Restart", tracker?.lastRestartAt ? formatLongDateTime(tracker.lastRestartAt) : "Unknown")}
      ${trackerStat("Last Crash", tracker?.lastCrashAt ? formatLongDateTime(tracker.lastCrashAt) : "None reported")}
      ${tracker?.extra?.mspt !== undefined ? trackerStat("MSPT", `${tracker.extra.mspt.toFixed(1)}ms`) : ""}
      ${tracker?.extra?.memoryMaxMb ? trackerStat("Memory", `${Math.round(tracker.extra.memoryUsedMb || 0)} / ${Math.round(tracker.extra.memoryMaxMb)} MB`) : ""}
      ${tracker?.extra?.loadedChunks !== undefined ? trackerStat("Chunks / Entities", `${tracker.extra.loadedChunks} / ${tracker.extra.entities ?? 0}`) : ""}
      ${tracker?.extra?.uniquePlayers ? trackerStat("Unique Players", tracker.extra.uniquePlayers) : ""}
      <details class="panel tracker-players" ${players.length ? "open" : ""}>
        <summary>Players Online (${players.length})</summary>
        <div class="player-list">
          ${players.length ? players.map((player) => `<a href="${profileHref(player.username)}"><img class="avatar" src="${avatar(player.username, 32)}" alt=""><strong>${escapeHtml(player.username)}</strong><small>${escapeHtml(player.rank || "Member")}</small></a>`).join("") : `<p>No players online.</p>`}
        </div>
      </details>
    </section>
  `;
}

function trackerFor(mode) {
  const keys = [mode.serverName, mode.ip, mode.name, mode.id].map(slug);
  const matches = state.servers.filter((server) => server.role !== "hub").filter((server) => keys.includes(slug(server.gamemodeId)) || keys.includes(slug(server.name)) || keys.includes(slug(server.ip)) || keys.includes(slug(server.id)));
  return matches.sort((a, b) => new Date(b.lastHeartbeatAt || 0) - new Date(a.lastHeartbeatAt || 0))[0];
}

function trackerStat(label, value) {
  return `<article class="panel tracker-stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`;
}

function community() {
  return `
    <section class="section-head"><h1>Community</h1><p>Chat with other players, get support and keep up with updates.</p></section>
    <section class="community-layout">
      <article class="welcome" style="grid-template-columns:1fr">
        <div>
          <h2>Discord, forums, and server updates.</h2>
          <p>Chat with players, share media, make suggestions, and keep up with what is happening on IconRealms.</p>
          <div class="chips"><a class="chip" href="${pageUrl("forums")}">Forums</a><a class="chip" href="${pageUrl("news")}">News</a><a class="chip" href="${pageUrl("staff")}">Staff</a></div>
        </div>
      </article>
      ${discordFrame()}
    </section>
  `;
}

function supporters() {
  const data = state.supporters || config.supporters || {};
  return `
    <section class="section-head"><h1>${escapeHtml(data.title || "Supporters")}</h1><p>${escapeHtml(data.intro || "")}</p></section>
    <section class="supporter-podium">
      ${(data.podium || []).map((person, index) => supporterPodium(person, index)).join("")}
    </section>
    <section class="supporter-carousel panel">
      <h2>${escapeHtml(data.customersTitle || "Customers")}</h2>
      <div class="supporter-track">
        ${(data.customers || []).map((username) => supporterMini(username)).join("")}
      </div>
    </section>
  `;
}

function supporterPodium(person, index) {
  const places = ["first", "second", "third"];
  return `<a class="panel podium-card ${places[index] || ""}" href="${profileHref(person.username)}"><span>#${index + 1}</span><img src="${avatar(person.username, 96)}" alt=""><strong>${escapeHtml(person.username)}</strong><small>Spent: ${escapeHtml(person.spent)}</small></a>`;
}

function supporterMini(username) {
  return `<a class="customer-card" href="${profileHref(username)}"><img class="avatar" src="${avatar(username, 48)}" alt=""><strong>${escapeHtml(username)}</strong><small>View profile</small></a>`;
}

function staff() {
  const username = new URLSearchParams(location.search).get("user");
  if (username) return staffProfile(username);
  const featured = staffOfMonthCard();
  return `
    <section class="section-head"><h1>Staff team</h1><p>The people who build, run and moderate IconRealms.</p></section>
    ${featured}
    <section class="staff-board">
      ${config.staffRanks.map(([rank, color]) => {
        const people = state.staff.filter((person) => person.rank === rank);
        if (!people.length) return "";
        return `<div><h2 class="rank-title" style="color:${color}">${rank}</h2><div class="staff-grid">${people.map((person) => staffCard(person, color)).join("")}</div></div>`;
      }).join("")}
    </section>
  `;
}

function staffOfMonthCard() {
  const pick = state.staffOfMonth;
  if (!pick?.username) return "";
  const person = state.staff.find((item) => sameUser(item.username, pick.username)) || pick;
  const rank = config.staffRanks.find(([name]) => name === person.rank);
  return `
    <section class="staff-month-wrap">
      <a class="panel staff-month-card" href="${staffHref(person.username)}">
        
        <img src="${person.avatar || avatar(person.username, 128)}" alt="">
        <div>
          <p class="kicker">Staff Of The Month</p>
          <h2>${escapeHtml(person.username)}</h2>
          <span class="rank-pill" style="display:inline-block;background:${rank?.[1] || "#5865f2"}">${escapeHtml(person.rank || "Staff")}</span>
          ${pick.message ? `<p>${escapeHtml(pick.message)}</p>` : `<p>Recognized by the IconRealms team.</p>`}
        </div>
      </a>
    </section>
  `;
}

function staffProfile(username) {
  const person = state.staff.find((item) => item.username.toLowerCase() === username.toLowerCase());
  if (!person) return `<section class="panel composer"><h1>Staff member not found</h1></section>`;
  const rank = config.staffRanks.find(([name]) => name === person.rank);
  return `
    <article class="panel profile-card">
      <img src="${skinBody(person.username)}" alt="">
      <div>
        <p class="kicker">${escapeHtml(person.rank)}</p>
        <h1>${escapeHtml(person.username)}</h1>
        <p>${escapeHtml(person.bio || "")}</p>
        <h2>Friends</h2>
        <div class="chips">${person.friends?.length ? person.friends.map((friend) => `<a class="chip" href="${staffHref(friend)}">${escapeHtml(friend)}</a>`).join("") : `<span class="chip">No friends listed yet</span>`}</div>
        <p style="margin-top:18px"><span class="rank-pill" style="display:inline-block;background:${rank?.[1] || "#5865f2"}">${escapeHtml(person.rank)}</span></p>
      </div>
    </article>
  `;
}

function profile() {
  const requested = new URLSearchParams(location.search).get("user");
  const profileUser = requested
    ? state.users.find((user) => sameUser(user.username, requested))
    : state.user;
  if (requested && !profileUser) return publicMinecraftProfile(requested);
  if (!profileUser) {
    if (!state.user) return `<section class="panel composer"><h1>Login Required</h1><p>You need to log in before viewing profiles.</p><a class="btn" href="${pageUrl("login")}">Login</a></section>`;
    return `<section class="panel composer"><h1>User not found</h1></section>`;
  }
  const isSelf = state.user && sameUser(state.user.username, profileUser.username);
  const isFriend = state.user && (state.user.friends || []).some((name) => sameUser(name, profileUser.username));
  const follows = state.user && (state.user.following || []).some((name) => sameUser(name, profileUser.username));
  const hasRequest = state.user && (state.user.friendRequests || []).some((name) => sameUser(name, profileUser.username));
  const profileDms = state.dms.filter((dm) => dm.participants.some((name) => sameUser(name, profileUser.username)));
  return `
    <article class="panel profile-hero-card">
      <div class="profile-avatar-ring"><img src="${profileUser.avatar || avatar(profileUser.username, 128)}" alt=""></div>
      <div class="profile-main">
        <p class="kicker">${escapeHtml(statusLine(profileUser))}</p>
        <h1>${escapeHtml(profileUser.username)}</h1>
        <h2 class="player-rank">${escapeHtml(profileUser.rank || "Member")}</h2>
        <p>${escapeHtml(profileUser.bio || "No bio yet.")}</p>
        <div class="profile-meta">
          <span>Joined ${escapeHtml(formatLongDate(profileUser.joinedAt || profileUser.createdAt))}</span>
          <span>${(profileUser.followers || []).length} followers</span>
          <span>${(profileUser.friends || []).length} friends</span>
        </div>
        <div class="profile-actions">
          ${isSelf ? `<button class="btn secondary" id="logoutBtn">Logout</button>` : ""}
          ${state.user && !isSelf ? `<button class="btn secondary" data-social-action="${follows ? "unfollow" : "follow"}" data-username="${escapeHtml(profileUser.username)}">${follows ? "Unfollow" : "Follow"}</button>` : ""}
          ${state.user && !isSelf && !isFriend ? `<button class="btn secondary" data-social-action="friend-request" data-username="${escapeHtml(profileUser.username)}">Add Friend</button>` : ""}
          ${state.user && hasRequest ? `<button class="btn secondary" data-social-action="accept-friend" data-username="${escapeHtml(profileUser.username)}">Accept Friend</button>` : ""}
          ${state.user && hasRequest ? `<button class="btn secondary" data-social-action="deny-friend" data-username="${escapeHtml(profileUser.username)}">Deny Friend</button>` : ""}
          ${state.user && !isSelf && isFriend ? `<button class="btn secondary" data-social-action="remove-friend" data-username="${escapeHtml(profileUser.username)}">Remove Friend</button>` : ""}
          ${state.user && !isSelf && isFriend ? `<button class="btn secondary" data-open-dm="${escapeHtml(profileUser.username)}">Message</button>` : ""}
        </div>
      </div>
    </article>
    ${profileStats(profileUser)}
    ${isSelf && (profileUser.friendRequests || []).length ? `
      <section class="panel forum-section" style="width:min(900px,100%)">
        <h2>Friend Requests</h2>
        <div class="friend-request-list">
          ${profileUser.friendRequests.map((name) => `<div><a href="${profileHref(name)}">${escapeHtml(name)}</a><span><button class="btn secondary" data-social-action="accept-friend" data-username="${escapeHtml(name)}">Accept</button><button class="btn secondary" data-social-action="deny-friend" data-username="${escapeHtml(name)}">Deny</button></span></div>`).join("")}
        </div>
      </section>
    ` : ""}
    <section class="panel forum-section" style="width:min(900px,100%)">
      <h2>Friends</h2>
      <div class="relationship-list">${(profileUser.friends || []).length ? profileUser.friends.map((name) => `<a class="chip" href="${profileHref(name)}">${escapeHtml(name)}</a>`).join("") : `<span class="chip">No friends yet</span>`}</div>
      <h2>Followers</h2>
      <div class="relationship-list">${(profileUser.followers || []).length ? profileUser.followers.map((name) => `<a class="chip" href="${profileHref(name)}">${escapeHtml(name)}</a>`).join("") : `<span class="chip">No followers yet</span>`}</div>
    </section>
    ${isSelf ? `
      <section class="panel forum-section" style="width:min(900px,100%)">
        <form class="composer" id="bioForm">
          <textarea name="bio" placeholder="Customize your bio">${escapeHtml(profileUser.bio || "")}</textarea>
          <button class="btn">Save Bio</button>
        </form>
      </section>
    ` : ""}
    ${state.user && !isSelf && isFriend ? `
      <section class="panel forum-section" style="width:min(900px,100%)">
        <h2>Direct Message</h2>
        <form class="composer" id="dmForm">
          <input type="hidden" name="username" value="${escapeHtml(profileUser.username)}">
          <textarea name="message" placeholder="Message ${escapeHtml(profileUser.username)}" required></textarea>
          <button class="btn">Send DM</button>
        </form>
        <div class="composer">${profileDms.flatMap((dm) => dm.messages || []).map((message) => `<p><strong>${escapeHtml(message.from)}:</strong> ${escapeHtml(message.body)}</p>`).join("") || `<p>No messages yet.</p>`}</div>
      </section>
    ` : ""}
  `;
}

function publicMinecraftProfile(username) {
  return `
    <article class="panel profile-card">
      <img src="${avatar(username, 160)}" alt="">
      <div>
        <p class="kicker">Public Profile</p>
        <h1>${escapeHtml(username)}</h1>
        <h2 class="player-rank">Supporter</h2>
        <p>This player has not linked a website account yet.</p>
        <div class="chips"><span class="chip">Minecraft profile</span></div>
      </div>
    </article>
  `;
}

function profileStats(profileUser) {
  const statGroups = Object.values(profileUser.statsByServer || {});
  const cards = config.gamemodes.map((mode) => {
    const modeId = mode.id || slug(mode.name);
    const group = statGroups.find((item) => sameStatSource(item, mode));
    const fields = (config.profileStats || []).filter((field) => !field.gamemodeId || field.gamemodeId === modeId);
    const rows = group?.stats
      ? fields.map((field) => statRow(field.label, group.stats[field.key])).filter(Boolean).join("")
      : "";
    return `
      <details class="profile-stat-game" ${modeId === "icongens" ? "open" : ""}>
        <summary>
          <span>${escapeHtml(mode.name)}</span>
          <small>${escapeHtml(group?.serverName || mode.ip || mode.serverName || "No data yet")}</small>
        </summary>
        <div class="profile-stat-rows">
          ${rows || `<p>No stats for this player.</p>`}
          ${group?.updatedAt ? `<small>Updated ${escapeHtml(relativeTime(group.updatedAt))} ago</small>` : ""}
        </div>
      </details>
    `;
  }).join("");
  return `
    <section class="panel profile-stats-panel">
      <div class="profile-tabs">
        <details open>
          <summary>Stats</summary>
          <div class="profile-stat-list">${cards}</div>
        </details>
      </div>
    </section>
  `;
}

function sameStatSource(group, mode) {
  if (!group) return false;
  const keys = [group.gamemodeId, group.serverId, group.serverName, group.serverIp].map(slug);
  const modeKeys = [mode.id, mode.name, mode.serverName, mode.ip].map(slug);
  return keys.some((key) => key && modeKeys.includes(key));
}

function statRow(label, value) {
  if (value === undefined || value === null || value === "") return "";
  return `<div><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
}

function admin() {
  if (!state.user?.isAdmin) return `<section class="panel composer"><h1>Access denied</h1><p>You need an administrator account to open this page.</p><a class="btn" href="${pageUrl("login")}">Login</a></section>`;
  const supporterData = state.supporters || config.supporters || {};
  const monthPick = state.staffOfMonth;
  return `
    <section class="section-head"><h1>Admin console</h1></section>
    <section class="panel admin-card live-console" id="adminConsoleRoot">
      <div class="console-head">
        <h2>Server console</h2>
        <select id="consoleServer" aria-label="Server"><option value="">Waiting for servers…</option></select>
        <span class="console-state" id="consoleState"></span>
      </div>
      <pre class="console-log" id="consoleLog" tabindex="0"></pre>
      <form id="consoleForm" class="console-form" autocomplete="off">
        <span aria-hidden="true">&gt;</span>
        <input name="command" placeholder="Run a console command, e.g. say Hello or lp user Steve parent add vip" aria-label="Console command">
        <button class="btn">Send</button>
      </form>
      <p class="admin-note">Commands run as the server console. Each server needs the IconConsole plugin installed. ↑/↓ for command history.</p>
    </section>
    <section class="panel admin-card admin-store" id="adminStoreRoot"><h2>Store</h2><p class="admin-note">Loading store…</p></section>
    <section class="admin-grid admin-console">
      <article class="panel admin-card">
        <h2>Staff Page</h2>
        <form id="staffForm">
          <input name="username" placeholder="Username" required>
          <select name="rank">${config.staffRanks.map(([rank]) => `<option value="${rank}">${escapeHtml(rank)}</option>`).join("")}</select>
          <input name="bio" placeholder="Bio">
          <input name="friends" placeholder="Friends, comma separated">
          <button class="btn">Add / Update Staff</button>
        </form>
        <form id="staffMonthForm" class="staff-month-admin">
          <select name="username" required>
            <option value="">Staff of the month</option>
            ${state.staff.map((person) => `<option value="${escapeHtml(person.username)}" ${sameUser(person.username, monthPick?.username) ? "selected" : ""}>${escapeHtml(person.username)} - ${escapeHtml(person.rank)}</option>`).join("")}
          </select>
          <input name="message" placeholder="Short message, optional" value="${escapeHtml(monthPick?.message || "")}">
          <button class="btn">Set Staff Of The Month</button>
        </form>
        ${monthPick?.username ? `<button class="btn danger" type="button" id="deleteStaffMonth">Delete Staff Of The Month</button>` : ""}
        <div class="admin-list">${state.staff.map((person) => `<button class="btn secondary" data-remove-staff="${escapeHtml(person.username)}">Remove ${escapeHtml(person.username)}</button>`).join("")}</div>
      </article>
      <article class="panel admin-card admin-card-wide">
        <h2>Forums</h2>
        <form id="adminThreadForm">
          <select name="boardId">${state.boards.map((board) => `<option value="${board.id}">${escapeHtml(board.name)}</option>`).join("")}</select>
          <input name="title" placeholder="Post title" required>
          <textarea name="body" placeholder="Post body" required></textarea>
          ${mediaField("images")}
          <label class="inline-check"><input type="checkbox" name="announcement" value="true"> Post Announcement</label>
          <label class="inline-check"><input type="checkbox" name="newsletter" value="true"> Post Newsletter</label>
          <button class="btn">Add Forum Post</button>
        </form>
        <div class="admin-list">${state.boards.map((board) => `<button class="btn secondary" data-board="${board.id}" data-locked="${!board.locked}">${board.locked ? "Unlock" : "Lock"} ${escapeHtml(board.name)}</button>`).join("")}</div>
        <div class="admin-list">${state.threads.map((thread) => `<div class="admin-row"><strong>${escapeHtml(thread.title)}</strong><button class="btn secondary" data-thread-action="lock" data-thread="${thread.id}">${thread.locked ? "Unlock" : "Lock"}</button><button class="btn secondary" data-thread-action="announce" data-thread="${thread.id}">Announce</button><button class="btn secondary" data-thread-action="newsletter" data-thread="${thread.id}">Newsletter</button><button class="btn danger" data-thread-action="delete" data-thread="${thread.id}">Delete</button></div>`).join("")}</div>
      </article>
      <article class="panel admin-card">
        <h2>Users</h2>
        <form id="banForm" class="admin-user-form">
          <select name="username" required>
            <option value="">Select user</option>
            ${state.accounts.map((account) => `<option value="${escapeHtml(account.username)}">${escapeHtml(account.username)}${account.banned ? " (banned)" : ""}</option>`).join("")}
          </select>
          <select name="banned">
            <option value="true">Ban selected user</option>
            <option value="false">Unban selected user</option>
          </select>
          <button class="btn danger">Apply User Action</button>
        </form>
        <div class="admin-note">${state.accounts.length} registered account${state.accounts.length === 1 ? "" : "s"} loaded.</div>
      </article>
      <article class="panel admin-card admin-card-wide">
        <h2>Supporters</h2>
        <form id="supporterTextForm">
          <input name="title" placeholder="Supporter page title" value="${escapeHtml(supporterData.title || "")}">
          <input name="intro" placeholder="Intro text" value="${escapeHtml(supporterData.intro || "")}">
          <input name="customersTitle" placeholder="Customer carousel title" value="${escapeHtml(supporterData.customersTitle || "")}">
          <button class="btn">Save Supporter Text</button>
        </form>
        <form id="supporterPodiumForm">
          <select name="place"><option value="1">1st Place</option><option value="2">2nd Place</option><option value="3">3rd Place</option></select>
          <input name="username" placeholder="Player username" required>
          <input name="spent" placeholder="Spent amount, ex: 177.31 USD" required>
          <button class="btn">Save Podium Player</button>
        </form>
        <form id="supporterCustomerForm">
          <input name="username" placeholder="Add customer username" required>
          <button class="btn">Add Customer</button>
        </form>
        <div class="admin-list supporter-admin-list">
          ${(supporterData.podium || []).map((person, index) => `<div class="admin-row"><strong>#${index + 1} ${escapeHtml(person.username)}</strong><span>${escapeHtml(person.spent)}</span></div>`).join("")}
          ${(supporterData.customers || []).map((name) => `<button class="btn secondary" data-remove-supporter="${escapeHtml(name)}">Remove ${escapeHtml(name)}</button>`).join("")}
        </div>
      </article>
      ${adminGamemodesCard()}
      <article class="panel admin-card admin-card-wide ad-admin-card">
        <h2>Ad Campaigns</h2>
        <p class="admin-note">Ads appear occasionally in a corner of the website. Visitors can close each one after the delay you set.</p>
        <form id="adForm" class="ad-admin-form">
          <input name="name" placeholder="Campaign name (internal)" required>
          <input name="text" placeholder="Display text">
          <input name="linkUrl" placeholder="Link URL, https://...">
          <select name="placement">
            <option value="bottom-right">Bottom right</option>
            <option value="bottom-left">Bottom left</option>
            <option value="top-right">Top right</option>
            <option value="top-left">Top left</option>
            <option value="bottom-center">Bottom center</option>
            <option value="top-center">Top center</option>
          </select>
          <select name="mediaType">
            <option value="auto">Auto media type</option>
            <option value="image">Image</option>
            <option value="video">Video</option>
            <option value="audio">Audio</option>
          </select>
          <input name="mediaUrl" placeholder="Image, video, or audio URL">
          <input name="intervalSeconds" type="number" min="60" value="600" placeholder="Cooldown seconds">
          <input name="closeDelaySeconds" type="number" min="1" max="10" value="1" placeholder="Close delay seconds">
          <label class="inline-check"><input type="checkbox" name="enabled" checked> Enabled</label>
          <button class="btn">Add Campaign</button>
        </form>
        <div class="admin-list ad-admin-list">
          ${(state.ads || []).length ? state.ads.map((ad) => `
            <div class="admin-row ad-admin-row">
              <span class="ad-preview-swatch">${ad.mediaUrl ? adMedia({ ...ad, text: "" }) : ""}</span>
              <div>
                <strong>${escapeHtml(ad.name || "Untitled campaign")}</strong>
                <small>${escapeHtml(ad.text || "No display text")} / ${escapeHtml(ad.placement || "bottom-right")} / every ${escapeHtml(ad.intervalSeconds || 600)}s</small>
              </div>
              <button class="btn secondary" data-ad-toggle="${escapeHtml(ad.id)}" data-ad-enabled="${ad.enabled === false ? "true" : "false"}">${ad.enabled === false ? "Enable" : "Disable"}</button>
              <button class="btn danger" data-ad-delete="${escapeHtml(ad.id)}">Delete</button>
            </div>
          `).join("") : `<p class="admin-note">No ad campaigns yet.</p>`}
        </div>
      </article>
    </section>
  `;
}

function adminGamemodesCard() {
  const statusOptions = (selected) => [["released", "Released"], ["development", "In Development"], ["maintenance", "Maintenance"]]
    .map(([value, label]) => `<option value="${value}" ${value === selected ? "selected" : ""}>${label}</option>`).join("");
  const fields = (mode = {}) => `
    <input name="name" placeholder="Name, ex: IconGens" value="${escapeHtml(mode.name || "")}" required>
    <input name="serverName" placeholder="Server name (as IconStats reports it)" value="${escapeHtml(mode.serverName || "")}">
    <input name="ip" placeholder="IP / hostname, ex: icongens.pulsedmc.net" value="${escapeHtml(mode.ip || "")}">
    <input name="port" type="number" min="1" max="65535" placeholder="Port (blank = default / SRV)" value="${escapeHtml(mode.port || "")}">
    <select name="status">${statusOptions(modeStatus(mode))}</select>
    <input name="description" placeholder="Short description" value="${escapeHtml(mode.description || "")}">`;
  const modes = config.gamemodes || [];
  return `
    <article class="panel admin-card admin-card-wide gamemode-admin-card">
      <h2>Gamemodes</h2>
      <p class="admin-note">Shown on the home page, the Gamemodes page and the store. Leave the port blank unless the server is not on 25565 (SRV records still work when it's blank).</p>
      <div class="admin-list gamemode-admin-list">
        ${modes.length ? modes.map((mode, index) => `
          <form class="gamemode-admin-form" data-gamemode-form="${escapeHtml(mode.id)}">
            <div class="gamemode-admin-head">
              <strong>${escapeHtml(mode.name)}</strong>
              <span class="mode-tag ${modeTagClass(mode)}">${escapeHtml(mode.tag)}</span>
              <small>ID: ${escapeHtml(mode.id)}</small>
            </div>
            ${fields(mode)}
            <div class="gamemode-admin-actions">
              <button class="btn">Save</button>
              <button class="btn secondary" type="button" data-gamemode-move="up" data-gamemode-id="${escapeHtml(mode.id)}" ${index === 0 ? "disabled" : ""}>Move up</button>
              <button class="btn secondary" type="button" data-gamemode-move="down" data-gamemode-id="${escapeHtml(mode.id)}" ${index === modes.length - 1 ? "disabled" : ""}>Move down</button>
              <button class="btn danger" type="button" data-gamemode-delete="${escapeHtml(mode.id)}" data-gamemode-name="${escapeHtml(mode.name)}">Remove</button>
            </div>
          </form>`).join("") : `<p class="admin-note">No gamemodes yet.</p>`}
      </div>
      <h3>Add gamemode</h3>
      <form class="gamemode-admin-form" id="gamemodeCreateForm">
        <input name="id" placeholder="ID for links/store, ex: iconkits (can't be changed later)" pattern="[A-Za-z0-9_-]{2,32}">
        ${fields({ status: "development" })}
        <div class="gamemode-admin-actions"><button class="btn">Add Gamemode</button></div>
      </form>
    </article>`;
}

function gamemodeFormBody(form) {
  return {
    name: form.name.value,
    serverName: form.serverName.value,
    ip: form.ip.value,
    port: form.port.value,
    status: form.status.value,
    description: form.description.value
  };
}

function privacy() {
  const name = escapeHtml(config.brand.name);
  return `
    <article class="panel prose">
      <h1>Privacy policy</h1>
      <p class="muted">Last updated December 2026</p>
      <h2>What we collect</h2>
      <p>When you register in-game or on this website, ${name} stores your Minecraft username and UUID, your email address, a salted hash of your password (never the password itself), and your in-game rank and gameplay statistics reported by our servers.</p>
      <p>If you use the forums, profile or messaging features we store the posts, replies, bio, friends, followers and direct messages you create.</p>
      <h2>How we use it</h2>
      <p>This information is used to link your Minecraft account to the website, let you log in, show your public profile and statistics, run the forums, and moderate the community. We do not sell your data.</p>
      <h2>Cookies</h2>
      <p>We use a single login cookie to keep you signed in, and your browser's local storage to remember your theme choice. The Discord widget and player avatars are loaded from Discord and mc-heads.net, which may receive your IP address.</p>
      <h2>Purchases</h2>
      <p>Store purchases are handled by Tebex. Payment details are processed by Tebex and never reach our servers.</p>
      <h2>Your choices</h2>
      <p>You can ask a staff member on our Discord to correct or delete your account data at any time.</p>
    </article>
  `;
}

function bindPageActions() {
  bindMediaFields();
  bindForm("loginForm", "/api/auth/login", () => location.href = pageUrl("profile"));
  bindForm("signupForm", "/api/auth/signup", () => location.href = pageUrl("profile"));
  bindForm("threadForm", "/api/forums/threads", () => location.reload(), (form) => ({
    boardId: form.boardId.value,
    title: form.title.value,
    body: form.body.value,
    images: splitImages(form.images?.value)
  }));
  bindForm("replyForm", "/api/forums/reply", () => location.reload(), (form) => ({
    threadId: form.threadId.value,
    body: form.body.value,
    images: splitImages(form.images?.value)
  }));
  bindForm("staffForm", "/api/admin/staff", () => location.reload(), (form) => ({
    username: form.username.value,
    rank: form.rank.value,
    bio: form.bio.value,
    friends: form.friends.value.split(",").map((item) => item.trim()).filter(Boolean)
  }));
  bindForm("staffMonthForm", "/api/admin/staff-month", () => location.reload(), (form) => ({
    username: form.username.value,
    message: form.message.value
  }));
  bindForm("adminThreadForm", "/api/admin/forums", () => location.reload(), (form) => ({
    boardId: form.boardId.value,
    title: form.title.value,
    body: form.body.value,
    images: splitImages(form.images?.value),
    announcement: form.announcement.checked,
    newsletter: form.newsletter.checked
  }));
  bindForm("bioForm", "/api/user/profile", () => location.reload(), (form) => ({
    bio: form.bio.value
  }));
  bindForm("banForm", "/api/admin/users", () => location.reload(), (form) => ({ username: form.username.value, banned: form.banned.value === "true" }));
  bindForm("supporterTextForm", "/api/admin/supporters", () => location.reload(), (form) => ({
    title: form.title.value,
    intro: form.intro.value,
    customersTitle: form.customersTitle.value
  }));
  bindForm("supporterPodiumForm", "/api/admin/supporters", () => location.reload(), (form) => ({
    action: "podium",
    place: form.place.value,
    username: form.username.value,
    spent: form.spent.value
  }));
  bindForm("supporterCustomerForm", "/api/admin/supporters", () => location.reload(), (form) => ({
    action: "add-customer",
    username: form.username.value
  }));
  bindForm("adForm", "/api/admin/ads", () => location.reload(), (form) => ({
    name: form.name.value,
    text: form.text.value,
    linkUrl: form.linkUrl.value,
    mediaUrl: form.mediaUrl.value,
    mediaType: form.mediaType.value,
    placement: form.placement.value,
    showOn: "website",
    intervalSeconds: form.intervalSeconds.value,
    closeDelaySeconds: form.closeDelaySeconds.value,
    enabled: form.enabled.checked
  }));

  bindForm("gamemodeCreateForm", "/api/admin/gamemodes", () => location.reload(), (form) => ({ action: "create", id: form.id.value, ...gamemodeFormBody(form) }));
  document.querySelectorAll("[data-gamemode-form]").forEach((form) => form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = await api("/api/admin/gamemodes", { action: "update", id: form.dataset.gamemodeForm, ...gamemodeFormBody(form) }, "PATCH");
    if (result.ok) return location.reload();
    alert(result.error || "Could not save gamemode.");
  }));
  document.querySelectorAll("[data-gamemode-move]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/gamemodes", { action: "move", id: button.dataset.gamemodeId, direction: button.dataset.gamemodeMove }, "PATCH");
    location.reload();
  }));
  document.querySelectorAll("[data-gamemode-delete]").forEach((button) => button.addEventListener("click", async () => {
    if (!confirm(`Remove ${button.dataset.gamemodeName}? Store packages for this gamemode will stop showing until you add it back with the same ID.`)) return;
    await api("/api/admin/gamemodes", { action: "delete", id: button.dataset.gamemodeDelete }, "DELETE");
    location.reload();
  }));
  document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    await api("/api/auth/logout", {});
    location.href = pageUrl("home");
  });
  document.querySelectorAll("[data-remove-staff]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/staff", { username: button.dataset.removeStaff }, "DELETE");
    location.reload();
  }));
  document.getElementById("deleteStaffMonth")?.addEventListener("click", async () => {
    await api("/api/admin/staff-month", {}, "DELETE");
    location.reload();
  });
  document.querySelectorAll("[data-board]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/boards", { boardId: button.dataset.board, locked: button.dataset.locked === "true" }, "PATCH");
    location.reload();
  }));
  document.querySelectorAll("[data-thread-action]").forEach((button) => button.addEventListener("click", async () => {
    const method = button.dataset.threadAction === "delete" ? "DELETE" : "PATCH";
    await api("/api/admin/forums", { threadId: button.dataset.thread, action: button.dataset.threadAction }, method);
    location.reload();
  }));
  document.querySelectorAll("[data-ban]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/users", { username: button.dataset.ban, banned: button.dataset.banned === "true" }, "PATCH");
    location.reload();
  }));
  document.querySelectorAll("[data-remove-supporter]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/supporters", { action: "remove-customer", username: button.dataset.removeSupporter }, "PATCH");
    location.reload();
  }));
  document.querySelectorAll("[data-ad-toggle]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/ads", { action: "toggle", id: button.dataset.adToggle, enabled: button.dataset.adEnabled === "true" }, "PATCH");
    location.reload();
  }));
  document.querySelectorAll("[data-ad-delete]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/admin/ads", { action: "delete", id: button.dataset.adDelete }, "DELETE");
    location.reload();
  }));
  document.querySelectorAll("[data-delete-thread]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/forums/delete", { threadId: button.dataset.deleteThread }, "DELETE");
    location.href = pageUrl("forums");
  }));
  document.querySelectorAll("[data-social-action]").forEach((button) => button.addEventListener("click", async () => {
    await api("/api/user/social", { action: button.dataset.socialAction, username: button.dataset.username });
    location.reload();
  }));
  document.querySelectorAll("[data-open-dm]").forEach((button) => button.addEventListener("click", async () => {
    await openDmDrawer(button.dataset.openDm);
  }));
  document.querySelectorAll("[data-copy-ip]").forEach((button) => button.addEventListener("click", async () => {
    const original = button.dataset.label || button.textContent;
    button.dataset.label = original;
    try { await navigator.clipboard?.writeText(button.dataset.copyIp); } catch {}
    button.textContent = "IP copied!";
    setTimeout(() => { button.textContent = original; }, 1400);
  }));
  bindForm("dmForm", "/api/user/social", () => location.reload(), (form) => ({
    action: "dm",
    username: form.username.value,
    message: form.message.value
  }));
}

async function openDmDrawer(username = "") {
  const drawer = document.getElementById("dmDrawer");
  if (!drawer || !state.user) return;
  drawer.classList.add("open");
  await refreshDms();
  if (username) {
    activeDmUser = username;
    await renderDmChat();
  } else {
    renderDmList();
  }
}

function closeDmDrawer() {
  document.getElementById("dmDrawer")?.classList.remove("open");
  activeDmUser = "";
}

async function refreshDms() {
  const result = await api("/api/user/dms", { action: "list" });
  if (result.ok) state.dms = result.conversations || [];
}

function renderDmList() {
  activeDmUser = "";
  const body = document.getElementById("dmBody");
  const title = document.getElementById("dmTitle");
  const compose = document.getElementById("dmCompose");
  if (!body || !title) return;
  title.textContent = "Direct Messages";
  if (compose) compose.style.display = "none";
  body.innerHTML = state.dms.length ? state.dms.map((dm) => {
    const other = dm.other || dm.participants?.find((name) => !sameUser(name, state.user.username)) || "Unknown";
    const last = dm.lastMessage;
    const label = last ? `${sameUser(last.from, state.user.username) ? "You" : other}: "${last.body}"` : "Open chat";
    return `<button class="dm-row" type="button" data-dm-user="${escapeHtml(other)}"><img class="avatar" src="${avatar(other, 40)}" alt=""><span><strong>${escapeHtml(other)}</strong><small>${escapeHtml(label)}</small></span></button>`;
  }).join("") : `<p>No DMs yet. Open a friend's profile and press Message.</p>`;
  body.querySelectorAll("[data-dm-user]").forEach((button) => button.addEventListener("click", async () => {
    activeDmUser = button.dataset.dmUser;
    await renderDmChat();
  }));
}

async function renderDmChat() {
  const body = document.getElementById("dmBody");
  const title = document.getElementById("dmTitle");
  const compose = document.getElementById("dmCompose");
  if (!body || !title || !activeDmUser) return;
  title.textContent = activeDmUser;
  if (compose) compose.style.display = "grid";
  const result = await api("/api/user/dms", { action: "get", username: activeDmUser });
  const messages = result.conversation?.messages || [];
  body.innerHTML = `
    <div class="dm-chat">
      ${messages.length ? messages.map((message) => {
        const mine = sameUser(message.from, state.user.username);
        return `<div class="dm-bubble ${mine ? "me" : ""}"><strong>${mine ? "You" : escapeHtml(message.from)}</strong><p>${escapeHtml(message.body)}</p><small>${date(message.createdAt)}</small></div>`;
      }).join("") : `<p>No messages yet.</p>`}
    </div>
  `;
  body.scrollTop = body.scrollHeight;
}

async function sendDrawerDm() {
  const input = document.getElementById("dmInput");
  if (!input || !activeDmUser || !input.value.trim()) return;
  const result = await api("/api/user/dms", { action: "send", username: activeDmUser, message: input.value.trim() });
  if (!result.ok) {
    input.value = result.error || "Failed to send";
    return;
  }
  input.value = "";
  await refreshDms();
  await renderDmChat();
}

function bindForm(id, url, success, serialize) {
  const form = document.getElementById(id);
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const body = serialize ? serialize(form) : Object.fromEntries(new FormData(form).entries());
    const result = await api(url, body);
    if (result.ok) return success(result);
    let message = form.querySelector(".message") || document.getElementById("formMessage");
    if (!message) {
      message = document.createElement("p");
      message.className = "message";
      form.appendChild(message);
    }
    if (message) message.textContent = result.error || `Something went wrong. Tried ${apiUrl(url)}.`;
  });
}

async function api(url, body, method = "POST") {
  let res;
  try {
    res = await fetch(apiUrl(url), {
      method,
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
  } catch (error) {
    return { ok: false, error: `Could not reach the website API. ${error.message || ""}`.trim() };
  }
  const text = await res.text();
  const json = text ? parseJson(text) : {};
  return {
    ok: res.ok,
    error: json.error || (!res.ok ? text.slice(0, 180) || `Request failed (${res.status})` : undefined),
    ...json
  };
}

function apiUrl(path) {
  const base = String(config.api?.baseUrl || "").replace(/\/$/, "");
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (!base || isLocal || location.origin === base) return path;
  return `${base}${path}`;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function boardRow(board, threads) {
  const latest = threads.find((thread) => thread.boardId === board.id);
  return `
    <a class="board-row" href="${pageUrl("forums")}?board=${board.id}">
      <span class="forum-icon">${icon(board.locked ? "lock" : "chat")}</span>
      <div><strong>${escapeHtml(board.name)}</strong><small>${escapeHtml(board.description)}</small></div>
      <span class="board-count"><strong>${threads.filter((thread) => thread.boardId === board.id).length}</strong><small>threads</small></span>
      ${latest ? latestBlock(latest) : `<div class="latest empty"><small>No posts yet</small></div>`}
    </a>
  `;
}

function threadRow(thread) {
  return `
    <a class="thread-row" href="${pageUrl("forums")}?thread=${thread.id}">
      <img class="avatar" src="${avatar(thread.author, 48)}" alt="" loading="lazy">
      <div><strong>${escapeHtml(thread.title)}</strong><small>by ${escapeHtml(thread.author)} · ${date(thread.createdAt)}</small></div>
      <small>${thread.replies?.length || 0} replies</small>
    </a>
  `;
}

function latestBlock(thread) {
  return `<div class="latest"><img class="avatar" src="${avatar(thread.author, 44)}" alt="" loading="lazy"><span><strong>${escapeHtml(thread.title)}</strong><small>${escapeHtml(thread.author)} · ${date(thread.createdAt)}</small></span></div>`;
}

function newsCard(thread) {
  const board = (state.boards || []).find((item) => item.id === thread.boardId);
  return `
    <article class="panel news-card">
      <header class="news-head">
        <span class="badge">${escapeHtml(board?.name || "News")}</span>
        <h2><a href="${pageUrl("forums")}?thread=${encodeURIComponent(thread.id)}">${escapeHtml(stripMarks(thread.title))}</a></h2>
        <div class="byline"><img class="avatar" src="${avatar(thread.author, 40)}" alt="" loading="lazy"><a href="${profileHref(thread.author)}">${escapeHtml(thread.author)}</a><small>${formatLongDate(thread.createdAt)}</small></div>
      </header>
      <div class="rich-text">${renderRichText(thread.body)}</div>
      ${imageGrid(thread.images)}
    </article>
  `;
}

function stripMarks(value) {
  return String(value || "").replace(/\*\*|__|~~/g, "");
}

function feedPosts(feedName) {
  const feed = contentFeed(feedName);
  const limit = Number(feed.limit || 0);
  const posts = state.threads
    .filter((thread) => threadMatchesFeed(thread, feed))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return limit > 0 ? posts.slice(0, limit) : posts;
}

function contentFeed(feedName) {
  const defaults = {
    homeLatest: { boardIds: ["announcements"], includeAnnouncements: true, includeNewsletterFlag: false, limit: 1 },
    newsPage: { boardIds: ["newsletter"], includeAnnouncements: false, includeNewsletterFlag: true, limit: 20 },
    notifications: { boardIds: ["announcements", "rules"], includeAnnouncements: true, includeNewsletterFlag: false }
  };
  return { ...(defaults[feedName] || {}), ...(config.contentFeeds?.[feedName] || {}) };
}

function threadMatchesFeed(thread, feed) {
  const boardIds = feed.boardIds || [];
  if (boardIds.includes(thread.boardId)) return true;
  if (feed.includeAnnouncements && thread.announcement) return true;
  if (feed.includeNewsletterFlag && thread.newsletter) return true;
  return false;
}

function latestAnnouncement() {
  return feedPosts("homeLatest")[0] || null;
}

function allNotifications() {
  if (!state.user) return [];
  const following = state.user.following || [];
  const items = [];
  const notificationFeed = contentFeed("notifications");
  for (const thread of state.threads) {
    if (threadMatchesFeed(thread, notificationFeed)) {
      items.push({ type: "thread", title: thread.title, detail: `Official ${thread.boardId} post`, href: `${pageUrl("forums")}?thread=${thread.id}`, createdAt: thread.createdAt });
    } else if (following.some((name) => sameUser(name, thread.author))) {
      items.push({ type: "thread", title: thread.title, detail: `${thread.author} posted a thread`, href: `${pageUrl("forums")}?thread=${thread.id}`, createdAt: thread.createdAt });
    }
  }
  for (const dm of state.dms || []) {
    const last = dm.lastMessage || (dm.messages || [])[dm.messages?.length - 1];
    if (!last) continue;
    const other = dm.other || dm.participants?.find((name) => !sameUser(name, state.user.username)) || last.from;
    items.push({ type: "dm", user: other, mine: sameUser(last.from, state.user.username), title: `DM from ${sameUser(last.from, state.user.username) ? "you" : other}`, detail: `${sameUser(last.from, state.user.username) ? "You" : other}: "${last.body}"`, href: "#", createdAt: last.createdAt || dm.updatedAt });
  }
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const clearedAt = state.user.notificationClearedAt ? new Date(state.user.notificationClearedAt).getTime() : 0;
  const cutoff = Math.max(sevenDaysAgo, clearedAt || 0);
  return items
    .filter((item) => new Date(item.createdAt || 0).getTime() >= cutoff)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 12);
}

function unreadNotifications() {
  const seen = state.user?.lastNotificationSeenAt ? new Date(state.user.lastNotificationSeenAt).getTime() : 0;
  return allNotifications().filter((item) => new Date(item.createdAt || 0).getTime() > seen && !item.mine);
}

function unreadDmCount() {
  const seen = state.user?.lastNotificationSeenAt ? new Date(state.user.lastNotificationSeenAt).getTime() : 0;
  return allNotifications().filter((item) => item.type === "dm" && !item.mine && new Date(item.createdAt || 0).getTime() > seen).length;
}

function staffCard(person, color) {
  return `<a class="panel staff-card" href="${staffHref(person.username)}"><img src="${person.avatar || avatar(person.username, 96)}" alt=""><strong>${escapeHtml(person.username)}</strong><span class="rank-pill" style="background:${color}">${escapeHtml(person.rank)}</span></a>`;
}

function serverBox(status = config.brand.minecraftVersion) {
  return `<div class="panel server-box">
    <h2>Server status</h2>
    <button class="copy-ip" type="button" data-copy-ip="${escapeAttribute(config.brand.serverAddress)}">${escapeHtml(config.brand.serverAddress)}</button>
    <p><span class="status-led"></span><span data-server-status>${escapeHtml(status)}</span></p>
    <small>Java Edition ${escapeHtml(config.brand.minecraftVersion)} · click the IP to copy</small>
  </div>`;
}

function discordFrame() {
  return `<iframe class="discord-frame" src="https://discord.com/widget?id=${config.discord.guildId}&theme=${config.discord.theme}" width="350" height="500" loading="lazy" allowtransparency="true" frameborder="0" sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts" title="IconRealms Discord"></iframe>`;
}

function directTrail() {
  const params = new URLSearchParams(location.search);
  const labels = {
    home: "Home",
    login: "Login",
    signup: "Signup",
    forums: "Forums",
    news: "News",
    gamemodes: "Gamemodes",
    community: "Community",
    supporters: "Supporters",
    staff: "Staff",
    profile: "Profile",
    admin: "Admin",
    privacy: "Privacy",
    store: "Store",
    terms: "Terms of Sale"
  };
  const parts = [`<a href="${pageUrl("home")}">Home</a>`];
  if (page !== "home") parts.push(`<span>/</span><a href="${pageUrl(page)}">${labels[page] || page}</a>`);
  if (page === "forums" && params.get("board")) {
    const board = state.boards.find((item) => item.id === params.get("board"));
    parts.push(`<span>/</span><strong>${escapeHtml(board?.name || "Board")}</strong>`);
  }
  if (page === "forums" && params.get("thread")) {
    const thread = state.threads.find((item) => item.id === params.get("thread"));
    const board = state.boards.find((item) => item.id === thread?.boardId);
    if (board) parts.push(`<span>/</span><a href="${pageUrl("forums")}?board=${board.id}">${escapeHtml(board.name)}</a>`);
    if (thread) parts.push(`<span>/</span><strong>${escapeHtml(thread.title)}</strong>`);
  }
  if ((page === "staff" || page === "profile") && params.get("user")) {
    parts.push(`<span>/</span><strong>${escapeHtml(params.get("user"))}</strong>`);
  }
  return parts.join("");
}

async function loadGamemodePing() {
  const hero = document.querySelector("[data-mode-ping]");
  if (!hero) return;
  try {
    const data = await fetch(apiUrl("/api/server/gamemodes")).then((res) => res.json());
    const status = data.modes?.[hero.dataset.modePing];
    if (!status?.online) return;
    hero.querySelector("[data-ping-kicker]").textContent = "Server Online";
    const dot = hero.querySelector("[data-ping-dot]");
    dot.textContent = "Online";
    dot.classList.add("online");
    const players = document.querySelector("[data-ping-players]");
    if (players && status.players) players.textContent = `${status.players.online} / ${status.players.max}`;
  } catch {}
}

async function loadServerStatus() {
  const targets = document.querySelectorAll("[data-server-status]");
  if (!targets.length) return;
  try {
    serverStatusRequest ||= fetch(apiUrl("/api/server/status")).then((res) => res.json());
    const data = await serverStatusRequest;
    targets.forEach((target) => {
      target.textContent = !data.online ? "Server offline" : data.players ? `${data.players.online} player${data.players.online === 1 ? "" : "s"} online` : "Server online";
    });
    document.body.classList.toggle("server-online", Boolean(data.online));
  } catch {
    targets.forEach((target) => {
      target.textContent = "Server offline";
    });
  }
}

function renderRichText(value) {
  let html = escapeHtml(value || "");
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.+?)\*/g, "<em>$1</em>");
  html = html.replace(/~~(.+?)~~/g, "<s>$1</s>");
  html = html.replace(/\[color=(#[0-9a-fA-F]{3,6}|[a-zA-Z]+)\](.+?)\[\/color\]/g, '<span style="color:$1">$2</span>');
  html = html.replace(/\n/g, "<br>");
  return html;
}

function imageGrid(images) {
  if (!images || !images.length) return "";
  return `<div class="image-grid">${images.map((src) => mediaTag(src)).join("")}</div>`;
}

function isVideoUrl(url) {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(String(url || ""));
}

function mediaTag(url) {
  const src = escapeAttribute(url);
  if (isVideoUrl(url)) return `<video src="${src}" controls playsinline preload="metadata"></video>`;
  return `<a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="" loading="lazy"></a>`;
}

const UPLOAD_ACCEPT = "image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime";

function mediaField(name, value = "", { single = false } = {}) {
  return `
    <div class="media-field" data-media-field ${single ? "data-single" : ""}>
      <div class="media-row">
        <input name="${escapeAttribute(name)}" value="${escapeAttribute(value)}" placeholder="${single ? "Upload a file or paste an image/video URL" : "Upload images/videos or paste URLs, comma separated"}">
        <label class="btn secondary small media-upload">Upload<input type="file" accept="${UPLOAD_ACCEPT}" ${single ? "" : "multiple"} hidden></label>
      </div>
      <div class="media-previews"></div>
      <small class="media-status"></small>
    </div>`;
}

function bindMediaFields(root = document) {
  root.querySelectorAll("[data-media-field]").forEach((field) => {
    if (field.dataset.bound) return;
    field.dataset.bound = "1";
    const input = field.querySelector("input[name]");
    const fileInput = field.querySelector("input[type=file]");
    const previews = field.querySelector(".media-previews");
    const status = field.querySelector(".media-status");
    const single = field.hasAttribute("data-single");
    const form = field.closest("form");
    const refresh = () => {
      previews.innerHTML = splitImages(input.value).map((url) => `
        <div class="media-thumb">
          ${isVideoUrl(url) ? `<video src="${escapeAttribute(url)}" muted preload="metadata"></video><span class="media-badge">Video</span>` : `<img src="${escapeAttribute(url)}" alt="">`}
          <button type="button" class="media-remove" data-url="${escapeAttribute(url)}" aria-label="Remove">&times;</button>
        </div>`).join("");
    };
    input.addEventListener("input", refresh);
    previews.addEventListener("click", (event) => {
      const button = event.target.closest(".media-remove");
      if (!button) return;
      input.value = splitImages(input.value).filter((url) => url !== button.dataset.url).join(", ");
      refresh();
    });
    fileInput.addEventListener("change", async () => {
      const files = [...fileInput.files];
      fileInput.value = "";
      if (!files.length) return;
      const submit = form?.querySelectorAll("button:not([type=button])") || [];
      submit.forEach((button) => button.disabled = true);
      status.classList.remove("error");
      try {
        for (const file of single ? files.slice(0, 1) : files) {
          const isVideo = file.type.startsWith("video/");
          const limit = isVideo ? 95 : 10;
          if (file.size > limit * 1024 * 1024) throw new Error(`${file.name} is too big (max ${limit} MB for ${isVideo ? "videos" : "images"}).`);
          const result = await uploadFile(file, (pct) => status.textContent = `Uploading ${file.name}… ${pct}%`);
          input.value = single ? result.url : [...splitImages(input.value), result.url].join(", ");
          refresh();
        }
        status.textContent = "";
      } catch (error) {
        status.textContent = error.message || "Upload failed.";
        status.classList.add("error");
      } finally {
        submit.forEach((button) => button.disabled = false);
      }
    });
    refresh();
  });
}

function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", apiUrl("/api/uploads"));
    xhr.withCredentials = true;
    xhr.setRequestHeader("content-type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100)); };
    xhr.onload = () => {
      const json = parseJson(xhr.responseText || "");
      if (xhr.status >= 200 && xhr.status < 300 && json.url) return resolve(json);
      reject(new Error(json.error || (xhr.status === 413 ? "That file is too big." : `Upload failed (${xhr.status}).`)));
    };
    xhr.onerror = () => reject(new Error("Upload failed: could not reach the website."));
    xhr.send(file);
  });
}

let consoleTimer = null;
let consoleSeq = 0;
let consoleServerId = localStorage.getItem("ir-console-server") || "";
const consoleHistory = [];
let consoleHistoryIndex = -1;

function startAdminConsole() {
  const root = document.getElementById("adminConsoleRoot");
  if (!root) return;
  const select = document.getElementById("consoleServer");
  const log = document.getElementById("consoleLog");
  const form = document.getElementById("consoleForm");
  const stateEl = document.getElementById("consoleState");
  let busy = false;

  const appendLines = (lines, reset) => {
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    if (reset) log.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (const line of lines) {
      const div = document.createElement("div");
      div.className = `console-line ${line.kind || "log"}${/\b(WARN|WARNING)\b/.test(line.text) ? " warn" : ""}${/\b(ERROR|SEVERE)\b/.test(line.text) ? " error" : ""}`;
      div.textContent = line.text;
      frag.appendChild(div);
    }
    log.appendChild(frag);
    while (log.childElementCount > 2000) log.firstElementChild.remove();
    if (nearBottom || reset) log.scrollTop = log.scrollHeight;
  };

  const tick = async () => {
    if (busy || document.hidden || !document.getElementById("adminConsoleRoot")) return;
    busy = true;
    try {
      const res = await fetch(apiUrl(`/api/admin/console?server=${encodeURIComponent(consoleServerId)}&after=${consoleSeq}`), { credentials: "include" });
      const json = parseJson(await res.text());
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      const servers = json.servers || [];
      if (servers.length && !servers.some((s) => s.id === consoleServerId)) {
        consoleServerId = (servers.find((s) => s.online) || servers[0]).id;
        consoleSeq = 0;
        busy = false;
        return tick();
      }
      const options = servers.length
        ? servers.map((s) => `<option value="${escapeAttribute(s.id)}" ${s.id === consoleServerId ? "selected" : ""}>${s.online ? "●" : "○"} ${escapeHtml(s.name)}</option>`).join("")
        : `<option value="">No servers connected yet</option>`;
      if (select.innerHTML !== options) select.innerHTML = options;
      const current = servers.find((s) => s.id === consoleServerId);
      stateEl.textContent = !current ? "Install IconConsole on a server to see its console." : current.online ? "Connected" : `Offline${current.lastSyncAt ? ` · last seen ${relativeTime(current.lastSyncAt)}` : ""}`;
      stateEl.className = `console-state ${current?.online ? "online" : "offline"}`;
      if (json.lines?.length || json.reset) appendLines(json.lines || [], json.reset || consoleSeq === 0);
      consoleSeq = json.seq || 0;
    } catch (error) {
      stateEl.textContent = `Could not load console: ${error.message}`;
      stateEl.className = "console-state offline";
    } finally {
      busy = false;
    }
  };

  select.addEventListener("change", () => {
    consoleServerId = select.value;
    localStorage.setItem("ir-console-server", consoleServerId);
    consoleSeq = 0;
    log.innerHTML = "";
    tick();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const command = form.command.value.trim();
    if (!command || !consoleServerId) return;
    form.command.value = "";
    if (consoleHistory[consoleHistory.length - 1] !== command) consoleHistory.push(command);
    consoleHistoryIndex = consoleHistory.length;
    const result = await api("/api/admin/console", { server: consoleServerId, command });
    if (!result.ok) appendLines([{ text: result.error, kind: "error" }]);
    tick();
  });

  form.command.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    if (!consoleHistory.length) return;
    event.preventDefault();
    consoleHistoryIndex = Math.max(0, Math.min(consoleHistory.length, consoleHistoryIndex + (event.key === "ArrowUp" ? -1 : 1)));
    form.command.value = consoleHistory[consoleHistoryIndex] || "";
  });

  clearInterval(consoleTimer);
  consoleTimer = setInterval(tick, 1500);
  tick();
}

function splitImages(value) {
  return String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
}

function statusLine(user) {
  if (user.online) return `Online on ${user.serverName || config.brand.serverAddress}`;
  if (user.lastSeenAt) return `Last seen ${relativeTime(user.lastSeenAt)} on ${user.lastServer || config.brand.serverAddress}`;
  return "Offline";
}

function relativeTime(value) {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(1, Math.floor(diff / 60000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function formatLongDate(value) {
  if (!value) return "unknown";
  return new Date(value).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

function formatLongDateTime(value) {
  if (!value) return "unknown";
  return new Date(value).toLocaleString(undefined, { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days) return `${days}d ${hours}h ${minutes}m`;
  if (hours) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

function sameUser(a, b) {
  return String(a || "").toLowerCase() === String(b || "").toLowerCase();
}

function registeredUser(username) {
  return state.users.find((user) => sameUser(user.username, username));
}

function profileHref(username) {
  return `${pageUrl("profile")}?user=${encodeURIComponent(username)}`;
}

function staffHref(username) {
  return registeredUser(username) ? profileHref(username) : `${pageUrl("staff")}?user=${encodeURIComponent(username)}`;
}

function pageUrl(name) {
  const routes = {
    home: "./",
    login: "login/",
    signup: "signup/",
    forums: "forums/",
    news: "news/",
    gamemodes: "gamemodes/",
    community: "community/",
    supporters: "supporters/",
    staff: "staff/",
    profile: "profile/",
    admin: "admin/",
    privacy: "privacy/",
    store: "store/",
    terms: "terms/"
  };
  return routes[name] || "./";
}

function slug(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function active(label) {
  const key = label.toLowerCase();
  if (page === "home" && key === "home") return "active";
  return page === key ? "active" : "";
}

function withAvatar(person) {
  return { ...person, avatar: person.avatar || avatar(person.username, 128) };
}

function avatar(username, size) {
  return `https://mc-heads.net/avatar/${encodeURIComponent(username || "Steve")}/${size}`;
}

function skinBody(username) {
  return `https://mc-heads.net/body/${encodeURIComponent(username || "Steve")}/160`;
}

function date(value) {
  return new Date(value).toLocaleDateString();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function escapeAttribute(value) {
  return escapeHtml(value);
}


// ===================== Store =====================
let storeData = null;
let storeRequest = null;
let activeServer = "";
let stripeJsPromise = null;
let activeCheckout = null;

function money(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function store() {
  return `
    <section class="section-head store-head">
      <div>
        <h1>Store</h1>
        <p>Ranks, keys and perks for every ${escapeHtml(config.brand.name)} server. Delivered in-game automatically.</p>
      </div>
      ${state.user ? `<div class="store-buyer"><img src="${avatar(state.user.username, 40)}" alt="" width="36" height="36"><span><small>Buying for</small><strong>${escapeHtml(state.user.username)}</strong></span></div>` : ""}
    </section>
    <div id="storeNotice"></div>
    <div id="storeRoot"><article class="panel composer"><p>Loading store…</p></article></div>
  `;
}

async function renderStore() {
  const root = document.getElementById("storeRoot");
  if (!root) return;
  storeRequest ||= fetch(apiUrl("/api/store/products"), { credentials: "include" }).then((res) => res.json()).catch(() => null);
  storeData = await storeRequest;
  if (!document.getElementById("storeRoot")) return;
  handleCheckoutReturn();
  if (!storeData?.products) {
    root.innerHTML = `<article class="panel composer"><p>The store could not be loaded. Please refresh the page.</p></article>`;
    return;
  }
  const servers = storeData.servers.filter((server) => storeData.products.some((p) => p.serverId === server.id));
  if (!servers.length) {
    root.innerHTML = `<article class="panel composer store-empty"><h2>The store is opening soon</h2><p>Packages haven't been added yet. Check back shortly.</p></article>`;
    return;
  }
  const requested = new URLSearchParams(location.search).get("server");
  if (!servers.some((server) => server.id === activeServer)) activeServer = servers.some((server) => server.id === requested) ? requested : servers[0].id;
  const products = storeData.products.filter((p) => p.serverId === activeServer);
  const categories = [...new Set(products.map((p) => p.category || ""))];
  root.innerHTML = `
    ${state.user ? "" : `
      <article class="panel store-login">
        <div><strong>You need an account to buy.</strong><p>Join <code>${escapeHtml(config.brand.serverAddress)}</code>, run <code>/register &lt;email&gt; &lt;password&gt;</code>, then log in here. Purchases go to that Minecraft account.</p></div>
        <a class="btn" href="${pageUrl("login")}">Log in</a>
      </article>`}
    <div class="store-tabs" role="tablist">
      ${servers.map((server) => `<button type="button" role="tab" class="${server.id === activeServer ? "active" : ""}" data-store-server="${escapeAttribute(server.id)}" aria-selected="${server.id === activeServer}">${escapeHtml(server.name)}</button>`).join("")}
    </div>
    ${categories.map((category) => `
      ${category ? `<h2 class="store-category">${escapeHtml(category)}</h2>` : ""}
      <div class="store-grid">
        ${products.filter((p) => (p.category || "") === category).map(productCard).join("")}
      </div>
    `).join("")}
    <p class="store-foot">Payments are processed securely by Stripe. By purchasing you agree to our <a href="${pageUrl("terms")}">terms of sale</a>. Items are delivered while you're online on the server you bought for.</p>
    ${state.user ? `<section class="store-orders" id="storeOrders"></section>` : ""}
  `;
  root.querySelectorAll("[data-store-server]").forEach((button) => button.addEventListener("click", () => {
    activeServer = button.dataset.storeServer;
    history.replaceState(null, "", `${pageUrl("store")}?server=${encodeURIComponent(activeServer)}`);
    renderStore();
  }));
  root.querySelectorAll("[data-buy]").forEach((button) => button.addEventListener("click", () => openProduct(button.dataset.buy)));
  if (state.user) loadMyOrders();
}

function productCard(p) {
  return `
    <article class="panel product-card">
      <div class="product-art">${p.image ? (isVideoUrl(p.image) ? `<video src="${escapeAttribute(p.image)}" autoplay muted loop playsinline preload="metadata"></video>` : `<img src="${escapeAttribute(p.image)}" alt="" loading="lazy">`) : `<span>${escapeHtml((p.name || "?").slice(0, 1))}</span>`}</div>
      <div class="product-body">
        <h3>${escapeHtml(p.name)}</h3>
        <p>${escapeHtml(stripMarks(p.description || ""))}</p>
      </div>
      <div class="product-buy">
        <strong>${money(p.priceCents)}</strong>
        <button class="btn" type="button" data-buy="${escapeAttribute(p.id)}">Buy</button>
      </div>
    </article>
  `;
}

function openProduct(productId) {
  const product = storeData.products.find((p) => p.id === productId);
  if (!product) return;
  const server = storeData.servers.find((item) => item.id === product.serverId);
  const modal = openModal(`
    <div class="checkout-head">
      <div><h2>${escapeHtml(product.name)}</h2><p class="muted">${escapeHtml(server?.name || "")} · ${money(product.priceCents)}</p></div>
      <button class="checkout-close" type="button" aria-label="Close">&times;</button>
    </div>
    <div class="checkout-mount" id="checkoutMount">
      ${product.image ? (isVideoUrl(product.image) ? `<video class="product-hero product-hero-video" src="${escapeAttribute(product.image)}" controls autoplay muted loop playsinline></video>` : `<img class="product-hero" src="${escapeAttribute(product.image)}" alt="">`) : ""}
      <div class="rich-text">${renderRichText(product.description || "")}</div>
      ${state.user ? `
        <div class="checkout-confirm">
          <p>This will be delivered to <strong>${escapeHtml(state.user.username)}</strong> on <strong>${escapeHtml(server?.name || "the server")}</strong>. Make sure that's your Minecraft account.</p>
          ${storeData.checkoutEnabled ? `<button class="btn" type="button" id="startCheckout">Continue to payment</button>` : `<p class="message">Checkout is temporarily unavailable.</p>`}
          <p class="message" id="checkoutError"></p>
        </div>` : `
        <div class="checkout-confirm">
          <p>You need to be registered to buy. Run <code>/register &lt;email&gt; &lt;password&gt;</code> on <code>${escapeHtml(config.brand.serverAddress)}</code>, then log in.</p>
          <a class="btn" href="${pageUrl("login")}">Log in to buy</a>
        </div>`}
    </div>
    <p class="checkout-foot">Secure payment powered by Stripe. ${escapeHtml(config.brand.name)} never sees your card details.</p>
  `);
  modal.querySelector("#startCheckout")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Starting checkout…";
    const result = await api("/api/store/checkout", { productId });
    if (!result.ok) {
      button.disabled = false;
      button.textContent = "Continue to payment";
      modal.querySelector("#checkoutError").textContent = result.error || "Checkout could not be started.";
      return;
    }
    await mountCheckout(result);
  });
}

function openModal(inner) {
  closeModal();
  const overlay = document.createElement("div");
  overlay.className = "checkout-modal";
  overlay.id = "checkoutModal";
  overlay.innerHTML = `<div class="checkout-dialog" role="dialog" aria-modal="true">${inner}</div>`;
  document.body.appendChild(overlay);
  document.body.classList.add("modal-open");
  overlay.querySelector(".checkout-close")?.addEventListener("click", closeModal);
  overlay.addEventListener("click", (event) => { if (event.target === overlay) closeModal(); });
  document.addEventListener("keydown", modalEscape);
  return overlay;
}

function modalEscape(event) {
  if (event.key === "Escape") closeModal();
}

function closeModal() {
  if (activeCheckout) {
    try { activeCheckout.destroy(); } catch {}
    activeCheckout = null;
  }
  document.getElementById("checkoutModal")?.remove();
  document.body.classList.remove("modal-open");
  document.removeEventListener("keydown", modalEscape);
}

function loadStripeJs() {
  if (window.Stripe) return Promise.resolve(window.Stripe);
  stripeJsPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://js.stripe.com/endive/stripe.js";
    script.async = true;
    script.onload = () => (window.Stripe ? resolve(window.Stripe) : reject(new Error("Stripe could not load.")));
    script.onerror = () => {
      stripeJsPromise = null;
      reject(new Error("Stripe could not load. Disable script blockers for this site and try again."));
    };
    document.head.appendChild(script);
  });
  return stripeJsPromise;
}

async function mountCheckout({ clientSecret, publishableKey }) {
  const mount = document.getElementById("checkoutMount");
  if (!mount) return;
  mount.innerHTML = `<p class="muted">Loading secure payment form…</p>`;
  try {
    const StripeCtor = await loadStripeJs();
    if (!document.getElementById("checkoutMount")) return;
    const stripe = StripeCtor(publishableKey);
    const create = (stripe.createEmbeddedCheckoutPage || stripe.initEmbeddedCheckout).bind(stripe);
    const checkout = await create({ fetchClientSecret: async () => clientSecret });
    if (!document.getElementById("checkoutMount")) return checkout.destroy();
    activeCheckout = checkout;
    mount.innerHTML = "";
    checkout.mount("#checkoutMount");
  } catch (error) {
    mount.innerHTML = `<p class="message">${escapeHtml(error.message || "Payment form failed to load.")}</p>`;
  }
}

let checkoutReturnHandled = false;
async function handleCheckoutReturn() {
  const params = new URLSearchParams(location.search);
  const sessionId = params.get("session_id");
  const notice = document.getElementById("storeNotice");
  if (!sessionId || params.get("checkout") !== "success" || !notice) return;
  if (checkoutReturnHandled) return;
  checkoutReturnHandled = true;
  notice.innerHTML = `<article class="panel store-success"><p>Confirming your payment…</p></article>`;
  const result = await api("/api/store/confirm", { sessionId });
  const box = document.getElementById("storeNotice");
  if (!box) return;
  if (result.ok && result.order?.status === "paid") {
    box.innerHTML = `<article class="panel store-success"><h2>Thanks for your purchase!</h2><p><strong>${escapeHtml(result.order.productName)}</strong> is on its way to <strong>${escapeHtml(result.order.username)}</strong>. It's delivered automatically, usually within a minute, while you're online on that server.</p></article>`;
  } else {
    box.innerHTML = `<article class="panel store-success pending"><h2>Payment processing</h2><p>Your payment hasn't been confirmed yet. It will be delivered automatically once it clears. Contact staff on Discord if it doesn't arrive.</p></article>`;
  }
  history.replaceState(null, "", pageUrl("store"));
  loadMyOrders();
}

async function loadMyOrders() {
  const box = document.getElementById("storeOrders");
  if (!box) return;
  const res = await fetch(apiUrl("/api/store/orders"), { credentials: "include" }).then((r) => r.json()).catch(() => null);
  if (!res?.orders?.length || !document.getElementById("storeOrders")) return;
  const servers = Object.fromEntries((storeData?.servers || config.gamemodes).map((server) => [server.id, server.name]));
  box.innerHTML = `
    <h2>Your purchases</h2>
    <div class="panel order-list">
      ${res.orders.map((order) => `
        <div class="order-row">
          <span><strong>${escapeHtml(order.productName)}</strong><small>${escapeHtml(servers[order.serverId] || order.serverId)} · ${formatLongDate(order.createdAt)}</small></span>
          <span>${money(order.totalCents)}</span>
          <span class="order-status ${escapeAttribute(order.status)}">${order.status === "paid" ? (order.delivered ? "Delivered" : "Waiting for you in-game") : escapeHtml(order.status)}</span>
        </div>`).join("")}
    </div>
  `;
}

function terms() {
  const name = escapeHtml(config.brand.name);
  return `
    <article class="panel prose">
      <h1>Terms of sale &amp; refund policy</h1>
      <p class="muted">Last updated December 2026</p>
      <h2>What you're buying</h2>
      <p>Everything sold on the ${name} store is a digital, in-game item or perk (such as ranks, keys or currency) for the ${name} Minecraft servers. Items have no real-world value and cannot be exchanged for money.</p>
      <h2>Delivery</h2>
      <p>Purchases are delivered automatically to the Minecraft account you are logged in with, on the server the package belongs to. Most items need you to be online on that server; they are delivered the next time you join. If something hasn't arrived within an hour of joining, contact staff on our Discord with your order details.</p>
      <h2>Refunds</h2>
      <p>Because items are delivered instantly, purchases are generally non-refundable once delivered. If you were charged but did not receive your item, or were charged twice, contact us and we'll fix it or refund you. Opening a chargeback instead of contacting us may result in the purchased items being removed and the account being banned from the store.</p>
      <h2>Rules</h2>
      <p>Purchased items can be lost if your account is banned for breaking server rules. Seasonal items may reset when a new season starts. ${name} is not affiliated with Mojang or Microsoft.</p>
      <h2>Payments</h2>
      <p>Payments are processed by Stripe. We never see or store your full card details.</p>
    </article>
  `;
}

// ===================== Admin: store editor =====================
let adminStoreData = null;
let editingProductId = "";

async function renderAdminStore() {
  const root = document.getElementById("adminStoreRoot");
  if (!root) return;
  const res = await fetch(apiUrl("/api/admin/store"), { credentials: "include" }).then((r) => r.json()).catch(() => null);
  if (!document.getElementById("adminStoreRoot")) return;
  if (!res?.ok) {
    root.innerHTML = `<h2>Store</h2><p class="message">${escapeHtml(res?.error || "Store admin could not load.")}</p>`;
    return;
  }
  adminStoreData = res;
  const editing = res.products.find((p) => p.id === editingProductId) || null;
  const serverName = Object.fromEntries(res.servers.map((server) => [server.id, server.name]));
  root.innerHTML = `
    <div class="admin-store-head">
      <h2>Store</h2>
      <div class="admin-stats">
        <span><small>Revenue</small><strong>${money(res.stats.revenueCents)}</strong></span>
        <span><small>Paid orders</small><strong>${res.stats.paidOrders}</strong></span>
        <span><small>Waiting to deliver</small><strong>${res.stats.pendingDeliveries}</strong></span>
      </div>
    </div>
    ${res.paymentsConfigured ? "" : `<p class="message">Stripe keys are missing on the server, so checkout is disabled.</p>`}
    <div class="admin-store-cols">
      <form id="productForm" class="product-form">
        <h3>${editing ? `Edit “${escapeHtml(editing.name)}”` : "Add a package"}</h3>
        <input type="hidden" name="id" value="${escapeAttribute(editing?.id || "")}">
        <label><span>Server</span><select name="serverId">${res.servers.map((server) => `<option value="${escapeAttribute(server.id)}" ${editing?.serverId === server.id ? "selected" : ""}>${escapeHtml(server.name)}</option>`).join("")}</select></label>
        <div class="form-pair">
          <label><span>Name</span><input name="name" required maxlength="80" value="${escapeAttribute(editing?.name || "")}" placeholder="VIP Rank"></label>
          <label><span>Price (USD)</span><input name="price" required inputmode="decimal" value="${editing ? (editing.priceCents / 100).toFixed(2) : ""}" placeholder="9.99"></label>
        </div>
        <div class="form-pair">
          <label><span>Category</span><input name="category" maxlength="40" value="${escapeAttribute(editing?.category || "")}" placeholder="Ranks, Keys, Coins…" list="categoryList"></label>
          <label><span>Sort order</span><input name="sort" type="number" value="${escapeAttribute(editing?.sort ?? 0)}"></label>
        </div>
        <datalist id="categoryList">${[...new Set(res.products.map((p) => p.category).filter(Boolean))].map((c) => `<option value="${escapeAttribute(c)}">`).join("")}</datalist>
        <div class="media-labelled"><span>Image or video (optional)</span>${mediaField("image", editing?.image || "", { single: true })}</div>
        <label><span>Description</span><textarea name="description" maxlength="1200" placeholder="What the player gets. Supports **bold** and new lines.">${escapeHtml(editing?.description || "")}</textarea></label>
        <label><span>Commands, one per line (run from console, no slash)</span><textarea name="commands" class="mono" required placeholder="lp user {player} parent add vip&#10;crate give {player} vote 3">${escapeHtml((editing?.commands || []).map((c) => c.command).join("\n"))}</textarea></label>
        <p class="admin-note">Placeholders: <code>{player}</code> <code>{uuid}</code> <code>{order}</code> <code>{price}</code></p>
        <label class="inline-check"><input type="checkbox" name="requireOnline" ${editing?.requireOnline === false ? "" : "checked"}> Wait until the player is online before running</label>
        <label class="inline-check"><input type="checkbox" name="enabled" ${editing?.enabled === false ? "" : "checked"}> Visible in the store</label>
        <div class="button-row">
          <button class="btn">${editing ? "Save changes" : "Add package"}</button>
          ${editing ? `<button class="btn secondary" type="button" id="cancelEdit">Cancel</button>` : ""}
        </div>
        <p class="message" id="productMessage"></p>
      </form>
      <div class="product-admin-list">
        <h3>Packages</h3>
        ${res.servers.map((server) => {
          const items = res.products.filter((p) => p.serverId === server.id);
          if (!items.length) return "";
          return `<h4>${escapeHtml(server.name)}</h4>${items.map((p) => `
            <div class="admin-row ${p.enabled === false ? "is-off" : ""}">
              <strong>${escapeHtml(p.name)}<small>${escapeHtml(p.category || "No category")} · ${money(p.priceCents)} · ${p.commands.length} command${p.commands.length === 1 ? "" : "s"}${p.enabled === false ? " · hidden" : ""}</small></strong>
              <button class="btn secondary small" type="button" data-edit-product="${escapeAttribute(p.id)}">Edit</button>
              <button class="btn secondary small" type="button" data-toggle-product="${escapeAttribute(p.id)}" data-enabled="${p.enabled === false}">${p.enabled === false ? "Show" : "Hide"}</button>
              <button class="btn danger small" type="button" data-delete-product="${escapeAttribute(p.id)}">Delete</button>
            </div>`).join("")}`;
        }).join("") || `<p class="admin-note">No packages yet. Add one on the left.</p>`}
      </div>
    </div>
    <h3>Recent orders</h3>
    <div class="order-admin-list">
      ${res.orders.length ? res.orders.map((order) => `
        <details class="admin-order">
          <summary>
            <span><strong>${escapeHtml(order.username)}</strong> · ${escapeHtml(order.productName)} <small>(${escapeHtml(serverName[order.serverId] || order.serverId)})</small></span>
            <span>${money(order.amountPaidCents ?? order.totalCents)}</span>
            <span class="order-status ${escapeAttribute(order.status)}">${escapeHtml(order.status)}</span>
            <small>${formatLongDateTime(order.createdAt)}</small>
          </summary>
          <div class="admin-order-body">
            <p class="admin-note">Order ${escapeHtml(order.id)} · ${escapeHtml(order.email || "no email")} ${order.paymentIntent ? `· <a href="https://dashboard.stripe.com/payments/${escapeAttribute(order.paymentIntent)}" target="_blank" rel="noopener">View in Stripe</a>` : ""}</p>
            ${(order.deliveries || []).map((d) => `<div class="delivery-row"><code>${escapeHtml(d.command)}</code><span class="order-status ${escapeAttribute(d.status)}">${escapeHtml(d.status)}${d.executedAt ? ` ${escapeHtml(relativeTime(d.executedAt))}` : ""}</span>${d.status === "pending" ? `<button class="btn danger small" type="button" data-cancel-delivery="${escapeAttribute(d.id)}">Cancel</button>` : ""}</div>`).join("") || `<p class="admin-note">No commands.</p>`}
            ${order.status === "paid" ? `<button class="btn secondary small" type="button" data-resend-order="${escapeAttribute(order.id)}">Run commands again</button>` : ""}
          </div>
        </details>`).join("") : `<p class="admin-note">No orders yet.</p>`}
    </div>
    <h3>Give a player something manually</h3>
    <form id="manualDeliveryForm" class="manual-form">
      <select name="serverId">${res.servers.map((server) => `<option value="${escapeAttribute(server.id)}">${escapeHtml(server.name)}</option>`).join("")}</select>
      <input name="username" placeholder="Player name" required>
      <input name="command" placeholder="Command, e.g. lp user {player} parent add vip" required>
      <button class="btn secondary">Queue</button>
    </form>
  `;
  bindMediaFields(root);
  const form = document.getElementById("productForm");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const result = await api("/api/admin/store", {
      action: "save-product",
      product: {
        id: form.id.value,
        serverId: form.serverId.value,
        name: form.name.value,
        price: form.price.value,
        category: form.category.value,
        sort: form.sort.value,
        image: form.image.value,
        description: form.description.value,
        commands: form.commands.value,
        requireOnline: form.requireOnline.checked,
        enabled: form.enabled.checked
      }
    });
    if (!result.ok) {
      document.getElementById("productMessage").textContent = result.error;
      return;
    }
    editingProductId = "";
    renderAdminStore();
  });
  document.getElementById("cancelEdit")?.addEventListener("click", () => { editingProductId = ""; renderAdminStore(); });
  root.querySelectorAll("[data-edit-product]").forEach((b) => b.addEventListener("click", () => {
    editingProductId = b.dataset.editProduct;
    renderAdminStore().then(() => document.getElementById("productForm")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }));
  const act = (selector, build, confirmText) => root.querySelectorAll(selector).forEach((b) => b.addEventListener("click", async () => {
    if (confirmText && !confirm(confirmText)) return;
    const result = await api("/api/admin/store", build(b));
    if (!result.ok) alert(result.error || "Failed");
    renderAdminStore();
  }));
  act("[data-toggle-product]", (b) => ({ action: "toggle-product", id: b.dataset.toggleProduct, enabled: b.dataset.enabled === "true" }));
  act("[data-delete-product]", (b) => ({ action: "delete-product", id: b.dataset.deleteProduct }), "Delete this package? Past orders are kept.");
  act("[data-resend-order]", (b) => ({ action: "resend-order", id: b.dataset.resendOrder }), "Queue this order's commands to run again?");
  act("[data-cancel-delivery]", (b) => ({ action: "cancel-delivery", id: b.dataset.cancelDelivery }));
  document.getElementById("manualDeliveryForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const f = event.currentTarget;
    const result = await api("/api/admin/store", { action: "manual-delivery", serverId: f.serverId.value, username: f.username.value, command: f.command.value });
    if (!result.ok) return alert(result.error || "Failed");
    renderAdminStore();
  });
}
