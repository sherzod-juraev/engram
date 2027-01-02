# Frontend architecture

This document describes the frontend as it exists now. The frontend is a single-page application:
the browser loads one HTML page, and React draws everything else. It calls the backend for the
accounts, the decks, the cards, the reviews, the settings, the legal documents and the
administration. The pages are listed in [pages and routing](#pages-and-routing), and each larger
feature has its own document, listed [below](#documents).

## How the application starts

1. The browser opens `index.html`. The page holds an empty `<div id="root">` and a script tag
   for `src/main.tsx`.
2. `main.tsx` loads the Bootstrap styles, finds the `root` element and gives it to React with
   `createRoot`. It stops with an error when the element is missing.
3. React renders `App` inside `StrictMode`, which reports some mistakes early in development.
4. `App` returns JSX: the elements that React turns into HTML inside `root`. It gives the
   router and the query client to their providers, and the router draws the page of the current
   address.

During development Vite serves these files and reloads the page after a change. For production,
`npm run build` compiles TypeScript and JSX to JavaScript and writes the files into `dist/`.

## Organization by feature

The frontend uses the same vertical structure as the backend. Code is grouped by the feature it
belongs to, not by its technical kind. There is no folder that holds all the components, and no
folder that holds all the API calls.

| Folder | Holds | Backend counterpart |
|:-------|:------|:--------------------|
| `src/app/` | The root component, the list of pages and the providers | `main.py` |
| `src/shared/` | Code that several features use, such as an API client or a common component | `core/` |
| `src/features/` | One folder for each feature, with its components, API calls and types together | `features/` |

`features/` holds `about/` (the about page), `admin/` (the accounts, for admins), `auth/` (register
and login), `cards/` (the cards of one deck), `decks/` (the list of the decks), `home/` (the landing
page), `legal/` (the Terms of Service and the Privacy Policy), `profile/` (names, email and
password), `reviews/` (the review of the due cards and the history of a card) and `settings/` (the settings page and the appearance). `shared/`
holds the [API client](#talking-to-the-api), the [controls of the pages](#pages-of-a-list), the
[theme](styling.md), common components, the [personal texts and links](#personal-texts-and-links)
and the helpers for tests.

The import rules are the same as in the backend:

- `shared/` imports no feature.
- A feature imports `shared/`, and may import another feature only in one direction that is
  agreed first; two features never import each other.
- `app/` may import everything.

Features import `auth` to read the token. Besides that, `cards` imports `decks` for the title of the
deck, and `reviews` imports `decks` and `cards`, which never import `reviews`: they link to the
review page and the history page with an address. `auth` never imports `decks` or `cards`, and `decks` never imports
`cards`, which is the same direction as in the backend. No automatic check enforces these rules.
They are conventions that a review must hold.

## Talking to the API

Every call to the backend goes through the function `apiRequest` in `src/shared/api/`. By
convention no other code calls `fetch`, so the address, the headers and the errors are handled in
one place.

| File | Holds |
|:-----|:------|
| `config.ts` | `getApiUrl()` reads `VITE_API_URL` when it is called, not when the module loads, so a missing value stops only the code that needs the API. |
| `client.ts` | `apiRequest<T>(path, options)` sends the request and returns the parsed JSON. |
| `errors.ts` | `ApiError` and the code that builds it from the body of a failed answer. |
| `types.ts` | `Page<T>`, the shape of one page of a list, as the backend sends it. |

`apiRequest` takes these options:

- `json` sends a JSON body, and `form` sends a form body (`application/x-www-form-urlencoded`).
  The two are never used together. The login endpoint of the backend needs the form.
- `token` adds the header `Authorization: Bearer <token>`.
- `method` is `GET` without a body and `POST` with a body, and it can be set for `PUT`, `PATCH` and
  `DELETE`.

The caller names the type of the answer, for example `apiRequest<UserRead>('/users/me')`.
TypeScript trusts this name and does not check the answer at run time, so the type must match the
contract of the backend.

Every failure is an `ApiError` with three properties: `status` (the HTTP status, or 0 when the
server cannot be reached), `message` and `fieldErrors`. When the backend sends a `detail` text, as with 401, 403 and 409, it is the
message. For 422 each item of `fieldErrors` names a field and its
message, so a form can show the message under the right field.

The state of server data on the screen is not handled here; see [server data](#server-data).

## Pages and routing

[React Router](https://reactrouter.com/) shows a page for each address of the browser. The list
of pages is `routes` in `src/app/routes.tsx`: each entry joins a path to a component. When the
address changes, the router finds the matching entry and React draws its component. The HTML
page is not loaded again.

| Path | Page |
|:-----|:-----|
| `/` | `HomePage` in `features/home/`, open to everyone |
| `/login` | `LoginPage` in `features/auth/` |
| `/register` | `RegisterPage` in `features/auth/` |
| `/about` | `AboutPage` in `features/about/`, open to everyone |
| `/terms`, `/privacy` | `LegalPage` in `features/legal/`, open to everyone. The text and the version come from `GET /legal` |
| `/decks` | `DecksPage` in `features/decks/`, behind `RequireAuth` |
| `/decks/:deckId` | `CardsPage` in `features/cards/`, behind `RequireAuth` |
| `/settings` | `SettingsPage` in `features/settings/`, behind `RequireAuth` |
| `/profile` | Leads to `/settings`, behind `RequireAuth` |
| `/admin` | `AdminPage` in `features/admin/`, behind `RequireAuth` and `RequireAdmin` |
| `/reviews/:deckId` | `ReviewPage` in `features/reviews/`, behind `RequireAuth` |
| `/reviews` | `ReviewsPage` in `features/reviews/`, behind `RequireAuth` |
| `/cards/:cardId/history` | `HistoryPage` in `features/reviews/`, behind `RequireAuth` |
| any other address | `NotFoundPage` |

All pages are children of `AppLayout`. It draws the header (`AppNavbar`), the Bootstrap
`Container` with the page of the current address in its `Outlet`, and the footer (`AppFooter`). Between
the header and the page, `PrototypeNotice` warns that the application is a prototype; it scrolls
with the page and cannot be closed. A
short page still has its footer at the bottom of the window. The header holds the name of the
application, the links "Home", "Decks", "Reviews" (with the number of due cards) and "About", the
controls of the account. A visitor gets the theme menu and the links "Sign in" and "Sign up" (see
[closed registration](features/authentication.md#closed-registration)). A logged-in user gets
the name (the email if there is no name), the link to the settings and the button
"Sign out"; the theme is chosen on the settings page. The header
stays in view while the page scrolls, and the page shows through its blurred background. The blur
is on a pseudo-element of the header, because a filter on the header itself would keep the side
panel inside it.

On a narrow screen, below the breakpoint `sm`, the links and the controls of the account
are in a side panel that the menu button opens (`Navbar.Offcanvas`). The same elements are drawn
inside the bar on a wide screen, so there is one list of links. The panel closes on a click beside
it, on Escape, on its close button, on a link and when the window becomes wide. The menu button has
a dot when cards are due, because the closed panel hides their number. The `ScrollRestoration` of React Router opens a new page at the
top, also another page of a list, and Back returns to the old position.

`App` creates the router with `createBrowserRouter` and the query client once, when the module is
loaded, and gives them to `RouterProvider` and `QueryClientProvider`. `AuthProvider` sits between
the two, so that every page can read the login. If `App` created them while
it renders, every render would start with a new router and an empty cache.

## Personal texts and links

`shared/content/site.json` holds what changes with the author or the project and not with the code:
the name of the author, the links to the profile, the repository and the license, the prototype
notice and the texts of the about page. The about page, the footer and the notice import the file, so it is part of the build, and a
change needs a new build. TypeScript reads the shape of the file, so a removed or misspelled field
fails the type check. Headings and names of buttons stay in the components. The file is public.

## Server data

[TanStack Query](https://tanstack.com/query) manages the state of server data: loading, errors
and the cache. It sends no request itself; its query function calls `apiRequest`. The function
`createQueryClient` in `src/shared/api/queryClient.ts` sets one rule. An answer with a status from
400 to 499 is not repeated, because the same request fails again. Any other failure, such as a
network failure or a server error, is repeated up to two times. Among the queries are the current
user (`useCurrentUser`) and the decks (`useDeckSummaries`, a list in pages; see [decks](features/decks.md)).

## Pages of a list

Two pages show a list in numbered pages, the decks and the cards of a deck, so the code that they
share lives in `src/shared/pagination/`.

| File | Holds |
|:-----|:------|
| `usePageParam.ts` | `usePageParam()` gives the page and a function that opens another page. `parsePage` reads the value of the address. |
| `PageControls.tsx` | The buttons Previous and Next and the text "Page 2 of 3". |

The number of the page is in the address, `?page=2`, and not in the state of the component. A
reload, the Back button and a copied link then lead to the same page. Page 1 has no `page` in its
address, so one page has one address. A value that is not a whole number from 1, such as `abc` or
`0`, means page 1.

The buttons follow `previous_page` and `next_page` of the answer, which are `null` when there is no
such page, so the page never works out a neighbour itself. The text comes from `page` and
`total_pages` of the answer, which describe the page that is on the screen. The buttons are
disabled while a new page loads, and nothing is shown when there is only one page.

What a page does when the address names a page after the last one stays in the page itself,
because the address that it opens is different for each list.

## TypeScript and files

- A file that contains JSX has the extension `.tsx`; every other file is `.ts`. The two extensions
  exist because the sign `<` means a tag in JSX and a type in TypeScript, and one file cannot
  mean both.
- TypeScript runs in strict mode, and an array element or an object key may be missing
  (`noUncheckedIndexedAccess`), so the code must handle that case.
- Vite compiles TypeScript but does not check types. The check runs in `npm run typecheck`, and
  `npm run build` runs it first.
- The settings of the tools are listed in the [frontend setup](CHECKS.md#tool-settings).

## Dependencies

The packages of the application are `react`, `react-dom`, `react-router`,
`@tanstack/react-query`, `bootstrap`, `react-bootstrap`, `lucide-react`, `react-markdown` and `remark-breaks`. All other packages are tools for
building, checking and testing, and they never reach the browser.

## Documents

| Document | Content |
|:---------|:--------|
| [Authentication](features/authentication.md) | Register, login, the token and the guarded pages |
| [Decks](features/decks.md) | The list of the decks |
| [Cards](features/cards.md) | The cards of a deck |
| [Review](features/review.md) | Reviewing the due cards |
| [Profile](features/profile.md) | Names, email and password |
| [Admin](features/admin.md) | The page of the accounts |
| [Styling](styling.md) | Bootstrap, theme, links and icons |
