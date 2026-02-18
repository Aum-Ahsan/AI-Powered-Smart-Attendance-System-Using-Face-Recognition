import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

const LecturerDashboard = () => {
    const navigate = useNavigate();
    const [currentUser] = useState(() => JSON.parse(localStorage.getItem('user')) || {});

    // Data State
    const [mySchedule, setMySchedule] = useState([]);
    const [attendanceRecords, setAttendanceRecords] = useState([]);

    // Filter State
    const [selectedDay, setSelectedDay] = useState(new Date().toLocaleDateString('en-US', { weekday: 'long' }));
    const [selectedYear, setSelectedYear] = useState('All');

    // Manual Add State
    const [showManualModal, setShowManualModal] = useState(false);
    const [manualSubject, setManualSubject] = useState('');
    const [manualRegNo, setManualRegNo] = useState('');

    const daysOfWeek = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)', 'Sunday (Special)'];
    const years = ['All', '1st Year', '2nd Year', '3rd Year', '4th Year'];

    // 1. SECURITY CHECK
    useEffect(() => {
        if (!currentUser || currentUser.role !== 'lecturer') {
            navigate('/');
        }
    }, [currentUser?.role, navigate]);

    // 2. FETCH DATA
    const fetchData = useCallback(async () => {
        try {
            if (!currentUser?.id) return;
            const config = { headers: { 'x-auth-token': localStorage.getItem('token') } };
            const scheduleRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/timetable/lecturer/${currentUser.id}`, config);
            setMySchedule(scheduleRes.data);
            const attendanceRes = await axios.get(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/all`, config);
            setAttendanceRecords(attendanceRes.data);
        } catch (err) {
            console.error("Error fetching data", err);
        }
    }, [currentUser?.id]);

    useEffect(() => {
        const init = async () => {
            await fetchData();
        };
        init();
    }, [fetchData]);

    // 3. MANUAL ATTENDANCE HANDLER
    const handleManualSubmit = async (e) => {
        e.preventDefault();
        try {
            const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/manual`, {
                studentRegNo: manualRegNo,
                subject: manualSubject
            }, { headers: { 'x-auth-token': localStorage.getItem('token') } });
            alert(`✅ ${res.data.msg}`);
            setAttendanceRecords(prev => [res.data.record, ...prev]);
            setShowManualModal(false);
            setManualRegNo('');
        } catch {
            alert("❌ Failed to add student");
        }
    };

    const openManualModal = (subject) => {
        setManualSubject(subject);
        setShowManualModal(true);
    };

    // Handle Approval/Decline for Late Students
    const handleStatusUpdate = async (recordId, newStatus) => {
        try {
            await axios.put(`${import.meta.env.VITE_API_BASE_URL}/api/attendance/update-status/${recordId}`,
                { status: newStatus },
                { headers: { 'x-auth-token': localStorage.getItem('token') } }
            );
            setAttendanceRecords(prev => prev.map(r =>
                r._id === recordId ? { ...r, status: newStatus } : r
            ));
            alert(`Student marked as ${newStatus}`);
        } catch {
            alert("Failed to update status");
        }
    };

    // 4. FILTER LOGIC
    const todaysClasses = mySchedule.filter(cls => {
        const dayMatch = cls.day === selectedDay;
        const yearMatch = selectedYear === 'All' || cls.year === selectedYear;
        return dayMatch && yearMatch;
    });

    const handleLogout = () => {
        localStorage.clear();
        navigate('/');
    };

    // 5. EXPORT FUNCTION
    const exportClassReport = (cls) => {
        const classRecords = attendanceRecords.filter(r =>
            r.subject === cls.subject &&
            r.student?.year === cls.year
        );

        classRecords.sort((a, b) => a.student?.name.localeCompare(b.student?.name));

        let csv = "Day,Year,Subject,Location,Student Name,Student ID,Time,Status,Confidence\n";

        if (classRecords.length > 0) {
            classRecords.forEach(r => {
                csv += `${cls.day},${cls.year},"${cls.subject}","${cls.location || '-'}","${r.student?.name}",${r.student?.studentId},${new Date(r.timestamp).toLocaleString()},${r.status},${r.confidenceScore}%\n`;
            });
        } else {
            csv += `${cls.day},${cls.year},"${cls.subject}","${cls.location || '-'}",(No Attendance),-,-,-,-\n`;
        }

        const encodedUri = encodeURI("data:text/csv;charset=utf-8," + csv);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Report_${cls.subject.replace(/\s+/g, '_')}_${cls.year}.csv`);
        document.body.appendChild(link);
        link.click();
    };

    return (
        <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8 relative z-10 text-slate-200">
                <div className="max-w-7xl mx-auto">

                    {/* HEADER */}
                    <div className="glass-card flex flex-col md:flex-row justify-between items-center p-6 mb-8 border-l-8 border-l-brand-primary">
                        <div>
                            <h1 className="text-xl font-black text-brand-primary tracking-tight uppercase italic">Lecturer Portal</h1>
                            <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px] mt-1">Faculty & Academic Control</p>
                            <p className="text-brand-secondary font-bold mt-2 flex items-center gap-2 text-xs">
                                <span className="w-2 h-2 rounded-full bg-brand-primary animate-pulse"></span>
                                Professor {currentUser?.name}
                            </p>
                        </div>
                        <div className="flex gap-4 mt-6 md:mt-0">
                            <button onClick={handleLogout} className="px-5 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-widest text-red-500 border border-red-100 hover:bg-red-50 transition-all">
                                Terminate Session
                            </button>
                        </div>
                    </div>

                    {/* FILTERS */}
                    <div className="flex flex-col md:flex-row gap-6 mb-10">
                        <div className="glass-card p-6 flex-1 bg-white border-slate-100 shadow-sm">
                            <label className="text-slate-500 text-[10px] font-black mb-3 block uppercase tracking-[0.2em]">Academic Year</label>
                            <div className="flex gap-2 flex-wrap">
                                {years.map(y => (
                                    <button
                                        key={y}
                                        onClick={() => setSelectedYear(y)}
                                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedYear === y ? 'bg-brand-primary text-white shadow-md' : 'bg-slate-50 text-slate-500 border border-slate-100'}`}
                                    >
                                        {y}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="glass-card p-6 flex-[2] bg-white border-slate-100 shadow-sm">
                            <label className="text-slate-500 text-[10px] font-black mb-3 block uppercase tracking-[0.2em]">Daily Schedule</label>
                            <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide">
                                {daysOfWeek.map(day => (
                                    <button
                                        key={day}
                                        onClick={() => setSelectedDay(day)}
                                        className={`px-5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${selectedDay === day ? 'bg-brand-primary text-white shadow-md' : 'bg-slate-50 text-slate-500 border border-slate-100'}`}
                                    >
                                        {day.replace(' (Special)', '')}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* SCHEDULE */}
                    <div className="space-y-8">
                        <h2 className="text-2xl font-black text-brand-primary tracking-tight flex items-center gap-3">
                            <span className="p-2 bg-brand-primary text-white rounded-lg text-lg">📅</span>
                            Daily Agenda: <span className="text-brand-secondary">{selectedDay}</span>
                        </h2>

                        {todaysClasses.length > 0 ? (
                            todaysClasses.map(cls => {
                                const classAttendance = attendanceRecords.filter(r => r.subject === cls.subject && r.student?.year === cls.year);
                                return (
                                    <div key={cls._id} className="glass-card p-0 overflow-hidden border-slate-200 shadow-xl bg-white mb-6">
                                        {/* Class Header */}
                                        <div className="p-6 bg-slate-50 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                                            <div>
                                                <h3 className="text-xl font-black text-brand-primary tracking-tight uppercase">{cls.subject}</h3>
                                                <div className="flex flex-wrap gap-4 mt-3 text-[10px] font-bold">
                                                    <span className="flex items-center gap-2 text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-100 shadow-sm">🕒 {cls.startTime} - {cls.endTime}</span>
                                                    <span className="flex items-center gap-2 text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-100 shadow-sm">🎓 {cls.year}</span>
                                                    <span className="flex items-center gap-2 text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-100 shadow-sm">🏛️ {cls.department}</span>
                                                    <span className="flex items-center gap-2 text-brand-primary bg-brand-primary/5 px-3 py-1.5 rounded-lg border border-brand-primary/10 shadow-sm uppercase tracking-widest">📍 {cls.location || 'Lecture Hall 01'}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="text-center bg-white p-3 rounded-xl border border-slate-100 shadow-inner min-w-[100px]">
                                                    <span className="block text-3xl font-black text-brand-primary">{classAttendance.length}</span>
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Enrolled</span>
                                                </div>

                                                <div className="flex flex-col gap-2">
                                                    <button onClick={() => exportClassReport(cls)} className="btn-primary w-auto px-6 py-2 text-[10px] uppercase font-black tracking-widest flex items-center gap-2 shadow-brand-primary/10">
                                                        📥 Download CSV
                                                    </button>
                                                    <button onClick={() => openManualModal(cls.subject)} className="btn-ghost w-auto px-6 py-2 text-[10px] uppercase font-black tracking-widest border-slate-300 text-slate-500 hover:bg-slate-100 hover:text-brand-primary">
                                                        + Log Attendance
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* List */}
                                        {classAttendance.length > 0 ? (
                                            <div className="p-4 bg-black/5">
                                                <table className="w-full text-left text-sm">
                                                    <thead>
                                                        <tr className="text-theme-teal border-b border-white/10">
                                                            <th className="pb-3 pl-2">Student Name</th>
                                                            <th className="pb-3">Reg ID</th>
                                                            <th className="pb-3">Time</th>
                                                            <th className="pb-3 text-right pr-2">Status / Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="text-slate-300">
                                                        {classAttendance.map(student => (
                                                            <tr key={student._id} className="border-b border-white/5 hover:bg-white/5 transition">
                                                                <td className="py-3 pl-2 font-medium">{student.student?.name}</td>
                                                                <td className="py-3 font-mono text-slate-400">{student.student?.studentId}</td>
                                                                <td className="py-3">{new Date(student.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                                                                <td className="py-3 text-right pr-2">
                                                                    {student.status === 'Late (Pending)' ? (
                                                                        <div className="flex justify-end gap-2">
                                                                            <button onClick={() => handleStatusUpdate(student._id, 'Present')} className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/50 px-2 py-1 rounded text-xs hover:bg-emerald-500 hover:text-white transition">
                                                                                ✅ Approve
                                                                            </button>
                                                                            <button onClick={() => handleStatusUpdate(student._id, 'Absent')} className="bg-red-500/10 text-red-400 border border-red-500/50 px-2 py-1 rounded text-xs hover:bg-red-500 hover:text-white transition">
                                                                                ❌ Decline
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        student.confidenceScore === 100 ? (
                                                                            <span className="text-theme-gold text-xs border border-theme-gold/30 px-2 py-1 rounded bg-theme-gold/10">Manual Add</span>
                                                                        ) : (
                                                                            <span className={`font-bold px-2 py-1 rounded text-xs ${student.status === 'Present' ? 'bg-emerald-500/10 text-emerald-400' :
                                                                                student.status === 'Absent' ? 'bg-red-500/10 text-red-400' : 'text-slate-400'
                                                                                }`}>
                                                                                {student.status} ({student.confidenceScore?.toFixed(0)}%)
                                                                            </span>
                                                                        )
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : <div className="p-8 text-center text-slate-500 text-sm italic">No attendance marked yet.</div>}
                                    </div>
                                );
                            })
                        ) : <div className="glass-card p-12 text-center text-slate-400 italic">No classes scheduled for this day.</div>}
                    </div>

                    {/* MANUAL ADD MODAL */}
                    {showManualModal && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                            <div className="glass-card w-full max-w-md p-6 relative animate-in zoom-in">
                                <button onClick={() => setShowManualModal(false)} className="absolute top-4 right-4 text-slate-400 hover:text-white">✕</button>
                                <h2 className="text-xl font-bold mb-1 text-theme-gold">Add Manual Attendance</h2>
                                <p className="text-sm text-slate-400 mb-6">Subject: <span className="text-theme-teal">{manualSubject}</span></p>

                                <form onSubmit={handleManualSubmit}>
                                    <label className="block text-sm text-slate-300 mb-2">Student Registration ID</label>
                                    <input
                                        autoFocus
                                        placeholder="e.g. 2020/ICTS/01"
                                        className="input-field mb-6"
                                        value={manualRegNo}
                                        onChange={(e) => setManualRegNo(e.target.value)}
                                        required
                                    />
                                    <button type="submit" className="btn-primary w-full">Mark Present ✅</button>
                                </form>
                            </div>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

export default LecturerDashboard;
