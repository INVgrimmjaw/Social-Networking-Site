import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { CloseIcon } from '../../shared/ui/icons';
import styles from './LoginRequired.module.css';

// The box's wording. What it says about the action itself comes from each button's `message`.
const TEXT = {
  title: 'Login required',
  logIn: 'Log in',
  signUp: 'Sign up',
  notNow: 'Not now',
};

type Props = {
  message: string; // why they need an account, such as "Log in to cheer this story."
  className?: string;
  title?: string; // hover text
  children: ReactNode;
};

// For visitors who aren't logged in, in place of something only members can do (cheering, reading a whole
// story): a button that opens a "Login required" box saying why, with Log in and Sign up.
export function LoginRequiredButton({ message, className, title, children }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={className} title={title} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      {/* Put at the end of the page, so it looks the same wherever the button is (even in a tilted card). */}
      {open && createPortal(<LoginRequiredBox message={message} onClosed={() => setOpen(false)} />, document.body)}
    </>
  );
}

// Only there while open. Closes with ×, Not now, Escape or a click outside.
function LoginRequiredBox({ message, onClosed }: { message: string; onClosed: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const close = () => dialogRef.current?.close();

  // Clicks on the dimmed page around the box land on the <dialog> itself. Both the press and the release
  // must be there, so selecting text and letting go outside the box doesn't close it.
  function closeOnOutsideClick(event: MouseEvent<HTMLDialogElement>) {
    if (pressedOutside.current && event.target === event.currentTarget) close();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onMouseDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={closeOnOutsideClick}
      onClose={onClosed}
    >
      <div className={styles.content}>
        <div className={styles.titleRow}>
          <h2 id={titleId} className={styles.title}>
            {TEXT.title}
          </h2>
          <button type="button" className={styles.close} onClick={close} aria-label="Close">
            <CloseIcon />
          </button>
        </div>
        <p id={messageId} className={styles.message}>
          {message}
        </p>
        <div className={styles.actions}>
          <Button variant="ghost" onClick={close}>
            {TEXT.notNow}
          </Button>
          <ButtonLink to="/register" variant="secondary">
            {TEXT.signUp}
          </ButtonLink>
          <ButtonLink to="/login">{TEXT.logIn}</ButtonLink>
        </div>
      </div>
    </dialog>
  );
}
