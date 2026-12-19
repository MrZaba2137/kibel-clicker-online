const http = require("http");
const fs = require("fs");
const path = require("path");
const PORT = Number(process.env.PORT || 3000);
const GAME_FILE = path.join(__dirname, "Kibel-Kliker-PRO-ulepszony-autoclicker.html");
const players = new Map();
function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(body);
}
function snapshot() {
  const cutoff = Date.now() - 15000;
  for (const [id, player] of players) if (player.seen < cutoff) players.delete(id);
  return [...players.values()].map(({ seen, ...player }) => player)
    .sort((a, b) => b.paper - a.paper).slice(0, 100);
}
const server = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    fs.readFile(GAME_FILE, (err, data) => err
      ? send(res, 500, JSON.stringify({ error: "Nie można otworzyć pliku gry." }))
      : send(res, 200, data, "text/html; charset=utf-8"));
    return;
  }
  if (req.method === "POST" && req.url === "/api/heartbeat") {
    let body = "";
    req.on("data", chunk => { body += chunk; if (body.length > 4096) req.destroy(); });
    req.on("end", () => {
      try {
        const data = JSON.parse(body);
        if (typeof data.id !== "string" || data.id.length > 80 ||
            typeof data.nick !== "string" || data.nick.trim().length < 3) {
          return send(res, 400, JSON.stringify({ error: "Nieprawidłowe dane gracza." }));
        }
        players.set(data.id, {
          id: data.id, nick: data.nick.trim().slice(0, 20),
          paper: Math.max(0, Math.min(Number(data.paper) || 0, 1e30)),
          rebirths: Math.max(0, Math.floor(Number(data.rebirths) || 0)),
          toiletIdx: Math.max(0, Math.min(20, Math.floor(Number(data.toiletIdx) || 0))),
          pps: Math.max(0, Math.min(Number(data.pps) || 0, 1e30)), seen: Date.now()
        });
        send(res, 200, JSON.stringify(snapshot()));
      } catch { send(res, 400, JSON.stringify({ error: "Nieprawidłowy JSON." })); }
    });
    return;
  }
  send(res, 404, JSON.stringify({ error: "Nie znaleziono strony." }));
});
// Keep proxy connections open long enough to avoid intermittent 502 errors.
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Kibel Kliker działa na porcie ${PORT}`);
  console.log(`Otwórz http://localhost:${PORT}`);
});

