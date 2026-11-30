// The item bank: six lessons, each with one prediction (asked cold, before the experiment)
// and three quiz questions (asked later, in whatever order the tutor finds most informative).
//
// Every wrong option carries the id of the misconception it reveals, or null when it is only a slip.
// `difficulty` runs from -1 (easy) to +1 (hard) and is used to break ties when choosing the next question.

export const LESSONS = [
  { id: 'projectile', cls: 'XI', chapter: 3, chapterTitle: 'Motion in a Plane', title: 'Projectile motion' },
  { id: 'orbit', cls: 'XI', chapter: 7, chapterTitle: 'Gravitation', title: 'Satellites and escape' },
  { id: 'pendulum', cls: 'XI', chapter: 13, chapterTitle: 'Oscillations', title: 'The simple pendulum' },
  { id: 'charges', cls: 'XII', chapter: 1, chapterTitle: 'Electric Charges and Fields', title: "Coulomb's law and field lines" },
  { id: 'induction', cls: 'XII', chapter: 6, chapterTitle: 'Electromagnetic Induction', title: 'Faraday and Lenz' },
  { id: 'lens', cls: 'XII', chapter: 9, chapterTitle: 'Ray Optics and Optical Instruments', title: 'The convex lens' },
];

export const ITEMS = [
  // ---------------------------------------------------------------- projectile (XI, Ch 3)
  {
    id: 'predict.projectile',
    lesson: 'projectile',
    kind: 'predict',
    q: 'Two shots leave the launcher at the same speed, one at 30° and one at 60°. Which lands farther away?',
    options: ['The 30° shot', 'The 60° shot', 'They land at the same spot'],
    correct: 2,
    misconceptions: ['flatter_is_farther', 'steeper_is_farther', null],
    why: 'Range depends on sin 2θ, and sin 60° equals sin 120°. The steep shot stays up longer but crosses the ground more slowly, and the two effects cancel exactly. Angles that add up to 90° always share a range.',
    difficulty: 0.3,
  },
  {
    id: 'projectile.q1',
    lesson: 'projectile',
    kind: 'quiz',
    q: 'A ball is dropped from the edge of a table at the same instant a second ball is flicked off horizontally. Ignoring air resistance, which reaches the floor first?',
    options: [
      'They reach the floor together',
      'The dropped ball, since the other has farther to travel',
      'The flicked ball, since it is moving faster',
    ],
    correct: 0,
    misconceptions: [null, 'sideways_delays_fall', null],
    why: 'Both balls start with zero vertical velocity and share the same downward acceleration g. Horizontal motion does not change vertical motion, so they fall the same height in the same time.',
    difficulty: -0.4,
  },
  {
    id: 'projectile.q2',
    lesson: 'projectile',
    kind: 'quiz',
    q: 'A launcher set to 45° lands its ball 9 m away. Without changing the launch speed, which change makes the ball land farther?',
    options: ['Lowering the angle to 30°', 'Neither: both changes bring it closer', 'Raising the angle to 60°'],
    correct: 1,
    misconceptions: ['flatter_is_farther', null, 'steeper_is_farther'],
    why: 'On level ground the range is R = u² sin 2θ / g, largest when sin 2θ = 1, at 45°. At 30° and at 60°, sin 2θ is 0.87, so both shots land about 7.8 m away.',
    difficulty: -0.3,
  },
  {
    id: 'projectile.q3',
    lesson: 'projectile',
    kind: 'quiz',
    q: 'Fired at 20°, a ball lands 12 m away. Fired again at the same speed, which other angle also lands it 12 m away?',
    options: ['40°', 'None: a steeper shot always lands farther', '70°'],
    correct: 2,
    misconceptions: [null, 'steeper_is_farther', null],
    why: 'Range depends on sin 2θ, and sin 40° equals sin 140°. So 20° and 70°, which add up to 90°, give the same range. The 70° shot simply takes a higher, slower path to the same spot.',
    difficulty: 0.4,
  },

  // ---------------------------------------------------------------- orbit (XI, Ch 7)
  {
    id: 'predict.orbit',
    lesson: 'orbit',
    kind: 'predict',
    q: 'Astronauts float inside the space station because…',
    options: [
      'there is no gravity that high up',
      'they and the station are falling together around the Earth',
      "the station's engines hold everything up",
    ],
    correct: 1,
    misconceptions: ['no_gravity_in_orbit', null, 'needs_thrust_to_orbit'],
    why: 'At 400 km gravity is still about 90% of its surface value. The station is in free fall: it keeps missing the ground because it moves sideways at about 7.7 km/s. Everything inside falls at the same rate, so nothing presses on anything else.',
    difficulty: 0,
  },
  {
    id: 'orbit.q1',
    lesson: 'orbit',
    kind: 'quiz',
    q: 'Two satellites circle the Earth at the same height, one of 500 kg and one of 5000 kg. Compared with the light one, the heavy satellite must travel…',
    options: ['faster, to hold up its extra weight', 'at the same speed', 'slower, because gravity grips it more firmly'],
    correct: 1,
    misconceptions: ['mass_sets_orbit', null, 'mass_sets_orbit'],
    why: "Orbital speed is v = √(GM/r), where M is the mass of the Earth and r the radius of the orbit. The satellite's own mass cancels out, just as all objects fall at the same rate.",
    difficulty: 0.1,
  },
  {
    id: 'orbit.q2',
    lesson: 'orbit',
    kind: 'quiz',
    q: 'A satellite is in a steady circular orbit well above the atmosphere. To keep going round, its engine must…',
    options: [
      'stay off: gravity alone keeps bending its path',
      'fire all the time, or it would fall straight down',
      'fire now and then to cancel gravity',
    ],
    correct: 0,
    misconceptions: [null, 'needs_thrust_to_orbit', 'needs_thrust_to_orbit'],
    why: 'Gravity supplies exactly the centripetal force a circular orbit needs, and with no air there is nothing to slow the satellite. It keeps falling toward the Earth and keeps missing it, with no fuel spent.',
    difficulty: -0.2,
  },
  {
    id: 'orbit.q3',
    lesson: 'orbit',
    kind: 'quiz',
    q: 'At the height of the space station, about 400 km up, the acceleration due to gravity is roughly…',
    options: ['zero', 'about 10% of its surface value', 'about 90% of its surface value'],
    correct: 2,
    misconceptions: ['no_gravity_in_orbit', 'no_gravity_in_orbit', null],
    why: "g falls as 1/r², measured from the centre of the Earth, and 400 km is small beside the Earth's radius of about 6400 km. (6400/6800)² is about 0.89, so gravity there is only about a tenth weaker than on the ground.",
    difficulty: 0.2,
  },

  // ---------------------------------------------------------------- pendulum (XI, Ch 13)
  {
    id: 'predict.pendulum',
    lesson: 'pendulum',
    kind: 'predict',
    q: 'You swap the brass bob for a lead one four times heavier, keeping the string the same. The time for one swing…',
    options: ['gets longer', 'gets shorter', 'stays the same'],
    correct: 2,
    misconceptions: ['heavier_swings_slower', 'heavier_swings_faster', null],
    why: 'Gravity pulls a heavier bob harder, but the bob is harder to accelerate in exactly the same proportion, so mass cancels. The period T = 2π√(L/g) depends only on the length and on g.',
    difficulty: -0.1,
  },
  {
    id: 'pendulum.q1',
    lesson: 'pendulum',
    kind: 'quiz',
    q: 'A pendulum swinging through a small angle has period T. You release it from half that angle. The period is now…',
    options: [
      'about T/2, since the bob has half as far to go',
      'still T',
      'longer than T, since the bob moves more slowly',
    ],
    correct: 1,
    misconceptions: ['amplitude_sets_period', null, 'amplitude_sets_period'],
    why: 'For small swings the motion is simple harmonic, and T = 2π√(L/g) does not contain the amplitude. A smaller swing covers less distance at a proportionally lower speed, so the time is the same.',
    difficulty: -0.1,
  },
  {
    id: 'pendulum.q2',
    lesson: 'pendulum',
    kind: 'quiz',
    q: 'To double the period of a simple pendulum, you should…',
    options: ['make the bob four times heavier', 'make the bob four times lighter', 'make the string four times longer'],
    correct: 2,
    misconceptions: ['heavier_swings_slower', 'heavier_swings_faster', null],
    why: 'T = 2π√(L/g), so the period grows as the square root of the length: four times the length gives twice the period. The mass of the bob does not appear in the formula at all.',
    difficulty: -0.3,
  },
  {
    id: 'pendulum.q3',
    lesson: 'pendulum',
    kind: 'quiz',
    q: 'A seconds pendulum, with a period of 2 s on Earth, is taken to the Moon, where g is about one sixth as large. Its period there is…',
    options: [
      'about 4.9 s',
      'shorter than 2 s, because the bob weighs less',
      'still 2 s, since its length and mass are unchanged',
    ],
    correct: 0,
    misconceptions: [null, 'heavier_swings_slower', null],
    why: 'T = 2π√(L/g). With g one sixth as large the period grows by √6, about 2.45 times, giving roughly 4.9 s. Weaker gravity pulls the bob back more gently, so each swing takes longer.',
    difficulty: 0.5,
  },

  // ---------------------------------------------------------------- charges (XII, Ch 1)
  {
    id: 'predict.charges',
    lesson: 'charges',
    kind: 'predict',
    q: 'You pull two charged spheres apart to twice the distance. The force between them becomes…',
    options: ['half as strong', 'a quarter as strong', 'the same, since the charges have not changed'],
    correct: 1,
    misconceptions: ['force_inverse_linear', null, 'force_ignores_distance'],
    why: "Coulomb's law: the force varies as 1/r². Twice the distance makes r² four times larger, so the force falls to a quarter. The charges are unchanged, but the force depends on their separation too.",
    difficulty: -0.2,
  },
  {
    id: 'charges.q1',
    lesson: 'charges',
    kind: 'quiz',
    q: 'A sphere carrying +4 μC sits near a sphere carrying +1 μC. Compare the forces they exert on each other.',
    options: [
      'The +4 μC sphere pushes four times harder',
      'The forces are equal in size and opposite in direction',
      'The +1 μC sphere pushes harder, being easier to move',
    ],
    correct: 1,
    misconceptions: ['bigger_charge_pulls_harder', null, null],
    why: "Coulomb's force depends on the product of the two charges, so it is the same for both spheres. This is Newton's third law: the pair of forces is always equal and opposite, however unequal the charges.",
    difficulty: 0.3,
  },
  {
    id: 'charges.q2',
    lesson: 'charges',
    kind: 'quiz',
    q: 'Two small charged spheres attract each other with a force of 8 N. The distance between their centres is halved. The force becomes…',
    options: ['32 N', '16 N', 'still 8 N'],
    correct: 0,
    misconceptions: [null, 'force_inverse_linear', 'force_ignores_distance'],
    why: 'The force varies as 1/r². Halving the distance makes r² four times smaller, so the force becomes four times larger: 4 × 8 N = 32 N.',
    difficulty: -0.2,
  },
  {
    id: 'charges.q3',
    lesson: 'charges',
    kind: 'quiz',
    q: 'The force between two point charges is F. Each charge is doubled and the distance between them is also doubled. The new force is…',
    options: ['2F', '4F', 'F'],
    correct: 2,
    misconceptions: ['force_inverse_linear', 'force_ignores_distance', null],
    why: 'Doubling both charges multiplies the force by 2 × 2 = 4. Doubling the distance divides it by 2² = 4. The two changes cancel and the force is still F.',
    difficulty: 0.6,
  },

  // ---------------------------------------------------------------- induction (XII, Ch 6)
  {
    id: 'predict.induction',
    lesson: 'induction',
    kind: 'predict',
    q: 'You hold a strong magnet perfectly still inside the coil. The galvanometer shows…',
    options: ['a steady current', 'nothing at all', 'a current that slowly dies away'],
    correct: 1,
    misconceptions: ['steady_field_induces', null, 'induction_lingers'],
    why: 'An emf is induced only while the magnetic flux through the coil is changing. A magnet at rest gives a constant flux, however strong it is, so no current flows. Move it and the needle kicks at once.',
    difficulty: 0,
  },
  {
    id: 'induction.q1',
    lesson: 'induction',
    kind: 'quiz',
    q: 'The north pole of a bar magnet is pushed toward one end of a coil. The induced current makes that end of the coil behave like…',
    options: [
      'a south pole, pulling the magnet in',
      'a north pole, pushing the magnet back',
      'neither: a coil of wire has no poles',
    ],
    correct: 1,
    misconceptions: ['induced_aids_change', null, null],
    why: "Lenz's law: the induced current opposes the change that causes it. The approaching north pole increases the flux, so the near end of the coil becomes a north pole and repels it. If it attracted instead, energy would come from nowhere.",
    difficulty: 0.3,
  },
  {
    id: 'induction.q2',
    lesson: 'induction',
    kind: 'quiz',
    q: 'You push a magnet into a coil in 1 s, then repeat exactly the same movement in 0.1 s. The average emf in the fast push is…',
    options: ['the same, since the same magnet enters the same coil', 'ten times smaller', 'ten times larger'],
    correct: 2,
    misconceptions: ['steady_field_induces', null, null],
    why: 'The size of the induced emf is the rate of change of flux, N ΔΦ/Δt. The change in flux is the same in both pushes, but the fast push fits it into a tenth of the time, so the emf is ten times larger.',
    difficulty: 0.1,
  },
  {
    id: 'induction.q3',
    lesson: 'induction',
    kind: 'quiz',
    q: 'A magnet is pushed into a coil and then stopped inside it. At the moment the magnet stops, the induced current…',
    options: [
      'drops to zero',
      'carries on, since the magnet is still inside',
      'fades away over a few seconds as it is used up',
    ],
    correct: 0,
    misconceptions: [null, 'steady_field_induces', 'induction_lingers'],
    why: 'Current is induced only while the flux through the coil is changing. Once the magnet is at rest the flux is constant, so the emf, and with it the current, is zero straight away.',
    difficulty: -0.3,
  },

  // ---------------------------------------------------------------- lens (XII, Ch 9)
  {
    id: 'predict.lens',
    lesson: 'lens',
    kind: 'predict',
    q: 'You cover the top half of the lens with a card. The image on the screen…',
    options: ['loses its top half', 'loses its bottom half', 'stays whole, but gets dimmer'],
    correct: 2,
    misconceptions: ['half_lens_half_image', 'half_lens_half_image', null],
    why: 'Every point of the object sends light through every part of the lens. The card blocks half of those rays, but the rest still meet at the same image points. The whole image survives, with about half the brightness.',
    difficulty: 0.5,
  },
  {
    id: 'lens.q1',
    lesson: 'lens',
    kind: 'quiz',
    q: 'A convex lens forms a sharp real image of a candle on a screen. The screen is then taken away. The image is now…',
    options: ['gone: without a screen there is no image', 'turned into a virtual image', 'still formed at the same place'],
    correct: 2,
    misconceptions: ['image_needs_screen', null, null],
    why: 'A real image is where the rays actually meet, whether or not anything is there to catch them. Take the screen away and the rays still cross at the same point and carry on, so an eye placed beyond it sees the image in mid-air.',
    difficulty: 0.3,
  },
  {
    id: 'lens.q2',
    lesson: 'lens',
    kind: 'quiz',
    q: 'A candle stands 30 cm from a convex lens of focal length 10 cm. The image caught on a screen is…',
    options: [
      'upright and smaller than the candle',
      'inverted and smaller than the candle',
      'inverted and larger than the candle',
    ],
    correct: 1,
    misconceptions: ['real_image_upright', null, null],
    why: 'With u = −30 cm and f = +10 cm, the lens formula 1/v − 1/u = 1/f gives v = +15 cm, a real image. The magnification m = v/u = −0.5: the minus sign means inverted, and 0.5 means half the size.',
    difficulty: 0.1,
  },
  {
    id: 'lens.q3',
    lesson: 'lens',
    kind: 'quiz',
    q: 'A lens is chipped, so that a third of its glass is missing. Used to throw an image of a window onto a wall, it gives…',
    options: ['the whole window, a little dimmer', 'the window with a third of the view missing', 'no image at all'],
    correct: 0,
    misconceptions: [null, 'half_lens_half_image', null],
    why: 'Each point of the window sends light through every part of the lens, and each part forms the complete image. Losing some glass removes some of the rays, so the image is dimmer but nothing is cut out of it.',
    difficulty: -0.2,
  },
];

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

/** The prediction question printed on a lesson's left page. */
export function getPredict(lessonId) {
  return BY_ID.get(`predict.${lessonId}`) ?? null;
}

/** The eighteen quiz questions, in bank order. */
export function quizItems() {
  return ITEMS.filter((item) => item.kind === 'quiz');
}

export function itemById(id) {
  return BY_ID.get(id) ?? null;
}
