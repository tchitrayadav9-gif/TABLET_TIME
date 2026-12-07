import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PatientLayout } from './components/PatientLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { SchedulePage } from './pages/SchedulePage';
import { MedicinesPage } from './pages/MedicinesPage';
import { MedicineFormPage } from './pages/MedicineFormPage';
import { MedicineDetailPage } from './pages/MedicineDetailPage';
import { HistoryPage } from './pages/HistoryPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { StockPage } from './pages/StockPage';
import { EmergencyContactsPage } from './pages/EmergencyContactsPage';
import { CaregiverLinkingPage } from './pages/CaregiverLinkingPage';
import { ProfilePage } from './pages/ProfilePage';
import { PatientNotificationsPage } from './pages/PatientNotificationsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            element={
              <ProtectedRoute>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/medicines" element={<MedicinesPage />} />
            <Route path="/medicines/new" element={<MedicineFormPage />} />
            <Route path="/medicines/:id" element={<MedicineDetailPage />} />
            <Route path="/medicines/:id/edit" element={<MedicineFormPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/appointments" element={<AppointmentsPage />} />
            <Route path="/stock" element={<StockPage />} />
            <Route path="/emergency-contacts" element={<EmergencyContactsPage />} />
            <Route path="/caregivers" element={<CaregiverLinkingPage />} />
            <Route path="/notifications" element={<PatientNotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
