import { describe, expect, it } from 'vitest';

import { readAppearance, setAppearance } from '../../shared/theme/appearance';
import { mockApi } from '../../shared/testing/mockApi';
import { renderWithProviders } from '../../shared/testing/renderWithProviders';
import { AuthProvider } from '../auth/AuthProvider';
import { SettingsSync } from './SettingsSync';

describe('SettingsSync', () => {
  const fetchMock = mockApi();

  it('keeps the theme and resets the rest without a login', () => {
    setAppearance({ theme: 'dark', accent: 'amber', animations: 'off' });

    renderWithProviders([{ path: '/', element: <SettingsSync /> }], '/', AuthProvider);

    expect(readAppearance()).toEqual({ theme: 'dark', accent: 'indigo', animations: 'system' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
