// Password hashing with scrypt (built into Node, no library needed).
// A stored hash looks like "salt:hash", both in hex (see docs/data-model.md → User).
// Never log a password or a hash.

import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

function derive(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

// True when the password matches the stored hash. A missing or damaged hash is simply false.
export async function verifyPassword(password, stored) {
  const [saltHex, keyHex] = String(stored ?? "").split(":");
  if (!saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, "hex");
  if (expected.length !== KEY_LENGTH) return false;
  const actual = await derive(password, Buffer.from(saltHex, "hex"));
  return timingSafeEqual(actual, expected);
}

// A real hash of a throwaway password. Login checks against it when the email is unknown,
// so "no such email" takes as long as "wrong password" and the timing gives nothing away.
export const DUMMY_HASH = await hashPassword(randomBytes(16).toString("hex"));
