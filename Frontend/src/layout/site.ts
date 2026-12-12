import { APP_NAME } from '../config';
import type { SmartLinkTarget } from '../shared/ui/SmartLink';

// The links and text that every page's header and footer share. Edit them here.
// A link without an href shows as plain text until its page exists.

// The header for visitors who aren't logged in (landing, stories, login and sign-up pages).
// `section` is the id of a section on the landing page.
export const GUEST_HEADER = {
  nav: [
    { label: 'Stories', section: 'stories' },
    { label: 'How it works', section: 'how-it-works' },
    { label: 'Community', section: 'community' },
  ],
  logIn: { label: 'Log in', href: '/login' },
  // Like Log in, it opens the login page, which links to creating an account.
  join: { label: 'Share your story', href: '/login' },
};

export const FOOTER = {
  tagline: 'Where people share the stories behind their wins — and help the next person get there.',
  // First in the footer's bottom row, before the social links. It opens the Contact box (features/contact),
  // whose wording is in that folder's options.ts.
  contact: 'Contact',
  copyright: `© ${new Date().getFullYear()} ${APP_NAME}. Made for everyone who never gave up.`,
  // Full https:// addresses open in a new tab. A link without an href shows as plain text.
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/insp.yrex/' },
    { label: 'X', href: 'https://x.com/inspyrex' },
    { label: 'YouTube', href: 'https://www.youtube.com/channel/UCmvuvDt3Vak4pe1I8H3gwBQ' },
  ] satisfies SmartLinkTarget[],
};
