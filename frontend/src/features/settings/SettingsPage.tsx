import { Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, Button, Card, Spinner, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';

import { ACCENTS, THEMES, type Appearance } from '../../shared/theme/appearance';
import { useChangeSettings } from './useChangeSettings';
import { useSettings } from './useSettings';

const THEME_OPTIONS = {
  system: { label: 'System', Icon: Monitor },
  light: { label: 'Light', Icon: Sun },
  dark: { label: 'Dark', Icon: Moon },
};

const ACCENT_LABELS = { indigo: 'Indigo', green: 'Green', rose: 'Rose', amber: 'Amber' };

interface ChoiceProps<T extends string> {
  title: string;
  hint: string;
  name: keyof Appearance;
  value: T;
  options: { value: T; content: ReactNode }[];
  onChange: (value: T) => void;
}

/** One setting: a row of radio buttons that look like a button group. */
function Choice<T extends string>({ title, hint, name, value, options, onChange }: ChoiceProps<T>) {
  const titleId = `settings-${name}`;

  return (
    <Card className="mb-3">
      <Card.Body>
        <h2 className="h5" id={titleId}>
          {title}
        </h2>
        <p className="text-body-secondary small">{hint}</p>
        <ToggleButtonGroup
          type="radio"
          name={name}
          value={value}
          onChange={onChange}
          aria-labelledby={titleId}
          className="settings-choices"
        >
          {options.map((option) => (
            <ToggleButton
              key={option.value}
              id={`${titleId}-${option.value}`}
              value={option.value}
              variant="outline-primary"
              className="d-inline-flex align-items-center gap-2"
            >
              {option.content}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Card.Body>
    </Card>
  );
}

/** A column in the middle of the page: the controls are short and would be lost on a wide screen. */
function Column({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto" style={{ maxWidth: '36rem' }}>
      <h1 className="mb-4">Settings</h1>
      {children}
    </div>
  );
}

/** The settings of the appearance. Every choice is saved at once. */
export function SettingsPage() {
  const { data, error, isPending, refetch } = useSettings();
  const change = useChangeSettings();

  if (isPending) {
    return (
      <Column>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading settings...</span>
        </Spinner>
      </Column>
    );
  }

  if (data === undefined) {
    return (
      <Column>
        <Alert variant="danger">
          <p>We could not load your settings: {error?.message ?? 'unknown error'}.</p>
          <Button variant="outline-danger" onClick={() => void refetch()}>
            Try again
          </Button>
        </Alert>
      </Column>
    );
  }

  return (
    <Column>
      {change.isError && (
        <Alert variant="danger">We could not save your choice: {change.error.message}.</Alert>
      )}
      <Choice
        title="Theme"
        hint="System follows the setting of your device."
        name="theme"
        value={data.theme}
        options={THEMES.map((theme) => {
          const { label, Icon } = THEME_OPTIONS[theme];
          return {
            value: theme,
            content: (
              <>
                <Icon size={16} aria-hidden="true" />
                {label}
              </>
            ),
          };
        })}
        onChange={(theme) => {
          change.mutate({ theme });
        }}
      />
      <Choice
        title="Accent color"
        hint="The color of buttons and links."
        name="accent"
        value={data.accent}
        options={ACCENTS.map((accent) => ({
          value: accent,
          content: (
            <>
              <span className={`accent-dot accent-dot-${accent}`} aria-hidden="true" />
              {ACCENT_LABELS[accent]}
            </>
          ),
        }))}
        onChange={(accent) => {
          change.mutate({ accent });
        }}
      />
      <Choice
        title="Animations"
        hint="System follows the reduced motion setting of your device."
        name="animations"
        value={data.animations}
        options={[
          { value: 'system', content: 'System' },
          { value: 'off', content: 'Off' },
        ]}
        onChange={(animations) => {
          change.mutate({ animations });
        }}
      />
      <Button
        variant="outline-secondary"
        className="d-inline-flex align-items-center gap-2"
        onClick={() => {
          change.mutate('reset');
        }}
      >
        <RotateCcw size={16} aria-hidden="true" />
        Set default
      </Button>
    </Column>
  );
}
