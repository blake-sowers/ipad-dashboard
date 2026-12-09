// The list of modules. Order here is the order of tiles on the launcher.
// To add a module: create modules/<name>/module.js and add one import + one entry.
// To remove one: delete its line (and folder).
import clock from './clock/module.js';
import timers from './timers/module.js';
import photos from './photos/module.js';

export const modules = [
  clock,
  timers,
  photos,
];
