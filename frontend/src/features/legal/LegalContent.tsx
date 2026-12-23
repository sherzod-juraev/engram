import type { LegalDocument } from './types';

/** The version date and the sections of one document, without its title. */
export function LegalContent({ document, version }: { document: LegalDocument; version: string }) {
  return (
    <>
      <p className="text-body-secondary">
        Version <time dateTime={version}>{version}</time>
      </p>
      {document.sections.map((section) => (
        <section key={section.heading} className="mt-4">
          <h2 className="h5">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
      ))}
    </>
  );
}
