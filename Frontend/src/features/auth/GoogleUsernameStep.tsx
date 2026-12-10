import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../shared/ui/Button';
import { TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { useAuth, type PendingGoogleSignup } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import styles from './AuthLayout.module.css';

// Everything this step says, in one place.
const TEXT = {
  title: 'Choose your username',
  intro: (email: string) => `You're signing up with Google as ${email}. Your username is how people find you, as @username.`,
  label: 'Username',
  hint: '3–30 characters: letters, numbers, _ or .',
  submit: 'Create account',
  cancel: 'Cancel',
};

// A first-time Google sign-in: the person picks their username, starting from a suggestion made from their email.
// The account is created when they submit it, and the route guard then moves them on to the feed. The login and
// sign-up pages show this in place of their form while AuthContext holds a googleSignup.
export function GoogleUsernameStep({ signup }: { signup: PendingGoogleSignup }) {
  const { finishGoogleSignup, cancelGoogleSignup } = useAuth();
  const [username, setUsername] = useState(signup.suggestedUsername);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await finishGoogleSignup(username);
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={TEXT.title}
      subtitle={TEXT.intro(signup.email)}
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <FormError error={error} />
        <TextField
          label={TEXT.label}
          name="username"
          autoComplete="username"
          required
          autoFocus
          minLength={3}
          maxLength={30}
          hint={TEXT.hint}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Button type="submit" fullWidth loading={submitting}>
          {TEXT.submit}
        </Button>
        <Button variant="ghost" fullWidth onClick={cancelGoogleSignup} disabled={submitting}>
          {TEXT.cancel}
        </Button>
      </form>
    </AuthLayout>
  );
}
