import { useState, type MouseEvent } from 'react';
import { Alert, Button, Form, Modal } from 'react-bootstrap';
import { Link } from 'react-router';

import { LegalContent } from './LegalContent';
import type { LegalKind } from './types';
import { useLegalDocuments } from './useLegalDocuments';

interface TermsConsentProps {
  /** The version that the user accepted, or null while the box is empty. */
  acceptedVersion: string | null;
  onChange: (acceptedVersion: string | null) => void;
}

/**
 * The checkbox of the register page, with links that show the documents over the page.
 *
 * The box is checked only while the accepted version is the loaded one. When the documents
 * change, it is empty again without any further code. Only the user checks it.
 */
export function TermsConsent({ acceptedVersion, onChange }: TermsConsentProps) {
  const { data, error, refetch } = useLegalDocuments();
  const [open, setOpen] = useState<LegalKind | null>(null);
  const document = open === null ? undefined : data?.[open];

  /**
   * A plain click shows the document here, so that the typed email and password stay. A click
   * with Ctrl, Shift or the like is left to the browser, which opens the page of the document.
   */
  function show(kind: LegalKind, event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    setOpen(kind);
  }

  function link(kind: LegalKind, text: string) {
    return (
      <Link
        to={`/${kind}`}
        // A link inside a sentence is underlined, so that colour is not its only mark.
        className="text-decoration-underline"
        onClick={(event) => {
          show(kind, event);
        }}
      >
        {text}
      </Link>
    );
  }

  if (data === undefined && error !== null) {
    return (
      <Alert variant="danger">
        <p>We could not load the terms, so an account cannot be created now.</p>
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
    );
  }

  return (
    <>
      <Form.Check type="checkbox" id="accept-terms" className="mb-3">
        <Form.Check.Input
          type="checkbox"
          required
          disabled={data === undefined}
          checked={data !== undefined && acceptedVersion === data.version}
          onChange={(event) => {
            onChange(event.target.checked ? (data?.version ?? null) : null);
          }}
        />
        <Form.Check.Label>
          I accept the {link('terms', 'Terms of Service')} and the{' '}
          {link('privacy', 'Privacy Policy')}.
        </Form.Check.Label>
      </Form.Check>

      <Modal
        show={document !== undefined}
        onHide={() => {
          setOpen(null);
        }}
        scrollable
        size="lg"
        aria-labelledby="legal-modal-title"
      >
        {document !== undefined && data !== undefined && (
          <>
            <Modal.Header closeButton>
              <Modal.Title id="legal-modal-title" as="h2" className="h4">
                {document.title}
              </Modal.Title>
            </Modal.Header>
            <Modal.Body>
              <LegalContent document={document} version={data.version} />
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                onClick={() => {
                  setOpen(null);
                }}
              >
                Close
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </>
  );
}
