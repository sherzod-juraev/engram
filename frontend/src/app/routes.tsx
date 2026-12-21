import { Navigate, type RouteObject } from 'react-router';

import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';
import { DecksPage } from '../features/decks/DecksPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';

/**
 * The pages of the application. The router compares the address of the browser with these
 * paths and draws the matching page inside AppLayout. The path * matches every other address.
 */
export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Navigate to="/login" replace /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/decks', element: <DecksPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
