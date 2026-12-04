import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MoodTracker from './pages/MoodTracker';
import HabitTracker from './pages/HabitTracker';
import Journal from './pages/Journal';
import Focus from './pages/Focus';
import StudyHub from './pages/StudyHub';
import TeachMeBack from './pages/TeachMeBack';
import Community from './pages/Community';
import Challenges from './pages/Challenges';
import ResourceLibrary from './pages/ResourceLibrary';
import Appointments from './pages/Appointments';
import Profile from './pages/Profile';
import CounselorDashboard from './pages/CounselorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import ProtectedRoute from './routes/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/dashboard" element={<ProtectedRoute allowedRoles={['student']}><Dashboard /></ProtectedRoute>} />
      <Route path="/mood" element={<ProtectedRoute allowedRoles={['student']}><MoodTracker /></ProtectedRoute>} />
      <Route path="/habits" element={<ProtectedRoute allowedRoles={['student']}><HabitTracker /></ProtectedRoute>} />
      <Route path="/journal" element={<ProtectedRoute allowedRoles={['student']}><Journal /></ProtectedRoute>} />
      <Route path="/focus" element={<ProtectedRoute allowedRoles={['student']}><Focus /></ProtectedRoute>} />
      <Route path="/study-hub" element={<ProtectedRoute allowedRoles={['student']}><StudyHub /></ProtectedRoute>} />
      <Route path="/teach-back" element={<ProtectedRoute allowedRoles={['student']}><TeachMeBack /></ProtectedRoute>} />
      <Route path="/community" element={<ProtectedRoute allowedRoles={['student']}><Community /></ProtectedRoute>} />
      <Route path="/challenges" element={<ProtectedRoute allowedRoles={['student']}><Challenges /></ProtectedRoute>} />
      <Route path="/resources" element={<ProtectedRoute allowedRoles={['student']}><ResourceLibrary /></ProtectedRoute>} />
      <Route path="/appointments" element={<ProtectedRoute allowedRoles={['student']}><Appointments /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute allowedRoles={['student']}><Profile /></ProtectedRoute>} />

      <Route path="/counselor" element={<ProtectedRoute allowedRoles={['counselor']}><CounselorDashboard /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
