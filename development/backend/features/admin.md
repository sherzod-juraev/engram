# Admin

The feature `admin` holds the administration. It has no table of its own, because it works on the
accounts of the feature `users`. A command on the server creates an account and grants and revokes
the admin role:

```text
python -m engram.features.admin.cli create <email>
python -m engram.features.admin.cli grant <email>
python -m engram.features.admin.cli revoke <email>
```

The role cannot be changed through the API, so a stolen token cannot create an admin. The command
needs access to the server and to its configuration file. `grant` and `revoke` work only for an
account that exists. `create` asks for the password without showing it.

The endpoints under `/admin` need the token of an admin. A request without a valid token is
answered with 401 and a request of another user with 403. The role is read from the database in
every request, so revoking it takes effect at once.

| Endpoint | Result |
| --- | --- |
| `GET /admin/stats` | Totals of the server, without data about a single account |
| `GET /admin/users` | A page of accounts: id, email, names, registration time, admin flag |
| `POST /admin/users` | A new account from an email, a password and optional names |
| `DELETE /admin/users/{id}` | 204. The account and all its data are removed |
| `PUT /admin/users/{id}/block` | The account, blocked with the `reason` of the body |
| `DELETE /admin/users/{id}/block` | The account without a block |

A block stores its time and its reason, which has 1 to 500 characters. It raises `token_version`,
so every token of the account is refused at once, and unblocking does not bring them back.
`POST /auth/login` answers a blocked account with 403 and the reason, but only after the right
password, so nobody else learns of the block. An admin account is answered with 409.

Deleting an account removes its decks, cards, reviews and settings through the foreign keys of the
database. An unknown id is answered with 404. An admin account is answered with 409 and stays, so a
stolen token cannot remove an admin: the role must first be revoked with the command.

Both ways of creating an account work while the registration is closed. They store no acceptance
of the terms, because nobody can accept them for another person, and the new account is never an
admin.

The list takes `page` and `page_size` like the other lists, and two more parameters:

- `search` is a part of an email or of a full name. Case is ignored, and `%` and `_` stand for
  themselves.
- `sort` is `newest` (the default), `oldest`, `name_asc` or `name_desc`. Accounts without a first
  name come last in both orders by name, and
  accounts with equal names follow their email.

`GET /admin/stats` counts the accounts (all, blocked, new in 7 and 30 days), the decks, the cards,
the reviews (all and in the last 7 days) and the accounts with a review in the last 7 days.
`reviews_per_day` has one entry `{date, count}` for each of the last 30 days, the oldest first and
today included. A day without reviews has the count 0. The 7 and 30 days are periods that end now,
and the days of the list are calendar days in UTC.

The administration reads decks, cards and reviews only to count them. No endpoint of it returns
their content or a number of a single account.
