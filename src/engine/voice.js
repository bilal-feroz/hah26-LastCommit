// Narration. Each lesson has one recorded clip that plays as its figure stands up, and the figure
// acts out what is being said: the launcher fires on "watch the ball", the magnet goes in on
// "push the magnet in" and stays there while the voice says "hold it still".
//
// The clips were generated once with ElevenLabs text-to-speech (voice "Alice", model eleven_v4) from
// the lines below and are shipped as files in public/voice. Nothing is synthesised at run time and
// the book makes no network request to speak.

const BASE = `${import.meta.env.BASE_URL}voice/`;

/**
 * For each clip, what is said and the second at which each line begins (from the recording's word
 * timings). A third entry names a cue: the figure is told when that line starts.
 */
export const NARRATION = {
  intro: [
    [0.0, 'This is Prayog.'],
    [1.64, 'A physics book that performs its own experiments.'],
  ],
  projectile: [
    [0.0, 'This is a spring launcher on a level range.'],
    [2.96, 'The quarter circle behind it is a protractor,'],
    [5.68, 'so the launch angle is always in view.'],
    [8.72, 'Watch the ball.', 'watch'],
    [9.92, 'The blue arrow is its sideways velocity, and it never changes.'],
    [14.24, 'The orange arrow is its vertical velocity:'],
    [17.12, 'gravity shrinks it to zero at the top,'],
    [19.6, 'then builds it up again on the way down.'],
    [22.4, 'Two motions that ignore each other, drawing one curve.'],
    [26.16, 'Now drag the barrel to choose an angle,', 'yours'],
    [28.56, 'and tap the launcher to fire.'],
  ],
  orbit: [
    [0.0, "This is Newton's cannon:"],
    [2.12, 'a gun on a mountain top, firing sideways around the Earth.'],
    [7.12, 'At 7.9 kilometres a second,', 'orbit'],
    [9.56, 'the shot falls exactly as fast as the ground curves away beneath it,'],
    [14.08, 'so it never lands.'],
    [16.16, 'The orange arrow is gravity, and it never lets go:'],
    [20.04, 'the ball is falling the whole way round.'],
    [23.28, 'Slide the lever to change the speed, then tap the cannon.', 'yours'],
    [27.12, 'Too slow, and it hits the ground.'],
    [29.68, 'At 11.2 kilometres a second, it never comes back.'],
  ],
  pendulum: [
    [0.0, 'A bob on a string, hanging from a stand.'],
    [3.04, 'Pull it aside, let it go, and it swings.'],
    [7.44, 'The paper tape underneath is moving,'],
    [9.68, 'so the swing draws itself as a wave.'],
    [12.52, 'That wave is the signature of simple harmonic motion.'],
    [16.24, 'The stopwatch times each complete swing.'],
    [19.92, 'Change the bob.', 'yours'],
    [21.12, 'Change the length with the ring.'],
    [22.96, 'Even take it to the Moon.'],
    [24.8, 'Then see which of them the stopwatch actually listens to.'],
  ],
  charges: [
    [0.0, 'Two charged spheres on insulating stands:'],
    [3.36, 'one positive, one negative.'],
    [6.28, 'The pink beads trace the electric field.'],
    [9.08, 'They flow the way a positive charge would be pushed:'],
    [12.04, 'out of the plus, and into the minus.'],
    [14.84, 'The orange arrows are the forces on the two spheres,'],
    [17.72, 'and they are always equal.'],
    [20.4, 'Drag the right-hand sphere away, and watch the force fall.', 'apart'],
    [24.32, 'Then carry the small test charge around,', 'yours'],
    [26.52, 'to read the field wherever you like.'],
  ],
  induction: [
    [0.0, 'A bar magnet on a push rod, a coil of wire,'],
    [3.2, 'and a galvanometer to show any current.'],
    [6.52, 'Push the magnet in, and the needle kicks.', 'in'],
    [9.76, 'Hold it still, and the needle falls back to zero,'],
    [12.96, 'however strong the magnet.'],
    [14.8, 'Pull it out, and it kicks the other way.', 'out'],
    [17.84, 'Current flows only while the magnetic flux through the coil is changing.'],
    [22.4, 'Now drag the rod yourself:', 'yours'],
    [24.32, 'the faster you move, the bigger the kick.'],
  ],
  lens: [
    [0.0, 'An optical bench:'],
    [1.76, 'a candle, a convex lens, and a white screen.'],
    [6.4, 'Every ray that leaves the tip of the flame is bent by the lens,', 'blur'],
    [10.4, 'and they all meet again at one point.'],
    [13.2, 'Put the screen exactly there,', 'focus'],
    [15.16, 'and a sharp, upside-down image appears.'],
    [18.96, 'Slide the candle and the screen,', 'yours'],
    [20.72, 'and watch the image move and change size.'],
    [23.92, 'Then tap the card to cover half the lens,'],
    [26.48, 'and see what really happens to the picture.'],
  ],
};

const LEAD = 0.06;       // a caption arrives a breath before its first word
const FADE = 0.25;       // a clip that is cut off fades out; it never clicks

export class Narrator {
  /** onCaption(text | null) is called whenever the line being spoken changes. */
  constructor({ onCaption } = {}) {
    this.onCaption = onCaption || (() => {});
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.addEventListener('ended', () => this._end(true));
    this.enabled = true;
    this.id = null;             // the clip being spoken
    this.line = -1;
    this.opts = null;
    this.queue = null;          // a lesson waiting for the welcome to finish
    this.blocked = null;        // a clip the browser would not start before the first click
    this._fade = 0;
    this._seq = 0;
  }

  /** True from the moment a clip is asked for until its last word. */
  get playing() { return this.id !== null || this.queue !== null; }

  /** Fetch clips ahead of time so the first word is never late. */
  preload(ids) {
    for (const id of ids) {
      if (!NARRATION[id] || this._warm?.has(id)) continue;
      (this._warm ||= new Map()).set(id, Object.assign(new Audio(), { preload: 'auto', src: `${BASE}${id}.mp3` }));
    }
  }

  /**
   * Some browsers only let a page speak from inside a click. Call this from the click that opens
   * the book: the player starts and stops silently, and may then speak whenever it likes.
   */
  prime() {
    const a = this.audio, seq = this._seq;
    a.muted = true;
    a.src = `${BASE}intro.mp3`;
    const settle = () => { if (seq === this._seq) { a.pause(); a.currentTime = 0; } a.muted = false; };
    const p = a.play();
    if (p?.then) p.then(settle, () => { a.muted = false; }); else settle();
  }

  /**
   * Speak a clip. opts.onCue(name) fires as each named line begins, opts.onEnd() once when the clip
   * stops for any reason, opts.onBlocked() if the browser refuses to play it yet.
   * If the welcome is still being spoken the new clip waits its turn rather than talking over it.
   */
  play(id, opts = {}) {
    if (!this.enabled || !NARRATION[id]) return false;
    if (this.id === 'intro' && id !== 'intro') { this.queue = { id, opts }; return true; }
    this.stop(true);
    this._seq++;
    this.id = id; this.opts = opts; this.line = -1;
    const a = this.audio;
    a.muted = false; a.volume = 1;
    a.src = `${BASE}${id}.mp3`;
    a.currentTime = 0;
    const p = a.play();
    if (p?.catch) {
      p.catch(() => {
        if (this.id !== id || this.opts !== opts) return;
        this.id = null; this.opts = null;
        this.onCaption(null);
        this.blocked = { id, opts };
        opts.onBlocked?.();
      });
    }
    return true;
  }

  /** The reader has clicked: a clip that was refused can start now. */
  unblock() {
    if (!this.blocked) return;
    const { id, opts } = this.blocked;
    this.blocked = null;
    this.play(id, opts);
  }

  stop(now = false) {
    this.queue = null; this.blocked = null;
    if (this.id === null) return;
    if (now) { this.audio.pause(); this._fade = 0; } else this._fade = FADE;
    this._end(false);
  }

  /** The page is turning: stop describing its figure. The welcome is allowed to finish its sentence. */
  hush() {
    if (this.id === 'intro') { this.queue = null; this.blocked = null; } else this.stop();
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!on) this.stop();
  }

  _end(next) {
    if (this.id === null) return;
    const opts = this.opts;
    this.id = null; this.opts = null; this.line = -1;
    this.onCaption(null);
    opts?.onEnd?.();
    const q = this.queue;
    this.queue = null;
    if (next && q) this.play(q.id, q.opts);
  }

  /** Call once per frame: fades out a clip that was cut off, moves the caption on, fires cues. */
  tick(dt) {
    if (this._fade > 0) {
      this._fade -= dt;
      this.audio.volume = Math.max(0, Math.min(1, this._fade / FADE));
      if (this._fade <= 0 && this.id === null) { this.audio.pause(); this.audio.volume = 1; }
    }
    if (this.id === null || this.audio.paused) return;
    const lines = NARRATION[this.id], t = this.audio.currentTime;
    // one line at a time, so a cue is never skipped by a slow frame
    while (this.id !== null && this.line + 1 < lines.length && t >= lines[this.line + 1][0] - LEAD) {
      const [, text, cue] = lines[++this.line];
      this.onCaption(text);
      if (cue) this.opts?.onCue?.(cue);
    }
  }
}
