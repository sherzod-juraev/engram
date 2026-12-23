import { Dropdown } from 'react-bootstrap';

import type { ThemeChoice } from './theme';
import { useTheme } from './useTheme';

const OPTIONS: { choice: ThemeChoice; label: string }[] = [
  { choice: 'system', label: 'System' },
  { choice: 'light', label: 'Light' },
  { choice: 'dark', label: 'Dark' },
];

/** The menu in the navigation bar that chooses between the system, light and dark theme. */
export function ThemeMenu() {
  const [choice, choose] = useTheme();

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="outline-secondary" size="sm">
        Theme
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {OPTIONS.map((option) => (
          <Dropdown.Item
            key={option.choice}
            as="button"
            active={option.choice === choice}
            aria-pressed={option.choice === choice}
            onClick={() => {
              choose(option.choice);
            }}
          >
            {option.label}
          </Dropdown.Item>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}
