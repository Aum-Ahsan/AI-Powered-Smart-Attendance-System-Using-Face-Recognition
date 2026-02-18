import { useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';

const ForgotPassword = () => {
    const [loginId, setLoginId] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        setMessage('');
        try {
            const res = await axios.post(`${import.meta.env.VITE_API_BASE_URL}/api/auth/forgot-password`, { loginId });
            setMessage(res.data.msg);
        } catch (err) {
            setError(err.response?.data?.msg || 'Something went wrong. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-primary-alt">
            <div className="glass-card w-full max-w-md shadow-2xl relative overflow-hidden border-t-4 border-t-brand-primary animate-in fade-in zoom-in duration-300">
                <div className="relative z-10">
                    <div className="text-center mb-10">
                        <h1 className="text-3xl font-extrabold text-brand-primary tracking-tight mb-2">
                            Recover Password
                        </h1>
                        <p className="text-slate-500 font-medium text-sm">
                            Enter your ID or Email to receive a reset link
                        </p>
                    </div>

                    {message && (
                        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-4 rounded-lg mb-6 text-sm font-medium flex items-center animate-in slide-in-from-top-2">
                            <span className="mr-2">✅</span> {message}
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg mb-6 text-sm font-medium flex items-center animate-in shake">
                            <span className="mr-2">⚠️</span> {error}
                        </div>
                    )}

                    {!message ? (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2 ml-1">
                                    Login ID / Email
                                </label>
                                <input
                                    type="text"
                                    value={loginId}
                                    onChange={(e) => setLoginId(e.target.value)}
                                    placeholder="2020/ICTS/01 or email@domain.com"
                                    className="input-field placeholder:text-slate-300"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                className={`btn-primary w-full py-4 text-lg shadow-brand-primary/20 flex items-center justify-center ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Sending link...
                                    </>
                                ) : 'Send Reset Link'}
                            </button>
                        </form>
                    ) : (
                        <div className="text-center mt-6">
                            <p className="text-slate-400 text-sm mb-6">Didn't receive the email? Check your spam folder.</p>
                        </div>
                    )}

                    <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                        <Link to="/" className="text-brand-primary font-bold hover:underline text-sm transition-all">
                            ← Back to Login
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
