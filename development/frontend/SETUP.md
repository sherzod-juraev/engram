# Frontend setup

## Project structure

```text
frontend/
├── src/                        # Source code
│   ├── app/                    # The application as a whole
│   │   ├── App.test.tsx        # Tests of App
│   │   ├── App.tsx             # The root component: the providers and the router
│   │   ├── AppLayout.test.tsx  # Tests of the frame and the logout
│   │   ├── AppFooter.tsx       # The bar at the bottom
│   │   ├── AppLayout.tsx       # The frame of every page
│   │   ├── AppNavbar.tsx       # The bar at the top
│   │   ├── NotFoundPage.tsx    # The page of an unknown address
│   │   ├── PrototypeNotice.tsx # The warning below the header
│   │   ├── routes.test.tsx     # Tests of the routes
│   │   └── routes.tsx          # The list of pages
│   ├── features/               # One folder for each feature
│   │   ├── about/              # The about page
│   │   │   ├── AboutPage.test.tsx  # Tests of the about page
│   │   │   └── AboutPage.tsx       # What the application is and who builds it
│   │   ├── auth/               # Login and register
│   │   │   ├── api.ts          # register and login
│   │   │   ├── AuthCard.module.css # The animation of the card
│   │   │   ├── AuthCard.tsx    # The frame of both pages
│   │   │   ├── AuthContext.ts  # The context and the hook useAuth
│   │   │   ├── AuthForm.test.tsx # Tests of AuthForm
│   │   │   ├── AuthForm.tsx    # The form of both pages
│   │   │   ├── AuthProvider.test.tsx # Tests of AuthProvider
│   │   │   ├── AuthProvider.tsx # The token for the whole application
│   │   │   ├── formErrors.test.ts # Tests of describeError
│   │   │   ├── displayName.ts  # The name of the user, or the email
│   │   │   ├── formErrors.ts   # Where a failed answer is shown
│   │   │   ├── LoginPage.test.tsx # Tests of the login page
│   │   │   ├── LoginPage.tsx   # The login page
│   │   │   ├── RegisterPage.test.tsx # Tests of the register page
│   │   │   ├── RegisterPage.tsx # The register page
│   │   │   ├── RequireAuth.test.tsx # Tests of RequireAuth
│   │   │   ├── RequireAuth.tsx # Shows its pages only to a logged-in user
│   │   │   ├── tokenStorage.test.ts # Tests of the token storage
│   │   │   ├── tokenStorage.ts # The access token in localStorage
│   │   │   ├── types.ts        # The types of the answers and of the form
│   │   │   └── useCurrentUser.ts # Asks the backend who the user is
│   │   ├── cards/              # The cards of one deck
│   │   │   ├── api.ts          # The calls to the backend for the cards
│   │   │   ├── cardCache.ts    # The query key of the pages and the refresh of the cache
│   │   │   ├── CardFields.tsx  # The front and the back inputs
│   │   │   ├── CreateCardModal.test.tsx # Tests of the dialog that creates cards
│   │   │   ├── CreateCardModal.tsx # The dialog that creates cards
│   │   │   ├── CardItem.test.tsx # Tests of CardItem
│   │   │   ├── CardItem.tsx    # One card with both sides
│   │   │   ├── CardsPage.test.tsx # Tests of the page of the cards
│   │   │   ├── CardsPage.tsx   # The cards of a deck in numbered pages
│   │   │   ├── DeleteCardModal.test.tsx # Tests of the dialog that confirms a delete
│   │   │   ├── DeleteCardModal.tsx # The dialog that confirms a delete
│   │   │   ├── EditCardModal.test.tsx # Tests of the dialog that edits a card
│   │   │   ├── EditCardModal.tsx # The dialog that edits a card
│   │   │   ├── formErrors.ts   # Where a failed answer of a card is shown
│   │   │   ├── types.ts        # The type of a card
│   │   │   ├── useCards.ts     # The query that loads one page of the cards
│   │   │   ├── useCreateCard.ts # The mutation that creates a card
│   │   │   ├── useDeleteCard.ts # The mutation that deletes a card
│   │   │   └── useUpdateCard.ts # The mutation that changes a card
│   │   ├── decks/              # The decks
│   │   │   ├── api.ts          # The calls to the backend for the decks
│   │   │   ├── DeckCard.test.tsx # Tests of DeckCard
│   │   │   ├── DeckCard.tsx    # One deck in the list
│   │   │   ├── deckCache.ts    # The query key of the pages and the refresh of the cache
│   │   │   ├── DeckFields.tsx  # The title and the description inputs
│   │   │   ├── CreateDeckModal.test.tsx # Tests of the dialog that creates a deck
│   │   │   ├── CreateDeckModal.tsx # The dialog that creates a deck
│   │   │   ├── DecksPage.test.tsx # Tests of the page of the decks
│   │   │   ├── DecksPage.tsx   # The list of the decks in numbered pages
│   │   │   ├── DeleteDeckModal.test.tsx # Tests of the dialog that confirms a delete
│   │   │   ├── DeleteDeckModal.tsx # The dialog that confirms a delete
│   │   │   ├── EditDeckModal.test.tsx # Tests of the dialog that edits a deck
│   │   │   ├── EditDeckModal.tsx # The dialog that edits a deck
│   │   │   ├── formErrors.test.ts # Tests of describeDeckError
│   │   │   ├── formErrors.ts   # Where a failed answer of a deck is shown
│   │   │   ├── types.ts        # The types of a deck
│   │   │   ├── useCreateDeck.ts # The mutation that creates a deck
│   │   │   ├── useDeck.ts      # The query that loads one deck
│   │   │   ├── useDeckSummaries.ts # The query that loads one page of the decks
│   │   │   ├── useDeleteDeck.ts # The mutation that deletes a deck
│   │   │   └── useUpdateDeck.ts # The mutation that changes a deck
│   │   ├── home/               # The landing page
│   │   │   ├── ForgettingCurve.tsx # The animated drawing of the curve
│   │   │   ├── HomePage.module.css # The columns and the animations
│   │   │   ├── HomePage.test.tsx   # Tests of the landing page
│   │   │   └── HomePage.tsx        # The landing page
│   │   ├── legal/              # The Terms of Service and the Privacy Policy
│   │   │   ├── api.ts          # The call of GET /legal
│   │   │   ├── LegalContent.tsx # The version date and the sections of a document
│   │   │   ├── LegalPage.test.tsx # Tests of the legal pages
│   │   │   ├── LegalPage.tsx   # One document with its version date
│   │   │   ├── TermsConsent.tsx # The checkbox of the register page and its dialog
│   │   │   ├── types.ts        # The types of the documents
│   │   │   └── useLegalDocuments.ts # The query that loads both documents
│   │   ├── profile/            # The account of the user
│   │   │   ├── api.ts              # The calls that change the account
│   │   │   ├── EmailForm.tsx       # Changes the email
│   │   │   ├── errors.ts           # Puts the messages beside the fields
│   │   │   ├── NameForm.tsx        # Changes the names
│   │   │   ├── PasswordForm.tsx    # Changes the password
│   │   │   ├── ProfileForm.tsx     # The card of a form
│   │   │   ├── ProfilePage.test.tsx # Tests of the page
│   │   │   ├── ProfilePage.tsx     # The page /profile
│   │   │   └── TextField.tsx       # A labelled input
│   │   ├── settings/           # The appearance that the account keeps
│   │   │   ├── api.ts          # The calls of /settings
│   │   │   ├── SettingsPage.test.tsx # Tests of the page
│   │   │   ├── SettingsPage.tsx # The page /settings
│   │   │   ├── SettingsSync.test.tsx # Tests of SettingsSync
│   │   │   ├── SettingsSync.tsx # Applies the settings of the server
│   │   │   ├── useChangeSettings.ts # Changes or resets the settings
│   │   │   └── useSettings.ts  # Reads the settings
│   │   └── reviews/            # The review of the due cards
│   │       ├── api.ts          # Reads the due cards and sends a grade
│   │       ├── ReviewCard.tsx  # One card: the front, the answer and the grades
│   │       ├── ReviewPage.test.tsx # Tests of the review page
│   │       ├── ReviewPage.tsx  # The due cards of a deck, one at a time
│   │       ├── ReviewsPage.test.tsx # Tests of the reviews page
│   │       ├── ReviewsPage.tsx     # The decks with due cards
│   │       ├── types.ts        # The type of a grade
│   │       ├── useDueCards.ts  # The query that loads the due cards
│   │       ├── useDueDecks.ts      # The query that loads one page of the due decks
│   │       ├── useDueTotals.ts     # The query that counts the due cards
│   │       ├── useReviewCard.ts    # The mutation that grades a card
│   │       └── useReviewKeys.ts    # The keys of the review
│   ├── shared/                 # Code that several features use
│   │   ├── api/                # The client for the backend
│   │   │   ├── client.test.ts  # Tests of the client
│   │   │   ├── client.ts       # apiRequest: the one function for every call
│   │   │   ├── config.ts       # Reads the address of the API
│   │   │   ├── errors.ts       # ApiError: the one error of the client
│   │   │   ├── queryClient.test.ts # Tests of the retry rule
│   │   │   ├── queryClient.ts  # The query client and its retry rule
│   │   │   └── types.ts        # Page<T>: one page of a list
│   │   ├── components/         # Components that several features use
│   │   │   ├── Breadcrumbs.tsx     # The path to the current page
│   │   │   ├── EmptyState.tsx      # The block of an empty list
│   │   │   ├── GitHubIcon.tsx      # The GitHub mark
│   │   │   └── PageColumn.tsx      # A page as a centred column
│   │   ├── content/            # Texts that change without the code
│   │   │   └── site.json           # The personal texts and the project links
│   │   ├── pagination/         # The page number and the buttons of numbered pages
│   │   │   ├── PageControls.test.tsx # Tests of the buttons
│   │   │   ├── PageControls.tsx # Previous, Next and the position
│   │   │   ├── usePageParam.test.tsx # Tests of the page number
│   │   │   └── usePageParam.ts # The page number in the address
│   │   ├── testing/
│   │   │   ├── mockApi.ts      # Replaces fetch and sets the API address in a test
│   │   │   └── renderWithProviders.tsx # Renders routes inside the providers for a test
│   │   └── theme/              # The theme, the accent color and the animations
│   │       ├── appearance.test.ts  # Tests of the store
│   │       ├── appearance.ts       # The values, their storage and how they are applied
│   │       ├── theme.css           # The colors and the global styles
│   │       ├── ThemeMenu.test.tsx  # Tests of the theme menu
│   │       ├── ThemeMenu.tsx       # The menu that chooses the theme
│   │       ├── useAppearance.ts    # The values as state
│   │       └── useTheme.ts         # The theme as state
│   ├── main.tsx                # The entry point: loads Bootstrap and renders App
│   └── test-setup.ts           # Runs before every test file: matchers and clean-up
├── .dockerignore               # Files that stay out of the image
├── .env.development            # The address of the API for npm run dev
├── .gitignore                  # Git ignore rules of the frontend
├── .nvmrc                      # The major version of Node.js
├── .prettierignore             # Files that Prettier skips
├── .prettierrc.json            # Prettier settings
├── Dockerfile                  # The image: builds the files and serves them with nginx
├── eslint.config.js            # ESLint settings
├── index.html                  # The only HTML page; it loads src/main.tsx
├── nginx.conf                  # nginx in the image: the files and the way to the API
├── package-lock.json           # The exact version of every package
├── package.json                # Scripts, required Node.js version and packages
├── tsconfig.json               # TypeScript settings
└── vite.config.ts              # Settings of Vite and Vitest
```

Two folders are created on the computer but never committed: `node_modules/` holds the installed
packages, and `dist/` holds the result of `npm run build`. The [frontend
architecture](ARCHITECTURE.md) explains how the parts work together.

## Requirements

The frontend needs [Node.js](https://nodejs.org/) 24.15 or newer in the 24 line. npm comes with
Node.js. Check the version:

```bash
node -v
```

The version is written in two places that must change together: `.nvmrc` (`24`, the newest 24.x
for a version manager) and the `engines` field of `package.json` (`^24.15.0`, the oldest version
that works). The lower limit comes from jsdom, the browser simulation of the tests.

## Install and run

Run the commands in the `frontend/` folder:

```bash
cd frontend
npm install
npm run dev
```

`npm install` creates `node_modules/` from `package-lock.json`, so every computer gets the same
versions. The development server listens on `http://localhost:5173` and reloads the page when a
file changes. It never uses another port: when 5173 is taken, it stops with an error.

## Run with Docker

The application can run without Node.js. Run in the root folder:

```bash
docker compose up --build
```

Open `http://localhost:8080`. The [`Dockerfile`](../../frontend/Dockerfile) builds the files with
Node.js and copies them into an image of nginx. [`nginx.conf`](../../frontend/nginx.conf) serves
them, forwards the requests under `/api` to the backend, and gives `index.html` for every other
address, so a reload of any page works. The build sets `VITE_API_URL` to `/api`, so the pages and
the API share one origin. Use `--build` after a change of the code, because the image holds a copy
of it. For work on the code, `npm run dev` is faster.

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

## Adding a package

Use `npm install <package>` for a package of the application and `npm install -D <package>` for a
tool. Commit `package.json` and `package-lock.json` together. Choose only packages that are still
maintained: check the date of the last release first.

## Backend connection

The frontend reaches the backend at the address in the Vite variable `VITE_API_URL`. The file
`.env.development` sets it to `http://127.0.0.1:8000` and is committed, because it holds no
secret. Only names that start with `VITE_` reach the browser, so a secret must never be written
in this file. The address uses `127.0.0.1` and not `localhost`, because on Windows `localhost`
tries IPv6 first and makes every request slow. Vite reads the file when it starts, so restart
`npm run dev` after a change.

The backend must also allow the origin of the page, which is the development server and not the
API. In `backend/config.toml` the table `[cors]` must contain
`allowed_origins = ["http://localhost:5173"]`; see the
[backend setup](../backend/SETUP.md#configuration).

## Troubleshooting

| Symptom | Cause and fix |
|:--------|:--------------|
| `EBADENGINE` warnings from `npm install` | The installed Node.js is older than a package requires. Install the newest Node.js 24 and open a new terminal. |
| `VITE_API_URL is not set` | The file `frontend/.env.development` is missing or has no `VITE_API_URL` line. Restore it from Git and restart `npm run dev`. |
| `The server cannot be reached` (status 0) | The backend is not running at the address in `VITE_API_URL`, or it does not allow the origin `http://localhost:5173` in `[cors]`. The browser console shows the CORS message. |
| `Port 5173 is already in use` | Another development server runs. Stop it, because the backend allows only this origin. |
| Strange errors after a change of the packages | Delete `node_modules/` and run `npm install` again. The folder is rebuilt from `package-lock.json`. |
| `&&` is not accepted in Windows PowerShell 5.1 | Run the commands one after the other, or separate them with `;`. |
