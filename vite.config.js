import { defineConfig, loadEnv } from 'vite';

/**
 * The AI tutor is a server function (api/tutor.js on Vercel). This mounts the same handler on the
 * local dev and preview servers, so `npm run dev` has a working tutor when ANTHROPIC_API_KEY is in
 * .env.local (a file git ignores). Without a key the book simply uses its own prepared replies.
 */
function tutorApi(mode) {
  const mount = (server) => {
    const env = loadEnv(mode, process.cwd(), '');
    for (const k of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'TUTOR_MODEL']) if (env[k] && !process.env[k]) process.env[k] = env[k];
    server.middlewares.use('/api/tutor', async (req, res) => {
      const send = (status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };
      try {
        const { tutor, probe } = await import('./server/tutor.js');
        if (req.method === 'GET') return send(200, probe());
        if (req.method !== 'POST') return send(405, { ok: false, reason: 'bad' });
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (raw.length > 8000) return send(413, { ok: false, reason: 'bad' }); }
        let body = null;
        try { body = JSON.parse(raw); } catch { /* answered as a bad request below */ }
        const out = await tutor(body, { ip: req.socket.remoteAddress, origin: req.headers.origin, host: req.headers.host });
        return send(out.status, out.body);
      } catch {
        return send(500, { ok: false, reason: 'error', code: 'server' });
      }
    });
  };
  return { name: 'prayog-tutor-api', configureServer: mount, configurePreviewServer: mount };
}

// Relative base so the built book can be opened from any folder or static host.
export default defineConfig(({ mode }) => ({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1400 },
  plugins: [tutorApi(mode)],
}));
