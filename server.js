// Zero-dependency local server for the character sheet tool.
// Serves the app + vendored SRD data, and reads/writes character .md files.
// Run: node server.js   ->   http://127.0.0.1:8787
import { createServer } from "node:http";
import { readFile, readdir, writeFile, unlink, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { dirname, join, extname, sep } from "node:path";
import { parseCharacter } from "./public/calc.mjs";

const execFileP = promisify(execFile);

const ROOT = dirname(fileURLToPath(import.meta.url));
const CHARS = join(ROOT, "characters");
const DATA = join(ROOT, "data");
const PUBLIC = join(ROOT, "public");
const PORT = process.env.PORT || 8787;

const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".md": "text/markdown",
  ".svg": "image/svg+xml",
};

// Only [a-z0-9-] filenames; blocks path traversal into characters/.
const safeSlug = (s) => /^[a-z0-9-]+$/.test(s) ? s : null;

const send = (res, code, body, type = "text/plain") => {
  res.writeHead(code, { "Content-Type": type });
  res.end(body);
};

// Serve `rel` from within `baseDir` only; join() resolves `..`, then we reject
// anything that lands outside baseDir (blocks traversal to sibling repo files).
async function serveFrom(res, baseDir, rel) {
  const file = join(baseDir, rel);
  if (file !== baseDir && !file.startsWith(baseDir + sep)) return send(res, 403, "Forbidden");
  try {
    const buf = await readFile(file);
    send(res, 200, buf, MIME[extname(file)] || "application/octet-stream");
  } catch {
    send(res, 404, "Not found");
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = decodeURIComponent(url.pathname);

  // --- character API ---
  if (path === "/api/characters" && req.method === "GET") {
    try {
      const files = (await readdir(CHARS)).filter((f) => f.endsWith(".md"));
      const list = [];
      for (const f of files) {
        try {
          const { data } = parseCharacter(await readFile(join(CHARS, f), "utf8"));
          list.push({ slug: f.replace(/\.md$/, ""), name: data.name, class: data.class, level: data.level, species: data.species, campaign: data.campaign });
        } catch { /* skip unparseable */ }
      }
      list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      return send(res, 200, JSON.stringify(list), "application/json");
    } catch {
      return send(res, 200, "[]", "application/json");
    }
  }

  const pdfMatch = path.match(/^\/api\/characters\/([^/]+)\/pdf$/);
  if (pdfMatch && req.method === "GET") {
    const slug = safeSlug(pdfMatch[1]);
    if (!slug) return send(res, 400, "Bad slug");
    const charFile = join(CHARS, slug + ".md");
    try {
      await execFileP(process.execPath, [join(ROOT, "scripts", "fill-pdf.mjs"), charFile]);
      const pdf = await readFile(join(ROOT, "out", slug + ".pdf"));
      const { data } = parseCharacter(await readFile(charFile, "utf8"));
      const fname = `${data.name || slug} - Character Sheet.pdf`;
      res.writeHead(200, { "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${fname.replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(fname)}` });
      return res.end(pdf);
    } catch (err) {
      return send(res, 500, "PDF fill failed:\n" + (err.stderr || err.message));
    }
  }

  const apiMatch = path.match(/^\/api\/characters\/([^/]+)$/);
  if (apiMatch) {
    const slug = safeSlug(apiMatch[1]);
    if (!slug) return send(res, 400, "Bad slug");
    const file = join(CHARS, `${slug}.md`);
    if (req.method === "PUT") {
      // ?new=1 means "create" — refuse to clobber an existing character.
      if (url.searchParams.has("new")) {
        try { await access(file); return send(res, 409, JSON.stringify({ error: "slug exists", slug }), "application/json"); }
        catch { /* doesn't exist — ok to create */ }
      }
      let body = "";
      for await (const chunk of req) body += chunk;
      await writeFile(file, body);
      return send(res, 200, JSON.stringify({ ok: true, slug }), "application/json");
    }
    if (req.method === "DELETE") {
      try { await unlink(file); } catch { /* already gone */ }
      return send(res, 200, JSON.stringify({ ok: true }), "application/json");
    }
  }

  // --- static: character files, vendored data, and the app ---
  if (path.startsWith("/characters/")) return serveFrom(res, CHARS, path.slice("/characters/".length));
  if (path.startsWith("/data/")) return serveFrom(res, DATA, path.slice("/data/".length));
  if (path === "/") return serveFrom(res, PUBLIC, "index.html");
  if (path.startsWith("/public/")) return serveFrom(res, PUBLIC, path.slice("/public/".length));
  return serveFrom(res, PUBLIC, path.slice(1));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Character sheet tool -> http://127.0.0.1:${PORT}`);
});
