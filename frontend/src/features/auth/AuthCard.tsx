import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from 'react-bootstrap';

import styles from './AuthCard.module.css';

interface AuthCardProps {
  title: string;
  /** The icon above the title. It repeats the title, so screen readers skip it. */
  icon: LucideIcon;
  children: ReactNode;
}

/** The frame of the register page and of the login page: a small card in the middle. */
export function AuthCard({ title, icon: Icon, children }: AuthCardProps) {
  return (
    <Card className={`mx-auto shadow-sm ${styles.card ?? ''}`}>
      <Card.Body className="p-4">
        <div className="text-center mb-4">
          <span
            className={`d-inline-flex rounded-circle bg-primary-subtle text-primary-emphasis p-3 mb-2 ${styles.icon ?? ''}`}
          >
            <Icon size={28} aria-hidden="true" />
          </span>
          <h1 className="h3 mb-0">{title}</h1>
        </div>
        {children}
      </Card.Body>
    </Card>
  );
}
