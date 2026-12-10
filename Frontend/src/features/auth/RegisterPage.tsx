import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useAuth } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import styles from './AuthLayout.module.css';
import { GoogleSignIn } from './GoogleSignIn';
import { GoogleUsernameStep } from './GoogleUsernameStep';
import { clearPendingSignup, loadPendingSignup, savePendingSignup } from './pendingSignup';
import { SignupCodeStep } from './SignupCodeStep';
import type { RegisterInput, SignupStarted } from './types';

const emptyForm: RegisterInput = { realName: '', username: '', email: '', password: '' };

// /register: name, username, email and password, or Google. The backend checks each field; its messages show above
// the form. Then a code is emailed and SignupCodeStep asks for it; the account only exists once the code is entered.
// A first-time Google user picks a username instead (GoogleUsernameStep).
export function RegisterPage() {
  const { register, googleSignup } = useAuth();
  const [form, setForm] = useState<RegisterInput>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // The sign-up waiting for its code, also after a reload of this tab.
  const [signup, setSignup] = useState<SignupStarted | null>(loadPendingSignup);

  const update = (field: keyof RegisterInput) => (event: { target: { value: string } }) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const started = await register(form);
      savePendingSignup(started);
      setSignup(started);
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  // Back to the form, with what was typed still there, to fix a detail or use another email.
  function backToForm() {
    clearPendingSignup();
    setSignup(null);
  }

  if (googleSignup) return <GoogleUsernameStep signup={googleSignup} />;
  if (signup) return <SignupCodeStep signup={signup} onBack={backToForm} />;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Share how you got hired and see what it took for others."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <GoogleSignIn />
      <form className={styles.form} onSubmit={handleSubmit}>
        <FormError error={error} />
        <TextField
          label="Real name"
          name="realName"
          autoComplete="name"
          required
          autoFocus
          maxLength={50}
          value={form.realName}
          onChange={update('realName')}
        />
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          required
          minLength={3}
          maxLength={30}
          hint="3–30 characters: letters, numbers, _ or ."
          value={form.username}
          onChange={update('username')}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={update('email')}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          hint="At least 8 characters."
          value={form.password}
          onChange={update('password')}
        />
        <Button type="submit" fullWidth loading={submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
