// Vercel function: POST /api/tutor. All the logic, and every rule about what may be asked, is in
// server/tutor.js; this file only reads the request. The Claude key is a Vercel environment variable.

import { tutor, probe } from '../server/tutor.js';

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') { res.status(200).json(probe()); return; }       // "is the tutor switched on?"
  if (req.method !== 'POST') { res.status(405).json({ ok: false, reason: 'bad' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const out = await tutor(body, { ip, origin: req.headers.origin, host: req.headers.host });
  res.status(out.status).json(out.body);
}
