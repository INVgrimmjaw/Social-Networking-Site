import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { ArrowLeftIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import { Composer } from './Composer';
import { firstName } from './format';
import { MessageList } from './MessageList';
import styles from './Thread.module.css';
import type { Conversation } from './types';
import { useThread } from './useThread';

// Within this distance of the bottom, new messages scroll into view on their own.
const STICK_TO_BOTTOM_PX = 80;

type Props = {
  conversation: Conversation;
  viewerId: string;
  onActivity: () => void; // a message was sent or arrived: the chat list refreshes
};

// One open chat: who it's with, the messages (MessageList), and the box to write in (Composer).
// The loading, sending and checking for new messages happens in useThread; this file handles the
// screen: the header, the states, and keeping the scroll position sensible.
// MessagesPage gives it key={conversationId}, so each chat starts fresh.
export function Thread({ conversation, viewerId, onActivity }: Props) {
  const { conversationId, otherUser } = conversation;
  const thread = useThread(conversationId, viewerId, { onActivity });
  const scrollerRef = useRef<HTMLDivElement>(null);
  // True while the reader is at (or near) the bottom: then new messages scroll into view. Someone who
  // has scrolled up to read older messages isn't yanked back down.
  const stickToBottom = useRef(true);
  // Set while older messages load, so the message that was on top stays where it was.
  const keepInView = useRef<{ messageId: string; top: number } | null>(null);

  const findMessage = (messageId: string) =>
    scrollerRef.current?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`) ?? null;

  // After every change to the messages, before the screen is painted: either put the previously top
  // message back where it was (older messages were added above it), or follow new messages down.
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

  // Remember where the current top message is on screen, then load the page before it.
  function handleLoadOlder() {
    const first = thread.messages[0];
    const element = first ? findMessage(first.messageId) : null;
    keepInView.current = first && element ? { messageId: first.messageId, top: element.getBoundingClientRect().top } : null;
    void thread.loadOlder();
  }

  // Sending always scrolls to the new message, even if the reader had scrolled up.
  function handleSend(body: string) {
    stickToBottom.current = true;
    thread.send(body);
  }

  const isEmpty = thread.messages.length === 0 && thread.pending.length === 0;

  return (
    <div className={styles.thread}>
      <header className={styles.header}>
        {/* Shown on phones only (see Thread.module.css), where the list and the chat take turns. */}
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
        // You can message someone once they've accepted your follow request (canMessage in the backend).
        <p className={styles.cantSend}>
          You can’t message {firstName(otherUser.realName)} right now: you need to follow them, and they need to accept.{' '}
          <Link to={`/u/${otherUser.username}`}>View profile</Link>
        </p>
      )}
    </div>
  );
}
