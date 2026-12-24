# Frontend project structure

The folders and what they hold. A module describes itself in its comments, and a test file sits
next to the file that it tests.

```text
frontend/
├── src/
│   ├── app/             # The root component, the frame, the navigation bar and the routes
│   ├── features/        # One folder for each feature
│   │   ├── about/
│   │   ├── admin/       # The page of the accounts
│   │   ├── auth/        # Register, login, the token and the current user
│   │   ├── cards/
│   │   ├── decks/
│   │   ├── home/        # The landing page
│   │   ├── legal/       # Terms of Service and Privacy Policy
│   │   ├── profile/
│   │   ├── reviews/
│   │   └── settings/
│   ├── shared/          # Code that several features use
│   │   ├── api/         # The client of the backend and the query client
│   │   ├── components/  # Menus, fields, empty states, breadcrumbs
│   │   ├── content/     # Texts that change without the code
│   │   ├── pagination/
│   │   ├── testing/     # Helpers of the tests
│   │   └── theme/       # Theme, accent color and animations
│   └── main.tsx         # The entry point
├── Dockerfile           # Builds the files and serves them with nginx
├── nginx.conf
├── package.json         # Scripts and packages
└── vite.config.ts       # Vite and Vitest
```

`node_modules/` and `dist/` are created on the computer and never committed.
