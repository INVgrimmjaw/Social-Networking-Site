import { useId, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { useAuth } from '../auth';
import { Button } from '../../shared/ui/Button';
import { TextAreaField, TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { CloseIcon } from '../../shared/ui/icons';
import { contactApi } from './api';
import styles from './ContactButton.module.css';
import { CONTACT_MESSAGE_MAX_LENGTH, CONTACT_TEXT } from './options';

// A button (the footer's "Contact") that opens a box for sending the site's owner a message, such as a
// suggestion. Anyone can send, logged in or not; a logged-in user's email is filled in so they can get a reply.
// Closing the box keeps what was typed, until the message has been sent.
export function ContactButton({ label, className }: { label: string; className?: string }) {
  const { user } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<unknown>(null);

  // Opens with the cursor in the message box, ready to type.
  function open() {
    setError(null);
    if (!email && user) setEmail(user.email);
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector('textarea')?.focus();
  }

  const close = () => dialogRef.current?.close();

  // However it was closed (×, Cancel, Escape, a click outside): after a sent message, the next opening
  // starts a new one.
  function onClosed() {
    if (sent) {
      setSent(false);
      setMessage('');
    }
  }

  // Clicks on the dimmed page around the box land on the <dialog> itself. Both the press and the release
  // must be there, so selecting text and letting go outside the box doesn't close it.
  function closeOnOutsideClick(event: MouseEvent<HTMLDialogElement>) {
    if (pressedOutside.current && event.target === event.currentTarget) close();
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      await contactApi.send({ message, email });
      setSent(true);
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={open} aria-haspopup="dialog">
        {label}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={titleId}
        onMouseDown={(event) => {
          pressedOutside.current = event.target === event.currentTarget;
        }}
        onClick={closeOnOutsideClick}
        onClose={onClosed}
      >
        <div className={styles.content}>
          <div className={styles.titleRow}>
            <h2 id={titleId} className={styles.title}>
              {CONTACT_TEXT.title}
            </h2>
            <button type="button" className={styles.close} onClick={close} aria-label="Close">
              <CloseIcon />
            </button>
          </div>

          {sent ? (
            <>
              <p className={styles.intro} role="status">
                {CONTACT_TEXT.thanks}
              </p>
              <div className={styles.actions}>
                <Button onClick={close}>Close</Button>
              </div>
            </>
          ) : (
            <form className={styles.form} onSubmit={(event) => void send(event)}>
              <p className={styles.intro}>{CONTACT_TEXT.intro}</p>
              <TextAreaField
                label={CONTACT_TEXT.messageLabel}
                placeholder={CONTACT_TEXT.messagePlaceholder}
                required
                maxLength={CONTACT_MESSAGE_MAX_LENGTH}
                rows={6}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
              <TextField
                label={CONTACT_TEXT.emailLabel}
                hint={CONTACT_TEXT.emailHint}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <FormError error={error} />
              <div className={styles.actions}>
                <Button variant="ghost" onClick={close} disabled={sending}>
                  Cancel
                </Button>
                <Button type="submit" loading={sending}>
                  {CONTACT_TEXT.send}
                </Button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
