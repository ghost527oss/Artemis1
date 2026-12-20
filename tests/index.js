'use strict';
// Entry point so `node --test tests/` works on Node 22, which resolves a
// directory argument as a module (tests/index.js) instead of scanning it.
// `node --test` with no arguments also works and skips this file.
const fs = require('node:fs');
const path = require('node:path');

fs.readdirSync(__dirname)
  .filter((f) => f.endsWith('.test.js'))
  .sort()
  .forEach((f) => require(path.join(__dirname, f)));
