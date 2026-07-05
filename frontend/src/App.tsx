import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import RequireAuth from "./components/RequireAuth";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import SeatDetailPage from "./pages/SeatDetailPage";
import CustomersPage from "./pages/CustomersPage";
import HistoryPage from "./pages/HistoryPage";
import EmployeesPage from "./pages/EmployeesPage";
import ShiftsPage from "./pages/ShiftsPage";
import SeatCategoriesPage from "./pages/SeatCategoriesPage";
import FnbOrdersPage from "./pages/FnbOrdersPage";
import PricingOverridesPage from "./pages/PricingOverridesPage";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
          <Route path="/seats/:id" element={<RequireAuth><SeatDetailPage /></RequireAuth>} />
          <Route path="/customers" element={<RequireAuth><CustomersPage /></RequireAuth>} />
          <Route path="/history" element={<RequireAuth><HistoryPage /></RequireAuth>} />
          <Route path="/employees" element={<RequireAuth><EmployeesPage /></RequireAuth>} />
          <Route path="/shifts" element={<RequireAuth><ShiftsPage /></RequireAuth>} />
          <Route path="/seat-categories" element={<RequireAuth><SeatCategoriesPage /></RequireAuth>} />
          <Route path="/fnb-orders" element={<RequireAuth><FnbOrdersPage /></RequireAuth>} />
          <Route path="/pricing-overrides" element={<RequireAuth><PricingOverridesPage /></RequireAuth>} />
          <Route path="*" element={<RequireAuth><DashboardPage /></RequireAuth>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
