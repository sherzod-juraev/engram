# Styling

[Bootstrap](https://getbootstrap.com/) 5 gives the styles, the responsive grid and the form
elements. `main.tsx` imports its stylesheet once. The components come from
[react-bootstrap](https://react-bootstrap.github.io/), for example `Container` and `Button` in
`App`. The JavaScript of Bootstrap is not used, because react-bootstrap provides the behavior of
the components and Bootstrap would otherwise change the page behind the back of React.

## Theme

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

## Links

A link inside running text is underlined on hover and on keyboard focus, so that colour is not its
only mark. A link in the header, the side panel, the footer, the breadcrumbs or a title (the class
`title-link`) is recognized by its place. It has a neutral color and takes the accent color on
hover, and a ring shows the keyboard focus. The name of the application keeps the accent color. A link that looks like a button is not underlined. The rules are in `theme.css`.

## Other styles

A part that Bootstrap cannot express is styled with a CSS Module: a file named `*.module.css` that
sits next to its component. Vite gives the classes of such a file unique names, so they cannot
clash with other classes. `HomePage.module.css` holds the columns and the animations of the landing page: the drawing
of the forgetting curve, and the blocks that rise while the page scrolls, in a browser that
supports it. A user who prefers reduced motion gets no animation.

## Icons and breadcrumbs

The icons come from [lucide-react](https://lucide.dev/). Each icon is imported by its name, so the
build holds only the used ones. The main actions show an icon with a text. The theme menu
and the buttons of the menus of actions show only an icon, and each has an `aria-label` for screen
readers and a `title` as a tooltip. An icon itself is `aria-hidden`. The buttons of a dialog show
only text, because a confirmation must be clear.

Each deck, each card and each account on the admin page has a menu of actions behind a button with three dots
(`shared/components/ActionsMenu.tsx`). The Review link of a deck stays outside it, because it is
the action that is used most.

The cards page and the review page show breadcrumbs (`shared/components/Breadcrumbs.tsx`), which
name the current page and link to the pages above it.
