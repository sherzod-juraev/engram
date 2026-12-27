import ReactMarkdown, { type Components } from 'react-markdown';
import remarkBreaks from 'remark-breaks';

/**
 * A heading of a card is smaller than the headings of the page, and never a first or second level
 * one, so that the outline of the page stays right. Images are not shown, only their text. A link
 * opens a new tab, so a review is not lost.
 */
const COMPONENTS: Components = {
  h1: 'h3',
  h2: 'h4',
  h3: 'h5',
  h4: 'h6',
  h5: 'h6',
  img: ({ alt }) => <>{alt}</>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

/**
 * Markdown as React elements. HTML in the text stays text, because react-markdown never runs it,
 * and it removes dangerous addresses such as `javascript:` from links.
 */
export default function MarkdownBody({ text }: { text: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[remarkBreaks]} components={COMPONENTS}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
