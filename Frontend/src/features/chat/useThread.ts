import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { usePolling } from '../../shared/hooks/usePolling';
import { chatApi } from './api';
import { MESSAGE_PAGE_SIZE, POLL_INTERVAL_MS } from './options';
import type { Message, PendingMessage } from './types';

// Each check for new messages also asks again for this many messages it already has. A message
// saved a moment before another can reach the database a moment after it; asking from a little
// further back makes sure such a message still shows up.
const RECHECK_OVERLAP = 5;

// At most this many new messages per check. If more arrived, the next check gets the rest.
const NEW_MESSAGES_PER_CHECK = 100;

// The backend's order: oldest first, ties broken by ID.
const byTime = (a: Message, b: Message) =>
  a.createdAt !== b.createdAt
    ? a.createdAt < b.createdAt ? -1 : 1
    : a.messageId < b.messageId ? -1 : a.messageId > b.messageId ? 1 : 0;

// Adds messages to the list, skipping ones it already has, and keeps it in order.
function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const known = new Set(current.map((message) => message.messageId));
  const added = incoming.filter((message) => !known.has(message.messageId));
  return added.length === 0 ? current : [...current, ...added].sort(byTime);
}

let nextTempId = 0;

type Options = {
  // Called after a message is sent or the chat is marked read, so the chat list and badge can update.
  onActivity: () => void;
};

// One chat's messages: loads the newest, checks for new ones, loads older ones, sends and marks read.
// Give the component that uses it key={conversationId}, so another chat starts from a clean state.
export function useThread(conversationId: string, viewerId: string, { onActivity }: Options) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<unknown>(null);

  // The newest message that came from loading or checking, not from our own sends. Checks continue
  // from there, so a message the other person sent just before ours is never skipped.
  const checkedUpTo = useRef<string | null>(null);
  // Sends go out one at a time, in the order they were written.
  const sendQueue = useRef<Promise<void>>(Promise.resolve());
  const sendsInFlight = useRef(0);
  const lastMarkedRead = useRef<string | null>(null);

  useEffect(() => {
    let ignore = false; // set once this answer is no longer wanted
    chatApi.getMessages({ conversationId, limit: MESSAGE_PAGE_SIZE }).then(
      (page) => {
        if (ignore) return;
        setMessages(page.messages);
        setHasOlder(page.hasMore);
        checkedUpTo.current = page.messages.at(-1)?.messageId ?? null;
        setStatus('ready');
      },
      (err: unknown) => {
        if (ignore) return;
        setError(err);
        setStatus('error');
      },
    );
    return () => {
      ignore = true;
    };
  }, [conversationId, attempt]);

  async function checkForNewMessages() {
    // Our own message is on its way; check once it has landed.
    if (sendsInFlight.current > 0) return;

    const upToIndex = messages.findIndex((message) => message.messageId === checkedUpTo.current);
    const from = upToIndex >= 0 ? messages[Math.max(0, upToIndex - RECHECK_OVERLAP)] : undefined;
    const page = from
      ? await chatApi.getMessages({ conversationId, limit: NEW_MESSAGES_PER_CHECK, after: from.messageId })
      : await chatApi.getMessages({ conversationId, limit: MESSAGE_PAGE_SIZE });

    const newest = page.messages.at(-1);
    if (!newest) return;
    const upTo = upToIndex >= 0 ? messages[upToIndex] : undefined;
    if (!upTo || byTime(newest, upTo) > 0) checkedUpTo.current = newest.messageId;
    setMessages((current) => mergeMessages(current, page.messages));
  }

  usePolling(checkForNewMessages, POLL_INTERVAL_MS.openChat, status === 'ready');

  // When the newest message is from the other person, tell the server it has been seen.
  const notifyActivity = useEffectEvent(onActivity);
  const newestMessage = messages.at(-1);
  useEffect(() => {
    if (!newestMessage || newestMessage.senderId === viewerId) return;
    if (lastMarkedRead.current === newestMessage.messageId) return;
    lastMarkedRead.current = newestMessage.messageId;
    chatApi.markRead(conversationId, newestMessage.messageId).then(
      () => notifyActivity(),
      () => {
        // Try again with the next message or check.
        lastMarkedRead.current = null;
      },
    );
  }, [conversationId, newestMessage, viewerId]);

  function deliver(item: PendingMessage) {
    sendsInFlight.current += 1;
    sendQueue.current = sendQueue.current.then(async () => {
      try {
        const message = await chatApi.sendMessage(conversationId, item.body);
        setPending((current) => current.filter((other) => other.tempId !== item.tempId));
        setMessages((current) => mergeMessages(current, [message]));
        onActivity();
      } catch (err) {
        setPending((current) =>
          current.map((other) => (other.tempId === item.tempId ? { ...other, status: 'failed', error: err } : other)),
        );
      } finally {
        sendsInFlight.current -= 1;
      }
    });
  }

  // Shows the message right away as "Sending…" and replaces it with the saved one when the server answers.
  function send(body: string) {
    nextTempId += 1;
    const item: PendingMessage = { tempId: `pending-${nextTempId}`, body, status: 'sending', error: null };
    setPending((current) => [...current, item]);
    deliver(item);
  }

  function retrySend(tempId: string) {
    const item = pending.find((other) => other.tempId === tempId);
    if (!item || item.status !== 'failed') return;
    const again: PendingMessage = { ...item, status: 'sending', error: null };
    setPending((current) => current.map((other) => (other.tempId === tempId ? again : other)));
    deliver(again);
  }

  function discardFailed(tempId: string) {
    setPending((current) => current.filter((other) => other.tempId !== tempId));
  }

  async function loadOlder() {
    const oldest = messages[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const page = await chatApi.getMessages({ conversationId, limit: MESSAGE_PAGE_SIZE, before: oldest.messageId });
      setMessages((current) => mergeMessages(current, page.messages));
      setHasOlder(page.hasMore);
    } catch (err) {
      setOlderError(err);
    } finally {
      setLoadingOlder(false);
    }
  }

  function retry() {
    setError(null);
    setStatus('loading');
    setAttempt((count) => count + 1);
  }

  return {
    messages,
    pending,
    status,
    error,
    retry,
    hasOlder,
    loadingOlder,
    olderError,
    loadOlder,
    send,
    retrySend,
    discardFailed,
  };
}
