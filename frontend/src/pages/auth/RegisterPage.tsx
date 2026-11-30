import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    memberType: 'student' as 'student' | 'staff',
    idNumber: '',
    college: '',
    phone: '',
  });

  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await register(formData);
      navigate('/zones');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8] px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="text-center mb-6">
          <div className="inline-block mb-3">
            <Logo />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Create an Account</h1>
          <p className="mt-1 text-xs text-zinc-500">
            Join WMSU ReserVa to manage your campus parking reservations
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-[#EBC5CB] bg-[#FDECEE] p-3.5 text-xs text-[#7A1020] flex items-center gap-2">
            <span className="font-semibold">{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Full Name"
            placeholder="e.g. Maria Clara Santos"
            required
            value={formData.fullName}
            onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="WMSU Email"
              type="email"
              placeholder="name@wmsu.edu.ph"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />

            <Select
              label="Member Type"
              value={formData.memberType}
              onChange={(e) => setFormData({ ...formData, memberType: e.target.value as any })}
              options={[
                { value: 'student', label: 'Student' },
                { value: 'staff', label: 'Faculty / Staff' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Student / Employee ID"
              placeholder="e.g. 2022-01458"
              value={formData.idNumber}
              onChange={(e) => setFormData({ ...formData, idNumber: e.target.value })}
            />

            <Input
              label="Phone Number"
              placeholder="e.g. 09171234567"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            />
          </div>

          <Input
            label="College / Department"
            placeholder="e.g. College of Engineering"
            value={formData.college}
            onChange={(e) => setFormData({ ...formData, college: e.target.value })}
          />

          <Input
            label="Password"
            type="password"
            placeholder="At least 6 characters"
            required
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
          />

          <Button type="submit" variant="primary" className="w-full mt-4" isLoading={isLoading}>
            Create Account
          </Button>
        </form>

        <div className="mt-6 text-center text-xs text-zinc-500">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#A6192E] hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
};
