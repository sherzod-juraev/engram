# Settings

The feature `settings` stores the appearance settings of a user. It imports no other feature.

| Column | Type | Content |
|:-------|:-----|:--------|
| `user_id` | `uuid` | The primary key and the foreign key to `users.id`; deleting the user deletes the row |
| `theme` | `varchar(10)` | `system`, `light` or `dark` |
| `accent` | `varchar(10)` | `indigo`, `green`, `rose` or `amber` |
| `animations` | `varchar(10)` | `system` or `off` |

| Endpoint | Authentication | Request | Success | Errors |
|:---------|:---------------|:--------|:--------|:-------|
| `GET /settings` | token | none | 200: `theme`, `accent`, `animations` | 401 |
| `PATCH /settings` | token | JSON: any of the three fields | 200: all the settings | 401; 422: an unknown field or value |
| `DELETE /settings` | token | none | 200: the defaults | 401 |

- **No row means the defaults.** They are written once, in `service.py`, so an old account needs
  no data and a reset only deletes the row.
- **A change is one statement.** `INSERT ... ON CONFLICT DO UPDATE` creates the row or changes
  the named columns, so two requests at the same moment cannot collide.
