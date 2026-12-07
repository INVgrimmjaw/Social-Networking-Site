// Six example stories, each by its own made-up person and posted anonymously, so the landing page and the
// feed have something to show. Five of them include a long story written in the author's words.
// They are placeholders: edit them here and run `npm run seed:stories` again to replace the ones in the database.

// A made-up person with an account of their own. Nobody can log in as them: no password, no Google, and an
// example.com email no one can receive mail at. Their stories are anonymous, so their name never shows.
// Renaming or removing one? Put the old one in RETIRED_SEED_AUTHORS, so seeding deletes that account.
export type SeedAuthor = {
  username: string; // 3-30 characters: letters, numbers, _ or . (the same rule as signing up)
  email: string;
  realName: string;
};

// Made-up accounts this file no longer uses. Seeding deletes them and their stories.
export const RETIRED_SEED_AUTHORS: Pick<SeedAuthor, 'username' | 'email'>[] = [
  { username: 'inspyrex_stories', email: 'stories@example.com' }, // once the author of every example story
];

export type SeedStory = {
  author: SeedAuthor;
  companyName: string;
  role: string;
  hiringMethod: string; // one of HIRING_METHODS in modules/posts/posts.options.ts
  hiringMethodOther?: string; // what it was, when hiringMethod is 'other' (shown instead of "Other")
  searchStartDate: string; // YYYY-MM-DD
  searchEndDate: string; // YYYY-MM-DD
  otherDetails: Record<string, string>;
  story?: string; // the whole story in the author's words (up to 2000 words); blank lines separate paragraphs
  cheers: number; // the count it starts with; cheers from real users add to it
  postedHoursAgo: number; // how long before seeding it appears to have been posted
};

export const SEED_STORIES: SeedStory[] = [
  {
    author: { username: 'rohan.verma', email: 'rohan.verma@example.com', realName: 'Rohan Verma' },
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
    story: `My college didn't have a placement cell worth the name. When the final-year list of "companies visiting campus" came out, it had two names on it, and neither was hiring software engineers. Most of my batch went for government exams or a master's. I wanted to write code for a living, so in June I made a spreadsheet and started applying.

The spreadsheet had columns for company, role, date applied, and "heard back". For the first two months the last column was almost entirely empty. I applied through job portals because that's what everyone said to do, and I learned quickly that a résumé from a college nobody has heard of gets filtered out before a human ever reads it. By August I had sent more than a hundred applications and had exactly one phone screen, which ended when they asked which tier my college was.

So I changed what I was doing. I stopped applying to everything and started picking twenty companies a week whose products I actually used. For each one I found an engineer or recruiter on LinkedIn and wrote a short, honest note: who I was, one project I'd built that was relevant to what they did, and a link to the code. No "dear sir", no attachments, three sentences. Most people never replied. Some replied just to say they couldn't help. A few said "send me your résumé", and two turned into interviews.

I failed both. One was a live coding round where I panicked and forgot how to reverse a linked list, something I could do in my sleep. The other was a system design round I had no business attempting. I wrote down every question I couldn't answer and studied those first. That list became my real syllabus.

In November, a backend engineer at Northwind Labs replied to my message. She'd looked at a small queueing library I'd written and asked how I'd handled retries. We ended up on a forty-minute call about it, and at the end she said she'd refer me. That referral got my résumé in front of a person instead of a filter.

There were four rounds: a take-home, a pairing session, system design (I'd practised by then), and a long conversation with the team lead about what I wanted to learn. The offer came on the 16th of January. I had sent three hundred applications. One message, written the right way to the right person, did what the other two hundred and ninety-nine couldn't.

If your college doesn't open doors for you, you can still knock on them yourself. Just knock on fewer, and knock properly.`,
    cheers: 52,
    postedHoursAgo: 3,
  },
  {
    author: { username: 'meera.iyer', email: 'meera.iyer@example.com', realName: 'Meera Iyer' },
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
    story: `There's a particular kind of email you start to recognise after a while. It opens with "Thank you so much for your time" and the word "unfortunately" arrives in the second sentence. I got four of those this year, and every one of them came after a final round.

On paper I was a strong candidate. Two years as a data analyst, a master's in machine learning finished part-time, a couple of models in production at my old job. I got through résumé screens without much trouble. I passed the coding rounds. I did fine on the ML theory questions. And then, in the last round, I would lose it.

The first time, I told myself it was bad luck. The interviewer seemed distracted, and maybe the team had an internal candidate. The second time, the feedback was polite and vague: "We went with someone with more production experience." The third time, a recruiter was kind enough to be honest. She said the panel liked me, but when they pushed on my design choices I got defensive, and when I didn't know something I talked around it instead of saying so.

That one hurt, because I knew she was right.

So I stopped preparing for final rounds by reading more papers. I booked mock interviews instead, every Saturday morning, with anyone who would do it: friends at other companies, strangers from an online community, a former manager who agreed to grill me over video calls. I asked them to interrupt me, disagree with me, and ask the follow-up question I was hoping they wouldn't. I recorded the sessions and watched them back, which was miserable and extremely useful. I could see the exact moment I started over-explaining.

I practised three sentences until they felt natural: "I don't know, but here's how I'd find out." "That's a fair point, let me rethink that." "Can I ask what you'd consider a good answer here?"

The fourth final round still ended in a no. But for the first time the feedback said "strong communication", and I took that as proof the Saturdays were working.

In October a recruiter from Brightpath AI messaged me out of the blue. They'd seen a write-up I'd posted about evaluating ranking models. Five rounds later I was in a final again, and this time when the lead engineer told me my approach wouldn't scale, I said, "You're probably right. What would you change?" We spent twenty minutes redesigning it together. It felt like a conversation, not a test.

The offer came in December. If you keep falling at the last step, it might not be what you know. It might be how you sound when someone pushes back.`,
    cheers: 72,
    postedHoursAgo: 6,
  },
  {
    author: { username: 'daniel.brooks', email: 'daniel.brooks@example.com', realName: 'Daniel Brooks' },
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
    story: `I was laid off on a Tuesday, in a fifteen-minute video call with someone from HR I had never met. Two hundred of us went that week. I'd been a systems administrator for six years, and I assumed I'd find something within a couple of months.

It took me two years.

The first few months were the usual: applications, a handful of interviews, a couple of near misses. Then my father got sick, and I moved back home to help look after him. Job hunting stopped. For more than a year my days were hospital visits, medicines and paperwork. I don't regret a single day of it. But when things settled and I opened my laptop again, my résumé had a gap you could drive a truck through, and the job I used to do had changed underneath me. Everything was cloud and containers and infrastructure as code. Interviewers asked about tools I had only read about.

The first applications after the gap went nowhere. One recruiter told me straight out that "a two-year gap is a red flag for most hiring managers". I spent a bad week believing her.

Then I decided that if the gap was going to be a question in every interview, I would give it a good answer. I studied for the AWS Solutions Architect certification, not because a certificate gets you hired, but because it gave my learning a structure and a deadline. And I built things. Real things, small but complete: a monitoring stack for my cousin's online shop, an automated backup system, a self-healing setup for a tiny game server my nephew and his friends play on.

Most importantly, I wrote about every one of them. What I built, what broke, how I found out, what I'd do differently. Those posts became my new portfolio. When interviewers asked about the gap, I told them the truth in two sentences and then said, "Here's what I've been building since." The conversation would move to the posts, and the gap stopped mattering.

Cloudnest found me through one of those write-ups, an article about debugging a disk that kept filling up at 3 a.m. The interviewer had read it before the call and wanted to talk about it. The SRE role came through in November, almost exactly two years after that fifteen-minute call.

If you're sitting with a gap on your résumé because life happened, it doesn't have to be the end of the story. Make it a chapter you can explain, then show what came after.`,
    cheers: 47,
    postedHoursAgo: 9,
  },
  {
    author: { username: 'sana.qureshi', email: 'sana.qureshi@example.com', realName: 'Sana Qureshi' },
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
    story: `I don't have a design degree. I have a commerce degree, three years of experience in a bank's back office, and an embarrassing number of hours watching free design videos on my phone during my commute.

It started with a bad app. Our bank's internal tool for processing loan documents was so confusing that new joiners took weeks to learn it. One weekend, out of frustration, I sketched how I thought it should work. A senior colleague saw the sketches and said, "You know this is an actual job, right?" I didn't, really. That evening I searched "how to become a UX designer" and fell down a rabbit hole I never climbed out of.

For a year I learned on nights and weekends. Free courses, free tools, design breakdowns on video, and a lot of copying good apps screen by screen to understand why they worked. In February I felt ready enough to start applying.

I wasn't ready. My first portfolio had three projects, all redesigns of famous apps, all very pretty and all completely shallow. The rejections came fast, and the few that included feedback said the same thing: "We can't see your process."

So I started treating every rejection as a brief. When a company turned me down, I'd pick a real problem in their product and do a proper case study on it: talk to users (usually friends and family who used the app), find out what was actually going wrong, sketch, test, iterate, and write it all up, including the ideas that failed. By the summer I had eleven case studies. The early ones were rough. The later ones were good, and I could feel the difference.

I applied to a hundred and sixty places in total. Pixelcraft Studio didn't ask for a résumé at first. They posted an open design challenge: improve the onboarding of a budgeting app, one week, submit your process. I spent every evening of that week on it. I interviewed six people about how they track money, found that most of them gave up on budgeting apps on day two, and designed an onboarding that got people to their first useful insight in under a minute.

They invited me to present it. The design lead asked hard questions, and for once I had answers, because I'd done the work instead of just making it look nice.

I signed in late October. The role is fully remote, which means I now redesign apps from the same desk where I used to watch tutorials at midnight. If you're teaching yourself, show your thinking, not just your screens. That's what gets you through the door.`,
    cheers: 61,
    postedHoursAgo: 13,
  },
  {
    author: { username: 'kiran.rao', email: 'kiran.rao@example.com', realName: 'Kiran Rao' },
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
    cheers: 58,
    postedHoursAgo: 26,
  },
  {
    author: { username: 'grace.thomas', email: 'grace.thomas@example.com', realName: 'Grace Thomas' },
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
    story: `For eight years I was a nurse on a busy medical ward. I loved the patients and I loved my team, but I'd started to dread the software. We charted on a system that froze twice a shift, handed over using printed sheets that were out of date by the time we read them, and tracked bed availability on a whiteboard someone always forgot to update. I used to joke that I spent more time fighting the computer than caring for people. Then one night I realised it wasn't a joke.

At 31 I quit and joined a coding bootcamp. My family thought I'd lost my mind. Nursing is a safe career; tech felt like a gamble with my savings. The bootcamp was sixteen weeks of the hardest learning I've ever done, and I've done pharmacology exams. I was the oldest person in my cohort and the only one who had never written a line of code before day one.

Finishing the bootcamp was the easy part. The job search took eight months.

Hundreds of bootcamp graduates were applying for the same junior roles, and many of them had computer science degrees as well. My résumé said "nurse" for eight years and "developer" for sixteen weeks. Most companies never replied. A few interviewers seemed puzzled about why I'd left a "good job". One asked if I'd go back to nursing when it got hard. I said no, and I meant it, but I went home and cried anyway.

Around month four, a friend still on the ward complained that their shift handover sheet was a mess again. I asked if I could try to fix it. Over a few weekends I built a small web app that pulled the information they actually needed into one clean, printable page. They used it. Then I built a simple bed tracker. Then a reminder tool for medication rounds. These weren't impressive in a technical sense, but they were real software used by real people, built by someone who knew exactly what those people needed.

That changed my interviews. Instead of explaining why a nurse wanted to code, I could show what a nurse who codes can build. When Medisync Health interviewed me, the panel spent half the time asking about the handover tool. One of them had been a pharmacist before moving into product. She understood immediately.

I started in December as a full-stack developer, building software for hospitals. My old career isn't something I left behind; it's the reason I'm good at this one. If you're switching careers, don't hide where you came from. It might be your biggest advantage.`,
    cheers: 66,
    postedHoursAgo: 40,
  },
];
