import { randomInt } from 'node:crypto';

/** No 0/O, 1/I/L: a code read on a phone and typed by hand must not be ambiguous. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PICKUP_CODE_LENGTH = 6;

/** #119: random code given to an order when it is READY (31^6, about 887 million codes). */
export function newPickupCode(): string {
  let code = '';
  for (let i = 0; i < PICKUP_CODE_LENGTH; i++) {
    code += ALPHABET[randomInt(ALPHABET.length)];
  }
  return code;
}

/** What the staff typed or scanned: spaces and case do not matter ("k7m 2qx"). */
export function normalizePickupCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}
