import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

const Sidebar = () => {
    const navigate = useNavigate();
    const [user] = React.useState(() => JSON.parse(localStorage.getItem('user')) || {});

    const handleLogout = () => {
        localStorage.clear();
        navigate('/');
    };

    const getNavItems = () => {
        const role = user?.role;
        const items = [
            { name: 'Dashboard', path: role === 'admin' ? '/admin' : role === 'lecturer' ? '/lecturer' : '/dashboard', icon: '🏠' }
        ];

        if (role === 'student') {
            items.push(
                { name: 'Weekly Timetable', path: '/timetable', icon: '📅' },
                { name: 'Leave Request', path: '/leave', icon: '📝' }
            );
        } else if (role === 'lecturer') {
            items.push(
                { name: 'Leave Approvals', path: '/leave', icon: '📝' }
            );
        } else if (role === 'admin') {
            items.push(
                { name: 'Leave Approvals', path: '/leave', icon: '📝' },
                { name: 'Guardian Data', path: '/guardian', icon: '👨‍👩‍👧' }
            );
        }
        return items;
    };

    const navItems = getNavItems();

    return (
        <div className="w-64 bg-white h-screen fixed left-0 top-0 border-r border-slate-200 flex flex-col z-40 hidden md:flex shadow-sm">
            <div className="p-8 text-center border-b border-slate-100">
                <div className="w-16 h-16 bg-brand-primary rounded-xl mx-auto mb-4 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-brand-primary/20">
                    🏛️
                </div>
                <h1 className="text-lg font-bold text-brand-primary tracking-tight uppercase italic">University</h1>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 mt-1">Smart Systems</p>
            </div>

            <div className="flex-1 overflow-y-auto py-6 space-y-1.5 px-4">
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-200 ${isActive
                                ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/20 translate-x-1'
                                : 'text-slate-600 hover:bg-slate-50 hover:text-brand-primary'
                            }`
                        }
                    >
                        <span className="text-lg">{item.icon}</span>
                        <span className="font-bold text-xs tracking-tight">{item.name}</span>
                    </NavLink>
                ))}
            </div>

            <div className="p-5 border-t border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-3 mb-4 px-1">
                    <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-lg shadow-sm font-black text-brand-primary">
                        {user?.name?.charAt(0) || 'U'}
                    </div>
                    <div className="overflow-hidden">
                        <p className="text-xs font-black truncate text-slate-800 tracking-tight">{user?.name}</p>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{user?.role}</p>
                    </div>
                </div>
                <button
                    onClick={handleLogout}
                    className="w-full py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest text-red-500 border border-red-100 hover:bg-red-50 hover:border-red-200 transition-all"
                >
                    Logout
                </button>
            </div>
        </div>
    );
};

export default Sidebar;
