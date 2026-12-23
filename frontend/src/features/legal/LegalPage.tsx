import { Alert, Button, Spinner } from 'react-bootstrap';

import type { LegalKind } from './types';
import { useLegalDocuments } from './useLegalDocuments';

/** The heading while the document is loading or cannot be loaded. */
const TITLES: Record<LegalKind, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
};

/** One legal document with the date of its version. The text comes from the backend. */
export function LegalPage({ kind }: { kind: LegalKind }) {
  const { data, error, isPending, refetch } = useLegalDocuments();

  if (isPending) {
    return (
      <>
        <h1 className="mb-4">{TITLES[kind]}</h1>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading the document...</span>
        </Spinner>
      </>
    );
  }

  if (data === undefined) {
    return (
      <>
        <h1 className="mb-4">{TITLES[kind]}</h1>
        <Alert variant="danger">
          <p>We could not load the document: {error?.message ?? 'unknown error'}.</p>
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => {
              void refetch();
            }}
          >
            Try again
          </Button>
        </Alert>
      </>
    );
  }

  const { title, sections } = data[kind];

  return (
    // A narrow column, because long lines are hard to read.
    <article className="col-lg-9 col-xl-8">
      <h1 className="mb-2">{title}</h1>
      <p className="text-body-secondary">
        Version <time dateTime={data.version}>{data.version}</time>
      </p>
      {sections.map((section) => (
        <section key={section.heading} className="mt-4">
          <h2 className="h5">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
