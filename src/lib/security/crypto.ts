import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_VERSION = "v1";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

let inMemoryEphemeralKey: Buffer | null = null;

function resolveMasterKey(): { key: Buffer; usingEphemeralDevKey: boolean } {
  const raw = process.env.ENCRYPTION_MASTER_KEY?.trim();

  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return { key: Buffer.from(raw, "hex"), usingEphemeralDevKey: false };
    }
    const b64 = Buffer.from(raw, "base64");
    if (b64.length === 32) {
      return { key: b64, usingEphemeralDevKey: false };
    }
    throw new Error(
      "Invalid ENCRYPTION_MASTER_KEY: must be 64 hex characters or 32-byte base64."
    );
  }

  if (!inMemoryEphemeralKey) {
    inMemoryEphemeralKey = crypto.randomBytes(32);
  }

  return { key: inMemoryEphemeralKey, usingEphemeralDevKey: true };
}

export interface EncryptedEnvelope {
  ciphertext: string;
  fingerprint: string;
  algorithm: "aes-256-gcm";
  keyVersion: string;
  usingEphemeralDevKey: boolean;
}

export function encryptSecret(plaintext: string): EncryptedEnvelope {
  if (!plaintext || plaintext.trim().length < 4) {
    throw new Error("Cannot encrypt empty or invalid secret.");
  }

  const { key, usingEphemeralDevKey } = resolveMasterKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  const envelope = [
    KEY_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");

  return {
    ciphertext: envelope,
    fingerprint: maskSecret(plaintext),
    algorithm: ALGORITHM,
    keyVersion: KEY_VERSION,
    usingEphemeralDevKey,
  };
}

export function decryptSecret(envelope: string): string {
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== KEY_VERSION) {
    throw new Error("Malformed or unsupported encrypted token envelope.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const ciphertext = Buffer.from(dataB64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Corrupted cryptographic envelope parameters.");
  }

  const { key } = resolveMasterKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (trimmed.length <= 8) {
    return `****${trimmed.slice(-2)}`;
  }
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

export function isMasterKeyConfigured(): boolean {
  return Boolean(process.env.ENCRYPTION_MASTER_KEY?.trim());
}
