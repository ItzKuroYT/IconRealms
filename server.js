// Production server for iconrealms.net: static assets, server-rendered page
// shells (SEO), sitemap/robots and the JSON API from lib/server.js.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { handleApi, readDb } = require("./lib/server");
const { serveUpload } = require("./lib/uploads");
const { PAGES, renderPage, sitemap, robots, manifest, SITE } = require("./lib/render");
const config = require("./config.js");

const root = __dirname;
const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || "127.0.0.1";
const canonicalHost = new URL(SITE).host;
const forceCanonical = process.env.FORCE_CANONICAL_HOST !== "false";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".woff2": "font/woff2"
};

// Files that may be served directly. Everything else (data/, lib/, .env…) is never exposed.
const rootFiles = new Set(["/config.js", "/favicon.ico"]);
for (const file of fs.readdirSync(root)) {
  if (/^[a-f0-9]{32}\.txt$/.test(file)) rootFiles.add(`/${file}`); // IndexNow key
}

const assetVersion = (() => {
  const hash = crypto.createHash("sha1");
  for (const file of ["assets/app.js", "assets/site.css", "assets/legal.js", "config.js"]) hash.update(fs.readFileSync(path.join(root, file)));
  return hash.digest("hex").slice(0, 10);
})();

const legacyRoutes = { home: "/", "index": "/" };
for (const name of Object.keys(PAGES)) legacyRoutes[name] ||= `/${name}/`;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `https://${req.headers.host || canonicalHost}`);
    const reqHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase().split(":")[0];
    const isLocal = /^(localhost|127\.0\.0\.1)$/.test(reqHost);

    securityHeaders(res);

    // Canonical host + HTTPS (Cloudflare sends cf-visitor with the original scheme).
    if (!isLocal && forceCanonical && !url.pathname.startsWith("/api/")) {
      const scheme = schemeOf(req);
      if (reqHost !== canonicalHost || scheme === "http") {
        return redirect(res, 301, `${SITE}${url.pathname}${url.search}`);
      }
    }

    if (url.pathname.startsWith("/api/")) return handleApi(req, res);
    if (req.method !== "GET" && req.method !== "HEAD") return text(res, 405, "Method not allowed");

    const p = url.pathname;
    if (p === "/sitemap.xml") return send(res, 200, sitemap(await safeDb()), types[".xml"], "public, max-age=3600");
    if (p === "/robots.txt") return send(res, 200, robots(), types[".txt"], "public, max-age=86400");
    if (p === "/site.webmanifest") return send(res, 200, manifest(), "application/manifest+json", "public, max-age=86400");
    if (p.startsWith("/uploads/")) return serveUpload(req, res, p) || notFound(res, url);
    if (p.startsWith("/assets/") || rootFiles.has(p)) return serveFile(req, res, p, url);

    // Legacy URLs: /home/, /forums.html, /forums → clean canonical paths.
    const legacy = p.match(/^\/([a-z][a-z-]*)(?:\.html|\/index\.html)?\/?$/);
    if (p === "/index.html" || p === "/home" || p === "/home/" || p === "/home.html") return redirect(res, 301, `/${url.search}`);
    if (legacy && PAGES[legacy[1]] && p !== `/${legacy[1]}/`) return redirect(res, 301, `/${legacy[1]}/${url.search}`);

    const name = p === "/" ? "home" : (legacy && PAGES[legacy[1]] ? legacy[1] : null);
    if (!name) return notFound(res, url);

    const { status, html } = renderPage(name, url, await safeDb(), assetVersion);
    return send(res, status, html, types[".html"], "no-cache");
  } catch (error) {
    console.error(error);
    if (!res.headersSent) text(res, 500, "Server error");
  }
});

async function safeDb() {
  try { return await readDb(); } catch (error) { console.error("readDb", error); return null; }
}

function serveFile(req, res, pathname, url) {
  const filePath = path.normalize(path.join(root, decodeURIComponent(pathname)));
  if (!filePath.startsWith(path.join(root, path.sep))) return notFound(res, url);
  fs.stat(filePath, (error, stat) => {
    if (error || !stat.isFile()) return notFound(res, url);
    const etag = `W/"${stat.size.toString(16)}-${stat.mtimeMs.toString(16)}"`;
    const versioned = url.searchParams.has("v");
    res.setHeader("ETag", etag);
    res.setHeader("Last-Modified", stat.mtime.toUTCString());
    res.setHeader("Cache-Control", versioned ? "public, max-age=31536000, immutable" : "public, max-age=86400");
    res.setHeader("Content-Type", types[path.extname(filePath).toLowerCase()] || "application/octet-stream");
    if (req.headers["if-none-match"] === etag) {
      res.statusCode = 304;
      return res.end();
    }
    res.statusCode = 200;
    res.setHeader("Content-Length", stat.size);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

function notFound(res, url) {
  const meta = renderPage("home", url, null, assetVersion);
  const html = meta.html
    .replace(/<title>[^<]*<\/title>/, `<title>Page not found | ${config.brand.name}</title>`)
    .replace(/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex">')
    .replace('data-page="home"', 'data-page="notfound"');
  send(res, 404, html, types[".html"], "no-cache");
}

function schemeOf(req) {
  try {
    const visitor = JSON.parse(req.headers["cf-visitor"] || "{}");
    if (visitor.scheme) return visitor.scheme;
  } catch {}
  return String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
}

function securityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Strict-Transport-Security", "max-age=31536000");
}

function send(res, status, body, type, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  if (cacheControl) res.setHeader("Cache-Control", cacheControl);
  res.end(body);
}

function text(res, status, body) {
  send(res, status, body, types[".txt"], "no-store");
}

function redirect(res, status, location) {
  res.statusCode = status;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", status === 301 ? "public, max-age=86400" : "no-store");
  res.end();
}

server.listen(port, host, () => {
  console.log(`IconRealms running on http://${host}:${port} (assets v=${assetVersion})`);
});
