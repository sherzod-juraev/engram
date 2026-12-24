# Users

The feature `users` registers a user, logs a user in, shows the current user and changes the names, the email
and the password. The table `users`
has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `email` | `varchar(254)` | Unique and always in lowercase; the check constraint `ck_users_email_lowercase` refuses any other value |
| `password_hash` | `varchar(255)` | The Argon2id hash; the password itself is never stored |
| `created_at` | `timestamptz` | The moment of registration; the database sets it |
| `terms_version` | `varchar(10)` | The accepted version of the legal documents; empty for older accounts |
| `terms_accepted_at` | `timestamptz` | When it was accepted; the check constraint `ck_users_terms_both_or_neither` fills both columns or neither |
| `first_name` | `varchar(100)` | Optional; empty until the user gives it |
| `last_name` | `varchar(100)` | Optional; empty until the user gives it |
| `token_version` | `integer` | The version that a token must carry; a change of the password raises it |
| `is_admin` | `boolean` | The admin role; `false` by default, changed only by the command of the feature `admin` |
| `blocked_at` | `timestamptz` | When an admin blocked the account; `null` for an account that is not blocked |
| `block_reason` | `varchar(500)` | Why; the check constraint `ck_users_block_both_or_neither` fills both columns or neither |

The endpoints are the contract between the backend and the frontend:

| Method and path | Authentication | Request | Success | Errors |
|:----------------|:---------------|:--------|:--------|:-------|
| `GET /auth/registration` | none | none | 200: `open` | none |
| `POST /auth/register` | none | JSON: `email`, `password` (8 to 128 characters), `terms_version` | 201: `id`, `email`, `first_name`, `last_name`, `is_admin` | 403: the registration is closed; 409: the email is registered; 422: invalid input, or `terms_version` is not current |
| `POST /auth/login` | none | Form: `username` (the email), `password` | 200: `access_token`, `token_type` (`bearer`) | 401: the email or the password is wrong; 403: the account is blocked |
| `GET /users/me` | `Authorization: Bearer <token>` | none | 200: `id`, `email`, `first_name`, `last_name`, `is_admin` | 401: no token, an invalid token, or a deleted user |
| `PATCH /users/me` | `Authorization: Bearer <token>` | JSON: `first_name`, `last_name` (both optional, at most 100 characters) | 200: as above | 401: as above; 422: invalid input |
| `PUT /users/me/email` | `Authorization: Bearer <token>` | JSON: `new_email`, `current_password` | 200: as above | 401; 409: the email is registered; 422: invalid input or a wrong password |
| `PUT /users/me/password` | `Authorization: Bearer <token>` | JSON: `current_password`, `new_password` (8 to 128 characters) | 200: a new `access_token`, `token_type` | 401; 422: invalid input or a wrong password |

The decisions behind them:

- **The registration can be closed.** With `registration_open = false` in the table `[auth]`,
  `POST /auth/register` answers 403 and creates nothing. Login and existing accounts are not
  affected. The key has no default, so a deployment that forgot it does not start.
- **One spelling of an email.** The service strips the whitespace and converts the email to
  lowercase, in registration and in login. Pydantic changes only the domain part of an address, so
  the service does the rest, and the check constraint makes the database refuse any other form.
- **No query before the insert.** `create_user` inserts the row and lets the unique constraint
  decide. A violation becomes `EmailAlreadyRegisteredError` and the answer 409. Two parallel
  requests with the same email cannot both succeed, which a query before the insert would not
  guarantee.
- **Registration needs the current terms.** The client sends the version that it showed, not a
  plain yes, so the stored value says what was accepted. `create_user` compares it with
  `current_version` of the feature `legal` and stores it with the time of the database. Another
  version is answered like a validation error of the field `terms_version`.
- **The same answer for two mistakes.** An unknown email and a wrong password both give the same
  401, so the answer does not tell which of the two is wrong.
- **The login is an OAuth2 form.** The field `username` holds the email, as the standard names it,
  so the Authorize button of the interactive documentation works.
- **Names change separately from the email and the password.** Only the fields that the client
  sends change, and `null` or an empty text removes a name. The names have no rule about letters,
  because apostrophes, spaces and every alphabet are normal in names. The email and the password
  are refused by this endpoint, because changing them needs the current password.
- **One access token.** The token lives for `access_token_expire_minutes`. There is no refresh
  token.
- **Every request looks up the user.** `get_current_user` in `dependencies.py` accepts a token only
  if its user exists and `ver` equals `token_version`. This costs one query for each request. In
  return a deleted user is refused at once, and a new password ends every earlier token. A token
  that has no `ver` counts as version 0. Other features use `get_current_user_id`.
- **A new password returns a new token.** The old token of the same request is ended too, so
  without the new one the user would be logged out by changing the password.
- **A change needs the current password.** An open browser is then not enough to take over an
  account. A wrong password is a 422 on the field and not a 401, which would tell the client to
  log out. There is no confirmation by email, so a mistyped new email can lock the user out.

The registration answers 409 for a known email, so a client can find out whether an address is
registered. Rate limiting and email verification are not part of this version,
so the number of guesses of a password is not limited.
