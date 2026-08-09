import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from './layout/AppShell';
import { HomePage } from './pages/HomePage';
import { FavoritesPage } from './pages/FavoritesPage';
import { SettingsPage } from './pages/SettingsPage';
import SecretsPage from './pages/SecretsPage';
import PrivacyPage from './pages/PrivacyPage';
import { ToolRoute } from './pages/ToolRoute';
import { RouteErrorPage } from './pages/RouteErrorPage';

/**
 * ルート定義。ツールは全部 `/t/:toolId` の1本で捌くので、
 * ツールを追加してもここは変わらない（features/registry.ts に足すだけ）。
 *
 * 各子ルートに `errorElement` を付けている（`AppShell` 自体には付けない）。
 * こうすると描画中の例外は `AppShell` の `Outlet` の中身だけを差し替え、
 * タブバーは残る。react-router の既定エラー画面（英語で
 * "Unexpected Application Error!"）をそのまま出さないための対策（ADR-0014）。
 */
const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage />, errorElement: <RouteErrorPage /> },
      { path: 'favorites', element: <FavoritesPage />, errorElement: <RouteErrorPage /> },
      { path: 'settings', element: <SettingsPage />, errorElement: <RouteErrorPage /> },
      { path: 'secrets', element: <SecretsPage />, errorElement: <RouteErrorPage /> },
      { path: 'privacy', element: <PrivacyPage />, errorElement: <RouteErrorPage /> },
      { path: 't/:toolId', element: <ToolRoute />, errorElement: <RouteErrorPage /> },
      { path: '*', element: <ToolRoute />, errorElement: <RouteErrorPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
