import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth';
import { ImageUploader, useImageUploads } from '../images';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { SelectField, TextAreaField, TextField } from '../../shared/ui/Field';
import { FormError } from '../../shared/ui/FormError';
import { CloseIcon, PlusIcon } from '../../shared/ui/icons';
import { postsApi } from './api';
import styles from './CreatePostForm.module.css';
import {
  countWords,
  HIRING_METHOD_OTHER_MAX_LENGTH,
  HIRING_METHODS,
  OTHER_HIRING_METHOD,
  POST_IMAGE_LIMIT,
  STORY_MAX_CHARACTERS,
  STORY_MAX_WORDS,
} from './options';
import type { CreatePostInput, Post } from './types';

type Fields = Omit<CreatePostInput, 'otherDetails'>;
type DetailRow = { id: number; key: string; value: string };

const emptyFields: Fields = {
  companyName: '',
  role: '',
  hiringMethod: '',
  hiringMethodOther: '',
  story: '',
  searchStartDate: '',
  searchEndDate: '',
};

// Today in the user's own time zone, as YYYY-MM-DD.
const localToday = () => new Date().toLocaleDateString('en-CA');

let nextRowId = 1;

export function CreatePostForm({ onCreated }: { onCreated: (post: Post) => void }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState<Fields>(emptyFields);
  const [details, setDetails] = useState<DetailRow[]>([]);
  const images = useImageUploads(POST_IMAGE_LIMIT);
  const [anonymous, setAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  // Set when sharing was stopped by images that failed to upload. The message goes away by itself
  // once those images are removed.
  const [blockedByFailedImages, setBlockedByFailedImages] = useState(false);
  const failedImagesError =
    blockedByFailedImages && images.failed ? new Error('Remove the images that failed to upload, then share again.') : null;
  // "Other" asks what it was. What's typed is kept while switching options, but only sent with "Other".
  const isOther = fields.hiringMethod === OTHER_HIRING_METHOD;
  const storyWords = countWords(fields.story ?? '');
  const storyTooLong = storyWords > STORY_MAX_WORDS;

  const update = (field: keyof Fields) => (event: { target: { value: string } }) =>
    setFields((current) => ({ ...current, [field]: event.target.value }));

  const updateDetail = (id: number, change: Partial<DetailRow>) =>
    setDetails((rows) => rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  function close() {
    setOpen(false);
    setFields(emptyFields);
    setDetails([]);
    images.reset();
    setAnonymous(false);
    setError(null);
    setBlockedByFailedImages(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (images.failed) {
      setBlockedByFailedImages(true);
      return;
    }
    if (storyTooLong) {
      setError(new Error(`Your story is ${storyWords} words. Please shorten it to ${STORY_MAX_WORDS} words or fewer.`));
      return;
    }
    setSubmitting(true);
    setError(null);

    // Rows with no field name are skipped.
    const otherDetails = Object.fromEntries(
      details.filter((row) => row.key.trim()).map((row) => [row.key.trim(), row.value.trim()]),
    );

    try {
      const post = await postsApi.create({
        ...fields,
        hiringMethodOther: isOther ? fields.hiringMethodOther : undefined,
        otherDetails,
        imageIds: images.imageIds,
        isAnonymous: anonymous,
      });
      onCreated(post);
      close();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <Card className={styles.prompt}>
        {user && <Avatar name={user.realName} seed={user.userId} imageId={user.userImageId} />}
        <button type="button" className={styles.promptButton} onClick={() => setOpen(true)}>
          Share how you got hired…
        </button>
      </Card>
    );
  }

  return (
    <Card as="section" className={styles.card} aria-labelledby="create-post-title">
      <div className={styles.titleRow}>
        <div>
          <h2 id="create-post-title" className={styles.title}>
            Share your hiring story
          </h2>
          <p className={styles.subtitle}>Your experience helps others see what it really takes.</p>
        </div>
        <button type="button" className={styles.iconButton} onClick={close} aria-label="Close">
          <CloseIcon />
        </button>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <FormError error={error ?? failedImagesError} />

        <div className={styles.grid}>
          <TextField
            label="Company"
            placeholder="e.g. Google"
            required
            maxLength={100}
            autoFocus
            value={fields.companyName}
            onChange={update('companyName')}
          />
          <TextField
            label="Role"
            placeholder="e.g. Software Engineer"
            required
            maxLength={100}
            value={fields.role}
            onChange={update('role')}
          />
          <div className={styles.hiringRow}>
            <SelectField
              label="Hiring method"
              placeholder="Choose one"
              required
              options={HIRING_METHODS}
              value={fields.hiringMethod}
              onChange={update('hiringMethod')}
            />
            {isOther && (
              <TextField
                label="Please specify"
                placeholder="e.g. Hackathon, freelance client"
                required
                maxLength={HIRING_METHOD_OTHER_MAX_LENGTH}
                value={fields.hiringMethodOther ?? ''}
                onChange={update('hiringMethodOther')}
              />
            )}
          </div>
          <TextField
            label="Search started"
            type="date"
            required
            max={fields.searchEndDate || localToday()}
            value={fields.searchStartDate}
            onChange={update('searchStartDate')}
          />
          <TextField
            label="Search ended"
            type="date"
            required
            min={fields.searchStartDate || undefined}
            max={localToday()}
            value={fields.searchEndDate}
            onChange={update('searchEndDate')}
          />
        </div>

        <TextAreaField
          label="Your story"
          placeholder="Tell it your way: where you started, what was hard, what finally worked…"
          rows={8}
          maxLength={STORY_MAX_CHARACTERS}
          value={fields.story ?? ''}
          onChange={update('story')}
          aria-invalid={storyTooLong || undefined}
          hint={
            <span className={storyTooLong ? styles.overLimit : undefined}>
              Optional · {storyWords} / {STORY_MAX_WORDS} words
            </span>
          }
        />

        <fieldset className={styles.details}>
          <legend className={styles.detailsLegend}>
            Other details <span className={styles.optional}>(optional)</span>
          </legend>
          {details.map((row) => (
            <div key={row.id} className={styles.detailRow}>
              <input
                className={styles.detailInput}
                placeholder="Field, e.g. Interview rounds"
                aria-label="Detail name"
                maxLength={50}
                value={row.key}
                onChange={(event) => updateDetail(row.id, { key: event.target.value })}
              />
              <input
                className={styles.detailInput}
                placeholder="Value, e.g. 4"
                aria-label="Detail value"
                maxLength={1000}
                value={row.value}
                onChange={(event) => updateDetail(row.id, { value: event.target.value })}
              />
              <button
                type="button"
                className={styles.iconButton}
                aria-label="Remove detail"
                onClick={() => setDetails((rows) => rows.filter((r) => r.id !== row.id))}
              >
                <CloseIcon />
              </button>
            </div>
          ))}
          {details.length < 30 && (
            <button
              type="button"
              className={styles.addDetail}
              onClick={() => setDetails((rows) => [...rows, { id: nextRowId++, key: '', value: '' }])}
            >
              <PlusIcon /> Add a detail
            </button>
          )}
        </fieldset>

        <fieldset className={styles.details}>
          <legend className={styles.detailsLegend}>
            Images <span className={styles.optional}>(optional)</span>
          </legend>
          <ImageUploader uploads={images} limit={POST_IMAGE_LIMIT} />
        </fieldset>

        <label className={styles.anonymous}>
          <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
          <span>
            <span className={styles.anonymousTitle}>Post anonymously</span>
            <span className={styles.anonymousHint}>Your name and photo won’t be shown on this story.</span>
          </span>
        </label>

        <div className={styles.actions}>
          <Button variant="ghost" onClick={close} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting} disabled={images.uploading}>
            {images.uploading ? 'Uploading images…' : 'Share post'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
