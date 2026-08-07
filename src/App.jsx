import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import MainLayout from './layouts/MainLayout';
import AuthPage from './pages/Auth/AuthPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import ConversationsPage from './pages/Conversations/ConversationsPage';
import OpenRecordsPage from './pages/OpenRecords/OpenRecordsPage';
import DoctorWaitingPage from './pages/DoctorWaiting/DoctorWaitingPage';
import RiskyRecordsPage from './pages/RiskyRecords/RiskyRecordsPage';
import PatientListPage from './pages/PatientList/PatientListPage';
import AppointmentsPage from './pages/Appointments/AppointmentsPage';
import ReportsPage from './pages/Reports/ReportsPage';
import SettingsPage from './pages/Settings/SettingsPage';

function ProtectedRoute({ children }) {
  const isAuthenticated = useSelector((state) => state.auth?.isAuthenticated);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<AuthPage />} />
        <Route
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="konusmalar" element={<ConversationsPage />} />
          <Route path="acik-kayitlar" element={<OpenRecordsPage />} />
          <Route path="doktor-bekleyen" element={<DoctorWaitingPage />} />
          <Route path="riskli-kayitlar" element={<RiskyRecordsPage />} />
          <Route path="hasta-listesi" element={<PatientListPage />} />
          <Route path="randevular" element={<AppointmentsPage />} />
          <Route path="raporlar" element={<ReportsPage />} />
          <Route path="ayarlar" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
