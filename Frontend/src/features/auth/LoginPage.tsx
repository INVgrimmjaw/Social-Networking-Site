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

// /login: email or username plus password, or Google. Afterwards it returns to the page the visitor wanted.
// A first-time Google user picks a username first (GoogleUsernameStep).
export function LoginPage() {
  const { login, googleSignup } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const value = identifier.trim();
      // On success the route guard moves the user on to the feed.
      await login(value.includes('@') ? { email: value, password } : { username: value, password });
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  if (googleSignup) return <GoogleUsernameStep signup={googleSignup} />;

  return (
    <AuthLayout
      title="Log in"
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <GoogleSignIn />
      <form className={styles.form} onSubmit={handleSubmit}>
        <FormError error={error} />
        <TextField
          label="Email or username"
          name="identifier"
          autoComplete="username"
          required
          autoFocus
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" fullWidth loading={submitting}>
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}
