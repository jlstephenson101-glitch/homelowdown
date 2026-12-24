// a tiny local server that mimics Vercel: static files from the repo root, api/*.js as handlers
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };
http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname.startsWith("/api/")) {
    const file = path.join(root, u.pathname + ".js");
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end("no api"); }
    const mod = await import(pathToFileURL(file).href + "?t=" + Date.now());
    const r = { setHeader: (k, v) => res.setHeader(k, v), status(c) { res.statusCode = c; return r; }, json(o) { res.end(JSON.stringify(o)); return r; }, end: b => res.end(b) };
    return mod.default({ query: Object.fromEntries(u.searchParams), method: req.method, headers: req.headers }, r);
  }
  let p = u.pathname === "/" ? "/index.html" : u.pathname;
  let file = path.join(root, p);
  if (!path.extname(file) && fs.existsSync(file + ".html")) file += ".html";
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end("not found"); }
  res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
  fs.createReadStream(file).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log("dev on http://localhost:" + (process.env.PORT || 3000)));
