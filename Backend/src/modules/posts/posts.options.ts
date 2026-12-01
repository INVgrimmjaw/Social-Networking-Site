// The allowed values for these two post fields. Edit the lists here: values are stored
// as plain text, so adding or removing one needs no database migration.
// Removing a value only stops new posts from using it; existing posts keep theirs.

export const HIRING_METHODS = [
  'referral',
  'campus_placement',
  'off_campus',
  'recruiter_reached_out',
  'internship_conversion',
  'other',
] as const;

export const APPLIED_THROUGH = [
  'linkedin',
  'company_website',
  'job_portal', // Naukri, Indeed, ...
  'referral',
  'recruiter_or_agency',
  'campus',
  'other',
] as const;

// How many images one post can have. The frontend mirrors it in Frontend/src/features/posts/options.ts.
export const POST_IMAGE_LIMIT = 4;
