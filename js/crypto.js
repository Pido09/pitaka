// Phase 4: Optional opt-in E2E Sheet encryption (WebCrypto AES-GCM-256 + PBKDF2-SHA256)
// Works identically in browsers and Node 22+. Never stores passphrase persistently.

const KDF_ITERATIONS = 210000;
const SALT_BYTES = 16;
const IV_BYTES = 12;

function toBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < arr.length; i += chunk) {
    bin += String.fromCharCode.apply(null, arr.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function fromBase64(b64) {
  const bin = atob(String(b64 || ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(passphrase, salt, iterations) {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    "raw",
    enc.encode(String(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function isEncryptedEnvelope(obj) {
  return !!(
    obj &&
    typeof obj === "object" &&
    obj.__pitakaEnc === 1 &&
    typeof obj.salt === "string" &&
    typeof obj.iv === "string" &&
    typeof obj.ct === "string"
  );
}

export async function encryptState(stateObj, passphrase) {
  const pw = String(passphrase || "");
  if (pw.length < 8) throw new Error("passphrase_too_short");
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(pw, salt, KDF_ITERATIONS);
  const plain = new TextEncoder().encode(JSON.stringify(stateObj));
  const ctBuf = await globalThis.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return {
    __pitakaEnc: 1,
    v: 1,
    kdf: "PBKDF2-SHA256",
    iter: KDF_ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(ctBuf))
  };
}

export async function decryptState(envelope, passphrase) {
  if (!isEncryptedEnvelope(envelope)) throw new Error("not_encrypted");
  const iter = Number(envelope.iter) > 0 ? Number(envelope.iter) : KDF_ITERATIONS;
  try {
    const salt = fromBase64(envelope.salt);
    const iv = fromBase64(envelope.iv);
    const ct = fromBase64(envelope.ct);
    const key = await deriveKey(String(passphrase || ""), salt, iter);
    const plainBuf = await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  } catch {
    throw new Error("wrong_passphrase");
  }
}
