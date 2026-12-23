import { PageColumn } from '../../shared/components/PageColumn';
import { useCurrentUser } from '../auth/useCurrentUser';
import { EmailForm } from './EmailForm';
import { NameForm } from './NameForm';
import { PasswordForm } from './PasswordForm';

/** The account of the user: the name, the email and the password, each with its own form. */
export function ProfilePage() {
  const { data: user } = useCurrentUser();

  // RequireAuth shows this page only after the user is loaded, so this never stays empty.
  if (user === undefined) {
    return null;
  }

  return (
    <PageColumn title="Profile">
      <NameForm user={user} />
      <EmailForm user={user} />
      <PasswordForm />
    </PageColumn>
  );
}
