'use strict';
/**
 * Passkey (WebAuthn) tests for the @simplewebauthn/server v14 migration:
 *   - unit tests for the stored-credential helpers (dist/utils/passkeyCredentials.js)
 *   - an end-to-end register + login flow against the real HTTP routes, driven by a software
 *     authenticator, including a credential row stored in the pre-3.7.3 format.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const path = require('path');
const sqlite3 = require('sqlite3');
const { spawn } = require('child_process');
const { makeTempDataDirs } = require('./helpers');
const { createAuthenticator } = require('./softAuthenticator');
const pk = require('../dist/utils/passkeyCredentials');

const SERVER_JS = path.join(__dirname, '..', 'dist', 'server.js');

test('passkeyCredentials: stored rows map onto v14 credential shapes', () => {
  const pubKey = Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0xff, 0xfe]);
  const row = { id: 'AbC-_9', public_key: pubKey.toString('base64'), counter: 7, transports: '["internal","hybrid"]' };
  const cred = pk.storedRowToCredential(row);
  assert.equal(cred.id, 'AbC-_9');
  assert.ok(cred.publicKey instanceof Uint8Array);
  assert.deepEqual(Buffer.from(cred.publicKey), pubKey);
  assert.equal(cred.counter, 7);
  assert.deepEqual(cred.transports, ['internal', 'hybrid']);

  // Round trip with the storage encoder (same encoding earlier releases wrote)
  assert.equal(pk.encodePublicKeyForStorage(cred.publicKey), row.public_key);

  // Tolerates legacy / malformed values without throwing
  assert.deepEqual(pk.storedRowToDescriptor({ id: 'ab+/cd==', transports: 'not json' }), { id: 'ab-_cd', transports: undefined });
  assert.equal(pk.parseStoredTransports('[]'), undefined);
  assert.equal(pk.parseStoredTransports(null), undefined);
  assert.deepEqual(pk.parseStoredTransports('["usb","bogus",3]'), ['usb']);
  assert.equal(pk.storedRowToCredential({ ...row, counter: null }).counter, 0);
  assert.deepEqual(Buffer.from(pk.decodeStoredPublicKey(pubKey.toString('base64url'))), pubKey);

  // User handle bytes match what SimpleWebAuthn v9 produced for String(user.id)
  assert.deepEqual(Buffer.from(pk.userHandleFor(42)), Buffer.from('42', 'utf8'));
});

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function jsonReq(port, method, p, payload, cookie) {
  const host = `127.0.0.1:${port}`;
  const headers = { Host: host, Origin: `http://${host}`, 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        let json;
        try {
          json = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {}
        resolve({ status: res.statusCode, headers: res.headers, json });
      });
    });
    req.on('error', reject);
    if (payload !== undefined) req.write(JSON.stringify(payload));
    req.end();
  });
}

async function startServer(env) {
  const port = await freePort();
  const child = spawn(process.execPath, [SERVER_JS], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let log = '';
  child.stdout.on('data', d => (log += d));
  child.stderr.on('data', d => (log += d));
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const r = await jsonReq(port, 'GET', '/api/health');
      if (r.status === 200) return { port, child, getLog: () => log };
    } catch {}
    await new Promise(r => setTimeout(r, 150));
  }
  child.kill('SIGKILL');
  throw new Error('server failed to start:\n' + log);
}

async function stopServer(s) {
  if (!s || s.child.exitCode !== null) return;
  await new Promise(resolve => {
    s.child.once('exit', resolve);
    s.child.kill('SIGTERM');
    setTimeout(() => s.child.kill('SIGKILL'), 5000).unref();
  });
}

function dbRun(file, sql, params) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(file);
    db.run(sql, params, err => db.close(() => (err ? reject(err) : resolve())));
  });
}

const ADMIN = { username: 'pkadmin', email: 'pkadmin@test.local', password: 'Sup3r-Secret-Passw0rd!' };

test('passkey register + login over HTTP (SimpleWebAuthn v14)', { timeout: 60000 }, async t => {
  const dirs = makeTempDataDirs('webnook-passkey-');
  const env = { NODE_ENV: 'production', DATA_DIR: dirs.dataDir, UPLOADS_DIR: dirs.uploadsDir, JWT_SECRET: 'p'.repeat(64) };
  const s = await startServer(env);
  const origin = `http://127.0.0.1:${s.port}`;
  let cookie = '';
  let userId = 0;
  const authr = createAuthenticator();
  try {
    await t.test('setup admin', async () => {
      const r = await jsonReq(s.port, 'POST', '/api/setup/initialize', {
        app_name: 'PasskeyNook',
        admin_username: ADMIN.username,
        admin_email: ADMIN.email,
        admin_password: ADMIN.password,
        site_url: origin
      });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      cookie = [].concat(r.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ');
      userId = r.json?.user?.id || 1;
    });

    let regOptions;
    await t.test('registration options require the account password', async () => {
      const bad = await jsonReq(s.port, 'POST', '/api/mfa/passkey/register-options', { password: 'nope' }, cookie);
      assert.equal(bad.status, 401);
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/register-options', { password: ADMIN.password }, cookie);
      assert.equal(r.status, 200, JSON.stringify(r.json));
      regOptions = r.json;
      assert.equal(typeof regOptions.challenge, 'string');
      assert.equal(regOptions.rp.id, '127.0.0.1');
      // Same user handle bytes as earlier releases (UTF-8 of the numeric user id)
      assert.equal(Buffer.from(regOptions.user.id, 'base64url').toString('utf8'), String(userId));
      assert.deepEqual(regOptions.excludeCredentials, []);
    });

    await t.test('register-verify stores the new passkey', async () => {
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/register-verify', authr.register(regOptions, origin), cookie);
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.equal(r.json.verified, true);
      const list = await jsonReq(s.port, 'GET', '/api/mfa/passkeys', undefined, cookie);
      assert.equal(list.json.passkeys.length, 1);
      assert.equal(list.json.passkeys[0].id, authr.credentialId);
    });

    await t.test('registering the same authenticator again lists it in excludeCredentials', async () => {
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/register-options', { password: ADMIN.password }, cookie);
      assert.equal(r.status, 200);
      assert.deepEqual(r.json.excludeCredentials, [{ id: authr.credentialId, type: 'public-key', transports: ['internal'] }]);
    });

    await t.test('a replayed registration challenge is rejected', async () => {
      // A newer options request replaced the stored challenge, so the old response must not verify.
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/register-verify', authr.register(regOptions, origin), cookie);
      assert.ok(r.status >= 400, String(r.status));
      assert.notEqual(r.json?.verified, true);
    });

    const login = async (auth, expectStatus = 200) => {
      const opt = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-options', { username: ADMIN.username });
      assert.equal(opt.status, 200, JSON.stringify(opt.json));
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-verify', {
        session_id: opt.json.session_id,
        response: auth.authenticate(opt.json.options, origin, userId)
      });
      assert.equal(r.status, expectStatus, JSON.stringify(r.json));
      return { opt: opt.json, r };
    };

    await t.test('login-options + login-verify issue a session', async () => {
      const { opt, r } = await login(authr);
      assert.ok(opt.options.allowCredentials.some(c => c.id === authr.credentialId));
      assert.equal(r.json.verified, true);
      assert.equal(r.json.user.username, ADMIN.username);
      assert.match([].concat(r.headers['set-cookie'] || []).join(';'), /token=/);
    });

    await t.test('a second login (counter advances) still works', async () => {
      const { r } = await login(authr);
      assert.equal(r.json.verified, true);
    });

    await t.test('assertion signed by a different key is rejected', async () => {
      const opt = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-options', { username: ADMIN.username });
      const impostor = createAuthenticator();
      const resp = impostor.authenticate(opt.json.options, origin, userId);
      resp.id = resp.rawId = authr.credentialId; // claim the real credential ID
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-verify', { session_id: opt.json.session_id, response: resp });
      assert.notEqual(r.status, 200);
      assert.notEqual(r.json?.verified, true);
    });

    await t.test('malformed login-verify payloads are rejected cleanly', async () => {
      const opt = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-options', {});
      const r = await jsonReq(s.port, 'POST', '/api/mfa/passkey/login-verify', { session_id: opt.json.session_id, response: { id: 42 } });
      assert.equal(r.status, 400);
    });
  } finally {
    await stopServer(s);
  }

  await t.test('a passkey row written in the pre-3.7.3 storage format still logs in', async () => {
    const legacy = createAuthenticator();
    // Register it through the API once to capture the exact stored row shape, then rewrite the row
    // exactly as SimpleWebAuthn v9-era code persisted it (base64url id, standard-base64 COSE key,
    // JSON transports) to prove no data migration is needed.
    const s2 = await startServer(env);
    try {
      const o2 = `http://127.0.0.1:${s2.port}`;
      await jsonReq(s2.port, 'POST', '/api/admin/settings', { settings: { site_url: o2 } }, cookie);
      const opts = await jsonReq(s2.port, 'POST', '/api/mfa/passkey/register-options', { password: ADMIN.password }, cookie);
      assert.equal(opts.status, 200, JSON.stringify(opts.json));
      const reg = legacy.register(opts.json, o2);
      const v = await jsonReq(s2.port, 'POST', '/api/mfa/passkey/register-verify', reg, cookie);
      assert.equal(v.status, 200, JSON.stringify(v.json));
    } finally {
      await stopServer(s2);
    }
    const dbFile = path.join(dirs.dataDir, 'webnook.db');
    await dbRun(dbFile, 'UPDATE passkey_credentials SET transports = ? WHERE id = ?', ['["internal"]', legacy.credentialId]);

    const s3 = await startServer(env);
    try {
      const o3 = `http://127.0.0.1:${s3.port}`;
      await jsonReq(s3.port, 'POST', '/api/admin/settings', { settings: { site_url: o3 } }, cookie);
      const opt = await jsonReq(s3.port, 'POST', '/api/mfa/passkey/login-options', { username: ADMIN.username });
      const r = await jsonReq(s3.port, 'POST', '/api/mfa/passkey/login-verify', {
        session_id: opt.json.session_id,
        response: legacy.authenticate(opt.json.options, o3, userId)
      });
      assert.equal(r.status, 200, JSON.stringify(r.json) + s3.getLog());
      assert.equal(r.json.verified, true);
    } finally {
      await stopServer(s3);
    }
  });
});
