'use strict';
/**
 * End-to-end tests: boots the compiled server (dist/server.js) against a throwaway data
 * directory and a fake in-process SMTP server, then exercises the security fixes and the
 * upgraded dependencies (express, multer 2, nodemailer 10, tar 8, sqlite3 6) over HTTP.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const { makeTempDataDirs } = require('./helpers');

const SERVER_JS = path.join(__dirname, '..', 'dist', 'server.js');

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

function startFakeSmtp() {
  const messages = [];
  const server = net.createServer(sock => {
    let buf = '';
    let inData = false;
    let data = '';
    sock.write('220 fake-smtp ready\r\n');
    sock.on('data', chunk => {
      buf += chunk.toString('utf8');
      let idx;
      while ((idx = buf.indexOf('\r\n')) !== -1) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        if (inData) {
          if (line === '.') {
            inData = false;
            messages.push(data);
            data = '';
            sock.write('250 OK queued\r\n');
          } else {
            data += line + '\r\n';
          }
          continue;
        }
        const cmd = line.slice(0, 4).toUpperCase();
        if (cmd === 'EHLO') sock.write('250-fake-smtp\r\n250 8BITMIME\r\n');
        else if (cmd === 'HELO') sock.write('250 fake-smtp\r\n');
        else if (cmd === 'DATA') {
          inData = true;
          sock.write('354 go ahead\r\n');
        } else if (cmd === 'QUIT') {
          sock.write('221 bye\r\n');
          sock.end();
        } else sock.write('250 OK\r\n');
      }
    });
    sock.on('error', () => {});
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, messages }));
  });
}

function decodeMail(raw) {
  // Undo quoted-printable soft breaks/escapes and any base64 bodies so URLs can be matched.
  let text = raw.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  const b64 = raw.match(/\r\n\r\n([A-Za-z0-9+/=\r\n]{200,})/g) || [];
  for (const block of b64) {
    try {
      text += Buffer.from(block.replace(/\s+/g, ''), 'base64').toString('utf8');
    } catch {}
  }
  return text;
}

function request(port, { method = 'GET', path: p, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: p, headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        let json;
        try {
          json = JSON.parse(buf.toString('utf8'));
        } catch {}
        resolve({ status: res.statusCode, headers: res.headers, body: buf, json });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function jsonReq(port, method, p, payload, { host, cookie, extraHeaders = {} } = {}) {
  const h = host || `127.0.0.1:${port}`;
  const headers = {
    Host: h,
    Origin: `http://${h}`,
    'Content-Type': 'application/json',
    ...extraHeaders
  };
  if (cookie) headers.Cookie = cookie;
  return request(port, { method, path: p, headers, body: payload === undefined ? undefined : JSON.stringify(payload) });
}

function multipart(fields) {
  const boundary = '----webnooktest' + Math.random().toString(16).slice(2);
  const parts = [];
  for (const f of fields) {
    let head = `--${boundary}\r\nContent-Disposition: form-data; name="${f.name}"`;
    if (f.filename) head += `; filename="${f.filename}"\r\nContent-Type: ${f.type || 'application/octet-stream'}`;
    parts.push(Buffer.from(head + '\r\n\r\n'), Buffer.isBuffer(f.value) ? f.value : Buffer.from(String(f.value)), Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` };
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
      const r = await request(port, { path: '/api/health' });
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

const ADMIN = { username: 'admin', email: 'admin@test.local', password: 'Sup3r-Secret-Passw0rd!' };
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

async function waitFor(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fn()) return true;
    await new Promise(r => setTimeout(r, 100));
  }
  return fn();
}

test('WebNook end-to-end security regression suite', { timeout: 120000 }, async t => {
  const smtp = await startFakeSmtp();
  const dirs = makeTempDataDirs('webnook-e2e-');
  const baseEnv = { NODE_ENV: 'production', DATA_DIR: dirs.dataDir, UPLOADS_DIR: dirs.uploadsDir, JWT_SECRET: 'x'.repeat(64) };
  let cookie = '';

  // ---------- Server A: production, no site URL / ORIGIN, TRUST_PROXY unset ----------
  let a = await startServer(baseEnv);
  try {
    await t.test('setup wizard (API client that sends no site_url)', async () => {
      const r = await jsonReq(a.port, 'POST', '/api/setup/initialize', {
        app_name: 'TestNook',
        admin_username: ADMIN.username,
        admin_email: ADMIN.email,
        admin_password: ADMIN.password
      });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      const setCookie = [].concat(r.headers['set-cookie'] || []);
      cookie = setCookie.map(c => c.split(';')[0]).join('; ');
      assert.match(cookie, /token=/);
    });

    await t.test('configure SMTP via admin settings', async () => {
      const r = await jsonReq(
        a.port,
        'POST',
        '/api/admin/settings',
        { settings: { smtp_host: '127.0.0.1', smtp_port: String(smtp.port), smtp_from: 'nook@test.local', smtp_secure: 'false' } },
        { cookie }
      );
      assert.equal(r.status, 200, JSON.stringify(r.json));
    });

    await t.test('forgot-password with spoofed Host is refused when no site URL is configured', async () => {
      const r = await jsonReq(a.port, 'POST', '/api/auth/forgot-password', { email: ADMIN.email }, { host: 'evil.example' });
      assert.equal(r.status, 503, JSON.stringify(r.json));
      assert.match(r.json.error, /Public Site URL/);
      await new Promise(res => setTimeout(res, 500));
      assert.equal(smtp.messages.length, 0, 'no email may be sent');
      assert.match(a.getLog(), /No Public Site URL or ORIGIN configured/);
    });

    await t.test('admin manual reset still works and returns a link, without emailing a Host-derived URL', async () => {
      const users = await jsonReq(a.port, 'GET', '/api/admin/users', undefined, { cookie });
      assert.equal(users.status, 200);
      const list = Array.isArray(users.json) ? users.json : users.json.users;
      const admin = list.find(u => u.username === ADMIN.username);
      assert.ok(admin);
      const r = await jsonReq(a.port, 'PUT', `/api/admin/users/${admin.id}/password`, { send_reset_email: true }, { cookie });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.match(r.json.message, /Public Site URL is not configured/);
      assert.match(r.json.reset_url, /^http:\/\/127\.0\.0\.1:\d+\/reset-password\?token=/);
      assert.equal(smtp.messages.length, 0);
    });

    await t.test('TRUST_PROXY unset: rotating X-Forwarded-For cannot bypass the login rate limit', async () => {
      const statuses = [];
      for (let i = 0; i < 31; i++) {
        const r = await jsonReq(
          a.port,
          'POST',
          '/api/auth/login',
          { usernameOrEmail: 'nobody', password: 'wrong' },
          { extraHeaders: { 'X-Forwarded-For': `203.0.113.${i + 1}` } }
        );
        statuses.push(r.status);
      }
      assert.equal(statuses.filter(s => s === 401).length, 30);
      assert.equal(statuses[30], 429);
      assert.match(a.getLog(), /X-Forwarded-For header but TRUST_PROXY is not set/);
    });

    await t.test('multer 2: image upload (sticker) still works', async () => {
      const mp = multipart([{ name: 'sticker', filename: 'dot.png', type: 'image/png', value: TINY_PNG }]);
      const h = `127.0.0.1:${a.port}`;
      const r = await request(a.port, {
        method: 'POST',
        path: '/api/nook/upload/sticker',
        headers: { Host: h, Origin: `http://${h}`, Cookie: cookie, 'Content-Type': mp.contentType },
        body: mp.body
      });
      assert.equal(r.status, 200, r.body.toString());
      assert.match(r.json.sticker_url, /^\/uploads\//);
    });

    await t.test('multer 2: disallowed MIME type is rejected', async () => {
      const mp = multipart([{ name: 'sticker', filename: 'x.html', type: 'text/html', value: '<script>1</script>' }]);
      const h = `127.0.0.1:${a.port}`;
      const r = await request(a.port, {
        method: 'POST',
        path: '/api/nook/upload/sticker',
        headers: { Host: h, Origin: `http://${h}`, Cookie: cookie, 'Content-Type': mp.contentType },
        body: mp.body
      });
      // Pre-existing behaviour (unchanged by this PR): fileFilter errors surface as a generic 500.
      assert.notEqual(r.status, 200, `status ${r.status}`);
      assert.doesNotMatch(r.body.toString(), /sticker_url/);
    });

    await t.test('admin branding logo: valid PNG is validated/transcoded and disguised bytes are rejected', async () => {
      const h = `127.0.0.1:${a.port}`;
      const validMp = multipart([{ name: 'logo', filename: 'brand.png', type: 'image/png', value: TINY_PNG }]);
      const okRes = await request(a.port, {
        method: 'POST',
        path: '/api/admin/branding/logo',
        headers: { Host: h, Origin: `http://${h}`, Cookie: cookie, 'Content-Type': validMp.contentType },
        body: validMp.body
      });
      assert.equal(okRes.status, 200, okRes.body.toString());
      assert.match(okRes.json.logo_url, /^\/branding\/logo_.*\.(webp|png)\?v=\d+$/);

      const servedLogo = await request(a.port, {
        path: okRes.json.logo_url.split('?')[0],
        headers: { Host: h }
      });
      assert.equal(servedLogo.status, 200);
      assert.ok(servedLogo.body.length > 0);

      const spoofMp = multipart([
        { name: 'logo', filename: 'evil.png', type: 'image/png', value: '<script>alert(1)</script>' }
      ]);
      const badRes = await request(a.port, {
        method: 'POST',
        path: '/api/admin/branding/logo',
        headers: { Host: h, Origin: `http://${h}`, Cookie: cookie, 'Content-Type': spoofMp.contentType },
        body: spoofMp.body
      });
      assert.equal(badRes.status, 400, badRes.body.toString());
      assert.match(badRes.json.error, /Invalid|unsupported/i);

      const pubBranding = await request(a.port, {
        path: '/api/branding/public',
        headers: { Host: h }
      });
      assert.equal(pubBranding.status, 200);
      assert.equal(pubBranding.json.logo_url, okRes.json.logo_url);
    });

    await t.test('tar 8 + multer 2: create a backup, download it, and restore it via upload', async () => {
      const created = await jsonReq(a.port, 'POST', '/api/admin/backups/create', {}, { cookie });
      assert.equal(created.status, 200, JSON.stringify(created.json));
      const filename = created.json.backup.filename;
      const dl = await request(a.port, {
        path: `/api/admin/backups/download/${encodeURIComponent(filename)}`,
        headers: { Host: `127.0.0.1:${a.port}`, Cookie: cookie }
      });
      assert.equal(dl.status, 200);
      assert.ok(dl.body.length > 100);
      const mp = multipart([{ name: 'backup_file', filename, type: 'application/gzip', value: dl.body }]);
      const h = `127.0.0.1:${a.port}`;
      const r = await request(a.port, {
        method: 'POST',
        path: '/api/admin/backups/restore',
        headers: { Host: h, Origin: `http://${h}`, Cookie: cookie, 'Content-Type': mp.contentType },
        body: mp.body
      });
      assert.equal(r.status, 200, r.body.toString());
    });
  } finally {
    await stopServer(a);
  }

  // ---------- Server B: same data, ORIGIN set, TRUST_PROXY=1 ----------
  const b = await startServer({ ...baseEnv, ORIGIN: 'https://nook.example.com', TRUST_PROXY: '1' });
  try {
    await t.test('forgot-password with spoofed Host emails a link built from ORIGIN only (nodemailer 10)', async () => {
      const r = await jsonReq(b.port, 'POST', '/api/auth/forgot-password', { email: ADMIN.email }, { host: 'evil.example' });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      assert.ok(await waitFor(() => smtp.messages.length >= 1), 'email delivered to fake SMTP');
      const mail = decodeMail(smtp.messages[smtp.messages.length - 1]);
      assert.match(mail, /https:\/\/nook\.example\.com\/reset-password\?token=[0-9a-f]{64}/);
      assert.doesNotMatch(mail, /evil\.example/);
    });

    await t.test('TRUST_PROXY=1 honours X-Forwarded-For (per-client limits behind a proxy)', async () => {
      for (let i = 0; i < 31; i++) {
        const r = await jsonReq(
          b.port,
          'POST',
          '/api/auth/login',
          { usernameOrEmail: 'nobody', password: 'wrong' },
          { extraHeaders: { 'X-Forwarded-For': `198.51.100.${i + 1}` } }
        );
        assert.equal(r.status, 401, `request ${i}`);
      }
      const statuses = [];
      for (let i = 0; i < 31; i++) {
        const r = await jsonReq(
          b.port,
          'POST',
          '/api/auth/login',
          { usernameOrEmail: 'nobody', password: 'wrong' },
          { extraHeaders: { 'X-Forwarded-For': '192.0.2.77' } }
        );
        statuses.push(r.status);
      }
      assert.equal(statuses[30], 429);
      assert.match(b.getLog(), /TRUST_PROXY\): trust 1 proxy hop/);
    });
  } finally {
    await stopServer(b);
  }

  // ---------- Server C: fresh install, wizard seeds site_url from the browser origin ----------
  const dirsC = makeTempDataDirs('webnook-e2e-c-');
  const c = await startServer({ ...baseEnv, DATA_DIR: dirsC.dataDir, UPLOADS_DIR: dirsC.uploadsDir });
  try {
    await t.test('setup wizard site_url seeds trusted email links on new installs', async () => {
      const r = await jsonReq(c.port, 'POST', '/api/setup/initialize', {
        app_name: 'TestNook',
        admin_username: ADMIN.username,
        admin_email: ADMIN.email,
        admin_password: ADMIN.password,
        site_url: 'https://from-wizard.example.com/'
      });
      assert.equal(r.status, 200, JSON.stringify(r.json));
      const ck = [].concat(r.headers['set-cookie'] || []).map(x => x.split(';')[0]).join('; ');
      const s = await jsonReq(
        c.port,
        'POST',
        '/api/admin/settings',
        { settings: { smtp_host: '127.0.0.1', smtp_port: String(smtp.port), smtp_from: 'nook@test.local' } },
        { cookie: ck }
      );
      assert.equal(s.status, 200);
      const before = smtp.messages.length;
      const fp = await jsonReq(c.port, 'POST', '/api/auth/forgot-password', { email: ADMIN.email }, { host: 'evil.example' });
      assert.equal(fp.status, 200, JSON.stringify(fp.json));
      assert.ok(await waitFor(() => smtp.messages.length > before));
      const mail = decodeMail(smtp.messages[smtp.messages.length - 1]);
      assert.match(mail, /https:\/\/from-wizard\.example\.com\/reset-password\?token=/);
      assert.doesNotMatch(mail, /evil\.example/);
    });
  } finally {
    await stopServer(c);
    smtp.server.close();
  }
});
