import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './pages/Login';
import LecturerDashboard from './pages/LecturerDashboard';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import FaceRegistration from './pages/FaceRegistration';
import Attendance from './pages/Attendance';
import Leave from './pages/Leave';
import Guardian from './pages/Guardian';
import Timetable from './pages/Timetable';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Footer from './components/Footer';
import { ThemeProvider, useTheme } from './context/ThemeContext';

const ThemeToggle = () => {
  const { isDarkMode, toggleTheme } = useTheme();
  return (
    <button onClick={toggleTheme} className="theme-toggle" title="Toggle Theme">
      {isDarkMode ? '☀️' : '🌙'}
    </button>
  );
};

function AppContent() {
  return (
    <Router>
      <div className="flex flex-col min-h-screen relative">
        <ThemeToggle />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/lecturer" element={<LecturerDashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/admin" element={<AdminDashboard />} />

            {/* NEW ROUTES */}
            <Route path="/face-register" element={<FaceRegistration />} />
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leave" element={<Leave />} />
            <Route path="/guardian" element={<Guardian />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:token" element={<ResetPassword />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

export default App;