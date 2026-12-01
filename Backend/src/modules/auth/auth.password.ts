import bcrypt from 'bcrypt';

// How much work bcrypt does per hash: each +1 doubles it. 10 takes tens of milliseconds, which is quick
// for one login but makes guessing millions of passwords from a stolen database very slow.
const BCRYPT_COST = 10;

// Turns a password into the hash stored in User.password. The plain password is never stored.
export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, BCRYPT_COST);

// True if `password` is the one that produced `hash`.
export const checkPassword = (password: string, hash: string): Promise<boolean> => bcrypt.compare(password, hash);
