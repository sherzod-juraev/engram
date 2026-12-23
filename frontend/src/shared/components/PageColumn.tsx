import type { ReactNode } from 'react';

interface PageColumnProps {
  title: string;
  children: ReactNode;
}

/**
 * A page as a column in the middle of the window, for short controls that would be lost on a wide
 * screen. The text inside stays aligned to the left.
 */
export function PageColumn({ title, children }: PageColumnProps) {
  return (
    <div className="mx-auto" style={{ maxWidth: '36rem' }}>
      <h1 className="mb-4">{title}</h1>
      {children}
    </div>
  );
}
