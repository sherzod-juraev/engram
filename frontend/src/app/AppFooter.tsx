import { FileText, Info, Scale, ShieldCheck, User } from 'lucide-react';
import { Container } from 'react-bootstrap';
import { Link } from 'react-router';

import { GitHubIcon } from '../shared/components/GitHubIcon';
import site from '../shared/content/site.json';

const LINK_CLASS = 'd-inline-flex align-items-center gap-1';

/** The bar at the bottom of every page: who builds the application, its terms and where its code is. */
export function AppFooter() {
  const { author, project } = site;

  return (
    <footer className="app-footer border-top bg-body-tertiary py-3 small">
      <Container className="d-flex flex-wrap justify-content-between gap-2">
        <span className="text-body-secondary">engram, by {author.name} with Claude</span>
        <div className="d-flex flex-wrap column-gap-3 row-gap-2">
          <Link to="/about" className={LINK_CLASS}>
            <Info size={16} aria-hidden="true" />
            About
          </Link>
          <Link to="/terms" className={LINK_CLASS}>
            <FileText size={16} aria-hidden="true" />
            Terms
          </Link>
          <Link to="/privacy" className={LINK_CLASS}>
            <ShieldCheck size={16} aria-hidden="true" />
            Privacy
          </Link>
          <a href={project.repository} className={LINK_CLASS}>
            <GitHubIcon />
            Source code
          </a>
          <a href={author.github} className={LINK_CLASS}>
            <User size={16} aria-hidden="true" />
            GitHub profile
          </a>
          <a href={project.license.url} className={LINK_CLASS}>
            <Scale size={16} aria-hidden="true" />
            {project.license.name}
          </a>
        </div>
      </Container>
    </footer>
  );
}
