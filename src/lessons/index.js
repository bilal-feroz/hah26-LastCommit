// The table of contents. Chapter numbers and titles come from the tutor's item bank, so the book
// and the model that reads the reader can never disagree about what a lesson is called.

import { LESSONS } from '../tutor/items.js';
import projectile from './projectile.js';
import induction from './induction.js';

const content = { projectile, induction };

export const lessons = LESSONS
  .filter((m) => content[m.id])
  .map((m, i) => ({ ...m, ...content[m.id], n: i + 1 }));
