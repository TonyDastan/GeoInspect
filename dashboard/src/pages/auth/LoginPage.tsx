import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth.store';
import { apiClient } from '../../api/client';
import { 
  Zap, 
  Lock, 
  Mail, 
  AlertCircle, 
  Eye, 
  EyeOff, 
  WifiOff, 
  Map, 
  Cpu, 
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

export default function LoginPage() {
  const navigate = useNavigate();
  const loginFn = useAuthStore((state) => state.login);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await apiClient.post('/auth/login', {
        username,
        password,
        deviceId: 'web_dashboard_' + navigator.userAgent,
      });

      const { user, accessToken, refreshToken } = response.data;
      
      // Verify if the logging user has management credentials
      const allowedRoles = ['admin', 'supervisor', 'manager', 'auditor'];
      const userHasAccess = user.roles.some((role: string) => allowedRoles.includes(role));

      if (!userHasAccess) {
        throw new Error('Access denied. You do not have supervisor or manager permissions.');
      }

      loginFn(user, accessToken, refreshToken);
    } catch (err: any) {
      setError(
        err.response?.data?.message || 
        err.message || 
        'Something went wrong. Please check your network connection.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF9F5] font-sans px-4">
      
      {/* Centered Minimalist Login Card */}
      <div className="w-full max-w-[420px] bg-white border border-slate-200/80 rounded-2xl p-8 shadow-sm space-y-6">
        
        {/* Header Block */}
        <div className="flex flex-col items-center text-center space-y-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-tr from-primary-500 to-amber-400 text-slate-950 shadow-sm">
            <Zap className="h-5.5 w-5.5 stroke-[2.5]" />
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 block">Rural Energy Agency</span>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900">GeoInspect Pro</h1>
          </div>
        </div>

        {/* Input Form */}
        <form className="space-y-4 pt-2" onSubmit={handleSubmit}>
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span className="font-semibold leading-relaxed">{error}</span>
            </div>
          )}

          <div className="space-y-3.5">
            {/* Username/Email field */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500" htmlFor="email-address">
                Email or Employee ID
              </label>
              <div className="relative mt-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="email-address"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="REA-XXXX or admin@rea.go.tz"
                  className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-4 text-slate-900 text-sm placeholder-slate-400 outline-none transition duration-150 focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500/20"
                />
              </div>
            </div>

            {/* Password field */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500" htmlFor="password">
                Password
              </label>
              <div className="relative mt-1">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="block w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-9 pr-10 text-slate-900 text-sm placeholder-slate-400 outline-none transition duration-150 focus:border-primary-500 focus:bg-white focus:ring-1 focus:ring-primary-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Action button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isLoading}
              className="group relative flex w-full justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-primary-500 to-amber-500 py-3 px-4 text-sm font-bold text-slate-950 shadow-md shadow-primary-500/10 hover:shadow-primary-500/20 transition-all hover:scale-[1.01] active:scale-[0.99] focus:outline-none disabled:opacity-55 disabled:scale-100 cursor-pointer"
            >
              {isLoading ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </div>
        </form>

      </div>

    </div>
  );
}
