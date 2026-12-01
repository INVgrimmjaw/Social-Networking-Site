import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendIcon } from '../../shared/ui/icons';
import { MESSAGE_MAX_LENGTH } from './options';
import styles from './Thread.module.css';

// Show how many characters are left once a message gets this close to the limit.
const SHOW_COUNT_FROM = MESSAGE_MAX_LENGTH - 200;
// The box grows with the text up to this height, then scrolls.
const MAX_INPUT_HEIGHT_PX = 160;

type Props = {
  placeholder: string; // "Message Priya"
  canSend: boolean; // false while the chat is still loading
  onSend: (body: string) => void; // gets the trimmed text
};

// The box at the bottom of a chat. Enter sends, Shift+Enter starts a new line.
// The styles are shared with Thread (Thread.module.css).
export function Composer({ placeholder, canSend, onSend }: Props) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const body = text.trim();

  // Grow (or shrink) the box to fit its text: measure the content's height, capped at MAX_INPUT_HEIGHT_PX.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    const borders = input.offsetHeight - input.clientHeight;
    input.style.height = `${Math.min(input.scrollHeight + borders, MAX_INPUT_HEIGHT_PX)}px`;
  }, [text]);

  function submit() {
    if (!body || !canSend) return;
    onSend(body);
    setText('');
    inputRef.current?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: Enter is confirming a word in an input method (for example Japanese), not sending.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form className={styles.composer} onSubmit={handleSubmit}>
      <textarea
        ref={inputRef}
        className={styles.input}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label="Message"
        maxLength={MESSAGE_MAX_LENGTH}
        enterKeyHint="send"
        // A keyboard popping up on phones would cover the chat, so only focus where there's a mouse.
        autoFocus={window.matchMedia('(pointer: fine)').matches}
      />
      {text.length >= SHOW_COUNT_FROM && (
        <span className={styles.count} aria-live="polite">
          {MESSAGE_MAX_LENGTH - text.length} left
        </span>
      )}
      <button type="submit" className={styles.send} disabled={!body || !canSend} aria-label="Send">
        <SendIcon />
      </button>
    </form>
  );
}
