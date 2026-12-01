# Prayog

**A physics textbook that performs its own experiments, and learns its reader.**

Team LastCommit · Hack After Hours 2026 · Track: **EdTech / Future of Learning**

**Try it now:** https://hah26-lastcommit.vercel.app  ·  **Pitch deck:** [pitch/Prayog-pitch.pdf](pitch/Prayog-pitch.pdf)

![One spread of the book: the lesson on the left, the live 3D figure on the right](docs/screenshots/spread.jpg)

## What it is, in one minute

Prayog (प्रयोग, Hindi for "experiment") is an NCERT physics book for CBSE Class XI and XII that
opens in a browser.

- **It looks like a real book on a desk.** Turn a page and a pen draws the diagram. Then the
  diagram stands up off the paper as a 3D model you can drag, fire and break.
- **It makes you predict first.** Every lesson starts with a question whose wrong answers are the
  mistakes students really make.
- **It answers you on the spot.** Tick an answer and the book pencils "Good job!" or "Not quite."
  beside it, with the reason.
- **It explains itself out loud.** A narrator describes each figure while the figure acts out the
  words.
- **You can ask it things.** Type a question about the page. It answers in handwriting, and often
  runs the experiment that settles it.
- **It learns what you know.** From your answers it works out which ideas you have and which
  specific wrong ideas you hold, then chooses what to show you and what to ask next.

**See it in 30 seconds:** open the link above, click once to switch on the lamp, and watch.

### Where to find what the guidelines ask for

| Required | Where |
|---|---|
| 1. The problem and the chosen track | [Section 1](#1-the-problem-and-our-track) |
| 2. The solution and its architecture | [Section 2](#2-our-solution-and-its-architecture) |
| 3. The AI / data component: what, why, how tested | [Section 3](#3-the-ai-and-data-component) |
| 4. Datasets, models, libraries and APIs, with credit and licences | [Section 4](#4-datasets-models-libraries-and-apis) |
| 5. Team members and roles | [Section 5](#5-team-members-and-roles) |
| A runnable prototype with setup instructions | [Run it yourself](#run-it-yourself) |
| Pitch deck as a PDF in `/pitch` | [pitch/Prayog-pitch.pdf](pitch/Prayog-pitch.pdf) |

---

## 1. The problem and our track

**Track: EdTech / Future of Learning.**

Physics in Class XI and XII is taught from still pictures of moving things. A student sees one
printed parabola, memorises the formula beside it and moves on. Three things go wrong.

| Problem | What it looks like in class |
|---|---|
| **The picture cannot answer "what if?"** | The real physics is in what changes when you change something. A printed figure shows exactly one case. |
| **Wrong ideas survive right answers.** | A student can calculate a range correctly and still believe a steeper shot always goes farther, or that astronauts float because there is no gravity in orbit. These wrong ideas are specific, common and hard to shift. In a survey of about 6,000 students, courses built on interactive engagement produced roughly twice the conceptual gain of lecture courses [1]. |
| **Nobody is watching the individual.** | In a class of forty, a teacher cannot know that one student thinks a magnet at rest drives a current and another thinks half a lens makes half an image. Simulations exist, but they sit outside the textbook and treat every student the same. |

**Who this is for:** CBSE students preparing for boards and entrance exams, especially those
without a working lab or a tutor, and the teachers who have to work out forty private
misunderstandings from a stack of marked answers.

---

## 2. Our solution and its architecture

### How one lesson works

One page, one idea, one experiment.

| Step | What the reader does | What the book does |
|---|---|---|
| **1. Predict** | Ticks one of three answers | Marks it right or wrong at once and pencils a one-sentence reply beside it |
| **2. Watch, then touch** | Listens, then drags the figure | A narrator explains the figure while it acts out the words, then hands it over. Pencilled working in the margin follows every drag |
| **3. Lift the flap** | Reads the full reason | Writes a note naming the wrong idea it suspects, with a "show me" that runs the one experiment that disproves it |
| **4. Ask** | Types a question about the page | Answers in handwriting, and the figure performs the answer when it can |
| **5. Check yourself** | Takes the quiz on the last pages | Picks each question by what it will learn most from, and draws a report of what the reader has mastered |

### The six lessons

| # | Class | NCERT chapter | Lesson | You can | The question it settles |
|---|---|---|---|---|---|
| 1 | XI | 3 · Motion in a Plane | Projectile motion | aim and fire a spring launcher | Do 30° and 60° land in the same place? |
| 2 | XI | 7 · Gravitation | Satellites and escape | fire Newton's cannon into orbit | Why do astronauts float? |
| 3 | XI | 13 · Oscillations | The simple pendulum | change length, bob and gravity | Does a heavier bob swing slower? |
| 4 | XII | 1 · Electric Charges and Fields | Coulomb's law and field lines | move and flip charges | What does doubling the distance do? |
| 5 | XII | 6 · Electromagnetic Induction | Faraday and Lenz | push a magnet through a coil | Does a magnet at rest drive a current? |
| 6 | XII | 9 · Ray Optics | The convex lens | slide a candle, a screen and a card | What does covering half the lens do? |

Chapter numbers follow the current NCERT textbooks. All lesson text, questions and figures were
written for this project.

| | | |
|---|---|---|
| ![Projectile motion](docs/screenshots/l1.jpg) | ![Satellites and escape](docs/screenshots/l2.jpg) | ![The simple pendulum](docs/screenshots/l3.jpg) |
| ![Coulomb's law and field lines](docs/screenshots/l4.jpg) | ![Faraday and Lenz](docs/screenshots/l5.jpg) | ![The convex lens](docs/screenshots/l6.jpg) |

### Architecture

```mermaid
flowchart LR
  subgraph B["In the reader's browser"]
    direction TB
    Book["The 3D book<br/>one WebGL scene: desk, pages, figures"]
    Lessons["Six lessons<br/>live physics simulations"]
    Voice["Narration<br/>seven recorded clips"]
    Model["Learner model<br/>what the reader knows,<br/>which wrong ideas they hold"]
  end
  subgraph S["Our server function"]
    Tutor["/api/tutor<br/>holds the key, writes every prompt,<br/>physics-only filter, rate limits"]
  end
  Claude["Claude API"]

  Lessons --> Book
  Voice --> Book
  Book -- "answers and experiments" --> Model
  Model -- "note, next question, report" --> Book
  Book -- "an answer, or one question" --> Tutor
  Tutor --> Claude
  Claude -- "one sentence, steps for the figure" --> Tutor
  Tutor --> Book
```

In plain words:

- **The book** is a single 3D scene drawn with three.js. There are no image files and no 3D model
  files: the desk, lamp, paper and figures are all generated in code, and the page text is set by
  our own typesetter.
- **Each lesson** is one file that holds its text, its apparatus and its physics.
- **The learner model** runs in the browser and keeps its numbers on the device.
- **The AI tutor** is the only part that needs a server: one small function that holds the Claude
  key and decides what may be asked.

Everything except the AI tutor works with no server at all. If the tutor cannot be reached, the
book falls back to its own prepared replies.

<details>
<summary><b>Folder map</b> (where each part lives)</summary>

```
index.html
src/
  main.js            the book's state machine: intro, page turns, pointer, camera, voice, ask box
  engine/
    pipeline.js      frame pipeline: lit scene -> ink outlines -> glow -> final image; the reading glass
    ink.js           paper-and-hatching material, glass, glow
    stage.js         desk, lamp and lights (procedural wood, no image files)
    book.js          covers, page blocks, a leaf that bends as it turns
    type.js          typesetter: text flow, equations, hand-drawn marks, handwriting
    pages.js         what is printed on every page, and where it can be touched
    figure.js        base class for a figure: pen-drawn entrance, lift-off, labels, drag and tap
    parts.js         shared parts: plates, wires, bead streams, arrows, dials
    widgets.js       the answer flap, self-writing pencil notes, the rubber stamp
    camera.js        camera: glides between views, or follows the reader's scroll and drag
    audio.js         every sound effect, synthesised in code
    voice.js         the narration: what is said, when each line starts, what the figure does on cue
  check.js           the physics self-check behind ?check=1
  lessons/           one file per lesson: text, apparatus, physics, the commands it obeys
  ai/
    actions.js       what the AI tutor may ask each figure to do (pure data)
    client.js        the browser's side of the tutor: sends a few numbers, holds no key
  tutor/             the learner model (pure JavaScript, no network)
    bkt.js           Bayesian Knowledge Tracing
    misconceptions.js the 18 wrong ideas and how belief in each is updated
    items.js         the questions: 6 predictions + 18 quiz items, every wrong option tagged
    engine.js        observe -> beliefs -> note, next question, report
    sim.js           simulated learners for the evaluation
server/tutor.js      the AI tutor's server side: the key, every prompt, every limit
api/tutor.js         the Vercel function that exposes it at /api/tutor
public/voice/        the seven narration clips
tests/               unit tests and the evaluation study
pitch/               the pitch deck (PDF and its source)
```

</details>

<details>
<summary><b>How the picture is made</b> (for the technically curious)</summary>

- **One WebGL scene.** Page text is typeset onto canvases and used as textures, so the camera can
  go anywhere and the figure shares light and shadow with the paper it stands on.
- **Ink outlines are not geometry.** Figures are rendered a second time into a buffer of surface
  direction and depth. The final pass finds the edges in that buffer and inks them, with a tiny
  wobble so no line is perfectly straight.
- **Hatching is a shader.** Stroke width grows with darkness, and darkness comes from a drawing
  light and the desk lamp's real shadow map.
- **Printed, then inked, then real.** Each figure is first rendered flat from above and printed on
  its page, so the book reads like a normal textbook as you flip through. On the open page a pen
  re-inks the drawing and it stands up. When you leave, it sinks back into print.
- **A voice the figures obey.** Each narration line has a start time, and some carry a cue. When
  the narrator says "push the magnet in" the magnet goes in, and the needle kicks on the word
  "kicks". The moment the reader touches the figure, the book stops acting.
- **A real reading glass.** Right-click and a bar of glass follows the pointer. It is not a zoom of
  the picture: the scene is rendered a second time through a camera that sees only the patch under
  the glass, so the words stay sharp at twice the size.
- **The reader's own camera.** Scroll to come closer, drag to look around, right-drag to slide.
  While the reader holds the camera the book leaves it alone.
- **Nothing stutters while it moves.** Every shader is compiled behind the opening screen, and page
  images are sent to the graphics card before a page starts to turn.

![The reading glass over the left-hand page](docs/screenshots/glass.jpg)

</details>

---

## 3. The AI and data component

There are two pieces, kept apart on purpose:

| | **A. A model of the reader** | **B. Claude, holding the pencil** |
|---|---|---|
| What it is | A small probability model | A large language model (Claude) |
| Where it runs | In the browser | Behind our server function |
| Its job | **Decides** what the reader knows and what to do next | **Writes** one sentence, or answers one question |
| Can it change the other? | No | No. It never sees or sets a probability |

There is also a third check, **C**, that the physics itself is right.

### A. A model of the reader

**What it does.**

- It keeps **one number per chapter**: the chance that the reader understands it. This is
  Bayesian Knowledge Tracing [2]. Every prediction, quiz answer, lifted flap, experiment and
  challenge moves that number.
- It keeps **one number per wrong idea**. There are 18 catalogued wrong ideas, three per lesson,
  and every wrong option in the book is tagged with the wrong idea it gives away.
- It uses those numbers to **decide three things**:
  1. *The note under the figure.* If a wrong idea is more likely than not, the book names it in
     pencil and offers "show me", which runs the experiment that disproves it.
  2. *The next quiz question.* It asks whichever question it expects to learn the most from.
  3. *The report.* Mastery per chapter, wrong ideas spotted and cleared, a predicted score, and
     the lesson to read next.

![The closing spread: an adaptive quiz on the left, the reader's report on the right](docs/screenshots/report.jpg)

**Why this kind of model.** The decisions are small and specific: which of 18 wrong ideas does
this reader hold, and which of 6 experiments will fix it? A probability model answers exactly
that. Every number in it can be explained to a teacher, it needs no network, and it stays on the
reader's device.

**How we tested it.**

- **25 unit tests** (`npm test`): the maths against hand-worked values, the question bank (every
  wrong option tagged, every tag known), and whole journeys (a wrong prediction flags the right
  wrong idea and offers the right experiment; the experiment clears it; no question repeats).
- **A simulation study** (`npm run eval`). We have no classroom data yet, so we tested whether the
  model can recover a truth we planted: 4,000 simulated students, each with hidden knowledge and
  hidden wrong ideas, answering all 24 questions.

| The question we asked | What we measured |
|---|---|
| Can it predict a student's next answer? | AUC **0.69**. A baseline that always guesses the average scores 0.50, and a perfect observer who can see the hidden truth scores 0.85 |
| Does choosing questions cleverly help? | After only **6 questions** it is 83% right about what a student has mastered. Asking in random order needs all 18 to get there |
| Does it find the wrong ideas? | It catches **81%** of them. Precision is 31%: it raises false alarms on purpose, because a false alarm only costs one repeated experiment |
| Is its confidence honest? | Calibration error **0.034** (its 70% means about 70%) |

**What this does not show.** The students are simulated, and the model's settings are our
assumptions, not fitted to data. Testing with real classes is the next step.

<details>
<summary><b>Full evaluation tables and settings</b></summary>

Setup: 4,000 simulated learners, deterministic (seed 7). Each has a hidden state per lesson (knows
it with probability 0.35; otherwise holds one of that lesson's wrong ideas with probability 0.6),
answers all 24 items with slip 0.1, and learns as they go. Full output:
[`docs/eval-results.json`](docs/eval-results.json).

Predicting the next response before it is given (96,000 responses, 55.4% correct):

| | AUC | Accuracy | Brier | Log-loss |
|---|---|---|---|---|
| **Tutor (BKT)** | **0.692** | **0.637** | **0.220** | **0.628** |
| Baseline: global base rate | 0.500 | 0.554 | 0.247 | 0.687 |
| Baseline: learner's running mean | 0.555 | 0.553 | 0.255 | 0.706 |
| Ceiling: the simulator's true state | 0.848 | 0.811 | 0.141 | 0.445 |

Accuracy of the mastered / not-mastered call after *k* quiz questions:

| Quiz questions asked | Adaptive | Random | Book order |
|---|---|---|---|
| 0 | 0.570 | 0.570 | 0.570 |
| 3 | **0.788** | 0.661 | 0.613 |
| 6 | **0.833** | 0.726 | 0.658 |
| 12 | **0.835** | 0.794 | 0.743 |
| 18 (all) | 0.826 | 0.827 | 0.829 |

Final mastery classification: 0.826 accurate against a majority-class baseline of 0.612 (precision
0.920, recall 0.783). Expected calibration error of the next-response prediction: 0.034.
Misconception detection at belief > 0.5: recall 0.805, precision 0.311 against a base rate of
0.131 (AUC 0.799).

How belief in a wrong idea moves: choosing an option tagged with it multiplies the odds by
0.7 / 0.15; answering correctly a question that offered it multiplies them by 0.25 / 0.75; running
its counter-experiment multiplies them by 0.35.

Known limits: the prediction is slightly under-confident at the top (it says 0.61 where 0.72 is
observed). The settings (prior 0.25, slip 0.1, the ratios above, wrong-idea priors of 0.2 to 0.3)
are assumptions.

</details>

### B. Claude, holding the pencil

**What it does.** Two things in the book are written by Claude (model `claude-opus-5-5`, through
the Claude API), in the book's handwriting.

1. **The reply to an answer.** The book itself writes "Good job!" or "Not quite." instantly. Claude
   adds one sentence: for a wrong answer, the right one, why the wrong one was tempting, and one
   thing to try on the figure.
2. **Ask the book.** One question about the open page. Claude answers in at most 45 words and may
   send the figure up to six steps to perform, chosen from a fixed list for that lesson.

Real examples from the live site:

> **The reader ticks "The 30° shot".** The book writes: *Not quite. Both land at the same spot: the
> flatter shot crosses faster but stays up less time. Fire 30° then 60° and compare the dashed arcs.*
>
> **The reader asks "Do 30 and 60 degrees really land in the same place?"** The book writes: *Yes,
> and you can watch it happen. I will fire at 30° and then at 60°, both at 4 m/s. Each should land
> about 1.41 m away...* and the launcher aims at 30°, fires, aims at 60°, and fires again.
>
> **The reader asks for a Python script.** The book writes: *I only know physics and this book, so I
> will leave that one. Try asking me: Why doesn't the satellite fall down?*

**Why a language model here, and only here.** Explaining in one sentence why *this* wrong answer is
tempting, using *this* figure's current numbers, is a writing job. So is answering a question
nobody planned for. Deciding what a student has mastered is not a writing job, so that stays with
model A, which is small, explainable and tested against a known truth.

**It is not a free chatbot.**

- The browser can send only two kinds of request, and it cannot write the prompt for either. The
  server builds every prompt from the book's own questions and lesson sheets.
- The only free text is the question: 240 characters, passed as quoted data.
- Claude must first label what the question is about. Anything that is not this page, this book or
  physics gets one fixed line written in our code, not by the model.
- Steps for the figure are checked against that lesson's list, and every value is pulled inside
  its limits. A step the book performs is never counted as the reader's own experiment.

**The key is safe.**

- The Claude API key exists in one place: the server function's environment
  (`ANTHROPIC_API_KEY`). It is not in this repository, not in the built site, and it never reaches
  the browser.
- The function only accepts requests from its own site.
- Each visitor is limited to 40 requests in five minutes, and all visitors together to 900 an hour
  (counted per running copy of the function). Every reply has a length cap.
- With no key or no network, the book uses its own prepared replies and hides the ask box.

**What leaves the device.** Only when the tutor is used, and only this: which lesson, which
question and option, the figure's readings (a handful of numbers), a typed question, and the id of
a suspected wrong idea. No name, no account, no history.

**How we tested it.**

- **14 unit tests** of the server function against a stand-in for the API
  (`tests/server.test.js`): unknown requests never reach the API; another site is refused; the
  prompt carries the answer key and the right verdict; off-topic questions get the fixed line even
  if the model wrote an answer; unknown steps are dropped and values clamped; the 41st request in
  five minutes is refused.
- **Checks on the live site with the real model:** replies to a wrong and a right prediction were
  physically correct (we checked their numbers against the simulation); four off-topic or
  "ignore your instructions" questions all got the fixed line; a request from another site was
  refused.
- **Every command of every figure** (22 in all) was run in the real book to confirm it finishes
  and is never recorded as the reader's own experiment.

**Not measured yet:** the quality of Claude's sentences at scale. They are held to one sentence and
tied to the answer key because we could not grade them in a weekend. A reply takes about 4 to 7
seconds; the verdict itself is instant.

### C. Is the physics right?

A figure that looks right but computes wrong would teach the very mistake it is meant to cure. So
the book can check itself: open it with `?check=1` and it drives the real figures on the page and
compares what they do with the textbook formula. Current result: **22 of 22 agree**.

![The physics self-check panel](docs/screenshots/check.jpg)

<details>
<summary><b>What is checked</b></summary>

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
measurably longer than the textbook formula says. The orbit uses a symplectic (leapfrog) step: for
orbits that stay near the page (up to 9.5 km/s) its energy drifts by less than one part in 10⁵ per
revolution. This check caught one real error during the event: the induced emf had been capped,
which broke its proportionality to speed and to the number of turns.

</details>

---

## 4. Datasets, models, libraries and APIs

| What | Used for | Licence / credit |
|---|---|---|
| [three.js](https://threejs.org) r187 | all 3D rendering | MIT, © three.js authors |
| [Vite](https://vite.dev) 8 | dev server and build | MIT, © VoidZero Inc. and Vite contributors |
| [Source Serif 4](https://github.com/adobe-fonts/source-serif) (via `@fontsource-variable/source-serif-4`) | the book's text | SIL Open Font License 1.1, designed by Frank Grießhammer for Adobe |
| [Caveat](https://github.com/googlefonts/caveat) (via `@fontsource-variable/caveat`) | the pencil handwriting | SIL Open Font License 1.1, © The Caveat Project Authors |
| Khronos PBR Neutral tone mapper | final colour mapping (formula re-implemented in `pipeline.js`) | published by the Khronos Group |
| Bayesian Knowledge Tracing | the mastery model (implemented from the paper in `bkt.js`) | Corbett & Anderson, 1995 [2] |
| [Claude API](https://www.anthropic.com/api) (Anthropic), model `claude-opus-5-5` | the pencilled reply to an answer, and "Ask the book" | commercial API, used with the team's own key under Anthropic's terms |
| [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript) 1.15.0 | calling the Claude API from the server function | Apache-2.0, © Anthropic |
| [ElevenLabs](https://elevenlabs.io) text-to-speech, voice "Alice", model Eleven v4 | the narration: seven clips generated once, during the event, from scripts we wrote (the text is in `src/engine/voice.js`) | generated on the team's ElevenLabs account and used under its terms |

- **Datasets:** none from outside. The evaluation uses simulated learners made by
  `src/tutor/sim.js`; the generator and its settings are in this repository.
- **Models:** Claude, called at run time through our own server function. No model is downloaded
  or run in the browser. The learner model is our own code.
- **Images and 3D models:** none. The wood, paper, cover and figures are generated in code.
- **Audio:** the seven narration clips in `public/voice` (synthetic voice, credited above). Every
  other sound is synthesised in code.
- **Syllabus:** chapter titles and numbers are those of the NCERT Class XI and XII physics
  textbooks. No textbook text or figures are reproduced.
- All code in this repository was written during the event.

[1] R. R. Hake, "Interactive-engagement versus traditional methods: a six-thousand-student survey
of mechanics test data for introductory physics courses", *American Journal of Physics* 66, 64
(1998).

[2] A. T. Corbett and J. R. Anderson, "Knowledge tracing: modeling the acquisition of procedural
knowledge", *User Modeling and User-Adapted Interaction* 4, 253 (1995).

---

## 5. Team members and roles

**Team LastCommit**

| Member | GitHub | Role | Owns |
|---|---|---|---|
| **Bilal Feroz** | [bilal-feroz](https://github.com/bilal-feroz) | Team lead · 3D experience | Product idea and direction; the book engine (rendering, page turns, camera, interaction); deployment |
| **Umar** | [Mohammad-Umar7](https://github.com/Mohammad-Umar7) | Physics and content | The six lessons and their simulations; the physics self-check; narration scripts and voice |
| **Fuad** | [FuadAhamed91](https://github.com/FuadAhamed91) | AI and evaluation | The learner model; the Claude tutor and its safety limits; testing and the evaluation study; pitch deck and demo |

---

## Run it yourself

The quickest way is the hosted copy: **https://hah26-lastcommit.vercel.app**

To run it on your own machine you need **Node.js 20 or newer** and a browser with WebGL 2 (any
recent Chrome, Edge, Firefox or Safari).

```bash
npm install
npm run dev        # then open http://localhost:5173
```

Other commands:

```bash
npm test           # 39 unit tests: the learner model and the AI tutor's server function
npm run eval       # the simulation study in section 3
npm run build      # build the site into dist/
npm run preview    # serve the built site locally
npm run deck       # rebuild pitch/Prayog-pitch.pdf (needs Chrome or Edge)
```

**The AI tutor is optional.** Without a key everything else works, and the book uses its own
prepared replies. To switch it on:

- **On your machine:** create a file named `.env.local` in the project folder containing
  `ANTHROPIC_API_KEY=your-key` and restart `npm run dev`. Git ignores that file.
- **On Vercel:** add `ANTHROPIC_API_KEY` under Project → Settings → Environment Variables, then
  redeploy.
- `TUTOR_MODEL` (optional) picks a different Claude model.
- Never commit a key.

### How to use the book

| To do this | Do this |
|---|---|
| Start | Click once. The lamp comes on and the book opens at Lesson 1 |
| Turn the page | `←` `→`, the arrows at the bottom, or click a page's outer edge |
| Play with a figure | Drag anything ringed with a dashed circle. `Space` runs it |
| Answer a question | Click one of the three options |
| Ask the book | Type in the box at the bottom right, or press `/` |
| Zoom, look around, slide | Scroll, drag, right-drag. Double-click or `Esc` puts the camera back |
| Reading glass | Right-click. Right-click again to put it away |
| Voice on or off | `M`, or the switch at the top left |
| Contents, quiz | `Home`, `End` |

Handy addresses: add `?s=3` to open straight at spread 3, `?check=1` to run the physics self-check,
`?voice=0` to open with the voice off.

---

## What we would build next

- The rest of the syllabus. The engine needs one file per lesson.
- A teacher's view: the same model, added up over a class, showing which wrong idea to address
  tomorrow morning.
- Fit the learner model to real answers and repeat the evaluation with students.
- Grade Claude's replies: a fixed set of answers per wrong idea, scored by teachers.
- Let a typed "why did you pick that?" become evidence for the learner model.
- Hindi and Arabic editions of the text. The figures need no translation.
