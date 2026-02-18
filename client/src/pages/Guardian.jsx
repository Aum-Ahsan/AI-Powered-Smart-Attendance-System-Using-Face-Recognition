import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Sidebar from '../components/Sidebar';

// University Structure (same as AdminDashboard)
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

const Guardian = () => {
    const [currentUser] = useState(() => JSON.parse(localStorage.getItem('user')) || {});
    const [guardian, setGuardian] = useState(null);
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(false);
    const [emailAlerts, setEmailAlerts] = useState(false);
    const token = localStorage.getItem('token');

    // Admin view states
    const [allGuardians, setAllGuardians] = useState([]);
    const [selectedFaculty, setSelectedFaculty] = useState('');
    const [selectedDept, setSelectedDept] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [showList, setShowList] = useState(false);
    const [sendingAlert, setSendingAlert] = useState(null);

    // Determine if user is admin
    const isAdmin = currentUser?.role === 'admin';

    useEffect(() => {
        if (!isAdmin) {
            // Student view - fetch their own guardian
            const fetchGuardian = async () => {
                try {
                    const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/guardian/my-guardian`, {
                        headers: { 'x-auth-token': token }
                    });
                    if (res.data) {
                        setGuardian(res.data);
                        setEmailAlerts(res.data.optedIn);
                    }
                } catch (err) {
                    console.error(err);
                    if (err.response?.status !== 404) setStatus('❌ Failed to fetch info');
                }
            };
            fetchGuardian();
        }
    }, [token, isAdmin]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setStatus('Updating...');

        try {
            const formData = new FormData(e.target);
            const data = {
                name: formData.get('name'),
                phone: formData.get('phone'),
                email: formData.get('email'),
                relationship: formData.get('relationship'),
                optedIn: emailAlerts
            };

            const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/guardian/add`, data, {
                headers: { 'x-auth-token': token }
            });

            setGuardian(res.data);
            setStatus('✅ Updated Successfully!');
            setTimeout(() => setStatus(''), 3000);
        } catch (err) {
            console.error(err);
            setStatus('❌ Update Failed');
        } finally {
            setLoading(false);
        }
    };

    const handleOptIn = async (val) => {
        setEmailAlerts(val);
        try {
            await axios.put(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/guardian/opt-in`, { optedIn: val }, {
                headers: { 'x-auth-token': token }
            });
            setStatus(val ? '🔔 Subscribed to Alerts!' : '🔕 Unsubscribed.');
            setTimeout(() => setStatus(''), 2000);
        } catch (err) {
            console.error(err);
            setEmailAlerts(!val);
        }
    };

    const fetchAllGuardians = async () => {
        if (!selectedFaculty || !selectedDept || !selectedYear) {
            setStatus('❌ Please select Faculty, Department, and Year');
            return;
        }

        setLoading(true);
        setStatus('');
        try {
            console.log('Fetching guardians with filters:', { selectedFaculty, selectedDept, selectedYear });
            const res = await axios.get(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/guardian/all-guardians`, {
                headers: { 'x-auth-token': token },
                params: {
                    faculty: selectedFaculty,
                    department: selectedDept,
                    year: selectedYear
                }
            });
            console.log('Guardians fetched:', res.data);
            setAllGuardians(res.data);
            setShowList(true);
            if (res.data.length === 0) {
                setStatus('ℹ️ No guardian records found for this selection');
            }
        } catch (err) {
            console.error('Error fetching guardians:', err);
            console.error('Error response:', err.response);
            const errorMsg = err.response?.data?.message || err.message || 'Failed to fetch guardians';
            setStatus(`❌ ${errorMsg}`);
        } finally {
            setLoading(false);
        }
    };

    const handleSendAlert = async (studentId, guardianEmail) => {
        setSendingAlert(studentId);
        try {
            const res = await axios.post(
                `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/guardian/manual-alert/${studentId}`,
                {},
                { headers: { 'x-auth-token': token } }
            );
            setStatus(`✅ ${res.data.message}`);
            setTimeout(() => setStatus(''), 3000);
        } catch (err) {
            console.error(err);
            setStatus('❌ Failed to send alert');
        } finally {
            setSendingAlert(null);
        }
    };

    // ADMIN VIEW
    if (isAdmin) {
        return (
            <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
                <Sidebar />
                <div className="flex-1 md:ml-64 p-8">
                    <div className="glass-card mb-6 border-l-8 border-l-brand-primary p-6 bg-gradient-to-r from-white to-slate-50">
                        <h1 className="text-xl font-black text-brand-primary tracking-tight mb-1 uppercase italic">Guardian Network</h1>
                        <p className="text-slate-500 font-bold tracking-widest text-[9px] uppercase opacity-70">Official Parental Contact & Automated Crisis Alerts</p>
                    </div>

                    {!showList ? (
                        // Filter Section
                        <div className="glass-card animate-in zoom-in duration-300 border-l-8 border-brand-primary">
                            <h2 className="text-2xl font-black mb-8 text-brand-primary uppercase tracking-tight">Academic Filter</h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <label className="block text-slate-500 font-bold text-[10px] uppercase tracking-widest mb-2 ml-1">Faculty</label>
                                    <select
                                        className="input-field"
                                        value={selectedFaculty}
                                        onChange={(e) => {
                                            setSelectedFaculty(e.target.value);
                                            setSelectedDept('');
                                        }}
                                    >
                                        <option value="">-- Select --</option>
                                        {Object.keys(universityStructure).map(f => <option key={f} value={f}>{f}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-slate-500 font-bold text-[10px] uppercase tracking-widest mb-2 ml-1">Department</label>
                                    <select
                                        className="input-field"
                                        value={selectedDept}
                                        disabled={!selectedFaculty}
                                        onChange={(e) => setSelectedDept(e.target.value)}
                                    >
                                        <option value="">-- Select --</option>
                                        {selectedFaculty && Object.keys(universityStructure[selectedFaculty].departments).map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-slate-500 font-bold text-[10px] uppercase tracking-widest mb-2 ml-1">Year</label>
                                    <select
                                        className="input-field"
                                        value={selectedYear}
                                        onChange={(e) => setSelectedYear(e.target.value)}
                                    >
                                        <option value="">-- Select --</option>
                                        {years.map(y => <option key={y} value={y}>{y}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button
                                className="btn-primary mt-8"
                                disabled={!selectedFaculty || !selectedDept || !selectedYear || loading}
                                onClick={fetchAllGuardians}
                            >
                                {loading ? 'Loading...' : 'Show Students'}
                            </button>
                            {status && (
                                <div className={`mt-4 text-center font-black uppercase tracking-widest text-[10px] p-4 rounded-xl border ${status.includes('❌') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                    {status}
                                </div>
                            )}
                        </div>
                    ) : (
                        // Guardian List View
                        <div className="glass-card">
                            <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-200">
                                <div>
                                    <h2 className="text-2xl font-black text-brand-primary uppercase tracking-tight">Parent/Guardian Contacts</h2>
                                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">
                                        {selectedFaculty} • {selectedDept} • {selectedYear}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setShowList(false)}
                                    className="btn-ghost text-xs px-6 py-2 uppercase tracking-widest font-bold"
                                >
                                    ⬅ Back to Filter
                                </button>
                            </div>

                            {allGuardians.length === 0 ? (
                                <div className="text-center py-12">
                                    <p className="text-slate-400 text-lg">No guardian records found for this selection.</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="border-b-2 border-brand-primary">
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Student Name</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Student ID</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Guardian Name</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Relationship</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Email</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Phone</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Alerts</th>
                                                <th className="p-4 text-brand-primary font-black uppercase text-xs tracking-widest">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {allGuardians.map((g) => (
                                                <tr key={g._id} className="border-b border-slate-100 hover:bg-slate-50 transition">
                                                    <td className="p-4 font-semibold text-slate-700">{g.student?.name || 'N/A'}</td>
                                                    <td className="p-4 font-mono text-slate-600 text-sm">{g.student?.studentId || 'N/A'}</td>
                                                    <td className="p-4 font-semibold text-slate-700">{g.name}</td>
                                                    <td className="p-4 text-slate-600 capitalize text-sm">{g.relationship}</td>
                                                    <td className="p-4 text-slate-600 text-sm">{g.email}</td>
                                                    <td className="p-4 text-slate-600 text-sm">{g.phone}</td>
                                                    <td className="p-4">
                                                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${g.optedIn ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                                            {g.optedIn ? '🔔 Enabled' : '🔕 Disabled'}
                                                        </span>
                                                    </td>
                                                    <td className="p-4">
                                                        <button
                                                            onClick={() => handleSendAlert(g.student._id, g.email)}
                                                            disabled={sendingAlert === g.student._id}
                                                            className="bg-brand-primary hover:bg-brand-primary/90 text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition disabled:opacity-50 disabled:cursor-not-allowed"
                                                        >
                                                            {sendingAlert === g.student._id ? 'Sending...' : '📧 Send Alert'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {status && (
                                <div className={`mt-6 text-center font-black uppercase tracking-widest text-[10px] p-4 rounded-xl border ${status.includes('❌') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                    {status}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // STUDENT VIEW (Original)
    return (
        <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8">
                <div className="glass-card mb-6 border-l-8 border-l-brand-primary p-6 bg-gradient-to-r from-white to-slate-50">
                    <h1 className="text-xl font-black text-brand-primary tracking-tight mb-1 uppercase italic">Guardian Network</h1>
                    <p className="text-slate-500 font-bold tracking-widest text-[9px] uppercase opacity-70">Official Parental Contact & Automated Crisis Alerts</p>
                </div>

                <div className="glass-card w-full max-w-2xl mx-auto p-10 bg-white border-slate-100 shadow-2xl">
                    <div className="mb-10 p-4 bg-slate-50 rounded-xl border-l-4 border-l-brand-primary">
                        <p className="text-xs font-bold text-slate-500 italic">"The security of student correspondence is a priority. Please ensure guardian details are accurate for official university alerts."</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-8">
                        <div className="grid md:grid-cols-2 gap-8">
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Legal Guardian Name</label>
                                <input name="name" type="text" className="input-field shadow-sm" defaultValue={guardian?.name} required />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Affiliation</label>
                                <select name="relationship" className="input-field shadow-sm" defaultValue={guardian?.relationship || 'Parent'}>
                                    <option value="Parent">Parent / Primary Caregiver</option>
                                    <option value="Guardian">Official Guardian</option>
                                    <option value="Sibling">Next of Kin / Sibling</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Digitized Correspondence Address (Email)</label>
                            <input name="email" type="email" className="input-field shadow-sm" defaultValue={guardian?.email} required />
                        </div>

                        <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-3 ml-1">Emergency Telecommunications (Phone)</label>
                            <input name="phone" type="tel" className="input-field shadow-sm" defaultValue={guardian?.phone} required />
                        </div>

                        <div className="flex items-center justify-between p-6 bg-slate-50 rounded-2xl border border-slate-100 mt-10 shadow-inner">
                            <div>
                                <h3 className="font-black text-brand-primary uppercase tracking-tight text-sm">Automated Surveillance Alerts</h3>
                                <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">Dispatch weekly analytical summaries & critical absence notifications.</p>
                            </div>
                            <label className="flex items-center cursor-pointer">
                                <div className="relative">
                                    <input type="checkbox" className="hidden" checked={emailAlerts} onChange={(e) => handleOptIn(e.target.checked)} />
                                    <div className={`w-12 h-7 rounded-full shadow-inner transition-all duration-300 ${emailAlerts ? 'bg-brand-primary' : 'bg-slate-300'}`}></div>
                                    <div className={`dot absolute w-5 h-5 bg-white rounded-full shadow-md left-1 top-1 transition-all duration-300 transform ${emailAlerts ? 'translate-x-full translate-x-1' : ''}`}></div>
                                </div>
                            </label>
                        </div>

                        {status && (
                            <div className={`text-center font-black uppercase tracking-widest text-[10px] p-4 rounded-xl border ${status.includes('❌') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                                {status}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="btn-primary w-full py-5 text-xs font-black uppercase tracking-[0.3em] shadow-2xl shadow-brand-primary/20"
                        >
                            {loading ? 'SYNCHRONIZING...' : 'COMMIT GUARDIAN RECORDS'}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Guardian;
