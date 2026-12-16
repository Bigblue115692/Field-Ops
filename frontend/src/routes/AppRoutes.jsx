import { Route, Routes } from "react-router";
import AdminDashboardPage from "../pages/AdminDashboardPage.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import ServiceHistoryPage from "../pages/ServiceHistoryPage.jsx";
import ProtectedRoute, { HomeRedirect, PublicOnlyRoute } from "./ProtectedRoute.jsx";
import { PATHS } from "./paths.js";

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path={PATHS.login}
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path={PATHS.dashboard}
        element={
          <ProtectedRoute adminOnly>
            <AdminDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path={PATHS.serviceHistory}
        element={
          <ProtectedRoute>
            <ServiceHistoryPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
