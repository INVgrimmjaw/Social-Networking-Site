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

export const APPLIED_THROUGH: readonly Option[] = [
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'company_website', label: 'Company website' },
  { value: 'job_portal', label: 'Job portal' },
  { value: 'referral', label: 'Referral' },
  { value: 'recruiter_or_agency', label: 'Recruiter or agency' },
  { value: 'campus', label: 'Campus' },
  { value: 'other', label: 'Other' },
];

// How many images one post can have. Mirrors POST_IMAGE_LIMIT in Backend/src/modules/posts/posts.options.ts.
export const POST_IMAGE_LIMIT = 4;

// Falls back to a readable form of the raw value, so a value added on the backend
// still displays before it's added here.
export const labelFor = (options: readonly Option[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value.replaceAll('_', ' ');
