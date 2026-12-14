// Shared test setup. Each test file runs in its own process, so calling
// useTempData() before requiring any server code points that file's server
// at a private copy of data/ and the real files are never changed.
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');

function useTempData() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'identifind-test-'));
  fs.cpSync(path.join(ROOT_DIR, 'data'), dir, {recursive: true});
  process.env.IDENTIFIND_DATA_DIR = dir;
  return dir;
}

// The answer region every case uses for now (the centered placeholder).
const REGION = {x: 35, y: 35, width: 30, height: 30};
const GOOD_BOX = {x: 35, y: 35, width: 30, height: 30};
const MISS_BOX = {x: 0, y: 0, width: 10, height: 10};

module.exports = {ROOT_DIR, useTempData, REGION, GOOD_BOX, MISS_BOX};
