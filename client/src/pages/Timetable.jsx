import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Sidebar from '../components/Sidebar';

const Timetable = () => {
    const [timetable, setTimetable] = useState([]);
    const [loading, setLoading] = useState(true);
    const [user] = useState(() => JSON.parse(localStorage.getItem('user')) || {});

    useEffect(() => {
        const fetchTimetable = async () => {
            if (user.faculty && user.department && user.year) {
                try {
                    const token = localStorage.getItem('token');
                    const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/timetable/get`, {
                        params: { faculty: user.faculty, department: user.department, year: user.year },
                        headers: { 'x-auth-token': token }
                    });
                    setTimetable(res.data);
                } catch (err) {
                    console.error("Failed to fetch timetable", err);
                } finally {
                    setLoading(false);
                }
            } else {
                setLoading(false);
            }
        };
        fetchTimetable();
    }, [user]);

    const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday (Special)', 'Sunday (Special)'];

    const getDaySchedule = (dayName) => {
        return timetable.filter(t => t.day === dayName).sort((a, b) => a.startTime.localeCompare(b.startTime));
    };

    return (
        <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8">
                <div className="glass-card mb-6 border-l-8 border-l-brand-primary p-6">
                    <h1 className="text-2xl font-black text-brand-primary tracking-tight mb-1 uppercase">Weekly Timetable</h1>
                    <p className="text-slate-500 font-bold tracking-widest text-[9px] uppercase">
                        {user.faculty} • {user.department} • {user.year}
                    </p>
                </div>

                {loading ? (
                    <div className="text-center p-8"><p className="text-slate-400 font-bold animate-pulse text-xs">Loading Schedule...</p></div>
                ) : timetable.length === 0 ? (
                    <div className="text-center p-8 bg-white rounded-xl border border-slate-100 shadow-sm">
                        <p className="text-xs text-slate-400 italic">No classes scheduled yet.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-7 gap-4">
                        {daysOrder.map((day) => {
                            const classes = getDaySchedule(day);
                            return (
                                <div key={day} className="flex flex-col gap-3">
                                    <h3 className="text-sm font-black text-slate-700 uppercase tracking-tight border-b-2 border-brand-primary/20 pb-1.5 mb-1.5">
                                        {day.split(' ')[0]}
                                    </h3>

                                    {classes.length > 0 ? (
                                        classes.map((cls, idx) => (
                                            <div key={idx} className="glass-card bg-white p-4 border-l-4 border-l-brand-primary hover:shadow-md transition-all group !mb-2">
                                                <div className="flex justify-between items-start mb-2">
                                                    <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded group-hover:bg-brand-primary group-hover:text-white transition-colors">
                                                        {cls.startTime} - {cls.endTime}
                                                    </span>
                                                </div>
                                                <h4 className="font-bold text-slate-800 leading-tight mb-1 text-xs">{cls.subject}</h4>
                                                <p className="text-[10px] text-slate-500 font-semibold">{cls.lecturerName}</p>
                                                <div className="mt-3 flex items-center gap-2 text-[10px] text-brand-primary font-bold uppercase tracking-wider">
                                                    <span>📍 {cls.location || 'Main Hall'}</span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="p-4 rounded-xl border-2 border-dashed border-slate-100 text-center bg-slate-50/30">
                                            <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">Free Day</p>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Timetable;
