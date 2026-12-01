// The only file that talks to Google's sign-in script (Google Identity Services).
// Docs: https://developers.google.com/identity/gsi/web/reference/js-reference

type CredentialResponse = { credential: string };

export type GoogleButtonOptions = {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  width?: number; // pixels, 200-400
};

type GoogleIdentity = {
  initialize(options: { client_id: string; callback: (response: CredentialResponse) => void }): void;
  renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

let scriptLoading: Promise<GoogleIdentity> | null = null;
let initializedFor: string | null = null;
let credentialHandler: (credential: string) => void = () => {};

// Loads Google's sign-in script once, the first time a page needs it; later calls get the same promise.
function loadScript(): Promise<GoogleIdentity> {
  scriptLoading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () =>
      window.google ? resolve(window.google.accounts.id) : reject(new Error("Couldn't load Google sign-in"));
    script.onerror = () => {
      // Allow a retry the next time a Google button is shown.
      scriptLoading = null;
      script.remove();
      reject(new Error("Couldn't load Google sign-in. Check your internet connection."));
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

// Where a successful Google sign-in is delivered. The button currently on screen sets it.
export const setGoogleCredentialHandler = (handler: (credential: string) => void) => {
  credentialHandler = handler;
};

// Loads Google's script once and sets it up for this client ID (Google asks for a single setup per page).
export async function loadGoogleIdentity(clientId: string): Promise<GoogleIdentity> {
  const google = await loadScript();
  if (initializedFor !== clientId) {
    google.initialize({ client_id: clientId, callback: (response) => credentialHandler(response.credential) });
    initializedFor = clientId;
  }
  return google;
}
