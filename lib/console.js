// Live server console for the admin panel.
// The IconConsole plugin on each Minecraft server calls POST /api/plugin/console/sync every few seconds
// with new console lines and gets back the commands admins queued from the website.
// Console lines are kept in memory only (last MAX_LINES per server); every admin command is also
// appended to console-audit.log next to the database.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const dbPath = process.env.JSON_DB_PATH || path.join(process.cwd(), "data", "db.json");
const auditPath = process.env.CONSOLE_AUDIT_PATH || path.join(path.dirname(dbPath), "console-audit.log");

const MAX_LINES = 2000;
const ONLINE_MS = 20_000;   // plugin counts as connected if it synced this recently
const WATCH_MS = 20_000;    // plugin syncs fast while an admin had the console open this recently

const servers = new Map();

const routes = new Set(["plugin/console/sync", "admin/console"]);

function serverEntry(id) {
  let entry = servers.get(id);
  if (!entry) {
    entry = { id, name: id, lines: [], seq: 0, lastSyncAt: 0, watchedAt: 0, pending: [], pluginVersion: "" };
    servers.set(id, entry);
  }
  return entry;
}

function pushLine(entry, text, kind = "log") {
  entry.seq += 1;
  entry.lines.push({ seq: entry.seq, text, kind, at: Date.now() });
  if (entry.lines.length > MAX_LINES) entry.lines.splice(0, entry.lines.length - MAX_LINES);
}

function cleanLine(value) {
  return String(value ?? "")
    .replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "") // ANSI colours
    .replace(/§[0-9a-fk-orx]/gi, "")      // Minecraft § colour codes
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .slice(0, 4000);
}

function serverId(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

async function handleConsole(route, req, res, ctx) {
  if (route === "plugin/console/sync") return pluginSync(req, res, ctx);
  if (route === "admin/console") return adminConsole(req, res, ctx);
}

async function pluginSync(req, res, { validPlugin, readBody, send }) {
  if (!validPlugin(req)) return send(res, 401, { error: "Plugin secret rejected." });
  const body = await readBody(req);
  const id = serverId(body.server);
  if (!id) return send(res, 400, { error: "Missing server id." });
  const entry = serverEntry(id);
  entry.name = String(body.serverName || entry.name || id).slice(0, 60);
  entry.pluginVersion = String(body.version || "").slice(0, 20);
  if (body.reset) pushLine(entry, `—— console connected (${new Date().toISOString()}) ——`, "system");
  const lines = Array.isArray(body.lines) ? body.lines.slice(-1000) : [];
  for (const line of lines) pushLine(entry, cleanLine(line));
  for (const result of Array.isArray(body.results) ? body.results.slice(0, 100) : []) {
    if (result && result.ok === false) pushLine(entry, `Command failed: ${cleanLine(result.error || result.command || "unknown error")}`, "error");
  }
  entry.lastSyncAt = Date.now();
  const commands = entry.pending.splice(0, 50).map(({ id: cmdId, command, by }) => ({ id: cmdId, command, by }));
  send(res, 200, { ok: true, commands, watching: Date.now() - entry.watchedAt < WATCH_MS });
}

async function adminConsole(req, res, { currentUser, readBody, send }) {
  const user = await currentUser(req);
  if (!user?.isAdmin) return send(res, 403, { error: "Admin required." });
  const url = new URL(req.url, "http://localhost");

  if (req.method === "GET") {
    const id = serverId(url.searchParams.get("server"));
    const after = Number(url.searchParams.get("after") || 0);
    const list = [...servers.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => ({ id: s.id, name: s.name, online: Date.now() - s.lastSyncAt < ONLINE_MS, lastSyncAt: s.lastSyncAt ? new Date(s.lastSyncAt).toISOString() : "", pending: s.pending.length, version: s.pluginVersion }));
    const entry = id ? servers.get(id) : null;
    if (!entry) return send(res, 200, { ok: true, servers: list, lines: [], seq: 0 });
    entry.watchedAt = Date.now();
    const lines = entry.lines.filter((line) => line.seq > after);
    // A restarted website (seq reset) or a client far behind gets the full buffer again.
    const reset = after > entry.seq || (lines.length && lines[0].seq !== after + 1 && after !== 0);
    return send(res, 200, { ok: true, servers: list, lines: reset ? entry.lines : lines, seq: entry.seq, reset });
  }

  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  const body = await readBody(req);
  const id = serverId(body.server);
  const entry = id ? servers.get(id) : null;
  if (!entry) return send(res, 404, { error: "That server has not connected its console yet." });
  const command = String(body.command || "").replace(/[\r\n]+/g, " ").trim().replace(/^\//, "").slice(0, 1000);
  if (!command) return send(res, 400, { error: "Type a command first." });
  if (entry.pending.length >= 50) return send(res, 429, { error: "Too many commands waiting for that server. Is it online?" });
  entry.pending.push({ id: crypto.randomUUID(), command, by: user.username, at: Date.now() });
  entry.watchedAt = Date.now();
  pushLine(entry, `${user.username} > ${command}`, "command");
  fs.appendFile(auditPath, `${new Date().toISOString()}\t${user.username}\t${entry.id}\t${command}\n`, () => {});
  send(res, 200, { ok: true, seq: entry.seq, online: Date.now() - entry.lastSyncAt < ONLINE_MS });
}

module.exports = { routes, handleConsole };
