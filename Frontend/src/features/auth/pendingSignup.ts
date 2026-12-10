import type { SignupStarted } from './types';

// Remembers the sign-up waiting for its code in this browser tab, so the code step is still there if the page
// reloads, for example when a phone reloads the tab after switching to the email app. sessionStorage is only
// this tab's and is cleared when the tab closes. Storage can be blocked (private windows), so failures are ignored.
const KEY = 'inspyrex.pendingSignup';

export function loadPendingSignup(): SignupStarted | null {
  try {
    const saved = sessionStorage.getItem(KEY);
    return saved ? (JSON.parse(saved) as SignupStarted) : null;
  } catch {
    return null;
  }
}

export function savePendingSignup(signup: SignupStarted) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(signup));
  } catch {
    // Not remembered; the code step still works until the page reloads.
  }
}

export function clearPendingSignup() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
