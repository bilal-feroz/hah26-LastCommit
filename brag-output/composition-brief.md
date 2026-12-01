# Hyperframes Composition Brief: Prayog

## Objective
A two-minute showcase film for Prayog: problem, solution, how the AI works, setup and scale, what comes next.

## Output
- Composition directory: `brag-output/composition/`
- Rendered video: `brag-output/brag.mp4`
- Format: landscape, 1920x1080, 30 fps
- Duration: 125 s

## Source material
- Project root: the repository; read README.md, src/main.js, src/engine/*, src/lessons/*, src/tutor/*, src/ai/*, src/style.css
- Product name: Prayog
- Strongest claim: "A physics textbook that performs its own experiments, and learns its reader."
- Real footage: eleven takes filmed from a private build of the site with the app's own stepping hook
  (window.__prayog.run), so every frame is the real renderer.

## How it is built
- `build/edl.mjs` is the film's clock: scenes, narration starts, footage cuts, sound effects.
- `build/words.mjs` turns the measured word timings into on-screen sync points and subtitle groups.
- `build/scenes/*.mjs` describe each scene; `build/build.mjs` writes `composition/`.
- `build/media.mjs` brings in the plates, takes, narration and sounds.
- To change timing, edit `build/edl.mjs` and run `node build/build.mjs`.

## Audio
- No music. Narration (Kokoro af_heart), the book's own recorded voice, the book's own sound effects.

## Checks
- `npx hyperframes check`: 0 errors. Warnings kept on purpose: chips and the answer slip are on screen
  for less than a full read (they are illustrations; the narration carries them), small-caps labels sit
  just under the phone type floor, and the first frame is blank paper (the poster frame replaces it).

## Filming the footage again
- `npx vite build --outDir brag-output/build/site` makes a private copy of the site.
- In `build/capture`: `npm i puppeteer-core`, then `node shots.mjs A` (and B, P, P2, Q, V, R, `M 3` to `M 6`) and `node plates.mjs`. Takes land in `build/clips`, plates in `build/plates`.
- `node build/media.mjs brag-output/build` brings them into the composition; `node build/build.mjs` writes it.
