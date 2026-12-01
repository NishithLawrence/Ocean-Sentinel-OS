import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from '../layouts/AppLayout.jsx'
import Admin from '../pages/Admin.jsx'
import Alerts from '../pages/Alerts.jsx'
import Analytics from '../pages/Analytics.jsx'
import CoralScan from '../pages/CoralScan.jsx'
import Dashboard from '../pages/Dashboard.jsx'
import Login from '../pages/Login.jsx'
import MissionPlanner from '../pages/MissionPlanner.jsx'
import NotFound from '../pages/NotFound.jsx'
import Profile from '../pages/Profile.jsx'
import ReefDetails from '../pages/ReefDetails.jsx'
import Reports from '../pages/Reports.jsx'
import ScanHistory from '../pages/ScanHistory.jsx'
import TeamManagement from '../pages/TeamManagement.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

const protectedPage = (Page) => <AppLayout><Page /></AppLayout>

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={protectedPage(Dashboard)} />
        <Route path="/coral-scan" element={protectedPage(CoralScan)} />
        <Route path="/history" element={protectedPage(ScanHistory)} />
        <Route path="/home" element={<Navigate to="/dashboard" replace />} />
        <Route path="/reefs" element={protectedPage(ReefDetails)} />
        <Route path="/reef/:id" element={protectedPage(ReefDetails)} />
        <Route path="/missions" element={protectedPage(MissionPlanner)} />
        <Route path="/analytics" element={protectedPage(Analytics)} />
        <Route path="/reports" element={protectedPage(Reports)} />
        <Route path="/teams" element={protectedPage(TeamManagement)} />
        <Route path="/alerts" element={protectedPage(Alerts)} />
        <Route path="/profile" element={protectedPage(Profile)} />
        <Route path="/admin" element={protectedPage(Admin)} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
