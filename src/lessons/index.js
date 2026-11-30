// The table of contents. Chapter numbers and titles come from the tutor's item bank, so the book
// and the model that reads the reader can never disagree about what a lesson is called.

import { LESSONS } from '../tutor/items.js';
import projectile from './projectile.js';
import induction from './induction.js';
import orbit from './orbit.js';
import pendulum from './pendulum.js';
import charges from './charges.js';
import lens from './lens.js';

const content = { projectile, orbit, pendulum, charges, induction, lens };

export const lessons = LESSONS
  .filter((m) => content[m.id])
  .map((m, i) => ({ ...m, ...content[m.id], n: i + 1 }));
