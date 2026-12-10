'use strict';
// Shared test helpers. Tests run against the compiled output in ../dist (run `npm run build` first;
// `npm test` does this automatically).
const fs = require('fs');
const os = require('os');
const path = require('path');

function makeTempDataDirs(prefix = 'webnook-test-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dataDir = path.join(root, 'data');
  const uploadsDir = path.join(root, 'uploads');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  return { root, dataDir, uploadsDir };
}

module.exports = { makeTempDataDirs };
