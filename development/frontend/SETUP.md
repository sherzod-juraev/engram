# Frontend setup

The folders of the frontend are described in [the project structure](STRUCTURE.md), and the
scripts, the tests and the continuous integration in [checks](CHECKS.md).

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
