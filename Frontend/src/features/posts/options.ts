import type { Option } from '../../shared/ui/Field';

// Keep these values in sync with Backend/src/modules/posts/posts.options.ts.
// `value` is what the API stores; `label` is what users see.

export const HIRING_METHODS: readonly Option[] = [
  { value: 'referral', label: 'Referral' },
  { value: 'campus_placement', label: 'Campus placement' },
  { value: 'off_campus', label: 'Off-campus' },
  { value: 'recruiter_reached_out', label: 'Recruiter reached out' },
  { value: 'internship_conversion', label: 'Internship conversion' },
  { value: 'other', label: 'Other' },
];

// Choosing this one shows "Please specify"; posts then show the author's words instead of "Other".
// Mirrors OTHER_HIRING_METHOD and HIRING_METHOD_OTHER_MAX_LENGTH in the backend's posts.options.ts.
export const OTHER_HIRING_METHOD = 'other';
export const HIRING_METHOD_OTHER_MAX_LENGTH = 50;

// How many images one post can have. Mirrors POST_IMAGE_LIMIT in Backend/src/modules/posts/posts.options.ts.
export const POST_IMAGE_LIMIT = 4;

// Falls back to a readable form of the raw value, so a value added on the backend
// still displays before it's added here.
export const labelFor = (options: readonly Option[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value.replaceAll('_', ' ');

// How a post says the author got hired: the option's label, or their own words for "Other".
export const hiringMethodText = ({ hiringMethod, hiringMethodOther }: { hiringMethod: string; hiringMethodOther: string | null }) =>
  hiringMethod === OTHER_HIRING_METHOD && hiringMethodOther ? hiringMethodOther : labelFor(HIRING_METHODS, hiringMethod);
