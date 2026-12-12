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
  text: `Months of applications, rejections and interview rounds — and then the yes. ${APP_NAME} is where people share the story of how they got there, and cheer each other on so the next person finds their way too.`,
  primary: { label: 'Share your story', href: '/login' }, // the login page links to creating an account
  secondary: { label: 'Explore stories', href: '#stories' },
  proof: {
    title: 'Join people who never gave up',
    text: 'and share the stories behind their wins',
    people: [
      { initials: 'PK', tone: 'gold' },
      { initials: 'SR', tone: 'silver' },
      { initials: 'AH', tone: 'forest' },
      { initials: 'NJ', tone: 'green' },
    ] satisfies { initials: string; tone: AvatarTone }[],
  },
  // The newest stories, shown overlapping beside the headline.
  storiesShown: 3,
};

export const HOW_IT_WORKS = {
  eyebrow: 'How it works',
  titleLines: ['Three steps from', 'your story to someone’s inspiration.'],
  steps: [
    {
      title: 'Share your story',
      text: 'Post your role, company and the real journey — how many applications, rounds and months it took.',
    },
    {
      title: 'Find your people',
      text: 'Follow people whose journeys speak to you, and message them once they accept.',
    },
    {
      title: 'Pay it forward',
      text: 'Share the prep plan, resources and referrals that worked, so the next person gets there faster.',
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
  emptyAction: { label: 'Share your story', href: '/login' },
};

export const JOIN = {
  titleLines: ['Your story could be the reason', 'someone'], // followed by the gold titleAccent
  titleAccent: 'doesn’t give up.',
  text: 'Still searching? Every story here started with rejections. Already hired? Share how you did it.',
  primary: { label: 'Share your story — it’s free', href: '/login' },
  secondary: { label: 'Browse stories', href: '/stories' },
};
