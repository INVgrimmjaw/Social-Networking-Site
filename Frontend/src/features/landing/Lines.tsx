import { Fragment } from 'react';

// Text broken into lines where the design breaks it. A line that doesn't fit still wraps on its own.
export function Lines({ lines }: { lines: readonly string[] }) {
  return lines.map((line, index) => (
    <Fragment key={index}>
      {index > 0 && <br />}
      {line}
    </Fragment>
  ));
}
