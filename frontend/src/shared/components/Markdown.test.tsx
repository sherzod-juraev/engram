import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('formats headings, lists and emphasis', async () => {
    render(<Markdown text={'# Title\n\n- **bold**\n- *italic*'} />);

    expect(await screen.findByRole('heading', { level: 3, name: 'Title' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getByText('italic').tagName).toBe('EM');
  });

  it('keeps a single line break', async () => {
    const { container } = render(<Markdown text={'one\ntwo'} />);

    await screen.findByText(/one/, { selector: '.markdown p' });
    expect(container.querySelector('br')).toBeInTheDocument();
  });

  it('shows HTML as text and runs none of it', async () => {
    const { container } = render(<Markdown text={'<img src=x onerror=alert(1)>'} />);

    await screen.findByText(/onerror/, { selector: '.markdown, .markdown *' });
    expect(container.querySelector('img')).not.toBeInTheDocument();
  });

  it('shows no image and no dangerous address', async () => {
    const { container } = render(
      <Markdown text={'![a cell](https://example.com/a.png) [run](javascript:alert(1))'} />,
    );

    const link = await screen.findByText('run', { selector: 'a' });
    expect(link).not.toHaveAttribute('href', expect.stringContaining('javascript'));
    expect(link).toHaveAttribute('target', '_blank');
    expect(container.querySelector('img')).not.toBeInTheDocument();
    expect(screen.getByText(/a cell/)).toBeInTheDocument();
  });
});
