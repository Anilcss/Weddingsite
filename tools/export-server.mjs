// Tiny local server behind the "Export as MP4" button. Run with: npm run export-server
import http from 'node:http';
import { createReadStream, unlinkSync } from 'node:fs';
import { exportMp4 } from './export-mp4.mjs';

const APP_URL = process.env.APP_URL || 'http://localhost:4200';
let busy = false;
http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  if (req.url !== '/export' || req.method !== 'POST') return res.writeHead(404).end();
  if (busy) return res.writeHead(409).end('Export already running');
  busy = true;
  const file = `export-${Date.now()}.mp4`;
  try {
    await exportMp4({ url: APP_URL, out: file });
    res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Disposition': 'attachment; filename="Sushmitha-Anil-Wedding-Invitation.mp4"' });
    createReadStream(file).pipe(res).on('close', () => { try { unlinkSync(file); } catch {} });
  } catch (e) { console.error(e); res.writeHead(500).end(String(e)); }
  finally { busy = false; }
}).listen(4300, () => console.log('MP4 export server on http://localhost:4300 (app: ' + APP_URL + ')'));
