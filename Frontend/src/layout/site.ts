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
  join: { label: 'Share your story', href: '/register' },
};

export const FOOTER = {
  tagline: 'Where people share the stories behind their wins — and help the next person get there.',
  columns: [
    {
      // Careers comes back here, as { label: 'Careers', href: '...' }, when there are openings.
      title: 'Company',
      links: [{ label: 'About' }, { label: 'Press' }, { label: 'Contact' }],
    },
  ] satisfies { title: string; links: SmartLinkTarget[] }[],
  copyright: `© ${new Date().getFullYear()} ${APP_NAME}. Made for everyone who never gave up.`,
  // Add each href (the full https:// address) when the account exists.
  socials: [{ label: 'Instagram' }, { label: 'X' }, { label: 'LinkedIn' }, { label: 'YouTube' }] satisfies SmartLinkTarget[],
};
