# Administration

The page `/admin` in `features/admin/` lists the accounts and creates new ones with
`GET` and `POST /admin/users`. The menu of a row deletes an account with `DELETE /admin/users/{id}`
after a confirmation. It also blocks an account with a reason and unblocks it with `PUT` and
`DELETE /admin/users/{id}/block`, and a blocked account has a mark in the list. The dialog of the
unblock shows the reason. An admin account has no menu. The search, the order and the page are in the address. The search is
sent after a short pause in the typing.

Above the list, `StatsPanel` shows the totals of `GET /admin/stats` as tiles and `ReviewsChart`
draws one bar for each of the last 30 days with HTML and CSS, without a chart library. A table that
only a screen reader sees holds the same numbers. The key of this query starts with the key of the
accounts, so a change of an account reads the totals again.

`app/RequireAdmin.tsx` shows the not found page to a user without the flag `is_admin`, and the
header shows the link "Admin" only to an admin. Both only hide the pages. The backend protects the
data.
