import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const user = await login(email, password);
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/zones');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to log in. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const setDemoCredentials = (role: 'student' | 'admin') => {
    if (role === 'student') {
      setEmail('maria.santos@wmsu.edu.ph');
      setPassword('Password123!');
    } else {
      setEmail('admin@wmsu.edu.ph');
      setPassword('AdminPassword123!');
    }
    setError(null);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center mb-8">
          <div className="inline-block mb-3">
            <Logo />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Sign in to ReserVa</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Western Mindanao State University Campus Parking System
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-[#EBC5CB] bg-[#FDECEE] p-3.5 text-xs text-[#7A1020] flex items-center gap-2">
            <span className="font-semibold">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="WMSU Email Address"
            type="email"
            placeholder="e.g. maria.santos@wmsu.edu.ph"
            leftIcon="user"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            leftIcon="shield"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <Button type="submit" variant="primary" className="w-full mt-2" isLoading={isLoading}>
            Sign In
          </Button>
        </form>

        {/* Demo Fast Login Pills */}
        <div className="mt-6 border-t border-zinc-100 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 text-center mb-2.5">
            Quick Demo Sign-In
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDemoCredentials('student')}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 transition"
            >
              🎓 Student Demo
            </button>
            <button
              type="button"
              onClick={() => setDemoCredentials('admin')}
              className="rounded-lg border border-red-200 bg-[#FDECEE] px-3 py-2 text-xs font-semibold text-[#A6192E] hover:bg-red-100 transition"
            >
              🛡️ Admin Demo
            </button>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-zinc-500">
          Don't have an account yet?{' '}
          <Link to="/register" className="font-bold text-[#A6192E] hover:underline">
            Register here
          </Link>
        </div>
      </div>
    </div>
  );
};
