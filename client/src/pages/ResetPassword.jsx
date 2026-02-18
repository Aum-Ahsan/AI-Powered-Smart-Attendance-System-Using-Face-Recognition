import { useParams, useNavigate } from "react-router-dom";
import { useState } from "react";
import axios from "axios";

const ResetPassword = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    password: "",
    confirmPassword: ""
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ type: "", msg: "" });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      return setStatus({ type: "error", msg: "Passwords do not match!" });
    }

    setLoading(true);
    setStatus({ type: "", msg: "" });

    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_BASE_URL}/api/auth/reset-password/${token}`,
        { password: formData.password }
      );

      setStatus({ type: "success", msg: res.data.msg });

      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate("/");
      }, 3000);

    } catch (err) {
      setStatus({
        type: "error",
        msg: err.response?.data?.msg || "Something went wrong. Please try again."
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-primary-alt">
      <div className="glass-card w-full max-w-md shadow-2xl relative overflow-hidden border-t-4 border-t-brand-primary">
        <div className="relative z-10">
          <div className="text-center mb-10">
            <h1 className="text-3xl font-extrabold text-brand-primary tracking-tight mb-2 uppercase">
              Reset Password
            </h1>
            <p className="text-slate-500 font-medium uppercase tracking-widest text-[10px]">
              Security credentials update system
            </p>
          </div>

          {status.msg && (
            <div className={`p-4 rounded-lg mb-6 text-sm font-medium flex items-center ${status.type === "error"
              ? "bg-red-50 border border-red-200 text-red-700"
              : "bg-emerald-50 border border-emerald-200 text-emerald-700"
              }`}>
              <span className="mr-2">{status.type === "error" ? "⚠️" : "✅"}</span>
              {status.msg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 ml-1">
                New Security Password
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
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2 ml-1">
                Confirm New Password
              </label>
              <input
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="••••••••"
                className="input-field"
                required
              />
            </div>

            <button
              type="submit"
              className="btn-primary w-full py-4 text-sm uppercase tracking-[0.2em] font-black shadow-brand-primary/20 disabled:opacity-50"
              disabled={loading}
            >
              {loading ? "Processing..." : "Authorize Update"}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center flex flex-col items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="text-brand-primary font-bold hover:underline text-xs transition-all"
            >
              ← Back to Login
            </button>
            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
              Secured Academic Portal • {new Date().getFullYear()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
