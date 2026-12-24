# Administration

The page `/admin` in `features/admin/` lists the accounts and creates new ones with
`GET` and `POST /admin/users`. The menu of a row deletes an account with `DELETE /admin/users/{id}`
after a confirmation, and an admin account has no menu. The search, the order and the page are in the address. The search is
sent after a short pause in the typing.

`app/RequireAdmin.tsx` shows the not found page to a user without the flag `is_admin`, and the
header shows the link "Admin" only to an admin. Both only hide the pages. The backend protects the
data.

The backend can also block an account, but the page has no control for it yet.
