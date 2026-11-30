// What the book's tutor is told about each figure, and the short list of things it may ask the
// figure to do. Pure data with no imports, so the page and the server function read the same file.
//
//   sheet    the apparatus and the fixed numbers of this simulation, for the model
//   state    the keys of figure.snapshot(), with what each one means
//   actions  figure.act(name, value): every action takes one number at most
//            value: null (no number) or { min, max, integer?, unit?, choices? }
//   ask      three questions a reader might put to the book, offered as ready-made prompts
//
// Anything a figure does through act() is the book's demonstration. It is never recorded as the
// reader's own experiment and can never win the lesson's challenge for them.

export const ACTIONS = {
  projectile: {
    sheet: 'A spring launcher fires a ball along a level tray, so launch and landing are at the same height and the range is R = u² sin 2θ / g with g = 9.8 m/s². '
      + 'The barrel can be aimed from 5° to 85° (it starts at 45°) and the launch speed is 3, 4 or 5 m/s (it starts at 4 m/s). '
      + 'The greatest range, at 45°, is 0.92 m at 3 m/s, 1.63 m at 4 m/s and 2.55 m at 5 m/s; two angles that add up to 90° land in the same place. '
      + 'A metre scale runs along the tray and a cup is sunk into it 1.2 m from the launcher: at 4 m/s the ball drops in at about 24° or 66°, at 5 m/s at about 14° or 76°, and at 3 m/s it cannot reach. '
      + 'In flight the blue arrow on the ball is its horizontal velocity, which never changes, and the orange arrow is its vertical velocity, which gravity shrinks to zero at the top and then grows downward. '
      + 'Flight is shown three times slower than real, ink dots mark every 1/20 s, and the last four landings stay on the page as dashed arcs labelled with their angle. '
      + 'The challenge is to sink the ball in the cup twice, once with a low shot and once with a high one.',
    state: {
      angle_deg: 'the launch angle the barrel is set to now, in degrees above the horizontal',
      speed_m_s: 'the launch speed selected now, in m/s',
      last_range_m: 'how far from the launcher the most recent ball landed, in metres (null if none has landed yet)',
      last_angle_deg: 'the launch angle of that most recent shot, in degrees (null if none)',
      last_speed_m_s: 'the launch speed of that most recent shot, in m/s (null if none)',
    },
    actions: {
      aim: { value: { min: 5, max: 85, unit: '°' }, does: 'tilt the barrel to this launch angle' },
      speed: { value: { min: 0, max: 2, integer: true, choices: ['3 m/s', '4 m/s', '5 m/s'] }, does: 'choose the launch speed by its index' },
      fire: { value: null, does: 'fire one ball at the present angle and speed and wait until it has landed' },
    },
    ask: ['Which angle sends the ball farthest?', 'Show me 30° and 60° at the same speed', 'Why is the path a curve?'],
  },

  orbit: {
    sheet: "Newton's cannon: a gun on a mountain top fires a shot level, sideways around a globe that stands for the Earth, and gravity pulls the shot toward the centre with a strength that falls as 1/r². "
      + 'A lever sets the launch speed anywhere from 4 to 12 km/s in steps of 0.1; the page prints four choices, 6, 7.9, 9.5 and 11.2 km/s, and it starts at 7.9. '
      + 'At 7.9 km/s the shot falls exactly as fast as the ground curves away, so it circles for ever; one circular orbit takes 4.5 s on the page and stands for about 85 minutes. '
      + 'At 7.4 km/s or less it comes down and hits the ground, from 7.5 to 11.1 km/s it stays up in an ellipse (faster than 7.9 its far point is on the side opposite the cannon; 9.5 km/s reaches 2.6 launch radii), and at 11.2 km/s, which is √2 × 7.9, or more it escapes and never returns. '
      + 'The blue arrow is the velocity and the orange arrow is the pull of gravity, which is never zero anywhere on the path; ink dots mark equal times, and far from the globe the film is run faster. '
      + 'The mountain and the height of the orbit are far out of scale. '
      + 'The challenge is to put the shot into a perfectly circular orbit and let it come all the way round.',
    state: {
      speed_km_s: 'the launch speed the lever is set to now, in km/s',
      last_shot: "what the most recent shot did or is doing: 'none', 'in flight', 'orbiting' (it has come all the way round), 'hit the ground' or 'escaped'",
      last_shot_speed_km_s: 'the launch speed of that most recent shot, in km/s (null if there has been none)',
    },
    actions: {
      speed: { value: { min: 4, max: 12, unit: 'km/s' }, does: 'slide the lever to this launch speed' },
      fire: { value: null, does: 'fire the cannon at the lever\'s speed and watch the shot until it lands, escapes or comes once round (6 s at most)' },
    },
    ask: ["Why doesn't the satellite fall down?", 'What happens at 6 km/s?', 'How fast must it go to escape?'],
  },

  pendulum: {
    sheet: 'A bob hangs on a string from a clamp stand and swings in front of a protractor card; this is a simple pendulum, with period T = 2π√(L/g) for small swings. '
      + 'The string length L can be set from 0.25 m to 1.05 m (it starts at 0.62 m) by pulling a ring on the free end of the string. '
      + 'There are three bobs, cork 10 g, brass 100 g and lead 400 g (it starts with brass), and gravity can be Earth, 9.8 m/s², or the Moon, 1.62 m/s². '
      + 'A stopwatch times each complete swing (its hand turns once in 2 s) and a paper tape sliding under the bob draws the swing as a wave, with cross lines one second apart. '
      + 'The simulation integrates the real pendulum equation with a little air drag, so the mass of the bob makes no difference at all, and a wide swing (it can be up to 40°) takes slightly longer than the formula says. '
      + 'At 0.62 m the period is 1.58 s on Earth and 3.89 s on the Moon. '
      + 'The challenge is to build a seconds pendulum, one complete swing in 2.00 s on Earth with a small swing, which needs a length of about 0.99 m.',
    state: {
      length_m: 'the length of the string now, in metres',
      bob: "the bob on the string now: 'cork 10 g', 'brass 100 g' or 'lead 400 g'",
      gravity: "'Earth' (9.8 m/s²) or 'Moon' (1.62 m/s²)",
      measured_period_s: 'the time of the last complete swing as the stopwatch measured it, in seconds (null until one full swing has been timed since the last change)',
    },
    actions: {
      length: { value: { min: 0.25, max: 1.05, unit: 'm' }, does: 'pay the string in or out to this length' },
      bob: { value: { min: 0, max: 2, integer: true, choices: ['cork 10 g', 'brass 100 g', 'lead 400 g'] }, does: 'hang this bob on the string' },
      gravity: { value: { min: 0, max: 1, integer: true, choices: ['Earth', 'Moon'] }, does: 'move the experiment to the Earth or the Moon' },
      release: { value: { min: 2, max: 40, unit: '°' }, does: 'pull the bob aside to this angle, let it go and time about two swings (6 s at most)' },
    },
    ask: ['Does a heavier bob swing slower?', 'What changes on the Moon?', 'How long is a seconds pendulum?'],
  },

  charges: {
    sheet: "Two charged metal spheres stand on insulating posts on a rail, and Coulomb's law F = k q1 q2 / r² with k = 9 × 10⁹ N m² C⁻² gives the force between them. "
      + 'Sphere A is clamped and carries +2 μC (tapping it flips its sign); sphere B slides, so the distance r between the centres can be set from 0.15 m to 0.60 m (it starts at 0.30 m), and B carries −2, +2 or +4 μC (it starts at −2 μC). '
      + 'With ±2 μC at 0.30 m the force is 0.40 N; doubling the distance makes it a quarter, 0.10 N. '
      + 'The orange arrows are the forces on the two spheres, always equal and opposite, pointing together for unlike charges and apart for like charges. '
      + 'Pink beads run along the field lines the way a positive charge would be pushed, out of plus and into minus. '
      + 'A small positive test charge (+1 nC) on its own stand can be carried around by the reader; a blue arrow shows the push on it and a label gives the field E there. You cannot move the test charge yourself. '
      + 'The challenge is to make both spheres positive and park the test charge at the point between them where it feels no force: the midpoint for +2 and +2 μC, and 0.41 of the way from A to B for +2 and +4 μC.',
    state: {
      charge_A_uC: 'the charge on sphere A now, in microcoulombs (+2 or −2)',
      charge_B_uC: 'the charge on sphere B now, in microcoulombs (−2, +2 or +4)',
      separation_m: 'the distance between the centres of the spheres now, in metres',
      force_N: 'the size of the force each sphere feels now, in newtons',
      force_is: "'attraction' (unlike charges) or 'repulsion' (like charges)",
    },
    actions: {
      separation: { value: { min: 0.15, max: 0.6, unit: 'm' }, does: 'slide sphere B until the centres are this far apart' },
      chargeB: { value: { min: 0, max: 2, integer: true, choices: ['−2 μC', '+2 μC', '+4 μC'] }, does: 'give sphere B this charge' },
      flipA: { value: null, does: 'flip the sign of the charge on sphere A' },
    },
    ask: ['What if I double the distance?', 'Why do field lines never cross?', 'Where is the force zero?'],
  },

  induction: {
    sheet: 'A bar magnet on a push rod slides along the axis of a coil that is wired to a centre-zero galvanometer (10 mV each way) and a small lamp. '
      + "Faraday's law: the induced emf is −N ΔΦ/Δt, so a current flows only while the magnetic flux through the coil is changing, and the meter reads zero whenever the magnet is at rest, inside the coil or out of it, however strong it is. "
      + 'The coil has 50, 100 or 200 turns (it starts at 100). The kick grows in proportion to the number of turns and with the speed of the magnet: with 100 turns a full push that takes half a second peaks near 5 mV and one that takes two seconds near 1.8 mV, and 200 turns doubles both. '
      + 'Pulling the magnet out gives a kick of the opposite sign, and so does turning the magnet round (it starts with its north pole facing the coil). '
      + "Lenz's law is written on the figure: the letters N and S appear at the ends of the coil, and the end facing an approaching pole becomes the same pole, to push it back. "
      + 'Blue beads are the charge in the wire, drifting only while the flux changes, and the lamp glows with the current. '
      + 'The challenge, which only the reader can win by hand, is to swing the needle past 8 mV; speed helps and so do more turns.',
    state: {
      turns: 'the number of turns on the coil now (50, 100 or 200)',
      magnet: "where the magnet is now: 'outside the coil', 'inside the coil' or 'moving'",
      pole_facing_coil: "the pole of the magnet that faces the coil now: 'north' or 'south'",
      emf_mV: 'the galvanometer reading at this instant, in millivolts (0 when nothing is moving)',
      peak_mV: 'the largest reading the reader has produced by hand so far, in millivolts (0 if they have not tried)',
    },
    actions: {
      turns: { value: { min: 0, max: 2, integer: true, choices: ['50', '100', '200'] }, does: 'choose the number of turns on the coil' },
      push: { value: { min: 0.3, max: 3, unit: 's' }, does: 'push the magnet fully into the coil, taking this many seconds (a short time is a fast push); if it is already inside it is first drawn out' },
      pull: { value: { min: 0.3, max: 3, unit: 's' }, does: 'pull the magnet right out of the coil, taking this many seconds; if it is already outside it is first pushed in' },
      flip: { value: null, does: 'turn the magnet round so that its other pole faces the coil' },
    },
    ask: ['Why no current when the magnet is still?', 'What if I push it faster?', "What does Lenz's law say here?"],
  },

  lens: {
    sheet: 'An optical bench with a candle, a convex lens of focal length f = +10 cm that never moves, and a white screen on the far side; the scale counts centimetres from the lens, and F (10 cm) and 2F (20 cm) are marked on both sides. '
      + 'The lens formula is 1/v − 1/u = 1/f with u negative by the sign convention, and the magnification is m = v/u; the distances you set here are plain positive centimetres from the lens. '
      + 'The candle can stand 4 to 23 cm from the lens (it starts at 16 cm) and the screen 3 to 35 cm (it starts at the image, 26.7 cm, where m = −1.67). '
      + 'With the candle at 20 cm the image is at 20 cm and the same size, at 15 cm it is at 30 cm and twice the size, and nearer than 14 cm the real image falls beyond the end of the bench. '
      + 'Inside the focal length, nearer than 10 cm, no real image forms at all: the rays leave spreading apart, and traced back in pencil they show an upright, enlarged virtual image on the candle\'s own side. '
      + 'Orange rays leave the tip of the flame and yellow rays its base; the screen shows a sharp upside-down flame only where each set meets again, and a blurred patch anywhere else. '
      + 'A card can swing across the top half of the lens: the image stays whole, only dimmer, because every part of the lens sends light to every point of the image. '
      + 'The challenge is to make a sharp image exactly the same size as the candle.',
    state: {
      object_cm: 'how far the candle stands from the lens now, in centimetres',
      screen_cm: 'how far the screen stands from the lens now, in centimetres',
      image_cm: 'where the lens formula puts the image, in centimetres from the lens: positive is a real image on the screen side, negative a virtual image on the candle side, null if the rays leave parallel',
      magnification: 'm = v/u for the present position: negative means inverted, a size above 1 means enlarged (null if there is no image)',
      image: "what the screen shows now: 'sharp on the screen', 'blurred on the screen', 'virtual, no image on the screen' or 'none: the rays leave the lens parallel'",
      card: "'off', or 'top half covered' when the card is across the upper half of the lens",
    },
    actions: {
      candle: { value: { min: 4, max: 23, unit: 'cm' }, does: 'slide the candle to this distance from the lens' },
      screen: { value: { min: 3, max: 35, unit: 'cm' }, does: 'slide the screen to this distance from the lens' },
      focus: { value: null, does: 'slide the screen to where the image is sharp (nothing happens if there is no real image on the bench)' },
      card: { value: { min: 0, max: 1, integer: true, choices: ['off', 'top half covered'] }, does: 'swing the card off the lens or across its top half' },
    },
    ask: ['What if I cover half the lens?', 'Where is the image the same size?', 'What if the candle is very close?'],
  },
};
