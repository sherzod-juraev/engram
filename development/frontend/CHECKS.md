# Frontend checks

The scripts that check the frontend, its tests and the continuous integration.

## Scripts

| Script                 | What it does                                                          |
|:-----------------------|:----------------------------------------------------------------------|
| `npm run dev`          | Starts the development server on port 5173                            |
| `npm run build`        | Checks the types, then builds the files for production into `dist/`  |
| `npm run typecheck`    | Checks the types with TypeScript and writes no files                  |
| `npm run lint`         | Looks for mistakes with ESLint                                        |
| `npm run format`       | Rewrites the files in the style of Prettier                           |
| `npm run format:check` | Fails when a file is not in the style of Prettier                     |
| `npm run test`         | Runs the tests once with Vitest                                       |
| `npm run check`        | Runs `typecheck`, `lint`, `format:check`, `test` and `build`          |

Run `npm run check` before a pull request. It runs the five checks in the order of the CI and
stops at the first one that fails.

## Continuous integration

The workflow [`frontend.yml`](../../.github/workflows/frontend.yml) runs on every pull request to
`main` and on every push to `main`. It installs the packages with `npm ci`, which follows
`package-lock.json` exactly and fails when the lock file does not match `package.json`. Then it
runs `typecheck`, `lint`, `format:check`, `test` and `build` in this order. The Node.js version
comes from `.nvmrc`. To get the same result on a local computer, run the same scripts.

Dependabot opens one pull request each week for the npm packages; its settings are in
[`dependabot.yml`](../../.github/dependabot.yml). It skips the minor and major versions of
TypeScript, for the reason that the section Tool settings gives.

## Tool settings

| Tool       | File                | Settings                                                                                                   |
|:-----------|:--------------------|:-----------------------------------------------------------------------------------------------------------|
| TypeScript | `tsconfig.json`     | `strict`, `noUncheckedIndexedAccess`, unused variables and parameters are errors, `verbatimModuleSyntax`  |
| ESLint     | `eslint.config.js`  | The recommended rules of ESLint and of typescript-eslint with type information, the rules of React Hooks, and the rule of React Refresh for Vite. `eslint-config-prettier` comes last and turns off the rules that Prettier already covers |
| Prettier   | `.prettierrc.json`  | Single quotes and a line width of 100 characters                                                           |
| Vitest     | `vite.config.ts`    | The `jsdom` environment, the setup file `src/test-setup.ts`, and the tests `src/**/*.test.ts` and `src/**/*.test.tsx` |

TypeScript stays at version 6.0 (`~6.0` in `package.json`), because typescript-eslint does not
support version 7 yet. Move to version 7 when typescript-eslint supports it.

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
request. Its function `respondWith` gives every call a new answer, and `respondByPath` answers by
the path of the request, for a page that sends several different requests. A function as an answer
gets the address and the options of the request, so it can answer by a query parameter, by the
method or by the body.
