import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CaregiverLayout } from './components/CaregiverLayout';
import { AdminLayout } from './components/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { CaregiverDashboardPage } from './pages/caregiver/CaregiverDashboardPage';
import { CaregiverPatientsPage } from './pages/caregiver/CaregiverPatientsPage';
import { PatientOverviewPage } from './pages/caregiver/PatientOverviewPage';
import { MonitoringPage } from './pages/caregiver/MonitoringPage';
import { ReportsPage } from './pages/caregiver/ReportsPage';
import { CaregiverAppointmentsPage } from './pages/caregiver/CaregiverAppointmentsPage';
import { CaregiverStockPage } from './pages/caregiver/CaregiverStockPage';
import { CaregiverEmergencyPage } from './pages/caregiver/CaregiverEmergencyPage';
import { CaregiverNotificationsPage } from './pages/caregiver/CaregiverNotificationsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminMonitoringPage } from './pages/admin/AdminMonitoringPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/caregiver"
            element={
              <ProtectedRoute allowedRoles={['caregiver']}>
                <CaregiverLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<CaregiverDashboardPage />} />
            <Route path="patients" element={<CaregiverPatientsPage />} />
            <Route path="patients/:patientId" element={<PatientOverviewPage />} />
            <Route path="monitoring" element={<MonitoringPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="appointments" element={<CaregiverAppointmentsPage />} />
            <Route path="stock" element={<CaregiverStockPage />} />
            <Route path="emergency" element={<CaregiverEmergencyPage />} />
            <Route path="notifications" element={<CaregiverNotificationsPage />} />
          </Route>

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="monitoring" element={<AdminMonitoringPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
