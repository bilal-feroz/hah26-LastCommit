// The misconception catalogue: eighteen wrong ideas that the book's questions can reveal,
// three per lesson. Each wrong option in the item bank is tagged with the idea it gives away.
//
//   label  what the reader seems to believe, in their own words
//   prior  P(a reader holds it) before any evidence. These are our assumptions, not measured
//          prevalences: 0.3 for the ideas physics teachers meet most often, 0.2 to 0.25 for the rest.
//   note   the pencilled margin note that sends the reader to the counter-experiment
//          (at most four lines of at most 34 characters, so it fits the margin)

export const MISCONCEPTIONS = {
  // Class XI, Chapter 3: projectile motion
  flatter_is_farther: {
    lesson: 'projectile',
    label: 'A flatter shot always goes farther',
    prior: 0.25,
    note: ['You backed the flat 30° shot.', 'Fire 30°, then 60°, same speed.', 'Watch where each one lands.'],
  },
  steeper_is_farther: {
    lesson: 'projectile',
    label: 'A steeper shot always goes farther',
    prior: 0.25,
    note: ['You backed the steep 60° shot.', 'Fire 30°, then 60°, same speed.', 'Watch where each one lands.'],
  },
  sideways_delays_fall: {
    lesson: 'projectile',
    label: 'Moving sideways delays the fall',
    prior: 0.3,
    note: ["Moving sideways can't delay", 'a fall. Fire 30° and 60°:', 'air time follows the height,', 'not the forward speed.'],
  },

  // Class XI, Chapter 7: gravitation
  no_gravity_in_orbit: {
    lesson: 'orbit',
    label: 'There is no gravity in orbit',
    prior: 0.3,
    note: ['No gravity up there? Then why', 'does the path curve? Fire at', '7.9 km/s and watch it fall', 'all the way round.'],
  },
  needs_thrust_to_orbit: {
    lesson: 'orbit',
    label: 'A satellite needs its engines to stay up',
    prior: 0.25,
    note: ['Engines holding it up? Fire', 'once at 7.9 km/s, then hands', 'off: it keeps circling with', 'no push at all.'],
  },
  mass_sets_orbit: {
    lesson: 'orbit',
    label: 'A heavier satellite needs a different speed',
    prior: 0.2,
    note: ['Mass does not set the orbit.', 'Fire at 7.9 km/s: any shell,', 'light or heavy, takes the', 'same circle.'],
  },

  // Class XI, Chapter 13: oscillations
  heavier_swings_slower: {
    lesson: 'pendulum',
    label: 'A heavier bob swings more slowly',
    prior: 0.3,
    note: ['You said heavier swings slower.', 'Swap the bob, keep the string,', 'and read the stopwatch.'],
  },
  heavier_swings_faster: {
    lesson: 'pendulum',
    label: 'A heavier bob swings faster',
    prior: 0.2,
    note: ['You said heavier swings faster.', 'Swap the bob, keep the string,', 'and read the stopwatch.'],
  },
  amplitude_sets_period: {
    lesson: 'pendulum',
    label: 'A wider swing takes longer',
    prior: 0.25,
    note: ['Small swing or wide, the time', 'is the same. Run the stopwatch', 'and try both for yourself.'],
  },

  // Class XII, Chapter 1: electric charges and fields
  force_inverse_linear: {
    lesson: 'charges',
    label: 'Twice the distance means half the force',
    prior: 0.3,
    note: ['Twice as far is not half', 'the force. Double the gap and', 'read the force again.'],
  },
  force_ignores_distance: {
    lesson: 'charges',
    label: 'Distance does not change the force',
    prior: 0.2,
    note: ['Distance matters a lot.', 'Double the gap and watch', 'the force shrink.'],
  },
  bigger_charge_pulls_harder: {
    lesson: 'charges',
    label: 'The bigger charge pushes harder',
    prior: 0.25,
    note: ['Both spheres feel the same', 'force, big charge or small.', 'Double the gap: it shrinks', 'for both together.'],
  },

  // Class XII, Chapter 6: electromagnetic induction
  steady_field_induces: {
    lesson: 'induction',
    label: 'A magnet at rest still drives a current',
    prior: 0.3,
    note: ['You picked a steady current.', 'Park the magnet in the coil', 'and watch the needle: zero.', 'It kicks only while flux changes.'],
  },
  induction_lingers: {
    lesson: 'induction',
    label: 'Induced current fades away slowly',
    prior: 0.2,
    note: ['No slow fade: the current stops', 'the instant the magnet does.', 'Hold it still and watch.'],
  },
  induced_aids_change: {
    lesson: 'induction',
    label: 'The induced current helps the change',
    prior: 0.25,
    note: ['The coil fights the change,', 'it never helps it. Push in,', 'hold still, pull out: watch', 'the needle swap sides.'],
  },

  // Class XII, Chapter 9: ray optics
  half_lens_half_image: {
    lesson: 'lens',
    label: 'Half a lens gives half an image',
    prior: 0.3,
    note: ['Half a lens, half an image?', 'Slide the card over the lens', 'and look at the screen.'],
  },
  image_needs_screen: {
    lesson: 'lens',
    label: 'No screen means no image',
    prior: 0.25,
    note: ['The image is there even with', 'no screen: rays still meet.', 'Card the lens and follow', 'the rays to the same point.'],
  },
  real_image_upright: {
    lesson: 'lens',
    label: 'A real image is the right way up',
    prior: 0.2,
    note: ['A real image is upside down.', 'Card half the lens and trace', 'the rays: they cross over.'],
  },
};

/** The experiment each lesson's figure can stage to confront that lesson's misconceptions. */
export const COUNTER_EXPERIMENT = {
  projectile: 'pair-30-60',
  orbit: 'circular',
  pendulum: 'swap-bob',
  charges: 'double-distance',
  induction: 'hold-still',
  lens: 'half-card',
};

/** Ids of the misconceptions that belong to one lesson, in catalogue order. */
export function misconceptionsOf(lessonId) {
  return Object.keys(MISCONCEPTIONS).filter((id) => MISCONCEPTIONS[id].lesson === lessonId);
}

/**
 * Bayes on the odds scale: posterior odds = prior odds x likelihood ratio, where
 * likelihoodRatio = P(evidence | holds the idea) / P(evidence | does not).
 */
export function updateBelief(b, likelihoodRatio) {
  const p = Math.min(1 - 1e-4, Math.max(1e-4, b));
  const odds = (p / (1 - p)) * likelihoodRatio;
  return Math.min(1 - 1e-4, Math.max(1e-4, odds / (1 + odds)));
}
