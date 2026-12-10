'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { makeTempDataDirs } = require('./helpers');

const dirs = makeTempDataDirs();
process.env.DATA_DIR = dirs.dataDir;
process.env.UPLOADS_DIR = dirs.uploadsDir;

const tar = require('tar');
const { validateAndExtractTarSafe, isSafeTarEntry } = require('../dist/utils/backupArchive');

// Build a raw ustar header block by hand so we can craft malicious entries.
function tarHeader(name, { type = '0', size = 0, linkname = '' } = {}) {
  const buf = Buffer.alloc(512, 0);
  buf.write(name, 0, 100, 'utf8');
  buf.write('0000644\0', 100);
  buf.write('0000000\0', 108);
  buf.write('0000000\0', 116);
  buf.write(size.toString(8).padStart(11, '0') + '\0', 124);
  buf.write('00000000000\0', 136);
  buf.write('        ', 148);
  buf.write(type, 156);
  buf.write(linkname, 157, 100, 'utf8');
  buf.write('ustar\0', 257);
  buf.write('00', 263);
  let sum = 0;
  for (const b of buf) sum += b;
  buf.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return buf;
}

function rawTarGz(entries) {
  const parts = [];
  for (const e of entries) {
    const body = Buffer.from(e.body || '');
    parts.push(tarHeader(e.name, { type: e.type || '0', size: body.length, linkname: e.linkname || '' }));
    if (body.length) {
      parts.push(body, Buffer.alloc((512 - (body.length % 512)) % 512, 0));
    }
  }
  parts.push(Buffer.alloc(1024, 0));
  return zlib.gzipSync(Buffer.concat(parts));
}

test('round trip: tar v8 create() + validateAndExtractTarSafe() restores a legit backup', async () => {
  const stage = path.join(dirs.root, 'stage');
  fs.mkdirSync(path.join(stage, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(stage, 'branding'), { recursive: true });
  fs.writeFileSync(path.join(stage, 'webnook.db'), 'db-bytes');
  fs.writeFileSync(path.join(stage, 'backup_metadata.json'), '{"ok":true}');
  fs.writeFileSync(path.join(stage, 'uploads', 'a.png'), 'png');
  fs.writeFileSync(path.join(stage, 'branding', 'logo.png'), 'logo');
  const archive = path.join(dirs.root, 'good.tar.gz');
  await tar.create({ gzip: true, file: archive, cwd: stage, portable: true }, ['.']);

  const out = path.join(dirs.root, 'out-good');
  fs.mkdirSync(out);
  await validateAndExtractTarSafe(archive, out);
  assert.equal(fs.readFileSync(path.join(out, 'webnook.db'), 'utf8'), 'db-bytes');
  assert.equal(fs.readFileSync(path.join(out, 'uploads', 'a.png'), 'utf8'), 'png');
  assert.equal(fs.readFileSync(path.join(out, 'branding', 'logo.png'), 'utf8'), 'logo');
});

for (const [label, entries, pattern] of [
  ['path traversal', [{ name: '../escape.txt', body: 'x' }], /traversal|outside|Unsafe/i],
  ['absolute path', [{ name: '/etc/evil', body: 'x' }], /Unsafe|outside|traversal/i],
  ['symlink entry', [{ name: 'uploads/link', type: '2', linkname: '/etc/passwd' }], /Disallowed entry type/],
  ['hard link entry', [{ name: 'uploads/hl', type: '1', linkname: 'webnook.db' }], /Disallowed entry type/],
  ['out-of-scope file', [{ name: 'node_modules/x.js', body: 'x' }], /outside backup scope/]
]) {
  test(`rejects malicious archive before extraction: ${label}`, async () => {
    const archive = path.join(dirs.root, `bad-${label.replace(/\W+/g, '-')}.tar.gz`);
    fs.writeFileSync(archive, rawTarGz(entries));
    const out = path.join(dirs.root, `out-${label.replace(/\W+/g, '-')}`);
    fs.mkdirSync(out);
    await assert.rejects(validateAndExtractTarSafe(archive, out), pattern);
    assert.deepEqual(fs.readdirSync(out), [], 'nothing was written');
    assert.equal(fs.existsSync(path.join(dirs.root, 'escape.txt')), false);
  });
}

test('isSafeTarEntry allow-list', () => {
  assert.equal(isSafeTarEntry('./webnook.db', 'File').ok, true);
  assert.equal(isSafeTarEntry('uploads/x/y.png', 'File').ok, true);
  assert.equal(isSafeTarEntry('uploads/', 'Directory').ok, true);
  assert.equal(isSafeTarEntry('uploads/../x', 'File').ok, false);
  assert.equal(isSafeTarEntry('C:/x', 'File').ok, false);
});
