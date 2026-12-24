# Authentication

The folder `src/features/auth/` holds the register page, the login page and what they need.

| File | Holds |
|:-----|:------|
| `types.ts` | `UserRead` and `TokenRead`, the answers of the backend, and `Credentials`, what the form sends. They follow the backend contract and are not checked at run time. |
| `api.ts` | `register` and `login`. Login sends a form whose email field is named `username`, because the endpoint follows OAuth2. |
| `AuthForm.tsx` | The form of both pages. Its two inputs are controlled: the text on the screen comes from state, and every key press changes the state. The page that uses the form sends the request. |
| `AuthCard.tsx` | The frame of both pages: a small card in the middle with an icon and the title. Its short animation is skipped for a user who prefers reduced motion. |
| `RegisterPage.tsx` with `legal/TermsConsent.tsx` | The register page adds the required checkbox for the Terms of Service and the Privacy Policy to the form. |
| `formErrors.ts` | `describeError` decides where a failed answer is shown. A 422 answer goes under the fields that it names (the field `username` of the login endpoint is the email field), a 409 answer goes under the email field, and everything else goes into an alert above the form. |
| `RegisterPage.tsx`, `LoginPage.tsx` | Send the request with `useMutation` and show the messages. |
| `tokenStorage.ts` | Saves, reads and deletes the access token in `localStorage` under the key `engram.token`. Only `AuthProvider` uses it. |
| `AuthContext.ts`, `AuthProvider.tsx` | The token for the whole application. `useAuth()` gives `token`, `login` and `logout`. |
| `useCurrentUser.ts` | Asks `GET /users/me` with `useQuery`. Without a token the query does not run. |
| `useRegistrationOpen.ts` | Asks `GET /auth/registration`, whether a visitor may create an account. |
| `RequireAuth.tsx` | A route wrapper that shows its pages only to a user whom the backend knows. |

The path of a new user: the register page sends the account to the backend, logs in with the same
email and password, gives the token to `AuthProvider` and opens `/decks`. If only the log in fails,
it opens `/login` with a message that the account is created, because a second registration would
answer that the email is taken. The login page sends the email and the password and opens `/decks`
in the same way. While a request runs, the button of the form is disabled.

Registration needs an accepted version of the legal documents. `TermsConsent` belongs to the
feature `legal`. Its links open a document in a dialog, so the typed email and password stay, and a
click with Ctrl opens the page of the document. The box counts as checked only while the accepted
version is the loaded one. When the backend answers that the version is outdated, the page loads the
documents again, which empties the box, and the user decides again.

The token lives in state, because React redraws the screen only when state changes, and
`localStorage` keeps a copy so that a reload does not log the user out. `AuthProvider` reads the
copy once, when the application starts.

## Closed registration

The backend can close the registration. `useRegistrationOpen` reads this, and the pages then offer
no sign up: the header has no "Sign up", the login page has no link to it, "Get started" of the
home page opens the login page, and `/register` shows a message in place of the form. The answer
counts as open until the backend says otherwise, also when the request fails, so that the links do
not appear late on a normal server. The protection is in the backend, which answers 403.

`RequireAuth` guards the pages inside it:

- Without a token it redirects to `/login`, and no request is sent.
- With a token it asks the backend who the user is. While the answer is awaited it shows a
  spinner.
- A 401 answer means that the backend refuses the token, because it expired or is wrong. The user
  goes to the login page, and `AuthProvider` deletes the token (see below).
- Any other failure, such as a lost network or a server error, keeps the token and shows a
  message. The user is still logged in, and a lost connection must not log anyone out.

`AppNavbar` and `RequireAuth` both call `useCurrentUser`. The two calls use the same query key, so
the backend receives one request.

A logout deletes the token from the storage and from state, and clears the whole cache of
queries, so the next user never sees what was loaded for the previous one.

A script that runs in the page can read `localStorage`. The application shows only plain text,
which React escapes, so the risk is accepted for the first version. A cookie that the page cannot
read is a later option.

Every query follows one rule, and `AuthProvider` applies it in one place: when the backend answers
a query with 401, the user is logged out. `AuthProvider` listens to the cache of the queries, so a
query that is added later needs no code of its own for this. A mutation is not watched, because a
401 answer to the login form only means a wrong password, and the message must stay on the form.
Other statuses, such as 403, 404 and 500, and a lost network do not log anyone out.
