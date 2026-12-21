# Frontend setup

## Project structure

```text
frontend/
├── src/                        # Source code
│   ├── app/                    # The application as a whole
│   │   ├── App.test.tsx        # Tests of App
│   │   └── App.tsx             # The root component
│   ├── features/               # One folder for each feature; empty until the first feature
│   │   └── .gitkeep            # Keeps the empty folder in Git
│   ├── shared/                 # Code that several features use; empty until it is needed
│   │   └── .gitkeep            # Keeps the empty folder in Git
│   ├── main.tsx                # The entry point: loads Bootstrap and renders App
│   └── test-setup.ts           # Runs before every test file: matchers and clean-up
├── .gitignore                  # Git ignore rules of the frontend
├── .nvmrc                      # The major version of Node.js
├── .prettierignore             # Files that Prettier skips
├── .prettierrc.json            # Prettier settings
├── eslint.config.js            # ESLint settings
├── index.html                  # The only HTML page; it loads src/main.tsx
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

Run `typecheck`, `lint`, `format:check` and `test` before a pull request. Each of them must pass.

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

The frontend does not call the backend yet. When it does, the backend must allow the origin of the
development server. In `backend/config.toml` the table `[cors]` must contain
`allowed_origins = ["http://localhost:5173"]`; see the
[backend setup](../backend/SETUP.md#configuration).

## Troubleshooting

| Symptom | Cause and fix |
|:--------|:--------------|
| `EBADENGINE` warnings from `npm install` | The installed Node.js is older than a package requires. Install the newest Node.js 24 and open a new terminal. |
| `Port 5173 is already in use` | Another development server runs. Stop it, because the backend allows only this origin. |
| Strange errors after a change of the packages | Delete `node_modules/` and run `npm install` again. The folder is rebuilt from `package-lock.json`. |
| `&&` is not accepted in Windows PowerShell 5.1 | Run the commands one after the other, or separate them with `;`. |
