# Frontend architecture

This document describes the frontend as it exists now. The frontend is a single-page application:
the browser loads one HTML page, and React draws everything else. Today the application has a
register page, a login page, a home page, an about page, pages for the terms of service and the privacy policy, a page of the decks, a page of the cards of one deck, a
review page and a reviews page. The last four are open only to a logged-in user. The pages call the backend to register, to log in, to check who
the user is, to read the decks and the cards of a deck, to create a deck, to change a deck, to
delete it, to create, change and delete a card, and to review the due cards of a deck.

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

`features/` holds `about/` (the about page), `admin/` (the accounts, for admins), `auth/` (the register page and the login page), `home/` (the landing page), `legal/` (the terms of service and the privacy policy), `decks/` (the list of the
decks), `cards/` (the cards of one deck) and `reviews/` (the review of the due cards); the other
features are added together with their first code. `shared/` holds the [API client](#talking-to-the-api), the [controls of the
pages](#pages-of-a-list), the [theme](#styling), the block of an empty list
(`components/EmptyState.tsx`), the
breadcrumbs, the GitHub icon, the [personal texts and links](#personal-texts-and-links) and the helpers for
tests.

The import rules are the same as in the backend:

- `shared/` imports no feature.
- A feature imports `shared/`, and may import another feature only in one direction that is
  agreed first; two features never import each other.
- `app/` may import everything.

Today four features import another one. `home` imports `auth`, to lead a visitor and a logged-in
user to different pages. `decks` imports `auth`: its hooks read the token with
`useAuth`. `cards` imports `auth` for the same reason, and `decks` for the title of the deck above
its cards (`useDeck`). `reviews` imports `auth`, `decks` and `cards`, and neither of them imports
`reviews`: they link to the review page with an address. `auth` never imports `decks` or `cards`, and `decks` never imports `cards`:
the title of a deck links to its cards with an address, not with an import. This is the same
direction as in the backend, where `cards` imports `decks`. No automatic check enforces these
rules yet. They are conventions that a review must hold.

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
| `/` | `HomePage` in `features/home/`, open to everyone |
| `/login` | `LoginPage` in `features/auth/` |
| `/register` | `RegisterPage` in `features/auth/` |
| `/about` | `AboutPage` in `features/about/`, open to everyone |
| `/terms`, `/privacy` | `LegalPage` in `features/legal/`, open to everyone. The text and the version come from `GET /legal` |
| `/decks` | `DecksPage` in `features/decks/`, behind `RequireAuth` |
| `/decks/:deckId` | `CardsPage` in `features/cards/`, behind `RequireAuth` |
| `/settings` | `SettingsPage` in `features/settings/`, behind `RequireAuth` |
| `/profile` | `ProfilePage` in `features/profile/`, behind `RequireAuth` |
| `/admin` | `AdminPage` in `features/admin/`, behind `RequireAuth` and `RequireAdmin` |
| `/decks/:deckId/review` | `ReviewPage` in `features/reviews/`, behind `RequireAuth` |
| `/reviews` | `ReviewsPage` in `features/reviews/`, behind `RequireAuth` |
| any other address | `NotFoundPage` |

All pages are children of `AppLayout`. It draws the header (`AppNavbar`), the Bootstrap
`Container` with the page of the current address in its `Outlet`, and the footer (`AppFooter`). Between
the header and the page, `PrototypeNotice` warns that the application is a prototype; it scrolls
with the page and cannot be closed. A
short page still has its footer at the bottom of the window. The header holds the name of the
application, the links "Home", "Decks", "Reviews" (with the number of due cards) and "About", the
controls of the account. A visitor gets the theme menu and the links "Sign in" and "Sign up" (see
[closed registration](#closed-registration)). A logged-in user gets
the name (the email if there is no name), the links to the profile and the settings and the button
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
user (`useCurrentUser`) and the decks (`useDeckSummaries`, a list in pages; see [decks](#decks)).

## Authentication

The folder `src/features/auth/` holds the register page, the login page and what they need.

| File | Holds |
|:-----|:------|
| `types.ts` | `UserRead` and `TokenRead`, the answers of the backend, and `Credentials`, what the form sends. They follow the backend contract and are not checked at run time. |
| `api.ts` | `register` and `login`. Login sends a form whose email field is named `username`, because the endpoint follows OAuth2. |
| `AuthForm.tsx` | The form of both pages. Its two inputs are controlled: the text on the screen comes from state, and every key press changes the state. The page that uses the form sends the request. |
| `AuthCard.tsx` | The frame of both pages: a small card in the middle with an icon and the title. Its short animation is skipped for a user who prefers reduced motion. |
| `RegisterPage.tsx` with `legal/TermsConsent.tsx` | The register page adds the required checkbox for the Terms of Service and the Privacy Policy to the form. |
| `formErrors.ts` | `describeError` decides where a failed answer is shown. A 422 answer goes under the fields that it names (the field `username` of the login endpoint is the email field), a 409 answer goes under the email field, and everything else goes into an alert above the form. |
| `RegisterPage.tsx`, `LoginPage.tsx` | Send the request with `useMutation` and show the messages. |
| `tokenStorage.ts` | Saves, reads and deletes the access token in `localStorage` under the key `engram.token`. Only `AuthProvider` uses it. |
| `AuthContext.ts`, `AuthProvider.tsx` | The token for the whole application. `useAuth()` gives `token`, `login` and `logout`. |
| `useCurrentUser.ts` | Asks `GET /users/me` with `useQuery`. Without a token the query does not run. |
| `useRegistrationOpen.ts` | Asks `GET /auth/registration`, whether a visitor may create an account. |
| `RequireAuth.tsx` | A route wrapper that shows its pages only to a user whom the backend knows. |

The path of a new user: the register page sends the account to the backend, logs in with the same
email and password, gives the token to `AuthProvider` and opens `/decks`. If only the log in fails,
it opens `/login` with a message that the account is created, because a second registration would
answer that the email is taken. The login page sends the email and the password and opens `/decks`
in the same way. While a request runs, the button of the form is disabled.

Registration needs an accepted version of the legal documents. `TermsConsent` belongs to the
feature `legal`. Its links open a document in a dialog, so the typed email and password stay, and a
click with Ctrl opens the page of the document. The box counts as checked only while the accepted
version is the loaded one. When the backend answers that the version is outdated, the page loads the
documents again, which empties the box, and the user decides again.

The token lives in state, because React redraws the screen only when state changes, and
`localStorage` keeps a copy so that a reload does not log the user out. `AuthProvider` reads the
copy once, when the application starts.

### Closed registration

The backend can close the registration. `useRegistrationOpen` reads this, and the pages then offer
no sign up: the header has no "Sign up", the login page has no link to it, "Get started" of the
home page opens the login page, and `/register` shows a message in place of the form. The answer
counts as open until the backend says otherwise, also when the request fails, so that the links do
not appear late on a normal server. The protection is in the backend, which answers 403.

`RequireAuth` guards the pages inside it:

- Without a token it redirects to `/login`, and no request is sent.
- With a token it asks the backend who the user is. While the answer is awaited it shows a
  spinner.
- A 401 answer means that the backend refuses the token, because it expired or is wrong. The user
  goes to the login page, and `AuthProvider` deletes the token (see below).
- Any other failure, such as a lost network or a server error, keeps the token and shows a
  message. The user is still logged in, and a lost connection must not log anyone out.

`AppNavbar` and `RequireAuth` both call `useCurrentUser`. The two calls use the same query key, so
the backend receives one request.

A logout deletes the token from the storage and from state, and clears the whole cache of
queries, so the next user never sees what was loaded for the previous one.

A script that runs in the page can read `localStorage`. The application shows only plain text,
which React escapes, so the risk is accepted for the first version. A cookie that the page cannot
read is a later option.

Every query follows one rule, and `AuthProvider` applies it in one place: when the backend answers
a query with 401, the user is logged out. `AuthProvider` listens to the cache of the queries, so a
query that is added later needs no code of its own for this. A mutation is not watched, because a
401 answer to the login form only means a wrong password, and the message must stay on the form.
Other statuses, such as 403, 404 and 500, and a lost network do not log anyone out.

## Decks

The folder `src/features/decks/` holds the page of the decks. It reads `GET /summary/decks`, which
gives each deck with `card_count` and `due_count`, newest first, in numbered pages.

| File | Holds |
|:-----|:------|
| `types.ts` | `DeckSummary`, one deck with its two numbers, `DeckRead`, the answer of `POST /decks` and `PATCH /decks/{id}`, and `DeckCreate` and `DeckUpdate`, their bodies. |
| `api.ts` | `fetchDeckSummaries(page, token)`, `fetchDeck`, `createDeck`, `updateDeck`, `deleteDeck` and `PAGE_SIZE`, which is 12, so that a grid of 1, 2 or 3 columns fills every row. |
| `deckCache.ts` | The first part of the query key of the pages (`DECK_SUMMARIES_KEY`) and `invalidateDeckSummaries`, which marks every cached page as out of date. The query and the three mutations share them, so the key is written once. |
| `useDeckSummaries.ts` | The query of one page. The number of the page is part of the query key, so each page has its own place in the cache, and a page that was seen before shows at once. `keepPreviousData` keeps the old page on the screen while the new one loads, so the list does not flash empty. |
| `useDeck.ts` | The query of one deck, with the key `['deck', id]`. The page of the cards uses it for the title. |
| `DeckCard.tsx` | One deck: the title, which is a link to the cards of the deck, the description, number of cards and number of due cards, the Review link and the menu with View, Edit and Delete. The card only reports a click; the page owns the dialogs. |
| `useCreateDeck.ts`, `useUpdateDeck.ts`, `useDeleteDeck.ts` | The mutations. Each one marks every cached page of the decks as out of date after a success. |
| `DeckFields.tsx` | The two controlled inputs of a deck, the title and the description. The dialogs that create and edit a deck both use them. |
| `CreateDeckModal.tsx` | The dialog that creates a deck. |
| `EditDeckModal.tsx` | The dialog that changes the title and the description. Its fields start with the values of the deck. |
| `DeleteDeckModal.tsx` | The dialog that asks for a confirmation before a delete and says how many cards go with the deck. |
| `formErrors.ts` | `describeDeckError` decides where a failed answer is shown: a 409 answer under the title, a 422 answer under the field that it names, everything else in an alert above the fields. The create form and the edit dialog share it. |
| `DecksPage.tsx` | The button New deck, the list in a responsive grid, the controls of the pages, the open dialog, and the messages for loading, errors and an empty list. |

The page number and the buttons of the pages are the same as on the page of the cards, so they live
in [`shared/pagination`](#pages-of-a-list). The number is in the address, `/decks?page=2`.

A page after the last one is not an error of the backend: it answers 200 with no items, because the
user may have deleted decks while the page was open. The page then opens the last page, and page 1
when the list is empty. This waits until the old page is no longer a stand-in, so a page that is
still loading is not mistaken for a missing one.

A deck is created in `CreateDeckModal`, which the button New deck beside the title opens, and also
the button of the empty state. A dialog keeps the list right under the title, and it works like the
dialogs that edit and delete. After a success the dialog closes and the page opens page 1, because
the new deck is the newest and so it is first there. The cache of the queries is a copy of what the server said,
and a new deck makes the copy wrong: the deck is missing and the pages have moved. `useCreateDeck`
therefore marks every page under the key `deckSummaries` as out of date. The page on the screen is
read again at once, and the other pages are read again when the user opens them. This is safer than
adding the deck to the copy by hand, because the backend also counts the cards.

Each card has the buttons Edit and Delete. A click only tells the page, and the page opens
`EditDeckModal` or `DeleteDeckModal` for that deck. The page owns the dialog, and not the card,
because a new read of the list can remove a card (a deck deleted in another tab) while its dialog
still shows a message. A dialog is mounted only while it is open, so every opening starts from the
current values of the deck, without an old message.

The edit dialog sends both fields with `PATCH /decks/{id}`. A taken title (409) and an invalid
value (422) are shown in the dialog, which stays open and keeps the text. A 404 answer means that
the deck is gone; the dialog shows the message, and the list is read again so that the card
disappears. A delete cannot be undone and takes the cards of the deck with it, so nothing is sent
until the user confirms, and the dialog names the number of cards. A 404 answer to a delete counts
as a success, because the deck is gone, which is what the user wanted. After a delete the list is
read again. If the deleted deck was the only one on the last page, that page is now empty, and the
rule for a page after the last one opens the new last page.

The numbers of a deck are counted by the backend at the moment of the request. The query is
read again when the window gets the focus, so the numbers stay close to the truth after a review.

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

## Cards

The folder `src/features/cards/` holds the page of one deck. The address `/decks/:deckId` names
the deck, and `useParams` reads it. The page reads `GET /decks/{deck_id}/cards` in numbered pages
of 10, newest first, and `GET /decks/{id}` for the title.

| File | Holds |
|:-----|:------|
| `types.ts` | `Card`, as `CardRead` of the backend gives it, with the fields of the scheduling state, `CardCreate`, the body of a new card, and `CardUpdate`, the body of a change. |
| `api.ts` | `fetchCards(deckId, page, token)`, `createCard`, `updateCard`, `deleteCard` and `PAGE_SIZE`, which is 10, because the cards are shown one below the other and a side can be long. |
| `useCards.ts` | The query of one page. The key is `['cards', deckId, page]`, so the cards of two decks never share a place in the cache. `keepPreviousData` keeps the old page on the screen while the new one loads. |
| `CardItem.tsx` | One card with both sides and the menu with Edit and Delete. The text keeps its line breaks and breaks a very long word. |
| `cardCache.ts` | The first part of the query key (`CARDS_KEY`) and `invalidateCards`, which marks the pages of one deck as out of date. |
| `useCreateCard.ts`, `useUpdateCard.ts`, `useDeleteCard.ts` | The mutations. |
| `CardFields.tsx` | The two controlled inputs of a card. The dialogs that create and edit a card both use them. |
| `CreateCardModal.tsx` | The dialog that creates cards, one after the other. |
| `EditCardModal.tsx` | The dialog that changes the front and the back. |
| `DeleteCardModal.tsx` | The dialog that asks for a confirmation before a delete. |
| `formErrors.ts` | `describeCardError` decides where a failed answer is shown: a 422 answer under the field that it names, everything else in an alert above the fields. |
| `CardsPage.tsx` | The breadcrumbs, the title with the buttons Review due cards and New card at its right end, the list, the controls of the pages, and the messages for loading, errors, a deck without cards and a deck that was not found. |

The title and the cards are two queries that start together. A 404 answer from either of them
means that the user has no such deck (a foreign deck and an unknown deck give the same answer), and
the page says so. Any other failure of the title leaves the cards on the screen under the title
"Cards". The list shows both sides of a card, because a user who manages cards must see both; the
[review page](#review) shows the front first.

A card is created in `CreateCardModal`. Cards are often typed one after the other, so the dialog
stays open after a success: it clears the fields, puts the cursor back into the front field and
says how many cards were added. The page opens page 1, where the new card is first. One new
card makes two copies in the cache wrong: the pages of the cards of this deck, and the pages of the
decks, which count the cards and the due cards. `useCreateCard` marks both as out of date. This is
why `cards` also imports `invalidateDeckSummaries` of `decks`. A 404 answer means that the deck is
gone, so the cards are read again and the page says that the deck was not found.

The buttons of a card open `EditCardModal` or `DeleteCardModal`, and `CardsPage` owns the dialog,
as on the page of the decks. A change of the text marks only the pages of the cards of the deck as
out of date, because no number of the decks changes. It does not change the review schedule. A
delete marks the decks too. A 404 answer to a delete counts as a success, and a 404 answer to a
change shows the message and reads the list again. If the deleted card was the only one on the last
page, the rule for a page after the last one opens the new last page.

## Review

The folder `src/features/reviews/` holds the review page, `/decks/:deckId/review`, and the reviews
page, `/reviews`, which lists the decks with due cards. The button
Review of a deck with due cards and the button "Review due cards" of the page of the cards lead to
it.

| File | Holds |
|:-----|:------|
| `types.ts` | `Grade`: `again`, `hard`, `good` or `easy`. |
| `api.ts` | `fetchDueCards`, which reads `GET /decks/{deck_id}/cards/due`, and `reviewCard`, which sends the grade to `POST /cards/{card_id}/reviews`. |
| `useDueCards.ts` | The query of the due cards. The list is not kept after the page is left. |
| `useReviewCard.ts` | The mutation of a grade. |
| `ReviewCard.tsx` | The front, the button "Show answer", then the back and the four grades. |
| `useReviewKeys.ts` | The keyboard: Space shows the answer, and the keys 1 to 4 give the grades. |
| `ReviewPage.tsx` | The first due card, and the messages for loading, errors, no due card and a deck that was not found. |
| `ReviewsPage.tsx` | The number of due cards and the due decks in numbered pages, each with the button Review. |
| `useDueDecks.ts`, `useDueTotals.ts` | The queries of `GET /summary/decks?due_only=true` and `GET /summary/due`. The header uses the totals too. |

Both keys start with `DECK_SUMMARIES_KEY`, so every mutation that refreshes the pages of the decks
also refreshes the due decks and the number in the header. The backend filters the decks, because a
due deck may be on any page of the full list.

The frontend computes no due date and keeps no queue. It sends the grade, the scheduler of the
backend moves the card, and the due cards are read again, so the next card comes to the front. This
costs one request for each card and keeps the algorithm in one place. Whether the answer is shown
is state of the screen only; every card has its own component, so the next one starts hidden.

The keyboard listener is on the window, because no element of the review has the focus after a new
card. It leaves alone a key with Ctrl, Alt or Meta, a key that is held down, and Space on a focused
button or link, which the browser already turns into a click.

A grade must not be sent twice. A ref in `ReviewCard` lets only one through, also when a second key
follows before the screen is drawn again. The buttons are off until the due cards are read again. When that
read fails, the page shows the error instead of the old list, which may still start with the
graded card. A review also changes the cards of the deck and the number of due cards of the deck,
so `useReviewCard` marks both as out of date.

## Profile

The page `/profile` has three forms, each with its own request, so a mistake in one does not stop
the others.

| File | What it does |
|:-----|:-------------|
| `features/profile/api.ts` | `PATCH /users/me`, `PUT /users/me/email` and `PUT /users/me/password`. |
| `features/profile/NameForm.tsx`, `EmailForm.tsx`, `PasswordForm.tsx` | One card each. The new email and the new password are typed twice; the repeated value stays in the browser. |
| `features/profile/errors.ts` | Puts the messages of the server beside the fields. |
| `features/profile/ProfileForm.tsx` | The card of a form. The labelled input is `shared/components/TextField.tsx`. |
| `features/auth/displayName.ts` | The name for the header, or the email. |

A change of the names or the email puts the answer into the cache of `GET /users/me`, so the header
changes at once. A change of the password ends every earlier token, also the one of this browser,
so the page stores the token of the answer. It cancels the running queries first, because a 401 of
a request with the old token would sign the user out.

## Administration

The page `/admin` in `features/admin/` lists the accounts and creates new ones with
`GET` and `POST /admin/users`. The menu of a row deletes an account with `DELETE /admin/users/{id}`
after a confirmation, and an admin account has no menu. The search, the order and the page are in the address. The search is
sent after a short pause in the typing.

`app/RequireAdmin.tsx` shows the not found page to a user without the flag `is_admin`, and the
header shows the link "Admin" only to an admin. Both only hide the pages. The backend protects the
data.

## Styling

[Bootstrap](https://getbootstrap.com/) 5 gives the styles, the responsive grid and the form
elements. `main.tsx` imports its stylesheet once. The components come from
[react-bootstrap](https://react-bootstrap.github.io/), for example `Container` and `Button` in
`App`. The JavaScript of Bootstrap is not used, because react-bootstrap provides the behavior of
the components and Bootstrap would otherwise change the page behind the back of React.

### Theme

A user chooses the theme (`system`, `light`, `dark`), the accent color (`indigo`, `green`, `rose`,
`amber`) and the animations (`system`, `off`). `shared/theme/` applies these values and knows no
account. `features/settings/` keeps them on the server.

| File | Holds |
|:-----|:------|
| `shared/theme/theme.css` | The colors, one block of variables for each accent, and the rule that turns animations off. The stylesheet of Bootstrap is compiled, so the file also overrides the rules that hold a fixed blue. |
| `shared/theme/appearance.ts` | A small store: the values, their copy in `localStorage`, and the attributes `data-bs-theme`, `data-accent` and `data-animations` of `<html>`. |
| `shared/theme/useAppearance.ts`, `useTheme.ts` | The values as React state (`useSyncExternalStore`). `useTheme` also follows a change of the operating system. |
| `shared/theme/ThemeMenu.tsx` | The menu in the navigation bar for a visitor, who has no settings page. |
| `features/settings/api.ts` | `GET`, `PATCH` and `DELETE /settings`. |
| `features/settings/useSettings.ts`, `useChangeSettings.ts` | The settings of the server as a query, and their change. The page reacts before the answer arrives, the requests run one after another, and the settings are read again after the last one. |
| `features/settings/SettingsSync.tsx` | Applies the settings of the server to the browser. Without a login it resets the accent and the animations and keeps the theme. |
| `features/settings/SettingsPage.tsx` | The page `/settings`, with "Set default". |

For a logged-in user the server is the source of truth, also over a theme that was chosen before
the login. The copy in the browser lets `main.tsx` apply the appearance before the first render, so
the page does not flash. The default values of an account are defined by the backend only.

### Links

A link inside running text is underlined on hover and on keyboard focus, so that colour is not its
only mark. A link in the header, the side panel, the footer, the breadcrumbs or a title (the class
`title-link`) is recognized by its place. It has a neutral color and takes the accent color on
hover, and a ring shows the keyboard focus. The name of the application keeps the accent color. A link that looks like a button is not underlined. The rules are in `theme.css`.

### Other styles

A part that Bootstrap cannot express is styled with a CSS Module: a file named `*.module.css` that
sits next to its component. Vite gives the classes of such a file unique names, so they cannot
clash with other classes. `HomePage.module.css` holds the columns and the animations of the landing page: the drawing
of the forgetting curve, and the blocks that rise while the page scrolls, in a browser that
supports it. A user who prefers reduced motion gets no animation.

### Icons and breadcrumbs

The icons come from [lucide-react](https://lucide.dev/). Each icon is imported by its name, so the
build holds only the used ones. The main actions show an icon with a text. The Edit and Delete
buttons of a list and the theme menu show only an icon, and each has an `aria-label` for screen
readers and a `title` as a tooltip. An icon itself is `aria-hidden`. The buttons of a dialog show
only text, because a confirmation must be clear.

Each deck and each card has a menu of actions behind a button with three dots
(`shared/components/ActionsMenu.tsx`). The Review link of a deck stays outside it, because it is
the action that is used most.

The cards page and the review page show breadcrumbs (`shared/components/Breadcrumbs.tsx`), which
name the current page and link to the pages above it.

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
request. Its function `respondWith` gives every call a new answer, and `respondByPath` answers by
the path of the request, for a page that sends several different requests. A function as an answer
gets the address and the options of the request, so it can answer by a query parameter, by the
method or by the body.

## Dependencies

The packages of the application are `react`, `react-dom`, `react-router`,
`@tanstack/react-query`, `bootstrap`, `react-bootstrap` and `lucide-react`. All other packages are tools for
building, checking and testing, and they never reach the browser.
