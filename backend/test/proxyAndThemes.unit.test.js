'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeTempDataDirs } = require('./helpers');

const dirs = makeTempDataDirs();
process.env.DATA_DIR = dirs.dataDir;
process.env.UPLOADS_DIR = dirs.uploadsDir;

const proxyConfig = require('../dist/utils/proxyConfig');
const { inspectProxyRequest } = require('../dist/services/proxyCheckService');
const { BACKEND_THEMES } = require('../dist/services/themeRegistry');

test('validateTrustProxyInput rejects hop counts and wildcards while accepting presets and CIDRs', () => {
  assert.equal(proxyConfig.validateTrustProxyInput('2').ok, false);
  assert.equal(proxyConfig.validateTrustProxyInput('true').ok, false);
  assert.equal(proxyConfig.validateTrustProxyInput('*').ok, false);
  assert.equal(proxyConfig.validateTrustProxyInput('not-an-ip').ok, false);

  const uniq = proxyConfig.validateTrustProxyInput('uniquelocal');
  assert.equal(uniq.ok, true);
  assert.equal(uniq.value, 'uniquelocal');

  const cidr = proxyConfig.validateTrustProxyInput('172.18.0.0/16, 127.0.0.1');
  assert.equal(cidr.ok, true);
  assert.equal(cidr.value, '172.18.0.0/16,127.0.0.1');
});

test('inspectProxyRequest evaluates spoofProbe even when proxy strips X-Forwarded-For, and fails hop counts', () => {
  const prev = process.env.TRUST_PROXY;
  delete process.env.TRUST_PROXY;
  try {
    // Behind trusted Caddy proxy that stripped spoofed XFF before forwarding
    const strippedProxyReq = {
      headers: {
        host: 'nook.example.com',
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'nook.example.com'
      },
      socket: { remoteAddress: '::ffff:172.18.0.2', encrypted: false },
      protocol: 'http',
      app: { get: () => false }
    };

    const passRes = inspectProxyRequest(strippedProxyReq, 'uniquelocal', true);
    assert.equal(passRes.peerTrusted, true);
    assert.equal(passRes.effectiveScheme, 'https');
    assert.equal(passRes.spoofProbePassed, true);
    assert.equal(passRes.verdict, 'pass');

    // Hop-count trust=1 should be rejected as invalid candidate config
    const hopRes = inspectProxyRequest(strippedProxyReq, '1', true);
    assert.equal(hopRes.candidateValid, false);
    assert.equal(hopRes.spoofProbePassed, false);
    assert.equal(hopRes.verdict, 'fail');

    // Spoofed XFF sent directly from untrusted peer under 'false' is ignored
    const directSpoofReq = {
      headers: {
        host: '127.0.0.1:4000',
        'x-forwarded-for': '198.51.100.77',
        'x-forwarded-proto': 'https'
      },
      socket: { remoteAddress: '203.0.113.10', encrypted: false },
      protocol: 'http',
      app: { get: () => false }
    };
    const untrustedRes = inspectProxyRequest(directSpoofReq, 'false', true);
    assert.equal(untrustedRes.peerTrusted, false);
    assert.equal(untrustedRes.resolvedClientIp, '203.0.113.10');
    assert.equal(untrustedRes.spoofProbePassed, true);
    assert.equal(untrustedRes.verdict, 'fail');

    // When TRUST_PROXY env is set, it overrides DB activeSettingStr
    process.env.TRUST_PROXY = 'uniquelocal';
    const envOverrideRes = inspectProxyRequest(strippedProxyReq, undefined, true, 'false');
    assert.equal(envOverrideRes.envLocked, true);
    assert.equal(envOverrideRes.activeTrust, 'uniquelocal');
    assert.equal(envOverrideRes.peerTrusted, true);
    assert.equal(envOverrideRes.verdict, 'pass');
  } finally {
    if (prev !== undefined) process.env.TRUST_PROXY = prev;
    else delete process.env.TRUST_PROXY;
  }
});

test('BACKEND_THEMES contains all 34 themes synchronized with frontend registry', () => {
  assert.equal(BACKEND_THEMES.length, 34);
  const ids = new Set(BACKEND_THEMES.map(t => t.id));
  for (const id of [
    'nordic-paper',
    'obsidian-gold',
    'crt-terminal',
    'vapor-mall',
    'botanical-greenhouse',
    'cottage-bakery',
    'deep-space',
    'bioluminescent-abyss',
    'valentines',
    'lunar-new-year',
    'new-year-fireworks'
  ]) {
    assert.ok(ids.has(id), `Missing theme id: ${id}`);
  }
});
