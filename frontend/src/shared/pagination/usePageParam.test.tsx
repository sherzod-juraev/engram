import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';

import { parsePage, usePageParam } from './usePageParam';

describe('parsePage', () => {
  it('reads a whole number from 1', () => {
    expect(parsePage('1')).toBe(1);
    expect(parsePage('3')).toBe(3);
    expect(parsePage('120')).toBe(120);
  });

  it.each(['0', '-2', '1.5', 'abc', '', ' ', 'NaN', 'Infinity'])(
    'turns %j into page 1',
    (value) => {
      expect(parsePage(value)).toBe(1);
    },
  );

  it('turns a missing value into page 1', () => {
    expect(parsePage(null)).toBe(1);
  });
});

describe('usePageParam', () => {
  function renderAt(path: string) {
    function Wrapper({ children }: { children: ReactNode }) {
      return <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>;
    }
    return renderHook(
      () => {
        const [page, goToPage] = usePageParam();
        return { page, goToPage, search: useLocation().search };
      },
      { wrapper: Wrapper },
    );
  }

  it('reads the page from the address', () => {
    expect(renderAt('/decks?page=4').result.current.page).toBe(4);
  });

  it('is page 1 without a parameter', () => {
    expect(renderAt('/decks').result.current.page).toBe(1);
  });

  it('puts another page in the address', () => {
    const { result } = renderAt('/decks');

    act(() => {
      result.current.goToPage(3);
    });

    expect(result.current.search).toBe('?page=3');
    expect(result.current.page).toBe(3);
  });

  it('leaves page 1 out of the address', () => {
    const { result } = renderAt('/decks?page=3');

    act(() => {
      result.current.goToPage(1);
    });

    expect(result.current.search).toBe('');
    expect(result.current.page).toBe(1);
  });
});
