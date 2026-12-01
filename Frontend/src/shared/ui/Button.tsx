import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './Button.module.css';
import { cx } from './cx';
import { ArrowRightIcon } from './icons';
import { Spinner } from './Spinner';

// primary: gold, the main action. secondary: white with a border. ghost: quiet, for lesser actions on white.
// outline: see-through with a light border, on the dark page. dark: black with gold text.
// plain: just the text, on the page (the header's "Log in").
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline' | 'dark' | 'plain';

type Look = { variant?: ButtonVariant; size?: 'medium' | 'large'; fullWidth?: boolean };

const lookClasses = ({ variant = 'primary', size = 'medium', fullWidth = false }: Look, className?: string) =>
  cx(styles.button, styles[variant], size === 'large' && styles.large, fullWidth && styles.fullWidth, className);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & Look & { loading?: boolean };

// A button in one of the shared looks (see Button.module.css). `loading` shows a spinner and blocks clicks.
export function Button({ variant, size, fullWidth, loading = false, className, disabled, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={lookClasses({ variant, size, fullWidth }, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner size={16} />}
      {children}
    </button>
  );
}

type ButtonLinkProps = Look & { to: string; arrow?: boolean; className?: string; children: ReactNode };

// A link that looks like a Button. `to` is a page of the app ("/register") or a section of this page
// ("#stories"). `arrow` adds the → that the main actions carry.
export function ButtonLink({ to, arrow = false, className, children, ...look }: ButtonLinkProps) {
  const classes = lookClasses(look, className);
  const content = (
    <>
      {children}
      {arrow && <ArrowRightIcon />}
    </>
  );
  return to.startsWith('/') ? (
    <Link to={to} className={classes}>
      {content}
    </Link>
  ) : (
    <a href={to} className={classes}>
      {content}
    </a>
  );
}
