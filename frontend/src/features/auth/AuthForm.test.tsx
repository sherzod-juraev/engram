import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AuthForm } from './AuthForm';

function renderForm(mode: 'register' | 'login', onSubmit = vi.fn()) {
  render(<AuthForm mode={mode} isPending={false} messages={{}} onSubmit={onSubmit} />);
  return onSubmit;
}

describe('AuthForm', () => {
  it('hides the password while it is typed', () => {
    renderForm('login');

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('shows and hides the password with the button', async () => {
    renderForm('login');
    const user = userEvent.setup();
    const button = screen.getByRole('button', { name: 'Show password' });

    await user.click(button);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(button).toHaveAttribute('aria-pressed', 'true');

    await user.click(button);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('asks the register form for at least eight characters', () => {
    renderForm('register');
    expect(screen.getByLabelText('Password')).toHaveAttribute('minlength', '8');
  });

  it('does not limit the length of the password on the login form', () => {
    renderForm('login');

    expect(screen.getByLabelText('Password')).not.toHaveAttribute('minlength');
  });

  it('gives the typed values to onSubmit', async () => {
    const onSubmit = renderForm('login');
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Email'), 'a@b.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith('a@b.com', 'secret123');
  });

  it('stops the browser from sending the form and loading the page again', () => {
    renderForm('login');
    const form = screen.getByRole('button', { name: 'Sign in' }).closest('form');
    if (form === null) {
      throw new Error('The button is not inside a form.');
    }

    // fireEvent returns false when a handler called preventDefault.
    expect(fireEvent.submit(form)).toBe(false);
  });
});
