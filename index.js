// Restart probe for DMT-75369. No dependencies.
const http = require('http');
const fs = require('fs');
const path = require('path');

const started = new Date().toISOString();
let hits = 0;

// DATA_DIR is a preset env var from AVALON-4867; fall back to ./data so the probe still runs without it.
const dataDirSource = process.env.DATA_DIR ? 'DATA_DIR' : 'fallback ./data';
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const counterFile = path.join(dataDir, 'restart-probe-counter.txt');

console.error(`[restart-probe] started at ${started} pid=${process.pid}`);

const send = (res, body) => {
  res.setHeader('Cache-Control', 'no-store'); // keep Dynamic Cache out of the way (AVALON-4881 is Won't Fix)
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body, null, 2));
};

http
  .createServer((req, res) => {
    hits++;
    const { pathname } = new URL(req.url, 'http://x');

    if (pathname === '/vars') {
      return send(res, { PROBE_VAR: process.env.PROBE_VAR ?? null, pid: process.pid, started });
    }

    if (pathname === '/data') {
      const before = fs.existsSync(counterFile) ? Number(fs.readFileSync(counterFile, 'utf8')) || 0 : 0;
      fs.writeFileSync(counterFile, String(before + 1));
      return send(res, { dataDirSource, dataDir, counter: before + 1, pid: process.pid, started });
    }

    if (pathname === '/boom') {
      console.error(`[restart-probe] BOOM test error at ${new Date().toISOString()}`);
      return send(res, { logged: 'stderr line written', pid: process.pid });
    }

    return send(res, { pid: process.pid, started, hits, uptime_s: Math.round(process.uptime()) });
  })
  .listen(process.env.PORT || 3000);
