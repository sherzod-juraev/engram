import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { setAppearance, type Appearance } from '../../shared/theme/appearance';
import { jsonResponse, mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { saveToken } from '../auth/tokenStorage';
import { SettingsPage } from './SettingsPage';
import { SettingsSync } from './SettingsSync';

const DEFAULTS: Appearance = { theme: 'system', accent: 'indigo', animations: 'system' };

const routes = [
  {
    path: '/settings',
    element: (
      <>
        <SettingsSync />
        <SettingsPage />
      </>
    ),
  },
];

describe('SettingsPage', () => {
  const fetchMock = mockApi();
  let stored: Appearance;
  let failsToSave: boolean;

  // A small server: it keeps the settings and answers like the backend.
  beforeEach(() => {
    stored = { ...DEFAULTS, theme: 'dark' };
    failsToSave = false;
    saveToken('tok');
    fetchMock.mockImplementation((_, init) => {
      const method = init?.method;
      if (method !== 'GET' && failsToSave) {
        return Promise.resolve(jsonResponse(500, { detail: 'Broken' }));
      }
      if (method === 'PATCH') {
        stored = { ...stored, ...(JSON.parse(init?.body as string) as Partial<Appearance>) };
      }
      if (method === 'DELETE') stored = DEFAULTS;
      return Promise.resolve(jsonResponse(200, stored));
    });
  });

  async function open() {
    renderWithProviders(routes, '/settings', AuthProvider);
    await screen.findByRole('group', { name: 'Theme' });
    return userEvent.setup();
  }

  function radio(group: string, name: string) {
    return within(screen.getByRole('group', { name: group })).getByRole('radio', { name });
  }

  it('shows and applies the settings of the server', async () => {
    setAppearance({ theme: 'light' });

    await open();

    expect(radio('Theme', 'Dark')).toBeChecked();
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark');
  });

  it('saves a choice at once', async () => {
    const user = await open();

    await user.click(radio('Accent color', 'Green'));

    await waitFor(() => {
      expect(stored.accent).toBe('green');
    });
    expect(radio('Accent color', 'Green')).toBeChecked();
    expect(document.documentElement).toHaveAttribute('data-accent', 'green');
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patch?.[1]?.body).toBe('{"accent":"green"}');
  });

  it('sets the defaults again', async () => {
    const user = await open();

    await user.click(screen.getByRole('button', { name: 'Set default' }));

    await waitFor(() => {
      expect(radio('Theme', 'System')).toBeChecked();
    });
    expect(stored).toEqual(DEFAULTS);
  });

  it('takes the choice back and says so when it cannot be saved', async () => {
    const user = await open();
    failsToSave = true;

    await user.click(radio('Animations', 'Off'));

    expect(await screen.findByRole('alert')).toHaveTextContent('We could not save your choice');
    await waitFor(() => {
      expect(radio('Animations', 'System')).toBeChecked();
    });
    expect(document.documentElement).toHaveAttribute('data-animations', 'system');
  });
});
