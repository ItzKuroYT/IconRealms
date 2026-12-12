// Image/video uploads for forum posts, replies and store packages.
// POST /api/uploads with the raw file as the body (content-type = the file's type).
// Files are checked by their first bytes, stored under UPLOADS_DIR and served at /uploads/<name>.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const dbPath = process.env.JSON_DB_PATH || path.join(process.cwd(), "data", "db.json");
const uploadsDir = process.env.UPLOADS_DIR || path.join(path.dirname(dbPath), "uploads");

const MB = 1024 * 1024;
const IMAGE_MAX = 10 * MB;
const VIDEO_MAX = 95 * MB; // Cloudflare rejects request bodies over 100 MB.
const HOURLY_LIMIT = 40;   // per user; admins are not limited

const TYPES = {
  png: { mime: "image/png", kind: "image" },
  jpg: { mime: "image/jpeg", kind: "image" },
  gif: { mime: "image/gif", kind: "image" },
  webp: { mime: "image/webp", kind: "image" },
  mp4: { mime: "video/mp4", kind: "video" },
  webm: { mime: "video/webm", kind: "video" },
  mov: { mime: "video/quicktime", kind: "video" }
};

const FILE_NAME = /^[a-z0-9]{6,40}-[a-f0-9]{16}\.(png|jpg|gif|webp|mp4|webm|mov)$/;
const recent = new Map(); // username -> [timestamps]

function sniff(head) {
  if (head.length < 12) return null;
  if (head[0] === 0x89 && head.toString("latin1", 1, 4) === "PNG") return "png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpg";
  if (head.toString("latin1", 0, 4) === "GIF8") return "gif";
  if (head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (head.readUInt32BE(0) === 0x1a45dfa3) return "webm";
  if (head.toString("latin1", 4, 8) === "ftyp") return head.toString("latin1", 8, 10) === "qt" ? "mov" : "mp4";
  return null;
}

async function handleUpload(req, res, { currentUser, send }) {
  if (req.method !== "POST") return send(res, 405, { error: "POST a file." });
  const user = await currentUser(req);
  if (!user) return send(res, 401, { error: "Log in to upload files." });

  if (!user.isAdmin) {
    const now = Date.now();
    const list = (recent.get(user.username.toLowerCase()) || []).filter((t) => now - t < 3600_000);
    if (list.length >= HOURLY_LIMIT) return send(res, 429, { error: "Upload limit reached. Try again in a bit." });
    list.push(now);
    recent.set(user.username.toLowerCase(), list);
  }

  const declared = Number(req.headers["content-length"] || 0);
  if (declared > VIDEO_MAX) return send(res, 413, { error: "That file is too big (max 95 MB for videos, 10 MB for images)." });

  fs.mkdirSync(uploadsDir, { recursive: true });
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString("hex")}`;
  const tmp = path.join(uploadsDir, `.${id}.part`);
  const out = fs.createWriteStream(tmp, { flags: "wx" });
  let size = 0;
  let head = Buffer.alloc(0);
  let failed = "";

  const result = await new Promise((resolve) => {
    req.on("data", (chunk) => {
      if (failed) return;
      size += chunk.length;
      if (head.length < 16) head = Buffer.concat([head, chunk.subarray(0, 16 - head.length)]);
      if (size > VIDEO_MAX) {
        failed = "too-big";
        req.unpipe?.(out);
        out.destroy();
        return resolve("too-big");
      }
      if (!out.write(chunk)) {
        req.pause();
        out.once("drain", () => req.resume());
      }
    });
    req.on("end", () => {
      if (failed) return;
      out.end(() => resolve("ok"));
    });
    req.on("error", () => resolve("error"));
    req.on("aborted", () => resolve("error"));
  });

  const cleanup = () => fs.rm(tmp, { force: true }, () => {});
  if (result === "too-big") { cleanup(); return send(res, 413, { error: "That file is too big (max 95 MB for videos, 10 MB for images)." }); }
  if (result !== "ok") { cleanup(); return; }

  const ext = sniff(head);
  if (!ext) { cleanup(); return send(res, 415, { error: "Only PNG, JPG, GIF, WEBP images and MP4, WEBM, MOV videos can be uploaded." }); }
  const info = TYPES[ext];
  if (info.kind === "image" && size > IMAGE_MAX) { cleanup(); return send(res, 413, { error: "Images can be at most 10 MB." }); }
  if (size === 0) { cleanup(); return send(res, 400, { error: "Empty file." }); }

  const name = `${id}.${ext}`;
  fs.renameSync(tmp, path.join(uploadsDir, name));
  console.log(`upload ${name} ${size}B by ${user.username}`);
  send(res, 200, { ok: true, url: `/uploads/${name}`, kind: info.kind, type: info.mime, size });
}

/** Streams /uploads/<name> with Range support (needed for video seeking). */
function serveUpload(req, res, pathname) {
  const name = pathname.slice("/uploads/".length);
  if (!FILE_NAME.test(name)) return false;
  const file = path.join(uploadsDir, name);
  let stat;
  try { stat = fs.statSync(file); } catch { return false; }
  const ext = path.extname(name).slice(1);
  res.setHeader("Content-Type", TYPES[ext].mime);
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
  let start = 0;
  let end = stat.size - 1;
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), end);
    } else {
      start = Math.max(0, stat.size - Number(range[2]));
    }
    if (start > end || start >= stat.size) {
      res.statusCode = 416;
      res.setHeader("Content-Range", `bytes */${stat.size}`);
      res.end();
      return true;
    }
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
  } else {
    res.statusCode = 200;
  }
  res.setHeader("Content-Length", end - start + 1);
  if (req.method === "HEAD") { res.end(); return true; }
  fs.createReadStream(file, { start, end }).pipe(res);
  return true;
}

/** Accepts uploaded files (/uploads/…) and absolute http(s) image/video links. */
function isMediaUrl(url) {
  return new RegExp(`^/uploads/${FILE_NAME.source.slice(1, -1)}$`).test(url)
    || /^https?:\/\/[^\s"'<>]+\.(png|jpe?g|webp|gif|mp4|webm|mov)(\?[^\s"'<>]*)?$/i.test(url);
}

function isVideoUrl(url) {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(String(url || ""));
}

module.exports = { handleUpload, serveUpload, isMediaUrl, isVideoUrl, uploadsDir };
