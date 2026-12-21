# Frontend architecture

This document describes the frontend as it exists now. The frontend is a single-page application:
the browser loads one HTML page, and React draws everything else. Today the application has a
register page, a login page and an empty page of the decks that only a logged-in user can open.
The pages call the backend to register, to log in and to check who the user is.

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

`features/` holds `auth/` (the register page and the login page) and `decks/` (an empty page for
now); the other features are added together with their first code. `shared/` holds the
[API client](#talking-to-the-api) and the helpers for tests.

The import rules are the same as in the backend:

- `shared/` imports no feature.
- A feature imports `shared/`, and may import another feature only in one direction that is
  agreed first; two features never import each other.
- `app/` may import everything.

No automatic check enforces these rules yet. They are conventions that a review must hold.

## Talking to the API

Every call to the backend goes through the function `apiRequest` in `src/shared/api/`. By
convention no other code calls `fetch`, so the address, the headers and the errors are handled in
one place.

| File | Holds |
|:-----|:------|
| `config.ts` | `getApiUrl()` reads `VITE_API_URL` when it is called, not when the module loads, so a missing value stops only the code that needs the API. |
| `client.ts` | `apiRequest<T>(path, options)` sends the request and returns the parsed JSON. |
| `errors.ts` | `ApiError` and the code that builds it from the body of a failed answer. |

`apiRequest` takes these options:

- `json` sends a JSON body, and `form` sends a form body (`application/x-www-form-urlencoded`).
  The two are never used together. The login endpoint of the backend needs the form.
- `token` adds the header `Authorization: Bearer <token>`.
- `method` is `GET` without a body and `POST` with a body, and it can be set for `PATCH` and
  `DELETE`.

The caller names the type of the answer, for example `apiRequest<UserRead>('/users/me')`.
TypeScript trusts this name and does not check the answer at run time, so the type must match the
contract of the backend.

Every failure is an `ApiError` with three properties: `status` (the HTTP status, or 0 when the
server cannot be reached), `message` and `fieldErrors`. For the answers 401 and 409 the message is
the `detail` text of the backend. For 422 each item of `fieldErrors` names a field and its
message, so a form can show the message under the right field.

The state of server data on the screen is not handled here; see [server data](#server-data).

## Pages and routing

[React Router](https://reactrouter.com/) shows a page for each address of the browser. The list
of pages is `routes` in `src/app/routes.tsx`: each entry joins a path to a component. When the
address changes, the router finds the matching entry and React draws its component. The HTML
page is not loaded again.

| Path | Page |
|:-----|:-----|
| `/` | Redirects to `/decks` with a token, and to `/login` without one (`HomeRedirect`) |
| `/login` | `LoginPage` in `features/auth/` |
| `/register` | `RegisterPage` in `features/auth/` |
| `/decks` | `DecksPage` in `features/decks/`, behind `RequireAuth` |
| any other address | `NotFoundPage` |

All pages are children of `AppLayout`. It draws the bar at the top (`AppNavbar`: the name of the
application and, for a logged-in user, the email and the button "Log out"), then the Bootstrap
`Container` with the page of the current address in its `Outlet`.

`App` creates the router with `createBrowserRouter` and the query client once, when the module is
loaded, and gives them to `RouterProvider` and `QueryClientProvider`. `AuthProvider` sits between
the two, so that every page can read the login. If `App` created them while
it renders, every render would start with a new router and an empty cache.

## Server data

[TanStack Query](https://tanstack.com/query) manages the state of server data: loading, errors
and the cache. It sends no request itself; its query function calls `apiRequest`. The function
`createQueryClient` in `src/shared/api/queryClient.ts` sets one rule. An answer with a status from
400 to 499 is not repeated, because the same request fails again. Any other failure, such as a
network failure or a server error, is repeated up to two times. The only query so far is the
current user (`useCurrentUser`).

## Authentication

The folder `src/features/auth/` holds the register page, the login page and what they need.

| File | Holds |
|:-----|:------|
| `types.ts` | `UserRead` and `TokenRead`, the answers of the backend, and `Credentials`, what the form sends. They follow the backend contract and are not checked at run time. |
| `api.ts` | `register` and `login`. Login sends a form whose email field is named `username`, because the endpoint follows OAuth2. |
| `AuthForm.tsx` | The form of both pages. Its two inputs are controlled: the text on the screen comes from state, and every key press changes the state. The page that uses the form sends the request. |
| `formErrors.ts` | `describeError` decides where a failed answer is shown. A 422 answer goes under the fields that it names (the field `username` of the login endpoint is the email field), a 409 answer goes under the email field, and everything else goes into an alert above the form. |
| `RegisterPage.tsx`, `LoginPage.tsx` | Send the request with `useMutation` and show the messages. |
| `tokenStorage.ts` | Saves, reads and deletes the access token in `localStorage` under the key `engram.token`. Only `AuthProvider` uses it. |
| `AuthContext.ts`, `AuthProvider.tsx` | The token for the whole application. `useAuth()` gives `token`, `login` and `logout`. |
| `useCurrentUser.ts` | Asks `GET /users/me` with `useQuery`. Without a token the query does not run. |
| `RequireAuth.tsx` | A route wrapper that shows its pages only to a user whom the backend knows. |

The path of a new user: the register page sends the account to the backend and opens `/login` with
a message that the account is created. The login page sends the email and the password, gives the
token to `AuthProvider` and opens `/decks`. While a request runs, the button of the form is
disabled.

The token lives in state, because React redraws the screen only when state changes, and
`localStorage` keeps a copy so that a reload does not log the user out. `AuthProvider` reads the
copy once, when the application starts.

`RequireAuth` guards the pages inside it:

- Without a token it redirects to `/login`, and no request is sent.
- With a token it asks the backend who the user is. While the answer is awaited it shows a
  spinner.
- A 401 answer means that the backend refuses the token, because it expired or is wrong. The token
  is deleted and the user goes to the login page.
- Any other failure, such as a lost network or a server error, keeps the token and shows a
  message. The user is still logged in, and a lost connection must not log anyone out.

`AppNavbar` and `RequireAuth` both call `useCurrentUser`. The two calls use the same query key, so
the backend receives one request.

A logout deletes the token from the storage and from state, and clears the whole cache of
queries, so the next user never sees what was loaded for the previous one.

A script that runs in the page can read `localStorage`. The application shows only plain text,
which React escapes, so the risk is accepted for the first version. A cookie that the page cannot
read is a later option.

Only the check of the current user logs the user out on a 401 answer. The other queries that need a
token are added with the decks list, and the same rule is applied to them then.

## Styling

[Bootstrap](https://getbootstrap.com/) 5 gives the styles, the responsive grid and the form
elements. `main.tsx` imports its stylesheet once. The components come from
[react-bootstrap](https://react-bootstrap.github.io/), for example `Container` and `Button` in
`App`. The JavaScript of Bootstrap is not used, because react-bootstrap provides the behavior of
the components and Bootstrap would otherwise change the page behind the back of React.

A part that Bootstrap cannot express is styled with a CSS Module: a file named `*.module.css` that
sits next to its component. Vite gives the classes of such a file unique names, so they cannot
clash with other classes. No CSS Module exists yet.

## TypeScript and files

- A file that contains JSX has the extension `.tsx`; every other file is `.ts`. The two extensions
  exist because the sign `<` means a tag in JSX and a type in TypeScript, and one file cannot
  mean both.
- TypeScript runs in strict mode, and an array element or an object key may be missing
  (`noUncheckedIndexedAccess`), so the code must handle that case.
- Vite compiles TypeScript but does not check types. The check runs in `npm run typecheck`, and
  `npm run build` runs it first.
- The settings of the tools are listed in the [frontend setup](SETUP.md#tool-settings).

## Tests

Tests use [Vitest](https://vitest.dev/) and [Testing Library](https://testing-library.com/). A test
file sits next to the file that it tests and has the name `<file>.test.tsx` or `<file>.test.ts`.
This differs from the backend, where the tests mirror the source in a separate folder, because
moving a component then moves its test too.

A test looks at the page as a user does: it finds an element by its role and its name, for
example the heading `engram`, and does not depend on class names. The file `src/test-setup.ts`
runs before every test file. It loads the matchers of jest-dom, such as `toBeInTheDocument`, and
cleans the rendered page and the local storage after each test.

A test of a route or of a page renders it with `renderWithProviders` from `src/shared/testing/`.
The helper gives the test a router that keeps its address in memory and a new query client, so the
cache of one test never reaches another. It takes one more provider as its third argument, for
example `AuthProvider`: shared code never imports a feature, so the test brings the provider
itself.

A test of a page that calls the backend uses `mockApi` from the same folder. It replaces `fetch`,
sets the address of the API and restores everything after the test, so no test sends a real
request. Its function `respondWith` gives every call a new answer.

## Dependencies

The packages of the application are `react`, `react-dom`, `react-router`,
`@tanstack/react-query`, `bootstrap` and `react-bootstrap`. All other packages are tools for
building, checking and testing, and they never reach the browser.
