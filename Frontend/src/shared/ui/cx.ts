// Joins class names, skipping empty ones: cx('a', isOn && 'b') -> "a b" or "a".
export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');
