import { cx } from '../../shared/ui/cx';
import { dayKey, formatDayLabel, formatTime } from './format';
import styles from './Thread.module.css';
import type { Message, PendingMessage } from './types';

// Messages from one person within this time of each other sit together as one group: the bubbles join up
// and only the group's last message shows its time.
const GROUP_WITHIN_MS = 5 * 60_000;

const sameGroup = (earlier: Message, later: Message) =>
  earlier.senderId === later.senderId &&
  dayKey(earlier.createdAt) === dayKey(later.createdAt) &&
  new Date(later.createdAt).getTime() - new Date(earlier.createdAt).getTime() < GROUP_WITHIN_MS;

type Props = {
  messages: Message[]; // saved messages, oldest first
  pending: PendingMessage[]; // the viewer's messages still sending, or that failed
  viewerId: string;
  otherName: string; // read out by screen readers before the other person's messages
  onRetry: (tempId: string) => void;
  onDiscard: (tempId: string) => void;
};

// The bubbles of one chat: a day label wherever the day changes, the viewer's messages on the right,
// then any messages still sending ("Sending…") or that failed ("Not sent. Try again · Delete").
// The styles are shared with Thread (Thread.module.css).
export function MessageList({ messages, pending, viewerId, otherName, onRetry, onDiscard }: Props) {
  return (
    <>
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const next = messages[index + 1];
        const mine = message.senderId === viewerId;
        const startsDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
        // first/last decide which corners of the bubble are rounded, so a group reads as one block.
        const first = !previous || !sameGroup(previous, message);
        const last = !next || !sameGroup(message, next);

        return (
          <div key={message.messageId} className={styles.entry}>
            {startsDay && (
              <p className={styles.day}>
                <span>{formatDayLabel(message.createdAt)}</span>
              </p>
            )}
            {/* data-message-id lets Thread find a message on screen to keep it in place while older ones load. */}
            <div
              className={cx(styles.row, mine ? styles.mine : styles.theirs, first && styles.first, last && styles.last)}
              data-message-id={message.messageId}
            >
              <p className={styles.bubble}>
                <span className={styles.srOnly}>{mine ? 'You' : otherName}: </span>
                {message.body}
              </p>
              {last && (
                <time
                  className={styles.meta}
                  dateTime={message.createdAt}
                  title={new Date(message.createdAt).toLocaleString()}
                >
                  {formatTime(message.createdAt)}
                </time>
              )}
            </div>
          </div>
        );
      })}

      {pending.map((item) => (
        <div key={item.tempId} className={cx(styles.row, styles.mine, styles.first, styles.last)}>
          <p className={cx(styles.bubble, item.status === 'sending' ? styles.sending : styles.failed)}>
            <span className={styles.srOnly}>You: </span>
            {item.body}
          </p>
          {item.status === 'sending' ? (
            <span className={styles.meta}>Sending…</span>
          ) : (
            <span
              className={cx(styles.meta, styles.failedMeta)}
              role="alert"
              title={item.error instanceof Error ? item.error.message : undefined}
            >
              Not sent.{' '}
              <button type="button" className={styles.textButton} onClick={() => onRetry(item.tempId)}>
                Try again
              </button>{' '}
              ·{' '}
              <button type="button" className={styles.textButton} onClick={() => onDiscard(item.tempId)}>
                Delete
              </button>
            </span>
          )}
        </div>
      ))}
    </>
  );
}
