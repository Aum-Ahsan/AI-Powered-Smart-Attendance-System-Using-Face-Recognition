import React, { useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';

const FaceRegistration = () => {
    const webcamRef = useRef(null);
    const [status, setStatus] = useState('Idle');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const token = localStorage.getItem('token');

    const capture = useCallback(async () => {
        const imageSrc = webcamRef.current.getScreenshot();
        if (!imageSrc) return;

        setLoading(true);
        setStatus('Processing Face...');

        try {
            await axios.post(
                `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api/auth/register-face`,
                { imageBase64: imageSrc },
                { headers: { 'x-auth-token': token } }
            );

            setStatus('✅ Face Registered Successfully!');
            setTimeout(() => {
                navigate('/dashboard');
            }, 2000);
        } catch (err) {
            console.error(err);
            setStatus(`❌ Error: ${err.response?.data?.msg || 'Failed to register face'}`);
        } finally {
            setLoading(false);
        }
    }, [webcamRef, navigate, token]);

    return (
        <div className="flex min-h-screen bg-[var(--bg-primary-main)]">
            <Sidebar />
            <div className="flex-1 md:ml-64 p-8">
                <div className="glass-card mb-8 border-l-[12px] border-l-brand-primary p-8">
                    <h1 className="text-4xl font-black text-brand-primary tracking-tight mb-2 uppercase">Identity Enrollment</h1>
                    <p className="text-slate-500 font-bold tracking-widest text-[10px] uppercase">Biometric Profile Initialization & Secure Key Generation</p>
                </div>

                <div className="glass-card flex flex-col items-center justify-center py-16 bg-white border-slate-200 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 p-8 text-6xl opacity-5 select-none font-black italic text-brand-primary">ENROLL</div>

                    <div className="relative border-8 border-slate-50 rounded-2xl overflow-hidden shadow-2xl mb-10 group">
                        <div className="absolute inset-0 border-2 border-brand-primary/20 rounded-2xl pointer-events-none z-10 transition-all group-hover:border-brand-primary"></div>
                        <Webcam
                            audio={false}
                            ref={webcamRef}
                            screenshotFormat="image/jpeg"
                            width={640}
                            height={480}
                            className="rounded-xl brightness-110"
                        />
                        {loading && (
                            <div className="absolute inset-0 bg-brand-primary/40 backdrop-blur-[2px] z-20 flex flex-col items-center justify-center">
                                <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mb-4"></div>
                                <div className="text-sm font-black text-white uppercase tracking-[0.3em]">Mapping Geometry...</div>
                            </div>
                        )}
                        <div className="absolute bottom-4 left-4 right-4 z-10 flex justify-center bg-black/40 backdrop-blur-md px-4 py-2 rounded-lg border border-white/10">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                <span className="text-[10px] font-bold text-white uppercase tracking-widest">Biometric Sensor Active</span>
                            </div>
                        </div>
                    </div>

                    <p className={`text-3xl font-black tracking-tight mb-8 ${status.includes('❌') ? 'text-red-600' : 'text-brand-primary'}`}>
                        {status}
                    </p>

                    <button
                        onClick={capture}
                        disabled={loading}
                        className="btn-primary max-w-sm py-5 px-10 text-xs font-black uppercase tracking-[0.3em] shadow-2xl shadow-brand-primary/20"
                    >
                        {loading ? 'ANALYZING...' : '📸 COMMENCE CAPTURE'}
                    </button>

                    <p className="mt-8 text-xs font-bold text-slate-400 uppercase tracking-widest">
                        Position face at center • Ensure optimal luminance
                    </p>
                </div>
            </div>
        </div>
    );
};

export default FaceRegistration;
