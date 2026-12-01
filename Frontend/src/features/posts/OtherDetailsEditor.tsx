import { CloseIcon, PlusIcon } from '../../shared/ui/icons';
import styles from './CreatePostForm.module.css';

// The same limits the backend checks (otherDetailsSchema in Backend/src/modules/posts/posts.validators.ts).
const MAX_DETAILS = 30;
const NAME_MAX_LENGTH = 50;
const VALUE_MAX_LENGTH = 1000;

// One row being edited. `id` only keeps React's list stable while rows are added and removed.
export type DetailRow = { id: number; key: string; value: string };

let nextRowId = 1;

// The rows as the API wants them: { "Interview rounds": "4", … }. Rows without a name are skipped.
export const detailsToObject = (rows: DetailRow[]): Record<string, string> =>
  Object.fromEntries(rows.filter((row) => row.key.trim()).map((row) => [row.key.trim(), row.value.trim()]));

type Props = {
  rows: DetailRow[];
  onChange: (rows: DetailRow[]) => void;
};

// "Other details" on the share form: any number of name/value pairs the author adds themselves, such as
// "Interview rounds: 4". They show on the post as small facts. The styles are the form's own.
export function OtherDetailsEditor({ rows, onChange }: Props) {
  const update = (id: number, change: Partial<DetailRow>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...change } : row)));

  return (
    <fieldset className={styles.details}>
      <legend className={styles.detailsLegend}>
        Other details <span className={styles.optional}>(optional)</span>
      </legend>
      {rows.map((row) => (
        <div key={row.id} className={styles.detailRow}>
          <input
            className={styles.detailInput}
            placeholder="Field, e.g. Interview rounds"
            aria-label="Detail name"
            maxLength={NAME_MAX_LENGTH}
            value={row.key}
            onChange={(event) => update(row.id, { key: event.target.value })}
          />
          <input
            className={styles.detailInput}
            placeholder="Value, e.g. 4"
            aria-label="Detail value"
            maxLength={VALUE_MAX_LENGTH}
            value={row.value}
            onChange={(event) => update(row.id, { value: event.target.value })}
          />
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Remove detail"
            onClick={() => onChange(rows.filter((other) => other.id !== row.id))}
          >
            <CloseIcon />
          </button>
        </div>
      ))}
      {rows.length < MAX_DETAILS && (
        <button
          type="button"
          className={styles.addDetail}
          onClick={() => onChange([...rows, { id: nextRowId++, key: '', value: '' }])}
        >
          <PlusIcon /> Add a detail
        </button>
      )}
    </fieldset>
  );
}
