// Submit every URL in the live sitemap to IndexNow (Bing, Yandex, Seznam…).
// Usage: node scripts/indexnow-ping.js
const fs = require("node:fs");
const path = require("node:path");
const site = "https://iconrealms.net";
const key = fs.readdirSync(path.join(__dirname, "..")).find((f) => /^[a-f0-9]{32}\.txt$/.test(f))?.slice(0, 32);
(async () => {
  if (!key) throw new Error("IndexNow key file missing");
  const xml = await (await fetch(`${site}/sitemap.xml`)).text();
  const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList })
  });
  console.log(`IndexNow: ${res.status} for ${urlList.length} URLs`);
})();
