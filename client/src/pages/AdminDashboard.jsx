import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { compressImage } from '../utils/imageCompressor';
import Sidebar from '../components/Sidebar';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as ReTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';

// 🏛️ DATA STRUCTURE
const universityStructure = {
  "Faculty of Applied Sciences": {
    departments: { "Physical Science": ["IT", "AMC"], "Environmental Science": ["Bio"] }
  },
  "Faculty of Technological Studies": {
    departments: { "IT": ["ICTS"] }
  },
  "Faculty of Business Studies": {
    departments: { "Project Management": ["PM"], "Banking & Finance": ["BIM"] }
  }
};

const years = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)', 'Sunday (Special)'];
const lectureHalls = ["LH01", "LH02", "LH03", "LH04", "CL01", "CL02", "CL03", "CL04", "LBH1", "LBH2", "SLH", "LBHCL"];

const FilterSection = ({
  targetView,
  btnText,
  includeYear = true,
  selectedFaculty,
  setSelectedFaculty,
  selectedDept,
  setSelectedDept,
  selectedYear,
  setSelectedYear,
  years,
  setViewState,
  fetchTimetable
}) => (
  <div className="glass-card animate-in zoom-in duration-300 border-l-8 border-brand-primary">
    <h2 className="text-2xl font-black mb-8 text-brand-primary uppercase tracking-tight">Academic Filter</h2>
    <div className={`grid grid-cols-1 ${includeYear ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-6`}>
      <div>
        <label className="block text-slate-500 font-bold text-[10px] uppercase tracking-widest mb-2 ml-1">Faculty</label>
        <select className="input-field" value={selectedFaculty} onChange={(e) => { setSelectedFaculty(e.target.value); setSelectedDept(''); }}>
          <option value="">-- Select --</option>
          {Object.keys(universityStructure).map(f => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-slate-400 mb-2">Department</label>
        <select className="input-field" value={selectedDept} disabled={!selectedFaculty} onChange={(e) => setSelectedDept(e.target.value)}>
          <option value="">-- Select --</option>
          {selectedFaculty && Object.keys(universityStructure[selectedFaculty].departments).map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      {includeYear && (
        <div>
          <label className="block text-slate-400 mb-2">Year</label>
          <select className="input-field" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
            <option value="">-- Select --</option>
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      )}
    </div>
    <button className="btn-primary mt-8" disabled={!selectedFaculty || !selectedDept || (includeYear && !selectedYear)} onClick={() => { if (targetView === 'timetable-manage') fetchTimetable(); setViewState(targetView); }}>{btnText}</button>
  </div >
);

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [currentUser] = useState(() => JSON.parse(localStorage.getItem('user')) || {});

  // State
  const [users, setUsers] = useState([]);
  const [timetable, setTimetable] = useState([]);
  const [viewState, setViewState] = useState('home');
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [file, setFile] = useState(null);

  // New State for Image Compression
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);

  // Popups State
  const [statusPopup, setStatusPopup] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  // Filters
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [loading, setLoading] = useState(false);

  // Forms
  const [formData, setFormData] = useState({
    name: '', email: '', id: '', role: 'student', faculty: '', department: '', course: '', year: '',
    guardianName: '', guardianEmail: '', guardianPhone: '', relationship: 'parent'
  });

  const [scheduleData, setScheduleData] = useState({
    day: 'Monday', startTime: '', endTime: '', subject: '', lecturerId: '', location: ''
  });

  const [studentLevels, setStudentLevels] = useState([]);

  const fetchStudentLevels = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        showMessage('error', 'Authentication Missing', 'Please log in again to access analytics.');
        return navigate('/');
      }

      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/attendance/student-levels`, {
        headers: { 'x-auth-token': token }
      });

      if (!res.data || res.data.length === 0) {
        showMessage('info', 'No Data Found', 'There are no attendance records to analyze yet.');
        setViewState('home');
      } else {
        setStudentLevels(res.data);
        setViewState('attendance-levels');
      }
    } catch (err) {
      console.error('Fetch Error:', err);
      const errMsg = err.response?.data?.msg || err.response?.data?.message || err.message || 'Unknown network error';
      showMessage('error', 'Data Fetch Failed', `Server responded with: ${errMsg}. Please ensure the backend is running.`);
    } finally {
      setLoading(false);
    }
  };

  // API Calls
  const fetchAllUsers = useCallback(async () => {
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/auth/all-users`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      setUsers(res.data);
    } catch (err) { console.error(err); }
  }, []);

  const fetchTimetable = useCallback(async () => {
    if (!selectedFaculty || !selectedDept || !selectedYear) return;
    try {
      const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/get`, {
        params: { faculty: selectedFaculty, department: selectedDept, year: selectedYear },
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      setTimetable(res.data);
    } catch (err) { console.error(err); }
  }, [selectedFaculty, selectedDept, selectedYear]);

  const showMessage = (type, title, msg) => {
    setStatusPopup({ type, title, msg });
    if (type === 'success') setTimeout(() => setStatusPopup(null), 4000);
  };

  // Security Check
  useEffect(() => {
    const init = async () => {
      if (!currentUser || currentUser.role !== 'admin') {
        navigate('/');
      } else {
        await fetchAllUsers();
        // Fetch stats for summary cards
        try {
          const resLevels = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/attendance/student-levels`, {
            headers: { 'x-auth-token': localStorage.getItem('token') }
          });
          setStudentLevels(resLevels.data);

          const resPending = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/pending`, {
            headers: { 'x-auth-token': localStorage.getItem('token') }
          });
          setPendingLeaves(resPending.data);
        } catch (err) { console.error(err); }
      }
    };
    init();
  }, [currentUser?.role, currentUser?.id, navigate, fetchAllUsers]);

  const [pendingLeaves, setPendingLeaves] = useState([]);


  // Handlers
  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (name === 'faculty') setFormData(prev => ({ ...prev, faculty: value, department: '', course: '' }));
    if (name === 'department') setFormData(prev => ({ ...prev, department: value, course: '' }));
  };

  // Optimized File Handler
  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setIsCompressing(true);
    try {
      // Compress to max 800px width, 0.7 quality
      const compressed = await compressImage(selectedFile, 800, 0.7);
      setFile(compressed);

      // Set preview of compressed image
      const objectUrl = URL.createObjectURL(compressed);
      setPreviewUrl(objectUrl);

    } catch (err) {
      console.error(err);
      showMessage('error', 'Image Error', 'Could not process image.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isCompressing) return showMessage('error', 'Please Wait', 'Image is still processing...');

    try {
      const data = new FormData();
      Object.keys(formData).forEach(key => data.append(key, formData[key]));
      if (file) data.append('photo', file);

      const config = { headers: { 'x-auth-token': localStorage.getItem('token') } };
      let res;
      if (isEditing) {
        const updateData = { ...formData, studentId: formData.id };
        res = await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/auth/update-user/${editId}`, updateData, config);
        showMessage('success', 'User Updated Successfully! ✨', 'User details have been modified.');
      } else {
        const multipartConfig = { headers: { 'x-auth-token': localStorage.getItem('token'), 'Content-Type': 'multipart/form-data' } };
        res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/create-user`, data, multipartConfig);
        const successMsg = res.data.emailError
          ? `User created, but EMAIL FAILED. Temporary Password: ${res.data.tempPassword}`
          : `User created! Credentials sent to ${formData.email}. (Password: ${res.data.tempPassword})`;
        showMessage('success', 'User Created Successfully! ✨', successMsg);
      }
      setShowModal(false); fetchAllUsers(); resetForm();
    } catch (err) { showMessage('error', 'Operation Failed ❌', err.response?.data?.msg || "An error occurred."); }
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();
    const selectedLecturer = users.find(u => u._id === scheduleData.lecturerId);
    if (!selectedLecturer) return showMessage('error', 'Error', "Select a lecturer");
    if (!scheduleData.location) return showMessage('error', 'Error', "Select a Lecture Hall");

    try {
      await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/add`, {
        faculty: selectedFaculty, department: selectedDept, year: selectedYear,
        day: scheduleData.day, startTime: scheduleData.startTime, endTime: scheduleData.endTime,
        subject: scheduleData.subject, lecturerId: selectedLecturer._id, lecturerName: selectedLecturer.name,
        location: scheduleData.location
      }, { headers: { 'x-auth-token': localStorage.getItem('token') } });

      showMessage('success', 'Success', 'Class assigned successfully!');
      fetchTimetable();
      setScheduleData({ ...scheduleData, startTime: '', endTime: '', subject: '', lecturerId: '', location: '' });
    } catch (err) {
      if (err.response && err.response.data && err.response.data.msg) {
        showMessage('error', 'Conflict!', err.response.data.msg);
      } else {
        showMessage('error', 'Error', 'Failed to add session.');
      }
    }
  };

  const handleDeleteSchedule = async (id) => {
    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/delete/${id}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      fetchTimetable();
    } catch (err) { console.error(err); }
  };

  const handleDeleteClick = (id) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_BASE_URL}/api/auth/delete-user/${deleteId}`, {
        headers: { 'x-auth-token': localStorage.getItem('token') }
      });
      fetchAllUsers();
      setDeleteId(null);
      showMessage('success', 'Deleted', 'User has been removed permanently.');
    } catch {
      showMessage('error', 'Error', 'Failed to delete user.');
    }
  };

  const openEdit = (user) => {
    setFormData({ ...user, id: user.studentId, faculty: user.faculty || '', department: user.department || '' });
    setIsEditing(true); setEditId(user._id); setShowModal(true);
    // Reset preview for edit mode if needed, or handle existing image
    setPreviewUrl(user.faceImage ? `${import.meta.env.VITE_API_BASE_URL}/uploads/${user.faceImage}` : null);
  };

  const resetForm = () => {
    setFormData({
      name: '', email: '', id: '', role: 'student', faculty: '', department: '', course: '', year: '',
      guardianName: '', guardianEmail: '', guardianPhone: '', relationship: 'parent'
    });
    setFile(null);
    setPreviewUrl(null); // Reset preview
    setIsEditing(false);
  };

  // Filters
  const getFilteredStudents = () => users.filter(u => u.role === 'student' && u.faculty === selectedFaculty && u.department === selectedDept && u.year === selectedYear);
  const getFilteredLecturers = () => users.filter(u => u.role === 'lecturer' && u.faculty === selectedFaculty && u.department === selectedDept);
  const getLecturersForTimetable = () => users.filter(u => u.role === 'lecturer' && u.faculty === selectedFaculty);

  // Filters

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
      <Sidebar />
      <div className="flex-1 md:ml-64 p-8 relative z-10 text-slate-200">
        <div className="max-w-7xl mx-auto">

          {/* Header */}
          <div className="flex justify-between items-center mb-10 glass-card !p-8 border-l-[12px] border-l-brand-primary">
            <div>
              <h1 className="text-4xl font-black text-brand-primary tracking-tight">University Authority</h1>
              <p className="text-slate-500 font-bold uppercase tracking-widest text-xs mt-1">Administrative Control Center</p>
            </div>
            <div className="flex gap-4">
              {viewState !== 'home' && (
                <button onClick={() => setViewState('home')} className="btn-ghost text-xs px-6 py-2 uppercase tracking-widest font-bold">
                  ⬅ Back to Hub
                </button>
              )}
              <button onClick={() => { resetForm(); setShowModal(true); }} className="btn-primary w-auto px-8 py-3 text-xs uppercase tracking-widest font-black shadow-lg shadow-brand-primary/20">
                + Enroll New User
              </button>
            </div>
          </div>

          {viewState === 'home' && (
            <>
              {/* SUMMARY CARDS */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div onClick={() => setViewState('student-filter')} className="glass-card !mb-0 !p-4 flex flex-col items-center justify-center border-b-4 border-b-blue-500 cursor-pointer hover:bg-slate-50 transition-colors group">
                  <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">👥</span>
                  <span className="text-xl font-black text-brand-primary">{users.filter(u => u.role === 'student').length}</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Students</span>
                </div>
                <div onClick={() => fetchStudentLevels()} className="glass-card !mb-0 !p-4 flex flex-col items-center justify-center border-b-4 border-b-amber-500 cursor-pointer hover:bg-slate-50 transition-colors group">
                  <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">📊</span>
                  <span className="text-xl font-black text-brand-primary">{studentLevels.length}</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Student Records</span>
                </div>
                <div onClick={() => fetchStudentLevels()} className="glass-card !mb-0 !p-4 flex flex-col items-center justify-center border-b-4 border-b-red-500 cursor-pointer hover:bg-slate-50 transition-colors group">
                  <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">⚠️</span>
                  <span className="text-xl font-black text-red-500">
                    {studentLevels.filter(l => (l.overallPercentage || 0) < 75).length}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Risk Students</span>
                </div>
                <div onClick={() => navigate('/leave')} className="glass-card !mb-0 !p-4 flex flex-col items-center justify-center border-b-4 border-b-emerald-500 cursor-pointer hover:bg-slate-50 transition-colors group">
                  <span className="text-2xl mb-1 group-hover:scale-110 transition-transform">📝</span>
                  <span className="text-xl font-black text-brand-primary">{pendingLeaves.length}</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pending Leaves</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-4">
                {[
                  { id: 'student-filter', label: 'Student Management', icon: '👨‍🎓', desc: 'Enrolled students and alerts' },
                  { id: 'lecturer-filter', label: 'Faculty Management', icon: '👨‍🏫', desc: 'Departmental staff & access' },
                  { id: 'timetable-filter', label: 'Academic Schedules', icon: '📅', desc: 'Lecture halls & timings' },
                  { id: 'attendance-levels', label: 'Attendance Levels', icon: '📊', desc: 'Risk analysis & performance' },
                  { path: '/leave', label: 'Leave Authorizations', icon: '📝', desc: 'Official student requests' },
                  { path: '/gamification', label: 'Performance Analytics', icon: '🏆', desc: 'Badges & achievement data' },
                  { path: '/guardian', label: 'Guardian Network', icon: '👨‍👩‍👧', desc: 'Parent communication portal' },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      if (loading) return;
                      if (item.id === 'attendance-levels') fetchStudentLevels();
                      else if (item.id) setViewState(item.id);
                      else navigate(item.path);
                    }}
                    className={`glass-card flex flex-col items-center text-center p-6 cursor-pointer hover:-translate-y-1 hover:border-brand-primary hover:shadow-xl transition-all duration-300 group ${loading && item.id === 'attendance-levels' ? 'opacity-50 animate-pulse' : ''}`}
                  >
                    <div className="text-4xl mb-4 bg-slate-50 w-16 h-16 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110 shadow-inner group-hover:bg-brand-primary group-hover:text-white">
                      {loading && item.id === 'attendance-levels' ? '⏳' : item.icon}
                    </div>
                    <h2 className="text-lg font-black text-brand-primary tracking-tight mb-1 uppercase text-sm">
                      {loading && item.id === 'attendance-levels' ? 'Loading...' : item.label}
                    </h2>
                    <p className="text-slate-400 text-[10px] font-semibold">{item.desc}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {viewState === 'student-filter' && (
            <FilterSection
              targetView="student-list"
              btnText="Show Students"
              selectedFaculty={selectedFaculty}
              setSelectedFaculty={setSelectedFaculty}
              selectedDept={selectedDept}
              setSelectedDept={setSelectedDept}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              setViewState={setViewState}
              fetchTimetable={fetchTimetable}
              years={years}
            />
          )}
          {viewState === 'timetable-filter' && (
            <FilterSection
              targetView="timetable-manage"
              btnText="Manage Schedule"
              selectedFaculty={selectedFaculty}
              setSelectedFaculty={setSelectedFaculty}
              selectedDept={selectedDept}
              setSelectedDept={setSelectedDept}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              setViewState={setViewState}
              fetchTimetable={fetchTimetable}
              years={years}
            />
          )}
          {viewState === 'lecturer-filter' && (
            <FilterSection
              targetView="lecturers-list"
              btnText="Show Lecturers"
              includeYear={false}
              selectedFaculty={selectedFaculty}
              setSelectedFaculty={setSelectedFaculty}
              selectedDept={selectedDept}
              setSelectedDept={setSelectedDept}
              selectedYear={selectedYear}
              setSelectedYear={setSelectedYear}
              setViewState={setViewState}
              fetchTimetable={fetchTimetable}
              years={years}
            />
          )}

          {/* Student List View */}
          {viewState === 'student-list' && (
            <div className="glass-card">
              <table className="w-full text-left">
                <thead><tr className="text-theme-teal border-b border-white/10"><th>Name</th><th>ID</th><th>Action</th></tr></thead>
                <tbody>
                  {getFilteredStudents().map(u => (
                    <tr key={u._id} className="border-b border-white/5 hover:bg-white/5 transition">
                      <td className="p-3">{u.name}</td>
                      <td>{u.studentId}</td>
                      <td className="flex gap-4">
                        <button onClick={() => openEdit(u)} className="text-amber-400 hover:text-amber-300 font-medium">Edit</button>
                        <button
                          onClick={async () => {
                            try {
                              const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/guardian/manual-alert/${u._id}`, {}, {
                                headers: { 'x-auth-token': localStorage.getItem('token') }
                              });
                              showMessage('success', 'Alert Sent', res.data.message);
                            } catch (err) {
                              showMessage('error', 'Alert Failed', err.response?.data?.message || 'Could not send alert');
                            }
                          }}
                          className="text-theme-teal hover:text-teal-300 font-medium"
                        >
                          🔔 Alert Parent
                        </button>
                        <button onClick={() => handleDeleteClick(u._id)} className="text-red-400 hover:text-red-300 font-medium">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 🟢 LECTURER LIST VIEW (UPDATED) */}
          {viewState === 'lecturers-list' && (
            <div className="glass-card">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-theme-teal border-b border-white/10">
                    <th>Name</th>
                    <th>Dept</th>
                    <th>Lec ID</th> {/* 👈 Added Column Header */}
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {getFilteredLecturers().map(u => (
                    <tr key={u._id} className="border-b border-white/5 hover:bg-white/5 transition">
                      <td className="p-3">{u.name}</td>
                      <td>{u.department}</td>
                      <td className="font-mono text-slate-400">{u.studentId}</td> {/* 👈 Added ID Data */}
                      <td className="flex gap-4">
                        <button onClick={() => openEdit(u)} className="text-amber-400 hover:text-amber-300 font-medium">Edit</button>
                        <button onClick={() => handleDeleteClick(u._id)} className="text-red-400 hover:text-red-300 font-medium">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ATTENDANCE LEVELS VIEW */}
          {viewState === 'attendance-levels' && (
            <div className="space-y-8">
              <div className="glass-card">
                <h2 className="text-2xl font-black text-brand-primary uppercase tracking-tight mb-8">Attendance Performance Analytics</h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-8">
                  {/* PIE CHART - DISTRIBUTION */}
                  <div className="h-64 flex flex-col items-center">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Risk Distribution</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'Risk', value: studentLevels.filter(l => l.overallPercentage < 75).length },
                            { name: 'Moderate', value: studentLevels.filter(l => l.overallPercentage >= 75 && l.overallPercentage < 85).length },
                            { name: 'Excellent', value: studentLevels.filter(l => l.overallPercentage >= 85).length }
                          ]}
                          cx="50%" cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          <Cell fill="#ef4444" />
                          <Cell fill="#f59e0b" />
                          <Cell fill="#10b981" />
                        </Pie>
                        <ReTooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex gap-4 mt-4">
                      <span className="text-[10px] font-bold text-red-500">■ RISK</span>
                      <span className="text-[10px] font-bold text-amber-500">■ MODERATE</span>
                      <span className="text-[10px] font-bold text-emerald-500">■ EXCELLENT</span>
                    </div>
                  </div>

                  {/* BAR CHART - SUBJECTS */}
                  <div className="h-64 flex flex-col items-center">
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Attendance by Subject Category</p>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={Object.values(
                        studentLevels.reduce((acc, student) => {
                          (student.subjects || []).forEach(sub => {
                            if (!acc[sub.name]) acc[sub.name] = { name: sub.name, total: 0, present: 0 };
                            acc[sub.name].total += sub.totalEntries;
                            acc[sub.name].present += sub.presentCount;
                          });
                          return acc;
                        }, {})
                      ).map(s => ({ name: s.name, percentage: parseFloat((s.present / s.total * 100).toFixed(1)) }))}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700 }} />
                        <ReTooltip cursor={{ fill: '#F8FAFC' }} />
                        <Bar dataKey="percentage" radius={[4, 4, 0, 0]}>
                          {Object.values(
                            studentLevels.reduce((acc, student) => {
                              (student.subjects || []).forEach(sub => {
                                if (!acc[sub.name]) acc[sub.name] = { name: sub.name };
                              });
                              return acc;
                            }, {})
                          ).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#1A365D' : '#C0A080'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="glass-card">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-black text-brand-primary uppercase tracking-tight">Student Detailed Breakdown</h2>
                  <FilterSection
                    targetView="attendance-levels"
                    btnText="Filter Table"
                    selectedFaculty={selectedFaculty}
                    setSelectedFaculty={setSelectedFaculty}
                    selectedDept={selectedDept}
                    setSelectedDept={setSelectedDept}
                    selectedYear={selectedYear}
                    setSelectedYear={setSelectedYear}
                    years={years}
                    setViewState={setViewState}
                    fetchTimetable={fetchTimetable}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b-2 border-brand-primary">
                        <th className="p-4 text-brand-primary font-black uppercase text-xs">Student</th>
                        <th className="p-4 text-brand-primary font-black uppercase text-xs">Subject Breakdown (Category)</th>
                        <th className="p-4 text-brand-primary font-black uppercase text-xs text-center">Overall</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentLevels
                        .filter(l => (!selectedFaculty || l.faculty === selectedFaculty) && (!selectedDept || l.department === selectedDept) && (!selectedYear || l.year === selectedYear))
                        .map(lvl => (
                          <tr key={lvl._id} className="border-b border-slate-100 hover:bg-slate-50 transition">
                            <td className="p-4 w-1/4">
                              <p className="font-bold text-slate-800">{lvl.name}</p>
                              <p className="text-[10px] font-mono text-slate-400">{lvl.studentId}</p>
                              <span className="text-[9px] font-bold text-slate-300 uppercase">{lvl.department}</span>
                            </td>
                            <td className="p-4">
                              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                                {(lvl.subjects || []).map((sub, idx) => (
                                  <div key={idx} className="p-2 bg-slate-50 border border-slate-100 rounded-lg flex flex-col gap-1">
                                    <div className="flex justify-between items-center">
                                      <span className="text-[9px] font-black text-slate-500 uppercase truncate pr-1">{sub.name}</span>
                                      <span className={`text-[9px] font-bold ${sub.percentage < 75 ? 'text-red-500' : 'text-emerald-500'}`}>{sub.percentage.toFixed(0)}%</span>
                                    </div>
                                    <div className="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                                      <div className={`h-full ${sub.percentage < 75 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${sub.percentage}%` }}></div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="p-4 text-center w-48">
                              <div className="flex flex-col items-center gap-1">
                                <span className={`text-[10px] font-black uppercase px-3 py-1 rounded-full border shadow-sm ${lvl.overallPercentage < 75 ? 'bg-red-50 text-red-600 border-red-200' :
                                  lvl.overallPercentage < 85 ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                    'bg-emerald-50 text-emerald-600 border-emerald-200'
                                  }`}>
                                  {lvl.overallPercentage.toFixed(1)}%
                                </span>
                                <p className="text-[9px] font-bold text-slate-400 uppercase">{lvl.overallPresent}/{lvl.overallTotal} Sessions</p>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TIMETABLE MANAGER */}
          {viewState === 'timetable-manage' && (
            <div className="space-y-6">
              <div className="glass-card">
                <h2 className="text-xl font-bold mb-4 border-b border-white/10 pb-2 text-theme-gold">Assign Subject: {selectedDept} ({selectedYear})</h2>
                <form onSubmit={handleAddSchedule} className="flex flex-wrap gap-4 items-end">
                  <div className="flex-1 min-w-[120px]">
                    <label className="text-sm text-slate-400">Day</label>
                    <select className="input-field" value={scheduleData.day} onChange={(e) => setScheduleData({ ...scheduleData, day: e.target.value })}>{daysOfWeek.map(d => <option key={d} value={d}>{d}</option>)}</select>
                  </div>
                  <div className="flex-1 min-w-[100px]"><label className="text-sm text-slate-400">Start</label><input type="time" className="input-field" value={scheduleData.startTime} onChange={(e) => setScheduleData({ ...scheduleData, startTime: e.target.value })} required /></div>
                  <div className="flex-1 min-w-[100px]"><label className="text-sm text-slate-400">End</label><input type="time" className="input-field" value={scheduleData.endTime} onChange={(e) => setScheduleData({ ...scheduleData, endTime: e.target.value })} required /></div>
                  <div className="flex-[2] min-w-[150px]"><label className="text-sm text-slate-400">Subject</label><input type="text" className="input-field" value={scheduleData.subject} onChange={(e) => setScheduleData({ ...scheduleData, subject: e.target.value })} required /></div>

                  <div className="flex-1 min-w-[120px]">
                    <label className="text-sm text-slate-400">Location</label>
                    <select className="input-field" value={scheduleData.location} onChange={(e) => setScheduleData({ ...scheduleData, location: e.target.value })} required>
                      <option value="">Select Hall</option>
                      {lectureHalls.map(hall => <option key={hall} value={hall}>{hall}</option>)}
                    </select>
                  </div>

                  <div className="flex-[2] min-w-[150px]">
                    <label className="text-sm text-slate-400">Lecturer</label>
                    <select className="input-field" value={scheduleData.lecturerId} onChange={(e) => setScheduleData({ ...scheduleData, lecturerId: e.target.value })} required>
                      <option value="">-- Select Lecturer --</option>
                      {getLecturersForTimetable().map(lec => <option key={lec._id} value={lec._id}>{lec.name}</option>)}
                    </select>
                  </div>
                  <button type="submit" className="btn-primary h-[48px] w-auto px-6 mb-[10px]">Assign</button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
                {daysOfWeek.map(day => (
                  <div key={day} className={`glass-card p-4 !mb-0 border-t-4 ${day.includes('Special') ? 'border-amber-500' : 'border-theme-teal'}`}>
                    <h3 className="text-sm font-bold mb-4 text-center break-words text-slate-300">{day.replace(' (Special)', '')}</h3>
                    <div className="space-y-3">
                      {timetable.filter(t => t.day === day).length > 0 ? (
                        timetable.filter(t => t.day === day).map(session => (
                          <div key={session._id} className="bg-white/5 p-3 rounded border border-white/5 relative group hover:bg-white/10 transition">
                            <button onClick={() => handleDeleteSchedule(session._id)} className="absolute top-1 right-1 text-red-500 opacity-0 group-hover:opacity-100 transition">✕</button>
                            <p className="text-white font-bold text-xs mb-1">{session.subject}</p>
                            <div className="flex justify-between items-center text-[9px] text-slate-400"><span className="bg-orange-500/10 text-orange-300 px-1 rounded">👨‍🏫 {session.lecturerName}</span></div>
                            <div className="flex justify-between mt-1 text-[9px]"><span className="text-slate-400">⏰ {session.startTime}</span><span className="text-theme-teal font-bold">📍 {session.location}</span></div>
                          </div>
                        ))
                      ) : <p className="text-slate-500 text-xs text-center italic">No classes</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODAL: SCROLLABLE + CONDITIONAL YEAR + CANCEL BUTTON */}
          {showModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="glass-card w-full max-w-lg relative max-h-[90vh] overflow-y-auto custom-scrollbar p-8">

                <button onClick={() => setShowModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white text-lg">✕</button>

                <h2 className="text-2xl font-bold mb-6 text-theme-gold">{isEditing ? 'Edit' : 'Add'} User</h2>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <select name="role" value={formData.role} onChange={handleFormChange} className="input-field" disabled={isEditing}>
                    <option value="student">Student</option>
                    <option value="lecturer">Lecturer</option>
                  </select>

                  <input name="name" value={formData.name} onChange={handleFormChange} placeholder="Name" className="input-field" required />
                  <input name="email" value={formData.email} onChange={handleFormChange} placeholder="Email" className="input-field" required />
                  <input name="id" value={formData.id} onChange={handleFormChange} placeholder="ID" className="input-field" required />

                  {formData.role === 'student' && (
                    <div className="space-y-4 border-t border-white/10 pt-4 mt-2">
                      <h3 className="text-sm font-bold text-theme-gold">Guardian Details (Required)</h3>
                      <input name="guardianName" value={formData.guardianName} onChange={handleFormChange} placeholder="Guardian Name" className="input-field" required={formData.role === 'student'} />
                      <div className="grid grid-cols-2 gap-4">
                        <input name="guardianEmail" value={formData.guardianEmail} onChange={handleFormChange} placeholder="Guardian Email" className="input-field" required={formData.role === 'student'} />
                        <select name="relationship" value={formData.relationship} onChange={handleFormChange} className="input-field">
                          <option value="parent">Parent</option>
                          <option value="guardian">Guardian</option>
                        </select>
                      </div>
                      <input name="guardianPhone" value={formData.guardianPhone} onChange={handleFormChange} placeholder="Guardian Phone" className="input-field" required={formData.role === 'student'} />
                    </div>
                  )}

                  {(formData.role === 'student' && !isEditing) && (
                    <div className="pt-2">
                      <label className="text-xs text-slate-400 block mb-1">Face Photo (Required for AI)</label>

                      {/* CHANGED: File Input with Loading and Preview */}
                      <input
                        type="file"
                        onChange={handleFileChange}
                        className="block w-full text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-theme-teal file:text-white hover:file:bg-teal-700"
                      />

                      {isCompressing && <p className="text-theme-gold text-xs mt-2 animate-pulse">⏳ Optimizing image...</p>}

                      {previewUrl && (
                        <div className="mt-4 relative w-32 h-32 rounded-lg overflow-hidden border border-white/20">
                          <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                  )}

                  {(formData.role === 'student' || formData.role === 'lecturer') && (
                    <>
                      <select name="faculty" value={formData.faculty} onChange={handleFormChange} className="input-field">
                        <option value="">Faculty</option>
                        {Object.keys(universityStructure).map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <select name="department" value={formData.department} onChange={handleFormChange} className="input-field">
                        <option value="">Dept</option>
                        {formData.faculty && Object.keys(universityStructure[formData.faculty].departments).map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </>
                  )}

                  {formData.role === 'student' && (
                    <select name="year" value={formData.year} onChange={handleFormChange} className="input-field">
                      <option value="">Year</option>
                      {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                  )}

                  <div className="flex gap-4 mt-6">
                    <button type="button" onClick={() => setShowModal(false)} className="flex-1 btn-ghost border-slate-600 text-slate-400 hover:bg-slate-700 hover:text-white">Cancel</button>
                    <button type="submit" className="flex-1 btn-primary" disabled={isCompressing}>
                      {isCompressing ? 'Processing...' : (isEditing ? 'Update' : 'Create')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* DELETE CONFIRMATION MODAL */}
          {deleteId && (
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
              <div className="glass-card w-full max-w-sm p-6 relative text-center animate-in zoom-in">
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-3xl">⚠️</span>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Delete User?</h3>
                <p className="text-slate-400 mb-6 text-sm">
                  Are you sure you want to delete this user? This action cannot be undone.
                </p>
                <div className="flex gap-3">
                  <button onClick={() => setDeleteId(null)} className="flex-1 py-2 rounded-full border border-slate-600 text-slate-300 hover:bg-slate-700 transition">Cancel</button>
                  <button onClick={confirmDelete} className="flex-1 py-2 rounded-full bg-red-500 hover:bg-red-600 text-white font-bold shadow-lg shadow-red-500/20 transition">Delete</button>
                </div>
              </div>
            </div>
          )}

          {/* STATUS POPUP */}
          {statusPopup && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className={`glass-card w-full max-w-md p-8 border-l-4 ${statusPopup.type === 'error' ? 'border-red-500' : 'border-emerald-500'} relative`}>
                <h3 className={`text-2xl font-bold mb-2 ${statusPopup.type === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
                  {statusPopup.title}
                </h3>
                <p className="text-slate-300 mb-6">{statusPopup.msg}</p>
                <button onClick={() => setStatusPopup(null)} className="w-full btn-ghost border-slate-600 hover:bg-slate-700 text-white">
                  Close
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;