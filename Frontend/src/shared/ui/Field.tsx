import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import styles from './Field.module.css';

type ShellProps = { id: string; label: string; hint?: ReactNode; children: ReactNode };

// The part every field shares: the label above, the input in the middle, an optional hint below.
function FieldShell({ id, label, hint, children }: ShellProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && (
        <p className={styles.hint} id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode };

// A one-line input with its label. Any normal <input> attribute (required, maxLength, type…) passes through.
export function TextField({ label, hint, id, ...input }: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint}>
      <input id={fieldId} className={styles.control} aria-describedby={hint ? `${fieldId}-hint` : undefined} {...input} />
    </FieldShell>
  );
}

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode };

// Several lines of text, such as the About part of a profile.
export function TextAreaField({ label, hint, id, className, ...textarea }: TextAreaFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint}>
      <textarea
        id={fieldId}
        className={className ? `${styles.control} ${styles.textarea} ${className}` : `${styles.control} ${styles.textarea}`}
        aria-describedby={hint ? `${fieldId}-hint` : undefined}
        {...textarea}
      />
    </FieldShell>
  );
}

export type Option = { value: string; label: string };

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: ReactNode;
  options: readonly Option[];
  placeholder?: string;
};

// A dropdown with its label. `placeholder` adds a first, unselectable "Choose one" option.
export function SelectField({ label, hint, id, options, placeholder, ...select }: SelectFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell id={fieldId} label={label} hint={hint}>
      <select id={fieldId} className={styles.control} aria-describedby={hint ? `${fieldId}-hint` : undefined} {...select}>
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}
