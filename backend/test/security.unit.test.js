'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeTempDataDirs } = require('./helpers');

// Isolate any DB file the security module's imports may open.
const dirs = makeTempDataDirs();
process.env.DATA_DIR = dirs.dataDir;
process.env.UPLOADS_DIR = dirs.uploadsDir;

const security = require('../dist/utils/security');
const { parseTrustProxy } = require('../dist/utils/proxyConfig');

function fakeReq(host, { proto = 'http', forwardedProto } = {}) {
  const headers = { host };
  if (forwardedProto) headers['x-forwarded-proto'] = forwardedProto;
  return {
    headers,
    protocol: proto,
    secure: proto === 'https',
    get: name => headers[String(name).toLowerCase()]
  };
}

function withEnv(vars, fn) {
  const saved = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  };
  try {
    const out = fn();
    if (out && typeof out.then === 'function') return out.finally(restore);
    restore();
    return out;
  } catch (e) {
    restore();
    throw e;
  }
}

test('resolveTrustedBaseUrl prefers site_url, then ORIGIN, never anything else', () => {
  withEnv({ ORIGIN: 'https://env.example.com/' }, () => {
    assert.equal(security.resolveTrustedBaseUrl('https://site.example.com/'), 'https://site.example.com');
    assert.equal(security.resolveTrustedBaseUrl(''), 'https://env.example.com');
    assert.equal(security.resolveTrustedBaseUrl('javascript:alert(1)'), 'https://env.example.com');
  });
  withEnv({ ORIGIN: undefined }, () => {
    assert.equal(security.resolveTrustedBaseUrl(''), null);
    assert.equal(security.resolveTrustedBaseUrl(undefined), null);
    assert.equal(security.resolveTrustedBaseUrl('ftp://x.example.com'), null);
  });
});

test('getEmailLinkBaseUrl ignores the Host header and fails closed in production', async () => {
  await withEnv({ ORIGIN: undefined, NODE_ENV: 'production' }, async () => {
    security.__resetEmailBaseUrlWarningForTests();
    const warnings = [];
    const origWarn = console.warn;
    console.warn = msg => warnings.push(String(msg));
    try {
      assert.equal(await security.getEmailLinkBaseUrl(), null);
      assert.equal(await security.getEmailLinkBaseUrl(), null);
    } finally {
      console.warn = origWarn;
    }
    assert.equal(warnings.length, 1, 'warns exactly once');
    assert.match(warnings[0], /ORIGIN/);
  });
});

test('getEmailLinkBaseUrl uses ORIGIN when configured', async () => {
  await withEnv({ ORIGIN: 'https://nook.example.com', NODE_ENV: 'production' }, async () => {
    assert.equal(await security.getEmailLinkBaseUrl(), 'https://nook.example.com');
  });
});

test('getEmailLinkBaseUrl falls back to localhost (never Host) outside production', async () => {
  await withEnv({ ORIGIN: undefined, NODE_ENV: 'development', PORT: '4567' }, async () => {
    assert.equal(await security.getEmailLinkBaseUrl(), 'http://localhost:4567');
  });
});

test('getBaseUrl (display-only) still prefers configured values over Host', () => {
  withEnv({ ORIGIN: 'https://nook.example.com' }, () => {
    assert.equal(security.getBaseUrl(fakeReq('evil.example'), ''), 'https://nook.example.com');
  });
  withEnv({ ORIGIN: undefined }, () => {
    assert.equal(security.getBaseUrl(fakeReq('lan.local:4000', { forwardedProto: 'https' }), ''), 'https://lan.local:4000');
    assert.equal(security.getBaseUrl(fakeReq('bad host/<x>'), ''), `http://localhost:${process.env.PORT || 4000}`);
  });
});

test('parseTrustProxy defaults to disabled and accepts hop counts / address lists', () => {
  for (const v of [undefined, null, '', 'false', 'FALSE', '0', 'off', 'no', 'none', '  ']) {
    assert.equal(parseTrustProxy(v), false, `value ${JSON.stringify(v)}`);
  }
  assert.equal(parseTrustProxy('1'), 1);
  assert.equal(parseTrustProxy('2'), 2);
  assert.equal(parseTrustProxy('true'), true);
  assert.equal(parseTrustProxy('loopback'), 'loopback');
  assert.equal(parseTrustProxy(' 10.0.0.0/8 , 172.16.0.0/12 '), '10.0.0.0/8,172.16.0.0/12');
});

test('sanitizeHtml (sanitize-html upgrade) still strips scripts, handlers and unsafe URLs', () => {
  const dirty =
    '<p onclick="x()">hi<script>alert(1)</script></p><xmp><img src=x onerror=alert(1)></xmp>' +
    '<a href="javascript:alert(1)">a</a><img src="https://ok.example/i.png" onerror="y()">';
  const clean = security.sanitizeHtml(dirty);
  assert.doesNotMatch(clean, /<script|onclick|onerror|javascript:|<xmp/i);
  assert.match(clean, /<p>hi<\/p>/);
  assert.match(clean, /<img src="https:\/\/ok\.example\/i\.png" \/>/);
  assert.match(clean, /rel="noopener noreferrer"/);
});
