import { useCallback, useEffect, useRef, useState } from 'react';
import { FormError } from '../../shared/ui/FormError';
import { Spinner } from '../../shared/ui/Spinner';
import { useAuth } from './AuthContext';
import styles from './GoogleSignIn.module.css';
import { loadGoogleIdentity, setGoogleCredentialHandler } from './google/googleIdentity';
import { useAuthProviders } from './useAuthProviders';

type ButtonProps = {
  clientId: string;
  onCredential: (credential: string) => void;
  onLoadError: (error: unknown) => void;
};

// Google's own button, drawn by Google's script into this div.
function GoogleButton({ clientId, onCredential, onLoadError }: ButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    setGoogleCredentialHandler((credential) => onCredentialRef.current(credential));
    loadGoogleIdentity(clientId)
      .then((google) => {
        if (cancelled) return;
        google.renderButton(container, {
          type: 'standard',
          theme: 'outline', // it sits on a white card
          size: 'large',
          text: 'continue_with',
          shape: 'pill', // rounded ends, like the site's other buttons
          width: Math.min(400, Math.max(200, Math.floor(container.clientWidth))),
        });
      })
      .catch((error) => {
        if (!cancelled) onLoadError(error);
      });

    return () => {
      cancelled = true;
      container.replaceChildren();
    };
  }, [clientId, onLoadError]);

  return <div ref={containerRef} className={styles.button} />;
}

// While the sign-in options are still loading: the same space, with the "or" divider, and the button's place
// left empty. So the form below doesn't jump down when the button arrives.
function GoogleSignInPlaceholder() {
  return (
    <div className={styles.wrapper} aria-hidden="true">
      <div className={styles.button} />
      <div className={styles.divider}>or</div>
    </div>
  );
}

// "Continue with Google" plus an "or" divider. Renders nothing while Google sign-in is switched off
// on the backend (no GOOGLE_CLIENT_ID).
export function GoogleSignIn() {
  const providers = useAuthProviders();
  const { loginWithGoogle } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const handleCredential = useCallback(
    async (credential: string) => {
      setSigningIn(true);
      setError(null);
      try {
        // On success the route guard moves the user on to the feed.
        await loginWithGoogle(credential);
      } catch (err) {
        setError(err);
        setSigningIn(false);
      }
    },
    [loginWithGoogle],
  );

  // Until the server says whether Google sign-in is on, keep its space (it's on in production).
  if (providers === null) return <GoogleSignInPlaceholder />;
  const google = providers.google;
  if (!google) return null;

  return (
    <div className={styles.wrapper}>
      <FormError error={error} />
      <GoogleButton clientId={google.clientId} onCredential={handleCredential} onLoadError={setError} />
      {signingIn && (
        <p className={styles.status}>
          <Spinner size={14} /> Signing in with Google…
        </p>
      )}
      <div className={styles.divider}>or</div>
    </div>
  );
}
