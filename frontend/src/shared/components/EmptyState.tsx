import type { ReactNode } from 'react';

interface EmptyStateProps {
  /** What is empty. */
  title: string;
  /** What the user can do next. */
  children: ReactNode;
}

/** The block that stands where a list would be when there is nothing to show. */
export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <div className="text-center border border-2 rounded-3 px-3 py-5">
      <p className="h5 mb-2">{title}</p>
      <div className="text-body-secondary">{children}</div>
    </div>
  );
}
