import bcrypt from "bcryptjs";

const ROUNDS = 12;

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** A hash of a random string, compared against when a user does not exist, so timing doesn't reveal it. */
export const DUMMY_HASH = "$2b$12$pGnG/OZIgCfSK3JOuSBTSeJaTj2wYXiAOgg1CM7XEl0sF7uTSrDPK";

/** Readable temporary password, e.g. "reef-7342-coral". */
export function temporaryPassword(): string {
  const words = ["reef", "coral", "fin", "gill", "tide", "wave", "kelp", "pearl", "shoal", "brook", "delta", "lagoon"];
  const pick = () => words[crypto.getRandomValues(new Uint32Array(1))[0] % words.length];
  const num = 1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
  return `${pick()}-${num}-${pick()}`;
}
