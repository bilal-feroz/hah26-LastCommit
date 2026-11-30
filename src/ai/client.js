// The browser's side of the AI tutor. It sends the smallest description of what happened (which
// lesson, which answer, the figure's numbers, or one question) to the book's own server function
// and gets back a sentence, and perhaps steps for the figure. It never holds a key: that stays on
// the server (see server/tutor.js).

const URL = `${import.meta.env.BASE_URL}api/tutor`;
let on = null;

async function call(init, ms) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    const res = await fetch(URL, { ...init, signal: stop.signal });
    return await res.json();
  } catch {
    return { ok: false, reason: 'error' };
  } finally {
    clearTimeout(timer);
  }
}

/** Ask once, at start-up, whether a tutor is there at all (a static copy of the book has none). */
export async function aiReady(again = false) {
  if (on === null || again) on = (await call({ method: 'GET' }, 5000)).ai === true;
  return on;
}

export const aiOn = () => on === true;

/** Returns { ok: true, text, actions? } or { ok: false, reason }. Never throws. */
export async function askAI(payload, ms = 15000) {
  if (!on) return { ok: false, reason: 'off' };
  const out = await call({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, ms);
  return out && typeof out === 'object' ? out : { ok: false, reason: 'error' };
}
