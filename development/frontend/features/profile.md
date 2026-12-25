# Profile

The settings page shows the names, the email and the password in the sections Profile and Account.
A button opens a dialog with one form, so no form is open before the user asks for it. Each form
has its own request. After a success the dialog closes and the page shows a message. The old
address `/profile` leads to `/settings`.

| File | What it does |
|:-----|:-------------|
| `features/profile/api.ts` | `PATCH /users/me`, `PUT /users/me/email` and `PUT /users/me/password`. |
| `features/profile/ProfileSections.tsx` | The two sections with the values, the buttons and the message. `SettingsPage` shows it. |
| `features/profile/NameModal.tsx`, `EmailModal.tsx`, `PasswordModal.tsx` | One dialog each. The new email and the new password are typed twice; the repeated value stays in the browser. |
| `features/profile/errors.ts` | Puts the messages of the server beside the fields. |
| `features/profile/ProfileFormModal.tsx` | The dialog around a form. The labelled input is `shared/components/TextField.tsx`. |
| `features/auth/displayName.ts` | The name for the header, or the email. |

A change of the names or the email puts the answer into the cache of `GET /users/me`, so the header
changes at once. A change of the password ends every earlier token, also the one of this browser,
so the page stores the token of the answer. It cancels the running queries first, because a 401 of
a request with the old token would sign the user out.
