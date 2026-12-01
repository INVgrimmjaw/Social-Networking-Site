// Six example stories, posted anonymously, so the landing page and the feed have something to show.
// They are placeholders: edit them here and run `npm run seed:stories` again to replace the ones in the database.

// The account the example stories belong to. It can't log in (no password, no Google), and because every
// story is anonymous, its name never appears on them. Deleting this user removes all the example stories.
export const SEED_AUTHOR = {
  username: 'inspyrex_stories',
  email: 'stories@example.com',
  realName: 'InspyreX Stories',
};

export type SeedStory = {
  companyName: string;
  role: string;
  hiringMethod: string; // one of HIRING_METHODS in modules/posts/posts.options.ts
  hiringMethodOther?: string; // what it was, when hiringMethod is 'other' (shown instead of "Other")
  searchStartDate: string; // YYYY-MM-DD
  searchEndDate: string; // YYYY-MM-DD
  otherDetails: Record<string, string>;
  story?: string; // the whole story in the author's words (up to 2000 words); blank lines separate paragraphs
  cheers: number;
  postedHoursAgo: number; // how long before seeding it appears to have been posted
};

export const SEED_STORIES: SeedStory[] = [
  {
    companyName: 'Northwind Labs',
    role: 'Software Engineer',
    hiringMethod: 'off_campus',
    searchStartDate: '2025-06-02',
    searchEndDate: '2026-01-16',
    otherDetails: {
      'Applications sent': '300',
      'Interview rounds': '4',
      'What worked': 'No campus placements at my college. I cold-emailed recruiters, and one referral changed everything.',
    },
    cheers: 128,
    postedHoursAgo: 3,
  },
  {
    companyName: 'Brightpath AI',
    role: 'Machine Learning Engineer',
    hiringMethod: 'recruiter_reached_out',
    searchStartDate: '2025-03-10',
    searchEndDate: '2025-12-12',
    otherDetails: {
      'Final rounds lost': '4',
      'Interview rounds': '5',
      'What worked': 'After the third final-round rejection I did a mock interview every weekend. The fifth company said yes.',
    },
    cheers: 214,
    postedHoursAgo: 6,
  },
  {
    companyName: 'Cloudnest',
    role: 'Site Reliability Engineer',
    hiringMethod: 'off_campus',
    searchStartDate: '2024-11-04',
    searchEndDate: '2025-11-21',
    otherDetails: {
      'Career gap': '2 years after a layoff',
      'Certifications': 'AWS Solutions Architect',
      'What worked': 'I rebuilt my portfolio from scratch and wrote about every project I shipped.',
    },
    cheers: 97,
    postedHoursAgo: 9,
  },
  {
    companyName: 'Pixelcraft Studio',
    role: 'Product Designer',
    hiringMethod: 'other',
    hiringMethodOther: 'Design challenge',
    searchStartDate: '2025-02-10',
    searchEndDate: '2025-10-30',
    otherDetails: {
      'Applications sent': '160',
      'Case studies': '11',
      'What worked': 'Self-taught from free videos. Every rejection turned into a better case study. Fully remote now.',
    },
    cheers: 176,
    postedHoursAgo: 13,
  },
  {
    companyName: 'Ledgerly',
    role: 'Software Engineer II',
    hiringMethod: 'referral',
    searchStartDate: '2025-05-05',
    searchEndDate: '2026-02-06',
    otherDetails: {
      'Years in tech support': '6',
      'Interview rounds': '5',
      'What worked': 'I coded every night after my support shifts. Now I write the code I used to escalate.',
    },
    cheers: 143,
    postedHoursAgo: 26,
  },
  {
    companyName: 'Medisync Health',
    role: 'Full-Stack Developer',
    hiringMethod: 'off_campus',
    searchStartDate: '2025-04-01',
    searchEndDate: '2025-12-01',
    otherDetails: {
      'Previous career': 'Nurse',
      'Bootcamp': 'At 31',
      'What worked': 'Eight months of searching after a bootcamp. I built tools for the ward I used to work on.',
    },
    cheers: 251,
    postedHoursAgo: 40,
  },
];
