// Public hosting: serves the game and relays players. npm i ws && node server.js  (PORT, default 8080)
const http = require('http'), fs = require('fs'), path = require('path'), { WebSocketServer } = require('ws');
const G = path.join(__dirname, '..', 'game'), M = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.json': 'application/json' }, rooms = new Map();
const srv = http.createServer((q, r) => { let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400); return r.end(); } const f = path.join(G, path.normalize(u === '/' ? '/index.html' : u)); if (!f.startsWith(G + path.sep)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': M[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws, q) => {
  const p = new URL(q.url, 'http://x').searchParams, name = (p.get('room') || 'atyrau').slice(0, 40), id = (p.get('id') || '').replace(/\W/g, '').slice(0, 16); let room = rooms.get(name); if (!room) rooms.set(name, room = new Map()); if (!id || room.has(id) || room.size >= 60) return ws.close();
  for (const [k, o] of room) if (o.last) ws.send(o.last); room.set(id, ws); let n = 0; const t = setInterval(() => n = 0, 1000);
  ws.on('message', d => { if (++n > 40) return; try { const m = JSON.parse(d); if (!m.p || typeof m.p !== 'object') return; ws.last = JSON.stringify({ id, p: m.p }); for (const [k, o] of room) if (k !== id && o.readyState === 1 && o.bufferedAmount < 1e6) o.send(ws.last); } catch { } });
  ws.on('error', () => { }); ws.on('close', () => { clearInterval(t); room.delete(id); for (const o of room.values()) if (o.readyState === 1) o.send(JSON.stringify({ gone: id })); if (!room.size) rooms.delete(name); });
});
srv.listen(process.env.PORT || 8080, () => console.log('http://localhost:' + srv.address().port));
