// Tiny static server with SPA fallback for the web export. Usage: node serve.js <dir> <port>
const http = require("http"), fs = require("fs"), path = require("path");
const dir = path.resolve(process.argv[2]), port = Number(process.argv[3] || 8099);
const types = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".png": "image/png", ".ttf": "font/ttf", ".json": "application/json", ".ico": "image/x-icon" };
http.createServer((req, res) => {
  let p = path.join(dir, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) p = path.join(dir, "index.html");
  res.writeHead(200, { "Content-Type": types[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(port, "127.0.0.1", () => console.log("serving", dir, port));
