'use strict';
/**
 * Regression tests for the CodeQL-driven hardening in 3.7.3: linear-time string helpers,
 * terminating CSS tag stripping, nested-entity URL checks and filesystem containment.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');
const { makeTempDataDirs } = require('./helpers');

const dirs = makeTempDataDirs();
process.env.DATA_DIR = dirs.dataDir;
process.env.UPLOADS_DIR = dirs.uploadsDir;

const security = require('../dist/utils/security');
const { sandboxCustomCss } = require('../dist/utils/cssSandbox');
const { resolveWithinRoots } = require('../dist/utils/fsGuard');

function timed(fn) {
  const start = process.hrtime.bigint();
  const result = fn();
  return { result, ms: Number(process.hrtime.bigint() - start) / 1e6 };
}

test('stripTrailingSlashes matches the old regex and is linear on hostile input', () => {
  for (const s of ['', '/', '///', 'a', 'a/', 'a//', '/a/b//', 'https://x.example/']) {
    assert.equal(security.stripTrailingSlashes(s), s.replace(/\/+$/, ''));
  }
  const hostile = 'a' + '/'.repeat(200000) + 'b';
  const { ms } = timed(() => security.stripTrailingSlashes(hostile));
  assert.ok(ms < 200, `took ${ms}ms`);
});

test('isPlausibleEmail accepts normal addresses and rejects junk quickly', () => {
  for (const ok of ['a@b.co', 'first.last+tag@sub.example.org', 'x_y@d-1.io']) assert.equal(security.isPlausibleEmail(ok), true, ok);
  for (const bad of ['', 'a', 'a@b', '@b.co', 'a@b.', 'a@.', 'a b@c.de', 'a@b@c.de', 'a@b c.de', 'x'.repeat(250) + '@b.co']) {
    assert.equal(security.isPlausibleEmail(bad), false, bad);
  }
  const hostile = '!@!.' + '!.'.repeat(100000);
  const { ms } = timed(() => security.isPlausibleEmail(hostile));
  assert.ok(ms < 200, `took ${ms}ms`);
});

test('sandboxCustomCss terminates on unclosed <script / <style and strips nested breakouts', () => {
  // Previously this looped forever (a "<script" with no closing ">").
  const { result, ms } = timed(() => sandboxCustomCss('body { color: red; } <script'));
  assert.ok(ms < 2000, `took ${ms}ms`);
  assert.doesNotMatch(result.css, /<\s*script/i);

  const nested = sandboxCustomCss('.a{color:red}<sty<style>le>.b{color:blue}</sty</style>le>');
  assert.doesNotMatch(nested.css, /<\s*\/?\s*style/i);

  const spaced = timed(() => sandboxCustomCss('<' + ' '.repeat(30000) + '/' + ' '.repeat(30000)));
  assert.ok(spaced.ms < 2000, `took ${spaced.ms}ms`);
});

test('isSafeUrl sees through nested HTML entities', () => {
  assert.equal(security.isSafeUrl('https://example.com/a?b=1&amp;c=2'), true);
  assert.equal(security.isSafeUrl('javascript:alert(1)'), false);
  assert.equal(security.isSafeUrl('&#106;avascript:alert(1)'), false);
  assert.equal(security.isSafeUrl('&amp;#106;avascript:alert(1)'), false);
  assert.equal(security.isSafeUrl('javascript&colon;alert(1)'), false);
  assert.equal(security.isSafeUrl('java&Tab;script:alert(1)'), false);
});

test('resolveWithinRoots confines request-scoped paths', () => {
  const root = path.join(os.tmpdir(), 'webnook-guard-root');
  assert.equal(resolveWithinRoots(path.join(root, 'file.bin'), [root]), path.join(root, 'file.bin'));
  assert.equal(resolveWithinRoots(path.join(root, 'sub', '..', 'f'), [root]), path.join(root, 'f'));
  assert.equal(resolveWithinRoots(path.join(root, '..', 'escape'), [root]), null);
  assert.equal(resolveWithinRoots(root + '-sibling/x', [root]), null);
  assert.equal(resolveWithinRoots('/etc/passwd', [root]), null);
  assert.equal(resolveWithinRoots(root, [root]), null);
  assert.equal(resolveWithinRoots(root, [root], { allowRoot: true }), root);
  assert.equal(resolveWithinRoots(path.join(root, 'a\0b'), [root]), null);
  assert.equal(resolveWithinRoots(undefined, [root]), null);
  assert.equal(resolveWithinRoots(42, [root]), null);
});
