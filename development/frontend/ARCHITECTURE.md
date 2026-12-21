# Frontend architecture

This document describes the frontend as it exists now. The frontend is a single-page application:
the browser loads one HTML page, and React draws everything else. Today the application has an
empty login page and an empty register page. The client for the backend exists, but no screen
uses it yet.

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

`features/` holds one folder, `auth/`, with the login page and the register page; the other
features are added together with their first code. `shared/` holds the
[API client](#talking-to-the-api) and the helper for tests.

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
| `/` | Redirects to `/login`, until the protected pages exist |
| `/login` | `LoginPage` in `features/auth/` |
| `/register` | `RegisterPage` in `features/auth/` |
| any other address | `NotFoundPage` |

All pages are children of `AppLayout`. It draws the Bootstrap `Container` and puts the page of the
current address in its `Outlet`.

`App` creates the router with `createBrowserRouter` and the query client once, when the module is
loaded, and gives them to `RouterProvider` and `QueryClientProvider`. If `App` created them while
it renders, every render would start with a new router and an empty cache.

## Server data

[TanStack Query](https://tanstack.com/query) manages the state of server data: loading, errors
and the cache. It sends no request itself; its query function calls `apiRequest`. The function
`createQueryClient` in `src/shared/api/queryClient.ts` sets one rule. An answer with a status from
400 to 499 is not repeated, because the same request fails again. Any other failure, such as a
network failure or a server error, is repeated up to two times. No screen uses a query yet.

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
cleans the rendered page after each test.

A test of a route or of a page renders it with `renderWithProviders` from `src/shared/testing/`.
The helper gives the test a router that keeps its address in memory and a new query client, so the
cache of one test never reaches another.

## Dependencies

The packages of the application are `react`, `react-dom`, `react-router`,
`@tanstack/react-query`, `bootstrap` and `react-bootstrap`. All other packages are tools for
building, checking and testing, and they never reach the browser.
