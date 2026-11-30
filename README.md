# Prayog

**The physics book that performs its own experiments, and learns its reader.**

Team LastCommit · Hack After Hours 2026 · Track: **EdTech / Future of Learning**

Prayog (प्रयोग, "experiment") is an NCERT physics book for CBSE Class XI and XII that runs in a browser.
It looks like a book on a desk. Turn a page and a pen draws the diagram; the diagram then lifts off
the paper as a 3D ink model you can drag, tap and break. Before you touch it, the book asks you to
predict what will happen. A voice explains each figure the first time it stands up, and the figure
acts out what is being said. From your answers the book builds a probabilistic model of what you know and
which specific wrong ideas you hold, and it uses that model to choose what to say to you, which
experiment to send you back to, and which question to ask next. Tick an answer and the book pencils
its reply beside it on the spot. Ask it a question about the page and it answers in handwriting,
and where it can it makes the figure run the experiment that settles it.

![One spread of the book: a wrong prediction, the lifted flap, the live figure and the tutor's pencilled note](docs/screenshots/spread.jpg)

**Live:** https://hah26-lastcommit.vercel.app · Pitch deck: [pitch/Prayog-pitch.pdf](pitch/Prayog-pitch.pdf)

---

## 1. The problem

Physics in Class XI and XII is taught from still pictures of moving things. A student sees one
printed parabola, one printed coil, one printed ray diagram, memorises the formula beside it and
moves on. Three things go wrong:

- **The diagram cannot answer "what if?"** The interesting physics is in what changes when you
  change something, and a printed figure shows exactly one case.
- **Wrong ideas survive correct answers.** A student can compute a range with `R = u² sin 2θ / g`
  and still believe a steeper shot always goes farther, or that astronauts float because there is
  no gravity in orbit. Physics education research has shown for decades that these misconceptions
  are specific, common and resistant to being told the right answer; in Hake's survey of about
  6,000 students, courses built on interactive engagement produced roughly twice the conceptual
  gain of traditional lecture courses [1].
- **Nobody is watching the individual.** In a class of forty, a teacher cannot know that one
  student thinks a steady magnetic field drives a current and another thinks half a lens makes
  half an image. Simulations exist, but they sit outside the textbook, need a lab period, and
  treat every student the same.

Who is affected: CBSE students preparing for boards and entrance exams, particularly those
without a working lab or a tutor, and the teachers who have to diagnose forty sets of private
misunderstandings from a stack of marked answers.

## 2. The solution

One page, one idea, one experiment, in the order that the research says works:

1. **Predict.** Each lesson opens with a question whose wrong answers are the known misconceptions.
   Tick one and the book answers at once, in pencil, under the options: "Good job!" and what to
   notice, or "Not quite.", the right answer, why yours was tempting, and what to try. The flap
   that hides the full explanation will not lift until you commit.
2. **Touch the drawing.** The figure on the right-hand page is a live simulation with real
   numbers. A narrator says what it is while it demonstrates itself, then hands it to you. The
   margin fills with pencilled working that updates as you drag.
3. **Lift the flap.** Now read why. The tutor writes a note under the figure that names the idea
   you seem to hold and offers to *show you*: it runs the one experiment that contradicts it.
4. **Ask.** A line at the bottom of the page takes one question about it. The answer comes back on
   a slip of paper, and when showing beats telling the figure performs it: ask whether 30° and
   60° land together and the launcher fires both.
5. **Check yourself.** The last spread is an adaptive quiz and a report. Each question is the one
   the model expects to learn the most from. A 3D bar chart of your mastery moves as you answer.

### The six lessons

| # | Class | NCERT chapter | Lesson | You can | The question it settles |
|---|-------|---------------|--------|---------|-------------------------|
| 1 | XI | 3 · Motion in a Plane | Projectile motion | aim and fire a spring launcher | Do 30° and 60° land in the same place? |
| 2 | XI | 7 · Gravitation | Satellites and escape | fire Newton's cannon into orbit | Why do astronauts float? |
| 3 | XI | 13 · Oscillations | The simple pendulum | change length, bob and gravity | Does a heavier bob swing slower? |
| 4 | XII | 1 · Electric Charges and Fields | Coulomb's law and field lines | move and flip charges | What does doubling the distance do? |
| 5 | XII | 6 · Electromagnetic Induction | Faraday and Lenz | push a magnet through a coil | Does a magnet at rest drive a current? |
| 6 | XII | 9 · Ray Optics | The convex lens | slide candle, screen and a card | What does covering half the lens do? |

Chapter numbers follow the current (rationalised) NCERT textbooks. All lesson text, questions and
figures were written for this project.

| | | |
|---|---|---|
| ![Projectile motion](docs/screenshots/l1.jpg) | ![Satellites and escape](docs/screenshots/l2.jpg) | ![The simple pendulum](docs/screenshots/l3.jpg) |
| ![Coulomb's law and field lines](docs/screenshots/l4.jpg) | ![Faraday and Lenz](docs/screenshots/l5.jpg) | ![The convex lens](docs/screenshots/l6.jpg) |

### Architecture

```
index.html
src/
  main.js            the book's state machine: intro, page turns, pointer, camera attention
  engine/
    pipeline.js      frame pipeline: lit scene -> ink G-buffer -> bloom -> composite; the reading glass
    ink.js           paper-and-hatching material, glass, glow; shared "pen" and "lift" uniforms
    stage.js         desk, banker's lamp, lights (procedural wood, no image assets)
    book.js          boards, page blocks that trade thickness, a leaf that bends as it turns
    type.js          canvas typesetter: text flow, equations, hand-drawn marks
    pages.js         what is printed on every page, plus its touchable regions
    figure.js        base class for a figure: pen-drawn entrance, lift-off, callouts, drag/tap
    parts.js         shared parts: plate, wires, bead streams, vector arrows, dials
    widgets.js       answer flap that rolls up, self-writing pencil notes, rubber stamp
    camera.js        camera rig: glides between poses, or follows the reader's own scroll and drag
    audio.js         every sound effect, synthesised with WebAudio
    voice.js         the narration: what is said, when each line starts, and the cues the figures act on
  check.js           the physics self-check behind ?check=1
  lessons/           one file per lesson: its text, its apparatus, its physics, the commands it obeys
  ai/
    actions.js       what the AI tutor may ask each figure to do, and what its readings mean (pure data)
    client.js        the browser's side of the tutor: sends a few numbers, holds no key
  tutor/             the AI / data component (pure JS, no DOM, no network)
    bkt.js           Bayesian Knowledge Tracing
    misconceptions.js catalogue of 18 wrong ideas and the Bayes update on each
    items.js         item bank: 6 predictions + 18 quiz items, every distractor tagged
    engine.js        Tutor: observe -> beliefs -> note, next question, report
    sim.js           simulated learners with known ground truth
server/tutor.js      the AI tutor's server side: the only place the Claude key is read, every prompt, every limit
api/tutor.js         the Vercel function that exposes it at /api/tutor
public/voice/        seven recorded narration clips (mp3)
tests/               unit tests and the evaluation study
```

How the picture is made:

- **Everything is one WebGL scene** (three.js). Page text is typeset onto canvases by `type.js`
  and used as textures, so the camera can move freely and the figure shares light and shadow with
  the paper it stands on.
- **Ink outlines** are not geometry. Figure solids are rendered a second time into a G-buffer
  (view normal, 1/depth, pen progress); the compositor finds discontinuities in it and inks them,
  with a sub-pixel wobble so no line is perfectly straight.
- **Hatching** is a procedural shader: stroke width grows with darkness, where darkness comes from
  a fixed drawing light and the desk lamp's real shadow map.
- **The entrance.** Each figure starts squashed flat onto the page by a shear chosen to match the
  reading camera, so the flat drawing and the standing model coincide. A per-vertex "pen time"
  reveals the outlines in order; then the shear relaxes and the paper fill fades in.
- **Printed, then inked, then real.** Every figure is first rendered flat from above and printed
  onto its page, so the book reads as a normal textbook while you turn through it. On the open
  page the pen re-inks that drawing and it stands up; when you leave, it sinks back into print.
- **Attention.** The camera pushes in on the figure while the pointer is on it, and eases back to
  the spread for the text.
- **The reader's own camera.** Scroll to come closer (towards whatever is under the pointer), drag
  to look around the desk, right-drag to slide across it, double-click to hand the camera back.
  While the reader holds it the book stops moving it.
- **A reading glass.** Right-click and a long bar of glass in a brass frame follows the pointer over
  the text; right-click again to put it away.
  It is not a zoomed copy of the frame: the scene is rendered a second time through a camera that
  sees only the patch under the glass, so the words inside are sharp at twice the size, and the
  flap, the pencil notes and the lamp light are all still there.
- **A voice that the figures obey.** Each lesson has one recorded clip (`public/voice`). `voice.js`
  holds its lines with the second at which each begins; some lines carry a cue. When the narrator
  says "push the magnet in" the magnet goes in, it stays put through "hold it still", and the needle
  kicks on the word "kicks". The moment the reader touches the figure the book stops acting and
  leaves it to them. What is being said is also shown as a line of text above the book.

![The reading glass over the left-hand page](docs/screenshots/glass.jpg)
- **Nothing stutters while it moves.** Every shader variant the book will ever use is compiled
  behind the opening veil. Page images are uploaded as plain RGBA and gamma-decoded in the shader,
  which takes about 1 ms instead of the 60 ms Chrome needs for an sRGB canvas upload. Page images
  for a turn are sent to the GPU before the leaf starts to move.

## 3. The AI / data component

There are two pieces, and they are kept apart on purpose. A small probabilistic model decides what
the reader knows; a language model is only ever given the pencil.

### 3a. A model of the reader

**What it is.** A learner model that runs in the browser and is updated by everything the reader
does (`src/tutor/`). It has three parts.

1. **Mastery: Bayesian Knowledge Tracing** [2]. One probability per chapter that the reader has
   the idea. Every graded response is a Bayes update with slip and guess parameters, followed by
   a learning transition; evidence comes from predictions (asked cold), quiz answers, lifting the
   flap, running an experiment and completing a figure challenge, each with its own parameters.
2. **Misconceptions: one belief per catalogued wrong idea** (18 of them, three per lesson). Every
   wrong option in the item bank is tagged with the misconception it reveals. Choosing it
   multiplies the odds of holding that idea by 0.7 / 0.15; answering correctly an item that
   offered it multiplies the odds by 0.25 / 0.75; running its counter-experiment multiplies them
   by 0.35.
3. **Policy: what to do with those beliefs.**
   - *The margin note.* If a misconception is more likely than not, the tutor names it in pencil
     under the figure and offers the experiment that contradicts it. "Show me" makes the figure
     perform that experiment.
   - *The next question.* The quiz asks the unasked item with the highest expected information
     gain about mastery, plus a bonus for items that can test an undecided misconception.
   - *The report.* Mastery per chapter, misconceptions spotted and cleared, a predicted score on a
     fresh question, and the lesson to read next.

![The closing spread: an adaptive quiz on the left, the reader's report on the right](docs/screenshots/report.jpg)

**Why this and not a chatbot.** The decisions the book has to make are small and specific: which
of eighteen wrong ideas does this reader hold, and which of six experiments will fix it. A
probabilistic model answers exactly that, every number in it can be explained to a teacher, it
needs no network and no API key, and it is kept on the device (in `localStorage`; "start as a new
reader" erases it). It is central rather than cosmetic: without it there is no margin note, no
counter-experiment, no question order and no report.

**How we tested it.**

*Unit tests* (`npm test`, 25 of its 39 tests): BKT updates against hand-computed values, monotonicity,
entropy and information-gain sanity, the odds update, item-bank integrity (every wrong option
tagged, every tag known), and end-to-end behaviour (a wrong prediction flags the right
misconception and stages the right experiment; the counter-experiment and correct answers clear
it; no question is ever repeated; state survives a save and reload).

*Evaluation study* (`npm run eval`, deterministic, seed 7). We have no classroom data yet, so we
test whether the model recovers a **known** ground truth: 4,000 simulated learners, each with a
hidden state per lesson (knows it with probability 0.35; otherwise holds one of that lesson's
misconceptions with probability 0.6), answering all 24 items with slip 0.1, and learning as they
go. Full output is in [`docs/eval-results.json`](docs/eval-results.json).

Predicting the next response before it is given (96,000 responses, 55.4% correct):

| | AUC | Accuracy | Brier | Log-loss |
|---|---|---|---|---|
| **Tutor (BKT)** | **0.692** | **0.637** | **0.220** | **0.628** |
| Baseline: global base rate | 0.500 | 0.554 | 0.247 | 0.687 |
| Baseline: learner's running mean | 0.555 | 0.553 | 0.255 | 0.706 |
| Ceiling: the simulator's true state | 0.848 | 0.811 | 0.141 | 0.445 |

What the adaptive question order buys (accuracy of the mastered / not-mastered call after *k*
quiz questions):

| Quiz questions asked | Adaptive | Random | Book order |
|---|---|---|---|
| 0 | 0.570 | 0.570 | 0.570 |
| 3 | **0.788** | 0.661 | 0.613 |
| 6 | **0.833** | 0.726 | 0.658 |
| 12 | **0.835** | 0.794 | 0.743 |
| 18 (all) | 0.826 | 0.827 | 0.829 |

The adaptive order reaches after 6 questions the accuracy that a random order needs all 18 to
reach. Final mastery classification is 0.826 accurate against a majority-class baseline of 0.612
(precision 0.920, recall 0.783). Expected calibration error of the next-response prediction is
0.034.

Misconception detection at belief > 0.5: recall 0.805, precision 0.311 against a base rate of
0.131 (AUC 0.799).

**What these numbers do and do not show.**

- The learners are simulated. The study shows that the model recovers a known truth and what the
  question policy is worth; it says nothing yet about real students.
- Misconception detection is deliberately high-recall and low-precision: one tagged wrong pick is
  enough to raise a flag, and a guessing learner hits a tagged option a third of the time. The
  cost of a false alarm is one re-run of an experiment, which we judged cheaper than missing a
  real misconception.
- The prediction is slightly under-confident at the top (predicts 0.61 where 0.72 is observed),
  because simulated misconception-holders guess worse than the model's flat one-in-three.
- The parameters (prior 0.25, slip 0.1, the likelihood ratios, the misconception priors of 0.2 to
  0.3) are our assumptions, not fitted values. Fitting them to real response logs is the next step.

### 3b. A language model with the pencil, and nothing else

**What it is.** Two things in the book are written by Claude (`claude-opus-5-5`, through the
Claude API), in the book's handwriting:

1. **The reply to an answer.** When a prediction or a quiz question is answered, the book writes
   "Good job!" or "Not quite." itself, instantly, and the model adds one sentence: for a wrong
   answer the right one, what made the wrong one tempting, and one thing to try on the figure.
   It is told which option was ticked, the answer key, the misconception that option is tagged
   with, and the figure's live readings.
2. **Ask the book.** One question about the open page. The model answers in at most 45 words and
   may return up to six steps for the figure to perform (`aim 30`, `fire`, `aim 60`, `fire`),
   chosen from a fixed list per lesson (`src/ai/actions.js`). It is also told which misconception
   the learner model currently suspects, so the answer can meet the reader where they are.

**Why a language model here, and only here.** Explaining why *this* wrong answer is tempting, in
one sentence, about *this* figure's current numbers, is a writing job, and so is answering a
question nobody anticipated. Deciding what the reader has mastered is not: that stays with the
model in 3a, which is small, explainable and tested against a known truth. The language model
never sees or changes those probabilities, and a step it sends to the figure is never counted as
the reader's own experiment.

**It is not a free chatbot.** The browser can make exactly two kinds of request and cannot write
the prompt for either: the server builds it from the book's own item bank and lesson sheets.
The only free text is the question (240 characters, passed as quoted data). The model must first
label what the question is about; anything that is not this page, this book or physics is answered
with one fixed line written in our code, not by the model.

**The key.** The Claude API key exists in one place, the server function's environment
(`ANTHROPIC_API_KEY`). It is not in this repository, not in the built site, and never reaches the
browser. The function accepts requests only from its own origin, limits each visitor to 40
requests in five minutes and all visitors together to 900 an hour (counted per running instance of
the function), caps the length of every reply, and drops any step a figure does not have. A spend
limit on the key itself, set in the Anthropic Console, is the backstop. Without a key, or without a network, the book says so to
nobody: it falls back to its own prepared reply for each answer and hides the ask line.

**What leaves the device.** Only when the tutor is used, and only this: which lesson, which
question and option, the figure's readings (a handful of numbers), a typed question, and the id of
a suspected misconception. No name, no account, no history.

**How we tested it.** `npm test` runs 14 tests of the server function against a stand-in for the
API (`tests/server.test.js`): malformed and unknown requests never reach the API; a request from
another origin is refused; the prompt carries the answer key and the right verdict; markdown and
stray openers are stripped from replies; steps the figure does not have are dropped and values
are clamped to their limits; an off-topic question gets the fixed line even if the model wrote an
answer; a reply that is not the JSON asked for is not passed on; the forty-first request in five
minutes is refused. The figures' commands were run headlessly (90 checks) to confirm that nothing
the book does to a figure is ever recorded as the reader's experiment or completes a challenge.
What is not measured yet: the quality of the model's sentences. They are constrained by the
answer key and kept to one sentence precisely because we could not evaluate them at scale in a
weekend; the next step is a graded set of replies per misconception.

### Are the simulations right?

A figure that looks right and computes wrong would teach the misconception it is meant to cure, so
the book can check itself. Open it with `?check=1` (for example `http://localhost:5173/?check=1`)
and it drives the real figures on the page, stepped at a fixed 1/60 s, and compares what they do
with the closed-form result. Current output: **22 of 22 agree**.

![The physics self-check panel](docs/screenshots/check.jpg)

| Lesson | Check | Simulated | Formula |
|---|---|---|---|
| Projectile | range at 4 m/s, fired at 30° and at 60° | 1.4139 m and 1.4139 m | u² sin 2θ / g = 1.4139 m |
| Projectile | time of flight, 5 m/s at 70° | 0.961 s | 2u sin θ / g = 0.959 s |
| Orbit | far point of the 9.5 km/s orbit, in launch radii | 2.6107 | λ / (2 − λ) = 2.6106 |
| Orbit | period at 9.5 km/s ÷ period of the circular orbit | 2.417 | Kepler III: 2.426 |
| Pendulum | L = 0.994 m with cork, brass and lead bobs | 2.0018 s, all three | exact pendulum, 5° swing: 2.0020 s |
| Pendulum | L = 0.62 m on the Moon | 3.8887 s | 3.8889 s |
| Pendulum | L = 0.62 m, 40° swing | 1.6263 s | 1.6299 s (the small-angle formula would say 1.5804 s) |
| Charges | ±2 μC at 0.3 m, then at 0.6 m | 0.4000 N, then exactly a quarter | k q₁q₂ / r² |
| Charges | null point between +2 and +4 μC, 0.4 m apart | 0.1657 m from the smaller charge | r / (1 + √2) = 0.1657 m |
| Induction | magnet at rest inside the coil | 0.0000 mV | 0 |
| Induction | ∫ε dt for the same push made in 2 s and in 0.5 s | ratio 1.0000 | equal: the flux change is the same |
| Induction | 200 turns against 100 turns, same push | ratio 2.0000 | ε ∝ N |
| Lens | u = −15 cm, f = +10 cm | v = +30 cm, m = −2 | 1/v − 1/u = 1/f |
| Lens | u = −8 cm (inside the focal length) | v = −40 cm, virtual and erect | same formula |

The pendulum integrates the real equation θ″ = −(g/L) sin θ, which is why a wide swing takes
measurably longer than the textbook formula predicts. The orbit uses a symplectic (leapfrog) step:
for the orbits that stay near the page (up to 9.5 km/s) its energy drifts by less than one part in
10⁵ over a revolution, and its angular momentum by less than one part in 10¹³. This check caught one real error during the event: the induced emf had
been capped, which broke its proportionality to speed and to the number of turns.

## 4. Running it

The quickest way is the hosted copy: https://hah26-lastcommit.vercel.app (this repository,
deployed on Vercel, with the AI tutor's key set there). To run it yourself:

Requirements: Node.js 20 or newer and a browser with WebGL 2 (any recent Chrome, Edge, Firefox or
Safari).

```bash
npm install
npm run dev        # then open http://localhost:5173
```

```bash
npm run build      # static site in dist/, can be served from any folder
npm run preview    # serve the built site locally
npm test           # 39 unit tests: the learner model and the AI tutor's server function
npm run eval       # the evaluation study above
npm run deck       # rebuild pitch/Prayog-pitch.pdf from pitch/deck.html (needs Chrome or Edge)
```

The AI tutor is optional. To switch it on locally, put a Claude API key in a file named
`.env.local` in the project folder (git ignores it) as `ANTHROPIC_API_KEY=...` and restart
`npm run dev`; on Vercel, add the same variable under Project → Settings → Environment Variables.
`TUTOR_MODEL` overrides the model. Never commit a key. Without one everything else works and the
book uses its own prepared replies.

Using the book:

- **Click** to switch on the lamp. The book opens itself at Lesson 1.
- **Turn pages** with the arrow keys, the arrows at the bottom, or by clicking a page's outer edge.
  `Home` is the contents page, `End` is the quiz and report.
- **Hover the figure** and the camera moves in. Drag anything ringed with a dashed circle. `Space`
  performs the figure's main action. `Esc` steps back to the whole spread.
- **Move the camera yourself:** scroll to zoom, drag to look around, right-drag to slide,
  double-click (or `Esc`, or *Reset view*) to put it back. The `?` at the bottom left lists these.
- **Right-click** for the reading glass; right-click again to put it away. Click the left page to
  bring it closer.
- **Tick an answer** and the book replies beside it. **Ask the book** (bottom right, or press `/`)
  takes a question about the page; the three suggestions under it are a good start.
- **The voice** speaks the first time each figure stands up. `M`, or the *Voice on / Voice off*
  switch at the top left, turns it off and on (useful while you are presenting); switching it back on replays the
  current figure. Add `?voice=0` to the address to open with it off.
- Add `?s=3` to the address to open straight at spread 3 (useful mid-demo).
- Add `?check=1` to run the physics self-check described above.

No account. The learner model and everything you do stay in the browser; the narration is seven
audio files served with the page. The one thing that talks to a server is the AI tutor, and what
it sends is listed in section 3b.

## 5. Datasets, models, libraries and APIs

| What | Used for | Licence / credit |
|---|---|---|
| [three.js](https://threejs.org) r187 | WebGL rendering, geometry, shadow maps, fat lines, rounded boxes, room environment | MIT, © three.js authors |
| [Vite](https://vite.dev) 8 | dev server and build | MIT, © VoidZero Inc. and Vite contributors |
| [Source Serif 4](https://github.com/adobe-fonts/source-serif) (via `@fontsource-variable/source-serif-4`) | book text | SIL Open Font License 1.1, designed by Frank Grießhammer for Adobe |
| [Caveat](https://github.com/googlefonts/caveat) (via `@fontsource-variable/caveat`) | pencil handwriting | SIL Open Font License 1.1, © The Caveat Project Authors |
| Khronos PBR Neutral tone mapper | final tone mapping (formula re-implemented in `pipeline.js`) | published by the Khronos Group |
| Bayesian Knowledge Tracing | the mastery model (implemented from the paper in `bkt.js`) | Corbett & Anderson, 1995 [2] |
| [Claude API](https://www.anthropic.com/api) (Anthropic), model `claude-opus-5-5` | the pencilled reply to an answer, and "Ask the book" | commercial API, used with the team's own key under Anthropic's terms |
| [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript) 1.15.0 | calling the Claude API from the server function | Apache-2.0, © Anthropic |
| [ElevenLabs](https://elevenlabs.io) text-to-speech, voice "Alice", model Eleven v4 | the narration: seven clips generated once, during the event, from scripts we wrote (the text is in `src/engine/voice.js`) | generated on the team's ElevenLabs account and used under its terms; credited here |

- **Datasets:** none external. The evaluation uses simulated learners generated by
  `src/tutor/sim.js`; the generator and its parameters are in the repository.
- **Pretrained models and external APIs:** Claude (Anthropic) at run time, through our own server
  function, for the two things described in section 3b. ElevenLabs text-to-speech was used once,
  offline, to record the narration. Nothing else is called and no model is loaded in the browser.
- **Images and 3D models:** none. The wood, paper, cover and figures are generated in code at run
  time.
- **Audio:** the seven narration clips in `public/voice` (about 2.9 MB, synthetic voice, see
  above). Every other sound (page, pen, lamp, stamp, launcher) is synthesised in code.
- **Syllabus:** chapter titles and numbering are those of the NCERT Class XI and XII physics
  textbooks; no textbook text or figures are reproduced.

[1] R. R. Hake, "Interactive-engagement versus traditional methods: a six-thousand-student survey
of mechanics test data for introductory physics courses", *American Journal of Physics* 66, 64
(1998).

[2] A. T. Corbett and J. R. Anderson, "Knowledge tracing: modeling the acquisition of procedural
knowledge", *User Modeling and User-Adapted Interaction* 4, 253 (1995).

## 6. Team and roles

| Member | Role |
|---|---|
| Bilal Feroz | _add role_ |
| _add member_ | _add role_ |
| _add member_ | _add role_ |

## 7. What we would build next

- The rest of the syllabus: the engine needs one file per lesson.
- A teacher's view: the same model, aggregated over a class, to show which misconception to
  address tomorrow morning.
- Fit the model's parameters to real response logs and repeat the evaluation with students.
- Grade the language model's replies: a fixed set of answers per misconception, scored by teachers.
- Let a typed "why did you pick that?" become evidence for the learner model.
- Hindi and Arabic editions of the text; the figures need no translation.
