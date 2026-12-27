import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { CardFields } from './CardFields';

/** The fields with the state that a dialog keeps for them. */
function Fields() {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [isPreview, setPreview] = useState(false);

  return (
    <form>
      <CardFields
        idPrefix="card"
        front={front}
        back={back}
        messages={{}}
        onFrontChange={setFront}
        onBackChange={setBack}
        isPreview={isPreview}
        onPreviewChange={setPreview}
      />
    </form>
  );
}

describe('CardFields', () => {
  it('shows the formatted text in the preview and keeps what was typed', async () => {
    render(<Fields />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Front'), '**cell**');

    await user.click(screen.getByRole('radio', { name: 'Preview' }));

    expect(await screen.findByText('cell', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByText('Nothing to preview.')).toBeInTheDocument();
    expect(screen.getByLabelText('Front')).not.toBeVisible();

    await user.click(screen.getByRole('radio', { name: 'Write' }));

    expect(screen.getByLabelText('Front')).toHaveValue('**cell**');
    expect(screen.getByLabelText('Front')).toBeVisible();
  });
});
