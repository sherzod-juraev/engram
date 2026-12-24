import { Card } from 'react-bootstrap';
import { Link } from 'react-router';

import { useAuth } from '../auth/AuthContext';
import { useRegistrationOpen } from '../auth/useRegistrationOpen';
import { ForgettingCurve } from './ForgettingCurve';
import styles from './HomePage.module.css';

const FEATURES = [
  {
    title: 'Your own cards',
    text: 'Turn what you study into questions and answers, grouped into decks.',
  },
  {
    title: 'The right day',
    text: 'The SM-2 algorithm brings hard cards back sooner and lets easy ones wait longer.',
  },
  {
    title: 'Quick reviews',
    text: 'With a keyboard, press Space to see the answer and 1 to 4 to grade it.',
  },
];

const STEPS = [
  { title: 'Make a deck', text: 'A deck holds the cards of one subject.' },
  { title: 'Add cards', text: 'A question on the front, the answer on the back.' },
  { title: 'Review and grade', text: 'Your grade decides when the card comes back.' },
];

/** The landing page: what the name means, what the application does and where to start. */
export function HomePage() {
  const { token } = useAuth();
  const registrationOpen = useRegistrationOpen(token === null);
  // A visitor has no decks yet, so the start is the registration, or the log in when it is closed.
  const start = token !== null ? '/decks' : registrationOpen ? '/register' : '/login';

  return (
    <div className="d-flex flex-column gap-5 py-lg-4">
      <section className="row gy-5 gx-4 gx-lg-5 align-items-center">
        <div className="col-lg-6">
          <h1 className={`fw-bold mb-3 ${styles.headline}`}>Remember what you learn.</h1>
          <p className="lead text-body-secondary mb-4">
            Review at the moment you are about to forget.
          </p>
          <div className="d-flex flex-wrap gap-2">
            <Link to={start} className="btn btn-primary btn-lg">
              Get started
            </Link>
            <Link to="/about" className="btn btn-outline-primary btn-lg">
              About the project
            </Link>
          </div>
        </div>
        <div className="col-lg-6">
          <ForgettingCurve />
        </div>
      </section>

      <section className="pt-4">
        <div className={styles.rise}>
          <h2 className="fw-bold">What is an engram?</h2>
          <p className="lead text-body-secondary col-lg-8">
            In neuroscience, an engram is the physical trace that a memory leaves in the brain. This
            application helps you make that trace last.
          </p>
        </div>
        <div className={styles.columns}>
          {FEATURES.map((feature) => (
            <Card key={feature.title} className={`bg-body-tertiary ${styles.rise}`}>
              <Card.Body className="p-4">
                <h3 className="h5">{feature.title}</h3>
                <p className="mb-0 text-body-secondary">{feature.text}</p>
              </Card.Body>
            </Card>
          ))}
        </div>
      </section>

      <section className={styles.rise}>
        <h2 className="h3 fw-bold mb-3">How it works</h2>
        <ol className={`list-unstyled mb-0 ${styles.columns}`}>
          {STEPS.map((step, index) => (
            <li key={step.title} className="border rounded-3 p-4">
              <span className={`fw-bold ${styles.number}`}>{index + 1}</span>
              <h3 className="h5 mt-2">{step.title}</h3>
              <p className="mb-0 text-body-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
