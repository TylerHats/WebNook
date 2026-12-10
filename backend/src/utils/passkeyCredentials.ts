/**
 * Helpers that translate between the `passkey_credentials` table and the
 * @simplewebauthn/server (v13+) credential shapes.
 *
 * Storage format (unchanged since passkeys were introduced, so existing passkeys keep working):
 *   - id          base64url credential ID (exactly as sent by the browser as `credential.id`)
 *   - public_key  standard base64 encoding of the COSE public key bytes
 *   - counter     signature counter
 *   - transports  JSON array of transport hints (may be NULL / empty)
 */

export interface StoredPasskeyRow {
  id: string;
  public_key: string;
  counter?: number | null;
  transports?: string | null;
}

export interface WebAuthnCredentialShape {
  id: string;
  publicKey: Uint8Array<ArrayBuffer>;
  counter: number;
  transports?: string[];
}

const KNOWN_TRANSPORTS = new Set(['ble', 'cable', 'hybrid', 'internal', 'nfc', 'smart-card', 'usb']);

/** Safely parse the stored JSON transports column; never throws. */
export function parseStoredTransports(raw: unknown): string[] | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  if (!Array.isArray(value)) return undefined;
  const transports = value.filter((t): t is string => typeof t === 'string' && KNOWN_TRANSPORTS.has(t));
  return transports.length > 0 ? transports : undefined;
}

/**
 * Normalize a credential ID to unpadded base64url. IDs written by every WebNook release are
 * already base64url; this only guards against hand-edited or legacy rows using standard base64.
 */
export function toBase64Url(id: string): string {
  return String(id || '').trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decode the stored public key (standard base64, tolerating base64url) into raw bytes. */
export function decodeStoredPublicKey(stored: string): Uint8Array<ArrayBuffer> {
  const normalized = String(stored || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(Buffer.from(normalized, 'base64'));
}

/** Encode public key bytes for storage (standard base64, same as previous releases). */
export function encodePublicKeyForStorage(publicKey: Uint8Array): string {
  return Buffer.from(publicKey).toString('base64');
}

/** Convert a stored row into the credential object expected by verifyAuthenticationResponse(). */
export function storedRowToCredential(row: StoredPasskeyRow): WebAuthnCredentialShape {
  return {
    id: toBase64Url(row.id),
    publicKey: decodeStoredPublicKey(row.public_key),
    counter: Number.isFinite(Number(row.counter)) ? Number(row.counter) : 0,
    transports: parseStoredTransports(row.transports)
  };
}

/** Descriptor used for excludeCredentials / allowCredentials. */
export function storedRowToDescriptor(row: Pick<StoredPasskeyRow, 'id' | 'transports'>): {
  id: string;
  transports?: string[];
} {
  return { id: toBase64Url(row.id), transports: parseStoredTransports(row.transports) };
}

/**
 * WebAuthn user handle. Earlier releases passed `String(user.id)` to SimpleWebAuthn, which
 * encoded it as the UTF-8 bytes of the decimal user ID; keep producing identical bytes so
 * authenticators that already hold a discoverable credential see the same user handle.
 */
export function userHandleFor(userId: number | string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(Buffer.from(String(userId), 'utf8'));
}
