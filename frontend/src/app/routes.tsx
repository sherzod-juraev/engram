import { Navigate, type RouteObject } from 'react-router';

import { AdminPage } from '../features/admin/AdminPage';
import { AboutPage } from '../features/about/AboutPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { CardsPage } from '../features/cards/CardsPage';
import { DecksPage } from '../features/decks/DecksPage';
import { HomePage } from '../features/home/HomePage';
import { LegalPage } from '../features/legal/LegalPage';
import { HistoryPage } from '../features/reviews/HistoryPage';
import { ReviewPage } from '../features/reviews/ReviewPage';
import { ReviewsPage } from '../features/reviews/ReviewsPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';
import { RequireAdmin } from './RequireAdmin';

/**
 * The pages of the application. The router compares the address of the browser with these
 * paths and draws the matching page inside AppLayout. The path * matches every other address.
 * The pages under RequireAuth are shown only to a logged-in user.
 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/terms', element: <LegalPage kind="terms" /> },
      { path: '/privacy', element: <LegalPage kind="privacy" /> },
      {
        element: <RequireAuth />,
        children: [
          { path: '/decks', element: <DecksPage /> },
          { path: '/decks/:deckId', element: <CardsPage /> },
          { path: '/reviews/:deckId', element: <ReviewPage /> },
          { path: '/reviews', element: <ReviewsPage /> },
          { path: '/cards/:cardId/history', element: <HistoryPage /> },
          // The profile was a page of its own. Old links still work.
          { path: '/profile', element: <Navigate to="/settings" replace /> },
          { path: '/settings', element: <SettingsPage /> },
          { element: <RequireAdmin />, children: [{ path: '/admin', element: <AdminPage /> }] },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
