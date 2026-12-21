# Frontend architecture

This document describes the frontend as it exists now. The frontend is a single-page application:
the browser loads one HTML page, and React draws everything else. Today the application shows one
page. The client for the backend exists, but no screen uses it yet.

## How the application starts

1. The browser opens `index.html`. The page holds an empty `<div id="root">` and a script tag
   for `src/main.tsx`.
2. `main.tsx` loads the Bootstrap styles, finds the `root` element and gives it to React with
   `createRoot`. It stops with an error when the element is missing.
3. React renders `App` inside `StrictMode`, which reports some mistakes early in development.
4. `App` returns JSX: the elements that React turns into HTML inside `root`.

During development Vite serves these files and reloads the page after a change. For production,
`npm run build` compiles TypeScript and JSX to JavaScript and writes the files into `dist/`.

## Organization by feature

The frontend uses the same vertical structure as the backend. Code is grouped by the feature it
belongs to, not by its technical kind. There is no folder that holds all the components, and no
folder that holds all the API calls.

| Folder | Holds | Backend counterpart |
|:-------|:------|:--------------------|
| `src/app/` | The root component and, later, the router and the providers | `main.py` |
| `src/shared/` | Code that several features use, such as an API client or a common component | `core/` |
| `src/features/` | One folder for each feature, with its components, API calls and types together | `features/` |

`features/` is empty at this time and is kept in Git with a `.gitkeep` file. The first feature
folder is added together with its first code. `shared/` holds the [API client](#talking-to-the-api).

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

The state of server data on the screen (loading, errors, cache) is not handled here. A library for
it is added together with the first screen that needs it.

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

## Dependencies

The packages of the application are `react`, `react-dom`, `bootstrap` and `react-bootstrap`. All
other packages are tools for building, checking and testing, and they never reach the browser.
Libraries for routing and server data are added when the first screen needs them.
