import { useEffect, useState } from 'react';
import { Form } from 'react-bootstrap';

import { MAX_SEARCH_LENGTH } from './api';

/** How long the user must stop typing before the search is sent. */
const DELAY_MS = 300;

interface SearchBoxProps {
  /** The search that is in force. */
  value: string;
  onSearch: (value: string) => void;
}

/** The search field. It waits for a pause in the typing, so that not every letter is a request. */
export function SearchBox({ value, onSearch }: SearchBoxProps) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);

  // The search can change without typing, for example with the Back button. The field follows.
  if (value !== shown) {
    setShown(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => {
    const search = text.trim();
    if (search === value) return undefined;
    const timer = setTimeout(() => {
      onSearch(search);
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value, onSearch]);

  return (
    <Form.Control
      type="search"
      aria-label="Search by email or name"
      placeholder="Search by email or name"
      maxLength={MAX_SEARCH_LENGTH}
      value={text}
      onChange={(event) => {
        setText(event.target.value);
      }}
    />
  );
}
