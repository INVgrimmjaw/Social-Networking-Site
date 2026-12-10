import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { EmailSender } from './email.types';

// Saves emails as files instead of sending them, for automated tests (EMAIL_OUTBOX_DIR): the newest email
// to an address is <folder>/<address>.json, so a test can read the sign-up code it was sent.
export const createOutboxSender = (dir: string): EmailSender => ({
  async send(email) {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${email.to.toLowerCase()}.json`), JSON.stringify(email, null, 2));
  },
});
