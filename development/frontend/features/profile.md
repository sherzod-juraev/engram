# Profile

The page `/profile` has three forms, each with its own request, so a mistake in one does not stop
the others.

| File | What it does |
|:-----|:-------------|
| `features/profile/api.ts` | `PATCH /users/me`, `PUT /users/me/email` and `PUT /users/me/password`. |
| `features/profile/NameForm.tsx`, `EmailForm.tsx`, `PasswordForm.tsx` | One card each. The new email and the new password are typed twice; the repeated value stays in the browser. |
| `features/profile/errors.ts` | Puts the messages of the server beside the fields. |
| `features/profile/ProfileForm.tsx` | The card of a form. The labelled input is `shared/components/TextField.tsx`. |
| `features/auth/displayName.ts` | The name for the header, or the email. |

A change of the names or the email puts the answer into the cache of `GET /users/me`, so the header
changes at once. A change of the password ends every earlier token, also the one of this browser,
so the page stores the token of the answer. It cancels the running queries first, because a 401 of
a request with the old token would sign the user out.
