// Entry point so that `node --test tests/` works on Node 22, where a directory argument is
// resolved like a module path (to this file) instead of being searched for test files.
import './tutor.test.js';
import './server.test.js';
