const fs = require("node:fs");

// Files the self-hosted server (server.js on the VPS) needs. No Vercel or GitHub Pages pieces.
const required = [
  "server.js",
  "config.js",
  "package.json",
  "deploy.sh",
  "lib/server.js",
  "lib/render.js",
  "lib/store.js",
  "assets/site.css",
  "assets/app.js"
];

for (const file of required) {
  if (!fs.existsSync(file)) {
    console.error(`Missing ${file}`);
    process.exit(1);
  }
}

require("../lib/server.js");
require("../lib/render.js");
console.log("IconRealms server files verified.");
