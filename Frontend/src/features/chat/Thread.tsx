import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { cx } from '../../shared/ui/cx';
import { FormError } from '../../shared/ui/FormError';
import { ArrowLeftIcon, SendIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import { dayKey, firstName, formatDayLabel, formatTime } from './format';
import { MESSAGE_MAX_LENGTH } from './options';
import styles from './Thread.module.css';
import type { Conversation, Message, PendingMessage } from './types';
import { useThread } from './useThread';

// Within this distance of the bottom, new messages scroll into view on their own.
const STICK_TO_BOTTOM_PX = 80;

type Props = {
  conversation: Conversation;
  viewerId: string;
  onActivity: () => void;
};

// One open chat: who it's with, the messages, and the box to write in.
// MessagesPage gives it key={conversationId}, so each chat starts fresh.
export function Thread({ conversation, viewerId, onActivity }: Props) {
  const { conversationId, otherUser } = conversation;
  const thread = useThread(conversationId, viewerId, { onActivity });
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  // Set while older messages load, so the message that was on top stays where it was.
  const keepInView = useRef<{ messageId: string; top: number } | null>(null);

  const findMessage = (messageId: string) =>
    scrollerRef.current?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`) ?? null;

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const keep = keepInView.current;
    if (keep && thread.messages[0]?.messageId !== keep.messageId) {
      const element = findMessage(keep.messageId);
      if (element) scroller.scrollTop += element.getBoundingClientRect().top - keep.top;
      keepInView.current = null;
    } else if (stickToBottom.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [thread.messages, thread.pending, thread.status]);

  function handleScroll() {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    stickToBottom.current = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < STICK_TO_BOTTOM_PX;
  }

  function handleLoadOlder() {
    const first = thread.messages[0];
    const element = first ? findMessage(first.messageId) : null;
    keepInView.current = first && element ? { messageId: first.messageId, top: element.getBoundingClientRect().top } : null;
    void thread.loadOlder();
  }

  function handleSend(body: string) {
    stickToBottom.current = true;
    thread.send(body);
  }

  const isEmpty = thread.messages.length === 0 && thread.pending.length === 0;

  return (
    <div className={styles.thread}>
      <header className={styles.header}>
        <Link to="/messages" className={styles.back} aria-label="Back to chats">
          <ArrowLeftIcon />
        </Link>
        <Avatar name={otherUser.realName} seed={otherUser.userId} imageId={otherUser.userImageId} size={36} />
        <div className={styles.who}>
          <h2 className={styles.name}>{otherUser.realName}</h2>
          <span className={styles.handle}>@{otherUser.username}</span>
        </div>
      </header>

      <div
        ref={scrollerRef}
        className={styles.scroller}
        onScroll={handleScroll}
        role="log"
        aria-label={`Messages with ${otherUser.realName}`}
      >
        {thread.status === 'loading' && (
          <div className={styles.center}>
            <Spinner size={24} label="Loading messages" />
          </div>
        )}

        {thread.status === 'error' && (
          <div className={styles.center}>
            <FormError error={thread.error} />
            <Button variant="secondary" onClick={thread.retry}>
              Try again
            </Button>
          </div>
        )}

        {thread.status === 'ready' && (
          <div className={styles.stack}>
            {thread.hasOlder && (
              <div className={styles.older}>
                <FormError error={thread.olderError} />
                <Button variant="ghost" loading={thread.loadingOlder} onClick={handleLoadOlder}>
                  Load earlier messages
                </Button>
              </div>
            )}

            {isEmpty && (
              <div className={styles.intro}>
                <Avatar name={otherUser.realName} seed={otherUser.userId} imageId={otherUser.userImageId} size={64} />
                <p className={styles.introName}>{otherUser.realName}</p>
                <p className={styles.introText}>
                  This is the start of your chat with {firstName(otherUser.realName)}. Say hello, or ask how their job
                  search went.
                </p>
              </div>
            )}

            <MessageList
              messages={thread.messages}
              pending={thread.pending}
              viewerId={viewerId}
              otherName={otherUser.realName}
              onRetry={thread.retrySend}
              onDiscard={thread.discardFailed}
            />
          </div>
        )}
      </div>

      {conversation.canSend ? (
        <Composer
          placeholder={`Message ${firstName(otherUser.realName)}`}
          canSend={thread.status === 'ready'}
          onSend={handleSend}
        />
      ) : (
        // You can message someone once they've accepted your follow request.
        <p className={styles.cantSend}>
          You can’t message {firstName(otherUser.realName)} right now: you need to follow them, and they need to accept.{' '}
          <Link to={`/u/${otherUser.username}`}>View profile</Link>
        </p>
      )}
    </div>
  );
}

// Messages from one person within this time of each other sit together as one group.
const GROUP_WITHIN_MS = 5 * 60_000;

const sameGroup = (earlier: Message, later: Message) =>
  earlier.senderId === later.senderId &&
  dayKey(earlier.createdAt) === dayKey(later.createdAt) &&
  new Date(later.createdAt).getTime() - new Date(earlier.createdAt).getTime() < GROUP_WITHIN_MS;

type ListProps = {
  messages: Message[];
  pending: PendingMessage[];
  viewerId: string;
  otherName: string;
  onRetry: (tempId: string) => void;
  onDiscard: (tempId: string) => void;
};

function MessageList({ messages, pending, viewerId, otherName, onRetry, onDiscard }: ListProps) {
  return (
    <>
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const next = messages[index + 1];
        const mine = message.senderId === viewerId;
        const startsDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
        const first = !previous || !sameGroup(previous, message);
        const last = !next || !sameGroup(message, next);

        return (
          <div key={message.messageId} className={styles.entry}>
            {startsDay && (
              <p className={styles.day}>
                <span>{formatDayLabel(message.createdAt)}</span>
              </p>
            )}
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

// Show how many characters are left once a message gets this close to the limit.
const SHOW_COUNT_FROM = MESSAGE_MAX_LENGTH - 200;
const MAX_INPUT_HEIGHT_PX = 160;

type ComposerProps = { placeholder: string; canSend: boolean; onSend: (body: string) => void };

// Enter sends, Shift+Enter starts a new line. The box grows with the text up to a few lines.
function Composer({ placeholder, canSend, onSend }: ComposerProps) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const body = text.trim();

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
