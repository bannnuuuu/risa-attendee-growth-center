const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const ROOT = __dirname;
// Load a local .env file without adding a dependency. Never commit .env.
try {
  for (const line of fs
    .readFileSync(path.join(ROOT, ".env"), "utf8")
    .split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]])
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
} catch {}
const { runAI, MODEL } = require("./lib/ai");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};
function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}
async function readBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 250000)
      throw Object.assign(
        new Error(
          "Request is too large. Keep the workspace snapshot under 250 KB.",
        ),
        { status: 413 },
      );
  }
  return JSON.parse(raw || "{}");
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/status" && req.method === "GET")
    return send(res, 200, {
      configured: Boolean(process.env.GEMINI_API_KEY),
      model: MODEL,
    });
  if (url.pathname === "/api/chat" && req.method === "POST") {
    try {
      const body = await readBody(req);
      if (!body.snapshot || !Array.isArray(body.messages))
        return send(res, 400, {
          error:
            "The current workspace snapshot and conversation are required.",
        });
      return send(res, 200, await runAI(body));
    } catch (error) {
      return send(res, error.status || 400, {
        error: error.message || "The analyst could not answer this request.",
      });
    }
  }
  if (req.method !== "GET" && req.method !== "HEAD")
    return send(res, 405, { error: "Method not allowed." });
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.split("/").some((part) => part.startsWith(".")))
    return send(res, 404, { error: "File not found." });
  if (pathname === "/") pathname = "/index.html";
  const target = path.resolve(ROOT, `.${pathname}`);
  if (!target.startsWith(ROOT + path.sep) && target !== ROOT)
    return send(res, 403, { error: "Not allowed." });
  fs.readFile(target, (err, data) => {
    if (err) return send(res, 404, { error: "File not found." });
    res.writeHead(200, {
      "Content-Type": mime[path.extname(target)] || "application/octet-stream",
    });
    res.end(data);
  });
});
const port = Number(process.env.PORT) || 4173;
server.listen(port, "127.0.0.1", () =>
  console.log(`Growth Center running at http://127.0.0.1:${port}`),
);
