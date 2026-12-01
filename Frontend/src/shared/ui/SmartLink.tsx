import { Link } from 'react-router';

// A link that may not have a destination yet: a page of the app ("/stories") goes through the router,
// a "#section" jumps down the page, a full web address opens in a new tab, and no href at all
// shows the label as plain text until there is somewhere to link to.
export type SmartLinkTarget = { label: string; href?: string };

// Used for the header and footer links in layout/site.ts.
export function SmartLink({ link, className }: { link: SmartLinkTarget; className?: string }) {
  const { label, href } = link;
  if (!href) return <span className={className}>{label}</span>;
  if (href.startsWith('/')) {
    return (
      <Link to={href} className={className}>
        {label}
      </Link>
    );
  }
  if (/^https?:\/\//.test(href)) {
    return (
      <a href={href} className={className} target="_blank" rel="noreferrer">
        {label}
      </a>
    );
  }
  return (
    <a href={href} className={className}>
      {label}
    </a>
  );
}
