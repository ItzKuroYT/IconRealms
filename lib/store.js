// IconRealms store: products per server, Stripe embedded checkout, orders,
// and a command-delivery queue consumed by the IconStore Minecraft plugin.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const config = require("../config.js");

const storePath = process.env.STORE_JSON_PATH || path.join(process.cwd(), "data", "store.json");
const { isMediaUrl, isVideoUrl } = require("./uploads");
const SITE = String(config.brand.siteUrl || "https://iconrealms.net").replace(/\/$/, "");
const LEASE_MS = 2 * 60 * 1000; // a delivery handed to a server is not re-sent for 2 minutes unless acked
const CURRENCY = "usd";

// ---------- storage ----------
let writeChain = Promise.resolve();

function readStore() {
  try {
    const data = JSON.parse(fs.readFileSync(storePath, "utf8"));
    data.products ||= [];
    data.orders ||= [];
    data.deliveries ||= [];
    return data;
  } catch {
    return { products: [], orders: [], deliveries: [] };
  }
}

function writeStore(data) {
  fs.mkdirSync(path.dirname(storePath), { recursive: true });
  const tmp = `${storePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, storePath);
}

// Serialize read-modify-write cycles so concurrent requests can't lose updates.
function mutate(fn) {
  const run = writeChain.then(() => {
    const data = readStore();
    const result = fn(data);
    writeStore(data);
    return result;
  });
  writeChain = run.catch(() => {});
  return run;
}

// ---------- routing ----------
async function handleStore(route, req, res, ctx) {
  switch (route) {
    case "store/products": return publicProducts(req, res, ctx);
    case "store/checkout": return checkout(req, res, ctx);
    case "store/confirm": return confirm(req, res, ctx);
    case "store/orders": return myOrders(req, res, ctx);
    case "store/webhook": return webhook(req, res, ctx);
    case "admin/store": return adminStore(req, res, ctx);
    case "plugin/store/queue": return pluginQueue(req, res, ctx);
    case "plugin/store/ack": return pluginAck(req, res, ctx);
    default: return false;
  }
}

const routes = new Set(["store/products", "store/checkout", "store/confirm", "store/orders", "store/webhook", "admin/store", "plugin/store/queue", "plugin/store/ack"]);

// ---------- public ----------
async function publicProducts(req, res, ctx) {
  const store = readStore();
  const user = await ctx.currentUser(req);
  const products = store.products
    .filter((p) => p.enabled !== false)
    .sort(sortProducts)
    .map(publicProduct);
  ctx.send(res, 200, {
    ok: true,
    currency: CURRENCY,
    checkoutEnabled: Boolean(stripeSecret() && stripePublishable()),
    servers: storeServers(),
    products,
    user: user ? { username: user.username } : null
  });
}

function publicProduct(p) {
  return { id: p.id, serverId: p.serverId, category: p.category || "", name: p.name, description: p.description || "", priceCents: p.priceCents, image: p.image || "", sort: p.sort || 0 };
}

function storeServers() {
  return config.gamemodes.map((m) => ({ id: m.id, name: m.name, ip: m.address || m.ip, tag: m.tag, status: m.status }));
}

async function myOrders(req, res, ctx) {
  const user = await ctx.currentUser(req);
  if (!user) return ctx.send(res, 401, { error: "Log in to see your purchases." });
  const store = readStore();
  const orders = store.orders
    .filter((o) => sameUser(o.username, user.username) && o.status !== "pending")
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 25)
    .map((o) => publicOrder(o, store));
  ctx.send(res, 200, { ok: true, orders });
}

function publicOrder(o, store) {
  const deliveries = store.deliveries.filter((d) => d.orderId === o.id);
  return {
    id: o.id,
    productName: o.productName,
    serverId: o.serverId,
    totalCents: o.totalCents,
    status: o.status,
    createdAt: o.createdAt,
    paidAt: o.paidAt || "",
    delivered: deliveries.length > 0 && deliveries.every((d) => d.status !== "pending"),
    pendingCommands: deliveries.filter((d) => d.status === "pending").length
  };
}

// ---------- checkout ----------
async function checkout(req, res, ctx) {
  if (req.method !== "POST") return ctx.send(res, 405, { error: "POST required." });
  const user = await ctx.currentUser(req);
  if (!user) return ctx.send(res, 401, { error: "You need an IconRealms account to buy. Run /register in-game, then log in.", needsLogin: true });
  if (!user.inGameRegistered) return ctx.send(res, 403, { error: "Register in-game with /register before buying." });
  const secret = stripeSecret();
  const publishableKey = stripePublishable();
  if (!secret || !publishableKey) return ctx.send(res, 503, { error: "The store is not set up for payments yet." });

  const { productId } = await ctx.readBody(req);
  const product = readStore().products.find((p) => p.id === productId && p.enabled !== false);
  if (!product) return ctx.send(res, 404, { error: "That package is no longer available." });
  if (!Number.isInteger(product.priceCents) || product.priceCents < 50) return ctx.send(res, 400, { error: "This package has an invalid price." });

  const db = await ctx.readDb();
  const account = db.accounts.find((a) => sameUser(a.username, user.username));
  const server = config.gamemodes.find((m) => m.id === product.serverId);
  const orderId = `ir_${crypto.randomBytes(9).toString("hex")}`;

  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("ui_mode", "embedded_page");
  params.set("return_url", `${SITE}/store/?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  params.set("client_reference_id", orderId);
  if (account?.email) params.set("customer_email", account.email);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", CURRENCY);
  params.set("line_items[0][price_data][unit_amount]", String(product.priceCents));
  params.set("line_items[0][price_data][tax_behavior]", "exclusive");
  params.set("line_items[0][price_data][product_data][name]", `${product.name}${server ? ` (${server.name})` : ""}`);
  params.set("line_items[0][price_data][product_data][description]", `Delivered in-game to ${user.username}`);
  params.set("line_items[0][price_data][product_data][tax_code]", "txcd_10000000");
  const stripeImage = product.image && !isVideoUrl(product.image) ? (product.image.startsWith("/uploads/") ? `${SITE}${product.image}` : product.image) : "";
  if (/^https:\/\//.test(stripeImage)) params.set("line_items[0][price_data][product_data][images][0]", stripeImage);
  params.set("metadata[source]", "iconrealms-store");
  params.set("metadata[irOrderId]", orderId);
  params.set("metadata[irPlayer]", user.username);
  params.set("metadata[irProductId]", product.id);
  params.set("metadata[irServerId]", product.serverId);
  params.set("payment_intent_data[metadata][source]", "iconrealms-store");
  params.set("payment_intent_data[metadata][irOrderId]", orderId);
  params.set("payment_intent_data[metadata][irPlayer]", user.username);

  let response;
  let data;
  try {
    response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": orderId },
      body: params
    });
    data = await response.json().catch(() => ({}));
  } catch (error) {
    console.error("Stripe checkout request failed", error?.message);
    return ctx.send(res, 502, { error: "Payment provider could not be reached. Try again in a minute." });
  }
  if (!response.ok || !data.client_secret) {
    console.error("Stripe checkout rejected", response.status, stripeError(data));
    return ctx.send(res, 502, { error: `Checkout could not be started${stripeError(data) ? `: ${stripeError(data)}` : "."}` });
  }

  await mutate((store) => {
    store.orders.push({
      id: orderId,
      username: user.username,
      uuid: account?.uuid || "",
      email: account?.email || "",
      productId: product.id,
      productName: product.name,
      serverId: product.serverId,
      totalCents: product.priceCents,
      currency: CURRENCY,
      status: "pending",
      stripeSessionId: data.id,
      createdAt: new Date().toISOString()
    });
    pruneAbandoned(store);
  });

  ctx.send(res, 200, { ok: true, clientSecret: data.client_secret, publishableKey, productName: product.name });
}

// Called from the return page so the buyer sees their order even if the webhook is a few seconds late.
async function confirm(req, res, ctx) {
  const { sessionId } = await ctx.readBody(req);
  if (!/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ""))) return ctx.send(res, 400, { error: "Invalid checkout session." });
  const session = await stripeGet(`checkout/sessions/${encodeURIComponent(sessionId)}`);
  if (!session || session.metadata?.source !== "iconrealms-store") return ctx.send(res, 404, { error: "Checkout not found." });
  if (session.payment_status === "paid") await fulfill(session);
  const store = readStore();
  const order = store.orders.find((o) => o.id === session.metadata.irOrderId);
  if (!order) return ctx.send(res, 404, { error: "Order not found." });
  ctx.send(res, 200, { ok: true, order: { ...publicOrder(order, store), username: order.username } });
}

// ---------- webhook ----------
async function webhook(req, res, ctx) {
  const raw = await readRaw(req);
  try {
    verifySignature(req, raw);
  } catch (error) {
    return ctx.send(res, 400, { error: error.message });
  }
  let event;
  try { event = JSON.parse(raw); } catch { return ctx.send(res, 400, { error: "Bad JSON." }); }
  const object = event?.data?.object || {};
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (object.metadata?.source === "iconrealms-store" && object.payment_status === "paid") await fulfill(object);
        break;
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        if (object.metadata?.source === "iconrealms-store") await setOrderStatus({ orderId: object.metadata.irOrderId }, event.type.endsWith("failed") ? "failed" : "expired", { onlyIf: "pending" });
        break;
      case "charge.refunded":
        if (object.refunded) await setOrderStatus({ paymentIntent: object.payment_intent }, "refunded", { cancelDeliveries: true });
        break;
      case "charge.dispute.created":
        await setOrderStatus({ paymentIntent: object.payment_intent }, "disputed", { cancelDeliveries: true });
        break;
      default:
        break;
    }
  } catch (error) {
    console.error("store webhook failed", event?.type, error);
    return ctx.send(res, 500, { error: "Webhook handling failed." });
  }
  ctx.send(res, 200, { received: true });
}

async function fulfill(session) {
  const orderId = session.metadata?.irOrderId;
  if (!orderId) return;
  await mutate((store) => {
    const order = store.orders.find((o) => o.id === orderId);
    if (!order || order.status === "paid" || order.status === "refunded" || order.status === "disputed") return;
    const product = store.products.find((p) => p.id === order.productId);
    order.status = "paid";
    order.paidAt = new Date().toISOString();
    order.paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || "";
    order.amountPaidCents = session.amount_total ?? order.totalCents;
    const commands = product?.commands?.length ? product.commands : order.commandsSnapshot || [];
    order.commandsSnapshot = commands;
    for (const cmd of commands) {
      store.deliveries.push({
        id: crypto.randomUUID(),
        orderId: order.id,
        serverId: order.serverId,
        username: order.username,
        uuid: order.uuid || "",
        command: fillPlaceholders(cmd.command, order),
        requireOnline: cmd.requireOnline !== false,
        status: "pending",
        createdAt: new Date().toISOString(),
        leasedUntil: 0
      });
    }
  });
}

async function setOrderStatus(match, status, { onlyIf, cancelDeliveries } = {}) {
  await mutate((store) => {
    const order = store.orders.find((o) => (match.orderId && o.id === match.orderId) || (match.paymentIntent && o.paymentIntent && o.paymentIntent === match.paymentIntent));
    if (!order || (onlyIf && order.status !== onlyIf)) return;
    order.status = status;
    order.updatedAt = new Date().toISOString();
    if (cancelDeliveries) {
      store.deliveries.filter((d) => d.orderId === order.id && d.status === "pending").forEach((d) => { d.status = "cancelled"; });
    }
  });
}

function fillPlaceholders(command, order) {
  return String(command || "")
    .replace(/\{player\}|\{username\}/gi, order.username)
    .replace(/\{uuid\}/gi, order.uuid || order.username)
    .replace(/\{order\}/gi, order.id)
    .replace(/\{price\}/gi, (order.totalCents / 100).toFixed(2))
    .replace(/^\//, "");
}

// ---------- plugin API ----------
// POST { server: "icongens", online: [{ username, uuid }] } -> commands to run now
async function pluginQueue(req, res, ctx) {
  if (!ctx.validPlugin(req)) return ctx.send(res, 401, { error: "Plugin secret rejected." });
  const body = await ctx.readBody(req);
  const serverId = String(body.server || "").toLowerCase();
  if (!serverId) return ctx.send(res, 400, { error: "Missing server id." });
  const online = (Array.isArray(body.online) ? body.online : []).map((p) => ({ name: String(p.username || "").toLowerCase(), uuid: String(p.uuid || "").toLowerCase() }));
  const now = Date.now();
  const commands = await mutate((store) => {
    const due = store.deliveries.filter((d) => {
      if (d.status !== "pending" || String(d.serverId).toLowerCase() !== serverId || (d.leasedUntil || 0) > now) return false;
      if (!d.requireOnline) return true;
      return online.some((p) => p.name === d.username.toLowerCase() || (d.uuid && p.uuid === d.uuid.toLowerCase()));
    }).slice(0, 50);
    due.forEach((d) => { d.leasedUntil = now + LEASE_MS; d.attempts = (d.attempts || 0) + 1; });
    return due.map((d) => ({ id: d.id, command: d.command, username: d.username, uuid: d.uuid, requireOnline: d.requireOnline, orderId: d.orderId }));
  });
  ctx.send(res, 200, { ok: true, commands });
}

// POST { server, ids: [...] } -> mark executed
async function pluginAck(req, res, ctx) {
  if (!ctx.validPlugin(req)) return ctx.send(res, 401, { error: "Plugin secret rejected." });
  const { ids } = await ctx.readBody(req);
  const set = new Set(Array.isArray(ids) ? ids.map(String) : []);
  const count = await mutate((store) => {
    let n = 0;
    store.deliveries.forEach((d) => {
      if (set.has(d.id) && d.status === "pending") {
        d.status = "done";
        d.executedAt = new Date().toISOString();
        n += 1;
      }
    });
    return n;
  });
  ctx.send(res, 200, { ok: true, acknowledged: count });
}

// ---------- admin ----------
async function adminStore(req, res, ctx) {
  const user = await ctx.currentUser(req);
  if (!user?.isAdmin) return ctx.send(res, 403, { error: "Admins only." });
  if (req.method === "GET") {
    const store = readStore();
    const orders = [...store.orders].filter((o) => o.status !== "pending" && o.status !== "expired").sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 100);
    const paid = store.orders.filter((o) => o.status === "paid");
    return ctx.send(res, 200, {
      ok: true,
      servers: storeServers(),
      products: [...store.products].sort(sortProducts),
      orders: orders.map((o) => ({ ...o, deliveries: store.deliveries.filter((d) => d.orderId === o.id) })),
      stats: {
        revenueCents: paid.reduce((sum, o) => sum + (o.amountPaidCents || o.totalCents || 0), 0),
        paidOrders: paid.length,
        pendingDeliveries: store.deliveries.filter((d) => d.status === "pending").length
      },
      paymentsConfigured: Boolean(stripeSecret() && stripePublishable())
    });
  }
  const body = await ctx.readBody(req);
  if (body.action === "save-product") {
    const product = validateProduct(body.product || {});
    if (product.error) return ctx.send(res, 400, { error: product.error });
    await mutate((store) => {
      const existing = store.products.find((p) => p.id === product.id);
      if (existing) Object.assign(existing, product, { updatedAt: new Date().toISOString() });
      else store.products.push({ ...product, createdAt: new Date().toISOString() });
    });
    return ctx.send(res, 200, { ok: true, id: product.id });
  }
  if (body.action === "delete-product") {
    await mutate((store) => { store.products = store.products.filter((p) => p.id !== body.id); });
    return ctx.send(res, 200, { ok: true });
  }
  if (body.action === "toggle-product") {
    await mutate((store) => {
      const p = store.products.find((item) => item.id === body.id);
      if (p) p.enabled = Boolean(body.enabled);
    });
    return ctx.send(res, 200, { ok: true });
  }
  if (body.action === "resend-order") {
    const n = await mutate((store) => {
      const order = store.orders.find((o) => o.id === body.id);
      if (!order || order.status !== "paid") return 0;
      for (const cmd of order.commandsSnapshot || []) {
        store.deliveries.push({ id: crypto.randomUUID(), orderId: order.id, serverId: order.serverId, username: order.username, uuid: order.uuid || "", command: fillPlaceholders(cmd.command, order), requireOnline: cmd.requireOnline !== false, status: "pending", createdAt: new Date().toISOString(), leasedUntil: 0, manual: true });
      }
      return (order.commandsSnapshot || []).length;
    });
    return ctx.send(res, 200, { ok: true, queued: n });
  }
  if (body.action === "cancel-delivery") {
    await mutate((store) => {
      const d = store.deliveries.find((item) => item.id === body.id);
      if (d && d.status === "pending") d.status = "cancelled";
    });
    return ctx.send(res, 200, { ok: true });
  }
  if (body.action === "manual-delivery") {
    const username = String(body.username || "").trim();
    const command = String(body.command || "").trim();
    const serverId = String(body.serverId || "");
    if (!/^[A-Za-z0-9_]{2,16}$/.test(username) || !command || !config.gamemodes.some((m) => m.id === serverId)) return ctx.send(res, 400, { error: "Username, server and command are required." });
    await mutate((store) => {
      store.deliveries.push({ id: crypto.randomUUID(), orderId: "", serverId, username, uuid: "", command: fillPlaceholders(command, { username, uuid: "", id: "manual", totalCents: 0 }), requireOnline: body.requireOnline !== false, status: "pending", createdAt: new Date().toISOString(), leasedUntil: 0, manual: true });
    });
    return ctx.send(res, 200, { ok: true });
  }
  return ctx.send(res, 400, { error: "Unknown store action." });
}

function validateProduct(input) {
  const name = String(input.name || "").trim().slice(0, 80);
  const serverId = String(input.serverId || "");
  const price = Math.round(Number(String(input.price ?? "").replace(/[^0-9.]/g, "")) * 100);
  if (!name) return { error: "Package name is required." };
  if (!config.gamemodes.some((m) => m.id === serverId)) return { error: "Choose which server this package belongs to." };
  if (!Number.isFinite(price) || price < 50) return { error: "Price must be at least $0.50." };
  const commands = (Array.isArray(input.commands) ? input.commands : String(input.commands || "").split("\n"))
    .map((line) => String(typeof line === "object" ? line.command : line).trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((command) => ({ command: command.replace(/^\//, "").slice(0, 500), requireOnline: input.requireOnline !== false }));
  if (!commands.length) return { error: "Add at least one command (one per line)." };
  const image = String(input.image || "").trim();
  return {
    id: /^[a-z0-9-]{4,40}$/.test(String(input.id || "")) ? input.id : `pkg-${crypto.randomBytes(5).toString("hex")}`,
    serverId,
    category: String(input.category || "").trim().slice(0, 40),
    name,
    description: String(input.description || "").trim().slice(0, 1200),
    priceCents: price,
    image: isMediaUrl(image) || /^https?:\/\//.test(image) ? image.slice(0, 500) : "",
    commands,
    requireOnline: input.requireOnline !== false,
    enabled: input.enabled !== false,
    sort: Number.isFinite(Number(input.sort)) ? Number(input.sort) : 0
  };
}

// ---------- helpers ----------
function pruneAbandoned(store) {
  const cutoff = Date.now() - 2 * 24 * 60 * 60 * 1000;
  store.orders = store.orders.filter((o) => !(["pending", "expired"].includes(o.status) && new Date(o.createdAt).getTime() < cutoff));
}

function sortProducts(a, b) {
  return (a.serverId || "").localeCompare(b.serverId || "") || (a.category || "").localeCompare(b.category || "") || (a.sort || 0) - (b.sort || 0) || a.priceCents - b.priceCents;
}

async function stripeGet(pathname) {
  const secret = stripeSecret();
  if (!secret) return null;
  try {
    const response = await fetch(`https://api.stripe.com/v1/${pathname}`, { headers: { Authorization: `Bearer ${secret}` } });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

function verifySignature(req, raw) {
  const secret = String(process.env.STORE_STRIPE_WEBHOOK_SECRET || "").trim();
  if (!secret) throw new Error("Webhook secret not configured.");
  const header = String(req.headers["stripe-signature"] || "");
  const parts = header.split(",").map((part) => part.split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1] || "";
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value).filter(Boolean);
  if (!timestamp || !signatures.length) throw new Error("Missing Stripe signature.");
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) throw new Error("Stale Stripe signature.");
  const expected = Buffer.from(crypto.createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex"), "hex");
  const ok = signatures.some((sig) => {
    const buf = Buffer.from(sig, "hex");
    return buf.length === expected.length && crypto.timingSafeEqual(buf, expected);
  });
  if (!ok) throw new Error("Invalid Stripe signature.");
}

function readRaw(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 1_000_000) return req.destroy();
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("close", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function stripeSecret() { return String(process.env.STRIPE_SECRET_KEY || "").trim(); }
function stripePublishable() {
  const key = String(process.env.STRIPE_PUBLISHABLE_KEY || "").trim();
  return /^pk_(live|test)_/.test(key) ? key : "";
}
function stripeError(data) {
  return String(data?.error?.message || "").replace(/sk_(live|test)_[A-Za-z0-9]+/g, "[redacted]").slice(0, 200);
}
function sameUser(a, b) { return String(a || "").toLowerCase() === String(b || "").toLowerCase(); }

module.exports = { handleStore, routes, readStore };
