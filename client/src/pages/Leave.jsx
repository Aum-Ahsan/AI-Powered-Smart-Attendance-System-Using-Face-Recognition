import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Sidebar from '../components/Sidebar';

const Leave = () => {
    const [leaves, setLeaves] = useState([]);
    const [pendingLeaves, setPendingLeaves] = useState([]);
    const [historyLeaves, setHistoryLeaves] = useState([]);
    const [fetchedSchedule, setFetchedSchedule] = useState([]);
    const [loadingSchedule, setLoadingSchedule] = useState(false);

    const [formData, setFormData] = useState({
        type: 'medical',
        startDate: '',
        endDate: '',
        reason: '',
        daysCount: '',
        missedLectures: '',
        file: null
    });
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(false);
    const [user] = useState(() => JSON.parse(localStorage.getItem('user')) || {});
    const token = localStorage.getItem('token');
    const isAdmin = user?.role === 'admin';
    const isStaff = user?.role === 'lecturer' || isAdmin;

    // Fetch my leaves
    useEffect(() => {
        const fetchLeaves = async () => {
            try {
                const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/my-leaves`, {
                    headers: { 'x-auth-token': token }
                });
                setLeaves(res.data);
            } catch (err) {
                console.error(err);
            }
        };

        const fetchPending = async () => {
            if (isStaff) {
                try {
                    const resPending = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/pending`, {
                        headers: { 'x-auth-token': token }
                    });
                    setPendingLeaves(resPending.data);

                    const resHistory = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/history`, {
                        headers: { 'x-auth-token': token }
                    });
                    setHistoryLeaves(resHistory.data);
                } catch (err) {
                    console.error(err);
                }
            }
        };

        fetchLeaves();
        fetchPending();
    }, [token, isStaff, user?.id]);

    // Fetch Schedule when dates change
    useEffect(() => {
        const fetchSchedule = async () => {
            if (formData.startDate && formData.endDate) {
                setLoadingSchedule(true);
                try {
                    // 1. Auto-calc days
                    const start = new Date(formData.startDate);
                    const end = new Date(formData.endDate);
                    const diffTime = Math.abs(end - start);
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

                    // 2. Fetch lectures
                    const res = await axios.post(
                        `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/timetable/range`,
                        { startDate: formData.startDate, endDate: formData.endDate },
                        { headers: { 'x-auth-token': token } }
                    );

                    setFetchedSchedule(res.data.days || []);
                    setFormData(prev => ({
                        ...prev,
                        daysCount: diffDays,
                        missedLectures: '' // Reset selection on date change
                    }));
                } catch (err) {
                    console.error("Schedule fetch error", err);
                } finally {
                    setLoadingSchedule(false);
                }
            }
        };

        // Debounce slightly to avoid rapid calls
        const timer = setTimeout(() => {
            fetchSchedule();
        }, 500);
        return () => clearTimeout(timer);
    }, [formData.startDate, formData.endDate, token]);

    const handleLectureToggle = (subject, dateStr, time) => {
        const entry = `${subject} (${dateStr} ${time})`;
        const current = formData.missedLectures ? formData.missedLectures.split(', ') : [];

        if (current.includes(entry)) {
            const updated = current.filter(item => item !== entry).join(', ');
            setFormData({ ...formData, missedLectures: updated });
        } else {
            const updated = current.length > 0 && current[0] !== ''
                ? `${formData.missedLectures}, ${entry}`
                : entry;
            setFormData({ ...formData, missedLectures: updated });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setStatus('Submitting...');

        const data = new FormData();
        data.append('type', formData.type);
        data.append('startDate', formData.startDate);
        data.append('endDate', formData.endDate);
        data.append('reason', formData.reason);
        data.append('daysCount', formData.daysCount);
        data.append('missedLectures', formData.missedLectures);
        if (formData.file) {
            data.append('document', formData.file);
        }

        try {
            const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/submit`, data, {
                headers: {
                    'x-auth-token': token,
                    'Content-Type': 'multipart/form-data'
                }
            });
            setStatus('✅ Leave Request Submitted!');
            setLeaves([res.data.leave, ...leaves]);
            setFormData({ type: 'medical', startDate: '', endDate: '', reason: '', daysCount: '', missedLectures: '', file: null });
        } catch (err) {
            console.error(err);
            setStatus(`❌ Error: ${err.response?.data?.msg || 'Submission Failed'}`);
        } finally {
            setLoading(false);
        }
    };

    const handleReview = async (id, reviewStatus) => {
        try {
            await axios.put(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/leave/review/${id}`, {
                status: reviewStatus,
                comments: `Reviewed by ${user.name}`
            }, {
                headers: { 'x-auth-token': token }
            });

            setPendingLeaves(pendingLeaves.filter(l => l._id !== id));
            alert(`Leave ${reviewStatus} successfully!`);
        } catch {
            alert('Error reviewing leave');
        }
    };

    return (
        <div className="flex min-h-screen bg-slate-50">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8">
                <div className="glass-card mb-8 border-l-[12px] border-l-brand-primary p-8">
                    <h1 className="text-4xl font-black text-brand-primary tracking-tight mb-2 uppercase">Leave Authorizations</h1>
                    <p className="text-slate-500 font-bold tracking-widest text-[10px] uppercase">Official Student Absence & Administrative Approval</p>
                </div>

                {isAdmin && pendingLeaves.length === 0 && (
                    <div className="glass-card text-center p-12 opacity-80 mb-8 border border-emerald-100 bg-emerald-50/20">
                        <p className="text-emerald-500/60 font-black italic text-lg uppercase tracking-wider">🎉 All caught up! No pending leave requests.</p>
                    </div>
                )}

                {isStaff && pendingLeaves.length > 0 && (
                    <div className="glass-card mb-10 border-brand-primary bg-slate-50/50 shadow-lg">
                        <h2 className="text-2xl font-black mb-8 text-brand-primary flex items-center gap-3 uppercase tracking-tight">
                            <span className="p-2 bg-brand-primary text-white rounded-lg text-sm">🔔</span>
                            Pending Authorizations ({pendingLeaves.length})
                        </h2>
                        <div className="grid md:grid-cols-2 gap-6">
                            {pendingLeaves.map(leave => (
                                <div key={leave._id} className="p-6 rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
                                    <div className="mb-4">
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <h3 className="font-bold text-slate-800 text-lg">{leave.student?.name || 'Unknown Student'}</h3>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-500 uppercase tracking-wide">{leave.student?.studentId || 'No ID'}</span>
                                                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">• {leave.student?.department || 'Dept'}</span>
                                                </div>
                                            </div>
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${leave.type === 'medical' ? 'bg-red-50 text-red-500 border-red-100' :
                                                leave.type === 'emergency' ? 'bg-amber-50 text-amber-500 border-amber-100' :
                                                    'bg-blue-50 text-blue-500 border-blue-100'
                                                }`}>
                                                {leave.type}
                                            </span>
                                        </div>
                                        <div className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-100 italic">
                                            "{leave.reason}"
                                        </div>
                                        <div className="flex items-center gap-2 text-slate-500 mt-4 font-semibold text-xs">
                                            <span className="bg-slate-100 p-1.5 rounded-md">📅</span>
                                            {new Date(leave.startDate).toLocaleDateString()} — {new Date(leave.endDate).toLocaleDateString()}
                                            <span className="text-xs text-slate-400 ml-2">• {leave.daysCount} Days</span>
                                        </div>
                                        {leave.documentPath && (
                                            <a href={`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/${leave.documentPath.replace(/\\/g, '/')}`} target="_blank" rel="noopener noreferrer" className="block mt-4 text-xs font-bold text-blue-600 bg-blue-50 p-2 rounded-lg text-center hover:bg-blue-100 transition-colors uppercase tracking-wide">
                                                📎 View Attached Document
                                            </a>
                                        )}
                                    </div>
                                    <div className="flex gap-3 mt-2">
                                        <button onClick={() => handleReview(leave._id, 'approved')} className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 hover:bg-emerald-600 hover:shadow-emerald-500/30 transition-all text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2">
                                            <span>✅</span> Approve
                                        </button>
                                        <button onClick={() => handleReview(leave._id, 'rejected')} className="flex-1 py-2.5 rounded-xl bg-white text-red-500 border border-red-100 hover:bg-red-50 transition-all text-xs font-bold uppercase tracking-wider">
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {isStaff && historyLeaves.length > 0 && (
                    <div className="glass-card mb-10 border-slate-200 bg-white/50">
                        <h2 className="text-xl font-black mb-6 text-slate-700 flex items-center gap-3 uppercase tracking-tight">
                            <span className="p-2 bg-slate-200 text-slate-600 rounded-lg text-sm">📜</span>
                            Recent History ({historyLeaves.length})
                        </h2>
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {historyLeaves.map(leave => (
                                <div key={leave._id} className="p-4 rounded-xl bg-white border border-slate-100 shadow-sm opacity-90 hover:opacity-100 transition-all">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="font-bold text-slate-800 text-sm">{leave.student?.name}</h3>
                                        <span className={`text-[10px] font-black px-2 py-0.5 rounded border uppercase ${leave.status === 'approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'
                                            }`}>{leave.status}</span>
                                    </div>
                                    <div className="text-xs text-slate-500 mb-2 font-medium">
                                        {leave.type} • {leave.daysCount} Days
                                    </div>
                                    <p className="text-xs text-slate-600 bg-slate-50 p-2 rounded border border-slate-100 italic mb-2">"{leave.reason}"</p>
                                    {leave.documentPath && (
                                        <a href={`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/${leave.documentPath.replace(/\\/g, '/')}`} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-blue-500 hover:underline mb-2 font-bold uppercase tracking-wide">
                                            📎 View Document
                                        </a>
                                    )}
                                    <div className="text-[10px] text-slate-400 font-bold uppercase border-t pt-2 mt-2">
                                        Reviewed: {new Date(leave.reviewedAt).toLocaleDateString()}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {!isAdmin && (
                    <div className="grid md:grid-cols-2 gap-8">
                        {/* FORM */}
                        <div className="glass-card bg-white border-slate-100 shadow-xl p-8">
                            <h2 className="text-2xl font-black mb-8 text-brand-primary tracking-tight uppercase border-b border-slate-50 pb-4">New Request</h2>
                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Classification</label>
                                    <select className="input-field shadow-sm" value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })}>
                                        <option value="medical">Medical Leave</option>
                                        <option value="personal">Casual Absence</option>
                                        <option value="emergency">Emergency Protocol</option>
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-6">
                                    <div><label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Commencement</label><input type="date" className="input-field shadow-sm" required value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} /></div>
                                    <div><label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Conclusion</label><input type="date" className="input-field shadow-sm" required value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} /></div>
                                </div>
                                <div className="grid grid-cols-2 gap-6">
                                    <div><label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Number of Days</label><input type="number" min="1" className="input-field shadow-sm bg-slate-50" readOnly value={formData.daysCount} placeholder="Auto-calculated" /></div>
                                    <div><label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Missed Lectures (Auto-Select Below)</label><input type="text" className="input-field shadow-sm bg-slate-50" readOnly value={formData.missedLectures} placeholder="Select lectures below..." /></div>
                                </div>

                                {/* LECTURE SELECTION UI */}
                                {formData.startDate && formData.endDate && (
                                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 max-h-64 overflow-y-auto custom-scrollbar">
                                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 block">Select Missed Sessions</label>
                                        {loadingSchedule ? (
                                            <p className="text-xs text-slate-400 italic text-center">Fetching schedule...</p>
                                        ) : fetchedSchedule.length === 0 ? (
                                            <div className="text-center p-4">
                                                <p className="text-xs text-slate-400 italic mb-2">No lectures found for this period.</p>
                                                <div className="text-[10px] text-slate-400 bg-slate-100 p-2 rounded inline-block text-left">
                                                    <p><strong>Debug Info:</strong></p>
                                                    <p>User: {user.name} ({user.role})</p>
                                                    <p>Academic: {user.faculty || 'N/A'} • {user.department || 'N/A'} • {user.year || 'N/A'}</p>
                                                    <p>Dates: {formData.startDate} to {formData.endDate}</p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-4">
                                                {fetchedSchedule.map((day) => (
                                                    <div key={day.date} className="border-b border-slate-200 pb-2 last:border-0 last:pb-0">
                                                        <h4 className="text-xs font-bold text-slate-700 uppercase mb-2 bg-white inline-block px-2 py-1 rounded border shadow-sm">{day.day} <span className="text-slate-400 font-normal ml-1">{day.date}</span></h4>
                                                        <div className="space-y-1 ml-2">
                                                            {day.lectures.map((lec, idx) => (
                                                                <div key={idx} className={`p-2 rounded mb-1 border transition-all ${lec.status === 'Absent' ? 'bg-red-50 border-red-100' : 'bg-white border-transparent hover:bg-slate-50'}`}>
                                                                    <label className="flex items-center gap-3 cursor-pointer">
                                                                        <input
                                                                            type="checkbox"
                                                                            className="w-4 h-4 rounded text-brand-primary focus:ring-brand-primary border-gray-300"
                                                                            checked={formData.missedLectures.includes(`${lec.subject} (${day.date} ${lec.startTime})`)}
                                                                            onChange={() => handleLectureToggle(lec.subject, day.date, lec.startTime)}
                                                                        />
                                                                        <div className="flex-1 flex justify-between items-center">
                                                                            <div className="flex flex-col">
                                                                                <span className={`text-xs font-bold ${lec.status === 'Absent' ? 'text-red-700' : 'text-slate-700'}`}>{lec.subject}</span>
                                                                                <span className="text-[10px] font-bold text-slate-400 uppercase">{lec.startTime} - {lec.endTime} • {lec.lecturer}</span>
                                                                            </div>

                                                                            <span className={`text-[9px] uppercase font-black px-2 py-0.5 rounded-md border ${lec.status === 'Absent' ? 'bg-white text-red-500 border-red-200' :
                                                                                lec.status === 'Present' ? 'bg-emerald-100 text-emerald-600 border-emerald-200' :
                                                                                    lec.status === 'Pending' ? 'bg-amber-100 text-amber-600 border-amber-200' :
                                                                                        'bg-slate-100 text-slate-400 border-slate-200'
                                                                                }`}>
                                                                                {lec.status}
                                                                            </span>
                                                                        </div>
                                                                    </label>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* DATES MOVED TO TOP */}
                                <div><label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Justification</label><textarea className="input-field h-32 shadow-sm" required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} placeholder="Provide detailed administrative justification..."></textarea></div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Supporting Documentation</label>
                                    <input type="file" className="block w-full text-slate-400 text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-[10px] file:font-black file:bg-slate-100 file:text-slate-600 hover:file:bg-brand-primary hover:file:text-white transition-all cursor-pointer" onChange={(e) => setFormData({ ...formData, file: e.target.files[0] })} />
                                </div>
                                {status && <div className={`text-xs font-bold p-3 rounded-lg border ${status.includes('✅') ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-red-50 text-red-600 border-red-100'}`}>{status}</div>}
                                <button type="submit" className="btn-primary w-full py-4 text-xs font-black uppercase tracking-[0.2em] shadow-lg shadow-brand-primary/10" disabled={loading}>{loading ? 'TRANSMITTING...' : 'SUBMIT AUTHORIZATION REQUEST'}</button>
                            </form>
                        </div>

                        {/* HISTORY LIST */}
                        <div className="glass-card">
                            <h2 className="text-xl font-bold mb-4 text-[var(--text-primary)]">My Leave History</h2>
                            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                                {leaves.length === 0 && <p className="text-slate-500 italic text-center py-8">No leave history found.</p>}
                                {leaves.map((leave) => (
                                    <div key={leave._id} className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-[var(--text-gold)] transition-all">
                                        <div className="flex justify-between items-start mb-2">
                                            <span className={`px-2 py-1 rounded text-[10px] font-bold border uppercase ${leave.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                                                leave.status === 'rejected' ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                                                    'bg-amber-500/20 text-amber-400 border-amber-500/30'
                                                }`}>
                                                {leave.status}
                                            </span>
                                            <span className="text-[10px] text-slate-500">{new Date(leave.appliedAt).toLocaleDateString()}</span>
                                        </div>
                                        <h3 className="font-bold text-[var(--text-primary)]">{leave.type} Leave</h3>
                                        <p className="text-xs text-slate-400 mt-1">
                                            {new Date(leave.startDate).toLocaleDateString()} - {new Date(leave.endDate).toLocaleDateString()} • {leave.daysCount} Days
                                        </p>
                                        <p className="text-[10px] font-bold text-slate-500 mt-1 uppercase tracking-wide">Missed: {leave.missedLectures}</p>
                                        <p className="text-sm text-slate-300 mt-2 bg-black/20 p-2 rounded">"{leave.reason}"</p>
                                        {leave.reviewComments && <p className="text-[10px] text-theme-gold mt-2 italic">Ref: {leave.reviewComments}</p>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Leave;
