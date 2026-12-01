import { APP_NAME } from '../../config';

// Everything the landing page says, in one place: edit its text and links here. The components only lay it out.
// The stories on it come from the database (the anonymous ones). The header and footer are shared by
// every page: their text is in src/layout/site.ts.

// The colors an initials badge can have.
export type AvatarTone = 'green' | 'gold' | 'forest' | 'silver';

export const HERO = {
  badge: '1,240 stories shared this month',
  titleLines: ['Every hard-won', 'story', 'deserves a'], // followed by the gold titleAccent
  titleAccent: 'stage.',
  text: `Months of applications, rejections and interview rounds — and then the offer letter. ${APP_NAME} is where developers, designers and data folks celebrate landing their tech job, and show the next job-seeker the path that worked.`,
  primary: { label: 'Share your story', href: '/register' },
  secondary: { label: 'Explore stories', href: '#stories' },
  proof: {
    title: 'Join 85,000+ tech job-seekers',
    text: 'who turned rejections into offer letters',
    people: [
      { initials: 'PK', tone: 'gold' },
      { initials: 'SR', tone: 'silver' },
      { initials: 'AH', tone: 'forest' },
      { initials: 'NJ', tone: 'green' },
    ] satisfies { initials: string; tone: AvatarTone }[],
  },
  toast: '+120 cheers just now',
  // The newest stories, shown overlapping beside the headline.
  storiesShown: 3,
};

export const HOW_IT_WORKS = {
  eyebrow: 'How it works',
  titleLines: ['Three steps from', 'offer letter to inspiration.'],
  steps: [
    {
      title: 'Share your story',
      text: 'Post your role, company and the real journey — how many applications, rounds and months it took.',
    },
    {
      title: 'Get verified as a hire',
      text: 'Upload your offer letter (we hide the salary) to earn the gold Verified Hire badge and climb the wall.',
    },
    {
      title: 'Pay it forward',
      text: 'Share the prep plan, resources and referrals that worked, so the next job-seeker gets there faster.',
    },
  ],
};

export const STORIES = {
  eyebrow: 'Stories',
  title: 'This week’s stories.',
  label: 'All stories',
  shown: 6,
  viewAll: { label: 'View all stories', href: '/stories' },
  empty: 'No stories yet. Yours could be the first.',
  emptyAction: { label: 'Share your story', href: '/register' },
};

export const JOIN = {
  titleLines: ['Your offer letter could be the reason', 'someone'], // followed by the gold titleAccent
  titleAccent: 'doesn’t give up.',
  text: 'Still searching? Every story here started with rejections. Already hired? Share how you did it.',
  primary: { label: 'Share your story — it’s free', href: '/register' },
  secondary: { label: 'Browse stories', href: '/stories' },
};
