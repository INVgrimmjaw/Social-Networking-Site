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

// The story section. Mirrors STORY_MAX_WORDS and STORY_MAX_CHARACTERS in the backend's posts.options.ts.
export const STORY_MAX_WORDS = 2000;
export const STORY_MAX_CHARACTERS = 20_000;

// Words are runs of non-space characters, the same way the backend counts them.
export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

// How many images one post can have. Mirrors POST_IMAGE_LIMIT in Backend/src/modules/posts/posts.options.ts.
export const POST_IMAGE_LIMIT = 4;

// Falls back to a readable form of the raw value, so a value added on the backend
// still displays before it's added here.
export const labelFor = (options: readonly Option[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value.replaceAll('_', ' ');

// How a post says the author got hired: the option's label, or their own words for "Other".
export const hiringMethodText = ({ hiringMethod, hiringMethodOther }: { hiringMethod: string; hiringMethodOther: string | null }) =>
  hiringMethod === OTHER_HIRING_METHOD && hiringMethodOther ? hiringMethodOther : labelFor(HIRING_METHODS, hiringMethod);

// The cheer button's hover text. Edit it here.
export const CHEER_TEXT = {
  cheer: 'Cheer this story',
  uncheer: 'Take back your cheer',
};

// What the "Login required" box says when visitors who aren't logged in press the cheer button or a story's
// "Read more". Edit it here.
export const LOGIN_REQUIRED_MESSAGES = {
  cheer: 'Log in to cheer this story. New here? Signing up is free.',
  readMore: 'Log in to read the whole story. New here? Signing up is free.',
};
