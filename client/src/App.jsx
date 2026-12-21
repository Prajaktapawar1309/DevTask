import { Navigate, Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import ProjectDetailPage from "./pages/ProjectDetailPage.jsx";
import TasksPage from "./pages/TasksPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import TeamManagementPage from "./pages/TeamManagementPage.jsx";
import WorkloadPage from "./pages/WorkloadPage.jsx";
import DeadlineAlertsPage from "./pages/DeadlineAlertsPage.jsx";
import ReminderCentrePage from "./pages/ReminderCentrePage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import ProtectedRoute from "./components/layout/ProtectedRoute.jsx";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";
import { useAuth } from "./context/AuthContext.jsx";

function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={user ? <Navigate to={user.role === "manager" ? "/manager/dashboard" : "/developer/dashboard"} replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to={user.role === "manager" ? "/manager/dashboard" : "/developer/dashboard"} replace /> : <RegisterPage />} />
      <Route element={<ProtectedRoute allowedRoles={["manager"]} />}>
        <Route path="/manager" element={<DashboardLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId" element={<ProjectDetailPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="team" element={<TeamManagementPage />} />
          <Route path="workload" element={<WorkloadPage />} />
          <Route path="deadlines" element={<DeadlineAlertsPage />} />
          <Route path="emails" element={<ReminderCentrePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["developer"]} />}>
        <Route path="/developer" element={<DashboardLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:projectId" element={<ProjectDetailPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="deadlines" element={<DeadlineAlertsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<Navigate to={user?.role === "manager" ? "/manager/profile" : "/developer/profile"} replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
