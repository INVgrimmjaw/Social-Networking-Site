import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { authApi } from './api';
import { useAuth } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import styles from './AuthLayout.module.css';
import { SIGNUP_CODE_DIGITS } from './options';
import { clearPendingSignup } from './pendingSignup';
import type { SignupStarted } from './types';

// Everything this step says, in one place.
const TEXT = {
  title: 'Check your email',
  sentTo: (email: string) => `We sent a ${SIGNUP_CODE_DIGITS}-digit code to ${email}. Enter it to create your account.`,
  codeLabel: 'Code',
  codeHint: "Can't find it? Check your spam folder.",
  submit: 'Create account',
  resend: 'Send a new code',
  resendIn: (seconds: number) => `Send a new code in ${seconds}s`,
  resent: 'We sent you a new code.',
  back: 'Back to sign-up',
};

type Props = { signup: SignupStarted; onBack: () => void };

// The second step of signing up: the code emailed to the address. When it's right, the account is created and
// the user is logged in, and the route guard moves them on to the feed. The server checks the code and its limits.
export function SignupCodeStep({ signup, onBack }: Props) {
  const { verifySignup } = useAuth();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [waitSeconds, setWaitSeconds] = useState(signup.resendAfterSeconds);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);

  // Counts down to when another code can be sent.
  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setResent(false);
    try {
      await verifySignup(signup.signupId, code);
      clearPendingSignup();
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  async function resend() {
    setResending(true);
    setError(null);
    setResent(false);
    try {
      const { resendAfterSeconds } = await authApi.resendSignupCode(signup.signupId);
      setWaitSeconds(resendAfterSeconds);
      setCode('');
      setResent(true);
    } catch (err) {
      setError(err);
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout
      title={TEXT.title}
      subtitle={TEXT.sentTo(signup.email)}
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <FormError error={error} />
        {resent && (
          <p className={styles.notice} role="status">
            {TEXT.resent}
          </p>
        )}
        {/* Digits only, so a pasted "123 456" still fits; one-time-code lets phones offer the code from the email. */}
        <TextField
          label={TEXT.codeLabel}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          autoFocus
          pattern={`\\d{${SIGNUP_CODE_DIGITS}}`}
          hint={TEXT.codeHint}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, SIGNUP_CODE_DIGITS))}
        />
        <Button type="submit" fullWidth loading={submitting}>
          {TEXT.submit}
        </Button>
        <Button variant="secondary" fullWidth loading={resending} disabled={waitSeconds > 0} onClick={resend}>
          {waitSeconds > 0 ? TEXT.resendIn(waitSeconds) : TEXT.resend}
        </Button>
        <Button variant="ghost" fullWidth onClick={onBack}>
          {TEXT.back}
        </Button>
      </form>
    </AuthLayout>
  );
}
