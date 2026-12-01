import { useEffect } from 'react';
import { GuestHeader } from '../../layout/GuestHeader';
import { SiteFooter } from '../../layout/SiteFooter';
import { usePublicStories } from '../stories';
import { HERO, STORIES } from './content';
import { Hero } from './Hero';
import { HowItWorks } from './HowItWorks';
import { JoinCta } from './JoinCta';
import { StoriesSection } from './StoriesSection';

// The page logged-out visitors see at /. Its text and links are in content.ts; each section is its own file.
export function LandingPage() {
  const { stories, status, error, reload } = usePublicStories(STORIES.shown);

  // Opened from another page at a section (/#how-it-works): sections only exist once the page has drawn,
  // and the stories move the ones below them, so go there now and again once the stories are in.
  useEffect(() => {
    const section = window.location.hash.slice(1);
    if (section) document.getElementById(section)?.scrollIntoView();
  }, [status]);

  return (
    <div id="top">
      <GuestHeader onLandingPage />
      <main>
        <Hero stories={stories.slice(0, HERO.storiesShown)} />
        <HowItWorks />
        <StoriesSection stories={stories} status={status} error={error} reload={reload} />
        <JoinCta />
      </main>
      <SiteFooter />
    </div>
  );
}
