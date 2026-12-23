import { Monitor, Moon, Sun } from 'lucide-react';
import { Dropdown } from 'react-bootstrap';

import type { ThemeChoice } from './appearance';
import { useTheme } from './useTheme';

const OPTIONS: { choice: ThemeChoice; label: string; Icon: typeof Sun }[] = [
  { choice: 'system', label: 'System', Icon: Monitor },
  { choice: 'light', label: 'Light', Icon: Sun },
  { choice: 'dark', label: 'Dark', Icon: Moon },
];

/** The menu in the navigation bar that chooses between the system, light and dark theme. */
export function ThemeMenu() {
  const [choice, choose] = useTheme();
  // The button shows the icon of the current choice.
  const Current = OPTIONS.find((option) => option.choice === choice)?.Icon ?? Monitor;

  return (
    <Dropdown align="end">
      <Dropdown.Toggle variant="outline-secondary" size="sm" aria-label="Theme" title="Theme">
        <Current size={16} aria-hidden="true" />
      </Dropdown.Toggle>
      <Dropdown.Menu>
        {OPTIONS.map((option) => (
          <Dropdown.Item
            key={option.choice}
            as="button"
            className="d-flex align-items-center gap-2"
            active={option.choice === choice}
            aria-pressed={option.choice === choice}
            onClick={() => {
              choose(option.choice);
            }}
          >
            <option.Icon size={16} aria-hidden="true" />
            {option.label}
          </Dropdown.Item>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  );
}
