import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import RequireAuth from "./components/RequireAuth";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import SeatDetailPage from "./pages/SeatDetailPage";
import CustomersPage from "./pages/CustomersPage";
import HistoryPage from "./pages/HistoryPage";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/seats/:id" element={<SeatDetailPage />} />
            <Route path="/customers" element={<CustomersPage />} />
          </Route>
          <Route element={<RequireAuth adminOnly />}>
            <Route path="/history" element={<HistoryPage />} />
          </Route>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
