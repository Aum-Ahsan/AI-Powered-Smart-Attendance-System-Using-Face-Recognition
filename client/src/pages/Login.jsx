import { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';

const Login = () => {
  // changed 'email' to 'loginId' to accept Reg No or Lec ID
  const [formData, setFormData] = useState({ loginId: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/login`, formData);

      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));

      // 🚦 3-WAY TRAFFIC CONTROLLER 🚦
      const userRole = res.data.user.role;

      if (userRole === 'admin') {
        // 1. Admin -> Admin Dashboard (Add Users, Full Control)
        console.log("Admin Login");
        navigate('/admin');

      } else if (userRole === 'lecturer') {
        // 2. Lecturer -> Lecturer Page (View Data Only)
        console.log("Lecturer Login");
        navigate('/lecturer');

      } else {
        // 3. Student -> Student Dashboard (Mark Attendance)
        console.log("Student Login");
        navigate('/dashboard');
      }

    } catch (err) {
      setError(err.response?.data?.msg || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-primary-alt">
      <div className="glass-card w-full max-w-md shadow-2xl relative overflow-hidden border-t-4 border-t-brand-primary">
        <div className="relative z-10">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-extrabold text-brand-primary tracking-tight mb-2">
              University Portal
            </h1>
            <p className="text-slate-500 font-medium uppercase tracking-widest text-xs">
              Smart Attendance Management System
            </p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-6 text-sm font-medium flex items-center">
              <span className="mr-2">⚠️</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 ml-1">
                Authorized Login ID
              </label>
              <input
                name="loginId"
                type="text"
                value={formData.loginId}
                onChange={handleChange}
                placeholder="Registration No / Lecturer ID"
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 ml-1">
                Security Password
              </label>
              <input
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="input-field"
                required
              />
              <div className="flex justify-end mt-2">
                <Link to="/forgot-password" size="sm" className="text-xs font-bold text-brand-primary hover:underline transition-all">
                  Forgot Password?
                </Link>
              </div>
            </div>

            <button type="submit" className="btn-primary w-full py-4 text-lg shadow-brand-primary/20">
              Sign In to Portal
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <p className="text-slate-400 text-xs font-medium">
              &copy; {new Date().getFullYear()} University Smart Systems. All Rights Reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;