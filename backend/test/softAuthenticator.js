'use strict';
/**
 * Minimal software WebAuthn authenticator (ES256 / P-256, "none" attestation) used to drive the
 * real passkey registration and login endpoints headlessly in tests.
 */
const crypto = require('crypto');

const b64url = buf => Buffer.from(buf).toString('base64url');

// --- tiny CBOR encoder (just what WebAuthn attestation objects / COSE keys need) ---
function cborHead(major, len) {
  if (len < 24) return Buffer.from([(major << 5) | len]);
  if (len < 256) return Buffer.from([(major << 5) | 24, len]);
  if (len < 65536) {
    const b = Buffer.alloc(3);
    b[0] = (major << 5) | 25;
    b.writeUInt16BE(len, 1);
    return b;
  }
  const b = Buffer.alloc(5);
  b[0] = (major << 5) | 26;
  b.writeUInt32BE(len, 1);
  return b;
}
function cbor(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return Buffer.concat([cborHead(2, value.length), Buffer.from(value)]);
  }
  if (typeof value === 'number') {
    return value >= 0 ? cborHead(0, value) : cborHead(1, -1 - value);
  }
  if (typeof value === 'string') {
    const s = Buffer.from(value, 'utf8');
    return Buffer.concat([cborHead(3, s.length), s]);
  }
  if (value instanceof Map) {
    const parts = [cborHead(5, value.size)];
    for (const [k, v] of value) parts.push(cbor(k), cbor(v));
    return Buffer.concat(parts);
  }
  throw new Error('unsupported CBOR value');
}

function createAuthenticator() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = publicKey.export({ format: 'jwk' });
  const credentialId = crypto.randomBytes(32);
  const cosePublicKey = cbor(
    new Map([
      [1, 2], // kty: EC2
      [3, -7], // alg: ES256
      [-1, 1], // crv: P-256
      [-2, Buffer.from(jwk.x, 'base64url')],
      [-3, Buffer.from(jwk.y, 'base64url')]
    ])
  );
  let signCount = 0;

  function authData(rpId, flags, attested) {
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(signCount, 0);
    const parts = [crypto.createHash('sha256').update(rpId).digest(), Buffer.from([flags]), counter];
    if (attested) {
      const len = Buffer.alloc(2);
      len.writeUInt16BE(credentialId.length, 0);
      parts.push(Buffer.alloc(16), len, credentialId, cosePublicKey);
    }
    return Buffer.concat(parts);
  }

  return {
    credentialId: b64url(credentialId),
    /** Build a RegistrationResponseJSON for PublicKeyCredentialCreationOptionsJSON `options`. */
    register(options, origin) {
      const clientDataJSON = Buffer.from(
        JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin, crossOrigin: false })
      );
      const attestationObject = cbor(
        new Map([
          ['fmt', 'none'],
          ['attStmt', new Map()],
          ['authData', authData(options.rp.id, 0x01 | 0x04 | 0x40, true)] // UP | UV | AT
        ])
      );
      return {
        id: b64url(credentialId),
        rawId: b64url(credentialId),
        type: 'public-key',
        response: {
          clientDataJSON: b64url(clientDataJSON),
          attestationObject: b64url(attestationObject),
          transports: ['internal']
        },
        clientExtensionResults: {},
        authenticatorAttachment: 'platform'
      };
    },
    /** Build an AuthenticationResponseJSON for PublicKeyCredentialRequestOptionsJSON `options`. */
    authenticate(options, origin, userHandle) {
      signCount += 1;
      const clientDataJSON = Buffer.from(
        JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin, crossOrigin: false })
      );
      const ad = authData(options.rpId, 0x01 | 0x04, false);
      const signature = crypto.sign(
        'sha256',
        Buffer.concat([ad, crypto.createHash('sha256').update(clientDataJSON).digest()]),
        privateKey
      );
      return {
        id: b64url(credentialId),
        rawId: b64url(credentialId),
        type: 'public-key',
        response: {
          clientDataJSON: b64url(clientDataJSON),
          authenticatorData: b64url(ad),
          signature: b64url(signature),
          userHandle: userHandle ? b64url(Buffer.from(String(userHandle), 'utf8')) : undefined
        },
        clientExtensionResults: {},
        authenticatorAttachment: 'platform'
      };
    }
  };
}

module.exports = { createAuthenticator };
