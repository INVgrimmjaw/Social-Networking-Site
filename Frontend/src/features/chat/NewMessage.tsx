import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { FormError } from '../../shared/ui/FormError';
import { ArrowLeftIcon, SearchIcon } from '../../shared/ui/icons';
import { Spinner } from '../../shared/ui/Spinner';
import type { PersonResult } from '../users';
import { chatApi } from './api';
import styles from './ChatSidebar.module.css';
import type { Conversation } from './types';
import { usePeopleSearch } from './usePeopleSearch';

type Props = {
  onClose: () => void;
  onStarted: (conversation: Conversation) => void;
};

// Shown in place of the chat list: find a person by name or @username and open a chat with them.
// Someone you can't message yet (you don't follow them) opens their profile instead, to follow them.
export function NewMessage({ onClose, onStarted }: Props) {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const search = usePeopleSearch(text);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<unknown>(null);

  async function open(person: PersonResult) {
    if (!person.canMessage) {
      navigate(`/u/${person.username}`);
      return;
    }
    setOpening(person.userId);
    setOpenError(null);
    try {
      onStarted(await chatApi.startConversation(person.userId));
    } catch (err) {
      setOpenError(err);
      setOpening(null);
    }
  }

  return (
    <>
      <div className={styles.header}>
        <Button variant="ghost" className={styles.iconButton} onClick={onClose} aria-label="Back to chats" title="Back to chats">
          <ArrowLeftIcon />
        </Button>
        <h1 className={styles.title}>New message</h1>
      </div>

      <div className={styles.searchArea}>
        <label className={styles.searchBox}>
          <SearchIcon />
          <input
            type="search"
            className={styles.searchInput}
            aria-label="Search people"
            placeholder="Name or @username"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={100}
            autoComplete="off"
            autoFocus
          />
        </label>
        <FormError error={openError} />
      </div>

      {search.status === 'idle' && <p className={styles.searchHint}>Find someone to message by their name or username.</p>}

      {search.status === 'loading' && search.people.length === 0 && (
        <div className={styles.searchLoading}>
          <Spinner size={20} label="Searching" />
        </div>
      )}

      {search.status === 'error' && (
        <div className={styles.searchArea}>
          <FormError error={search.error} />
        </div>
      )}

      {search.status === 'ready' && search.people.length === 0 && (
        <p className={styles.searchHint}>No one matches “{text.trim()}”.</p>
      )}

      {search.people.length > 0 && (
        <ul className={styles.list} aria-busy={search.status === 'loading'}>
          {search.people.map((person) => (
            <li key={person.userId}>
              <button type="button" className={styles.item} onClick={() => open(person)} disabled={opening !== null}>
                <Avatar name={person.realName} seed={person.userId} imageId={person.userImageId} size={40} />
                <span className={styles.itemText}>
                  <span className={styles.itemName}>{person.realName}</span>
                  <span className={styles.preview}>@{person.username}</span>
                </span>
                {!person.canMessage && <span className={styles.followFirst}>Follow to message</span>}
                {opening === person.userId && <Spinner size={16} label={`Opening chat with ${person.realName}`} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
