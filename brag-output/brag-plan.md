# Brag Plan: Prayog

## What is this app?
Prayog is an NCERT physics book for CBSE Class XI and XII that opens in a browser: a pen draws each
diagram, the diagram stands up as a 3D model, and the book learns what its reader knows.

## The angle
The film is made of the book. The first act is drawn on the book's own paper in the book's own ink;
the middle is real footage of the book, filmed frame by frame from the running app; the book's own
recorded voice speaks twice. Nothing is mocked up: every figure, page turn and pencilled reply is the
product doing it.

## Hook (first 3 seconds)
A pen draws one textbook parabola. "Physics is taught from still pictures of moving things."
The only thing on the page that moves is the word "moving".

## Key moments
- The lamp clicks on and the book says its own name ("This is Prayog...").
- A page turns, a pen draws Newton's cannon, it stands up, and it is dragged, fired and broken.
- Tick a wrong answer and the reply writes itself in pencil.
- "Push the magnet in, and the needle kicks": the book's voice, the figure obeying it.
- Ask the book a question; it answers in handwriting and fires 30° then 60° to settle it.
- The report page: six bars that move when an answer comes in.

## Outro
"This is Prayog." (the book) / "The textbook that performs its own experiments, and learns its reader."

## User flow shown
Predict -> watch and listen -> ask -> check yourself (the report).

## Tone
- Preset: polished
- Creative direction: a quiet, warm book film; paper, ink, pencil and a desk lamp
- Interpretation: calm narration, real footage, lettering that lands on the word that says it

## Format: landscape, 1920x1080, 30 fps
## Duration: 125 s (asked for: about two minutes, overriding the skill's 15 to 25 s default)

## Visual identity (from the project)
- Paper: #eedfc2 (a photograph of a blank page inside the book) / #f6efdf
- Ink: #1c2433, pencil #2c3f66
- Accent: #a23b2a, gold #d6a546
- Dark ground: #0d0a08 over a photograph of the book's own desk
- Display and body: Source Serif 4 (the book's text face)
- Handwriting: Caveat (the book's pencil)

## Audio direction
- No background music (asked for by the user).
- Narration: Kokoro, voice af_heart, speed 0.93, one file per sentence, levelled to about -16 LUFS.
- The book's own voice (public/voice, the project's ElevenLabs "Alice" recordings) at three moments.
- Sound effects: only the book's own, synthesised by src/engine/audio.js and recorded in step with each take.
- Subtitles: every spoken word, timed from the audio (Parakeet), a few words at a time.

## Voiceover script
See vo/lines.tsv (19 lines) and build/edl.mjs for when each one starts.

## Storyboard (seconds of film)
| Scene | Time | What is on screen |
|---|---|---|
| s1 | 0 to 18.95 | Paper. The still parabola, the formula beside it, then three things that go wrong |
| s4 | 18.95 to 27.3 | Footage: dark room, lamp, cover opens, first page, pen, figure stands |
| s5 | 27.3 to 36.9 | Footage: page turns, pen draws Newton's cannon, it stands, drag / fire / break |
| s6 | 36.9 to 42.9 | Footage: pendulum, charges, induction, lens. "One page. One idea. One experiment." |
| s7 | 42.9 to 48.6 | Footage: the prediction, a wrong tick, the pencilled reply |
| s8 | 48.6 to 56.0 | Footage: the induction figure acting out the book's own narration |
| s9 | 56.0 to 64.3 | Footage: ask the book; the launcher fires 30° then 60° |
| s10 | 64.05 to 68.7 | Paper. Two kinds of AI, kept apart on purpose |
| s11 | 68.7 to 83.2 | A model of the reader: the bars, 18 wrong ideas, an answer moves them, what it decides |
| s12 | 83.2 to 91.4 | Claude, holding the pencil: one sentence, the server function, never the numbers |
| s14 | 91.4 to 97.85 | Desk. Setup is one link. No install, no account. Thirty seconds |
| s15 | 97.85 to 108 | Desk. It scales: one lesson = one file; the model on the student's device; 40 to 40,000 |
| s16 | 108 to 116.4 | Desk. Next: the rest of physics, then chemistry, then every subject |
| s17 | 116.4 to 125 | The name, the line, the link |

## Grounding
Every claim on screen is in the README or the code. Things that are plans (more physics, chemistry,
other subjects) are said as "next". The 18 wrong ideas are the labels in src/tutor/misconceptions.js;
the percentages on the report are what the real model computed for the scripted reader in the take.
The two tutor replies shown are the real replies quoted in the README, played back so that no key
was used and nothing left the machine.
