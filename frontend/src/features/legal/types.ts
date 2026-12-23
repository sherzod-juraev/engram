/** One part of a document: a heading and paragraphs of plain text. */
export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  sections: LegalSection[];
}

/** Both documents and the version that they share, as GET /legal gives them. */
export interface LegalRead {
  /** The date of the last change, written as YYYY-MM-DD. */
  version: string;
  terms: LegalDocument;
  privacy: LegalDocument;
}

/** The name of a document in LegalRead. */
export type LegalKind = 'terms' | 'privacy';
