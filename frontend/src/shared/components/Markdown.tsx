import { lazy, Suspense } from 'react';

const MarkdownBody = lazy(() => import('./MarkdownBody'));

/**
 * The text of a card, formatted. The library is loaded when the first card needs it, and until
 * then the text is shown as it was written.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <Suspense fallback={<div style={{ whiteSpace: 'pre-line' }}>{text}</div>}>
      <MarkdownBody text={text} />
    </Suspense>
  );
}
