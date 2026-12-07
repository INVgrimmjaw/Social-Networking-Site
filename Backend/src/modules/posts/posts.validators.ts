import { z } from 'zod';
import {
  HIRING_METHOD_OTHER_MAX_LENGTH,
  HIRING_METHODS,
  OTHER_HIRING_METHOD,
  POST_IMAGE_LIMIT,
  STORY_MAX_CHARACTERS,
  STORY_MAX_WORDS,
} from './posts.options';

// Words are runs of non-space characters, the same way the frontend counts them.
export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;

// "Other details" is open-ended for now: up to 30 named fields holding text, numbers,
// true/false or lists of text. Tighten this schema once you decide the real fields.
// It's stored as JSON, so changing it needs no database migration.
const otherDetailsSchema = z
  .record(
    z.string().min(1).max(50),
    z.union([z.string().max(1000), z.number(), z.boolean(), z.array(z.string().max(200)).max(50)]),
    { error: 'Other details must be an object of named fields' },
  )
  .refine((details) => Object.keys(details).length <= 30, 'Other details can have at most 30 fields');

// One day of slack past today (UTC), so users in time zones ahead of UTC can enter their local today.
const latestAllowedDate = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export const createPostSchema = z
  .object({
    companyName: z
      .string({ error: 'Company name is required' })
      .trim()
      .min(1, 'Company name is required')
      .max(100, 'Company name must be at most 100 characters'),
    role: z
      .string({ error: 'Role is required' })
      .trim()
      .min(1, 'Role is required')
      .max(100, 'Role must be at most 100 characters'),
    hiringMethod: z.enum(HIRING_METHODS, { error: `Hiring method must be one of: ${HIRING_METHODS.join(', ')}` }),
    // What the author typed under "Please specify" for the hiring method 'other'. Ignored for the others.
    hiringMethodOther: z
      .string({ error: 'Please specify the hiring method as text' })
      .trim()
      .max(HIRING_METHOD_OTHER_MAX_LENGTH, `Please keep the hiring method to ${HIRING_METHOD_OTHER_MAX_LENGTH} characters`)
      .optional(),
    // The whole story, optional. Blank means no story.
    story: z
      .string({ error: 'Story must be text' })
      .trim()
      .max(STORY_MAX_CHARACTERS, `Your story must be at most ${STORY_MAX_CHARACTERS} characters`)
      .refine((story) => countWords(story) <= STORY_MAX_WORDS, `Your story must be at most ${STORY_MAX_WORDS} words`)
      .transform((story) => story || null)
      .optional(),
    searchStartDate: z.iso.date({ error: 'Search start date must be a date like 2026-01-31' }),
    searchEndDate: z.iso.date({ error: 'Search end date must be a date like 2026-01-31' }),
    otherDetails: otherDetailsSchema.default({}),
    // Images uploaded first with POST /api/images, in the order they should appear.
    imageIds: z
      .array(z.uuid('Each image must be the ID of an uploaded image'), { error: 'Images must be a list of image IDs' })
      .max(POST_IMAGE_LIMIT, `A post can have at most ${POST_IMAGE_LIMIT} images`)
      .refine((imageIds) => new Set(imageIds).size === imageIds.length, 'The same image is in the post twice')
      .default([]),
    // true hides the author's name and photo on this post.
    isAnonymous: z.boolean({ error: 'isAnonymous must be true or false' }).default(false),
  })
  .refine((post) => post.searchEndDate >= post.searchStartDate, 'Search end date cannot be before the start date')
  .refine((post) => post.searchEndDate <= latestAllowedDate(), 'Search end date cannot be in the future')
  .refine((post) => post.hiringMethod !== OTHER_HIRING_METHOD || !!post.hiringMethodOther, {
    message: 'Please specify the hiring method',
    path: ['hiringMethodOther'],
  })
  // Kept only for 'other', so a post never carries words that don't match its hiring method.
  .transform(({ hiringMethodOther, story, ...post }) => ({
    ...post,
    hiringMethodOther: post.hiringMethod === OTHER_HIRING_METHOD ? hiringMethodOther! : null,
    story: story ?? null,
  }));

export type CreatePostInput = z.output<typeof createPostSchema>;

// The :postId in /api/posts/:postId/... routes.
export const postParamsSchema = z.object({
  postId: z.uuid('postId must be the ID of a post'),
});
