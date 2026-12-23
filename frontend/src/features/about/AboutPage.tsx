import type { ReactNode } from 'react';
import { Card } from 'react-bootstrap';

import { GitHubIcon } from '../../shared/components/GitHubIcon';
import site from '../../shared/content/site.json';

/** One titled block of the page. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="mb-3">
      <Card.Body>
        <h2 className="h5">{title}</h2>
        {children}
      </Card.Body>
    </Card>
  );
}

/**
 * What the application is and who builds it. The headings are here; the personal texts and the
 * links come from site.json, so they change without a change of the code.
 */
export function AboutPage() {
  const { author, project, about } = site;
  const { role, university, years } = about.education;

  return (
    <>
      <h1 className="mb-4">About</h1>
      <Section title="The project">
        <p className="mb-0">{about.summary}</p>
      </Section>
      <Section title="Who builds it">
        <p>
          I am {author.name}, {role}, <a href={university.url}>{university.name}</a> ({years}).
        </p>
        {about.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </Section>
      <Section title="Open source">
        <p className="mb-0">
          The code is public under the {project.license.name} license.{' '}
          <a href={project.repository} className="d-inline-flex align-items-center gap-1">
            <GitHubIcon />
            Source code on GitHub
          </a>
        </p>
      </Section>
      <Section title="Built with">
        <p className="mb-0">{about.builtWith}</p>
      </Section>
    </>
  );
}
