import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import DashboardPage from './pages/Dashboard/DashboardPage';
import ConversationsPage from './pages/Conversations/ConversationsPage';
import OpenRecordsPage from './pages/OpenRecords/OpenRecordsPage';
import DoctorWaitingPage from './pages/DoctorWaiting/DoctorWaitingPage';
import RiskyRecordsPage from './pages/RiskyRecords/RiskyRecordsPage';
import PatientListPage from './pages/PatientList/PatientListPage';
import AppointmentsPage from './pages/Appointments/AppointmentsPage';
import ReportsPage from './pages/Reports/ReportsPage';
import SettingsPage from './pages/Settings/SettingsPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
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
      </Routes>
    </BrowserRouter>
  );
}

export default App;
