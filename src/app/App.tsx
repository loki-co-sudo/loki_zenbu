import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from './layout/AppShell';
import { HomePage } from './pages/HomePage';
import { FavoritesPage } from './pages/FavoritesPage';
import { SettingsPage } from './pages/SettingsPage';
import { ToolRoute } from './pages/ToolRoute';

/**
 * ルート定義。ツールは全部 `/t/:toolId` の1本で捌くので、
 * ツールを追加してもここは変わらない（features/registry.ts に足すだけ）。
 */
const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'favorites', element: <FavoritesPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 't/:toolId', element: <ToolRoute /> },
      { path: '*', element: <ToolRoute /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
