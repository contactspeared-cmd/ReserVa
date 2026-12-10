import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Logo } from '../../components/common/Logo';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    memberType: 'student',
    idNumber: '',
    college: '',
    phone: '',
  });

  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      await register(formData);
      navigate('/zones');
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="res-auth-page">
      <div className="res-auth-page__panel" style={{ maxWidth: '480px' }}>
        <div className="res-card">
          <div className="res-auth-page__brand" style={{ marginBottom: '24px' }}>
            <div className="res-auth-page__logo">
              <Logo />
            </div>
            <h1 className="res-auth-page__title">Create an Account</h1>
            <p className="res-auth-page__subtitle">
              Join WMSU ReserVa to manage your campus parking reservations
            </p>
          </div>

          {error && (
            <div className="res-auth-alert" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <Input
              label="Full Name"
              placeholder="e.g. Maria Clara Santos"
              required
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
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
                onChange={(e) => setFormData({ ...formData, memberType: e.target.value })}
                options={[
                  { value: 'student', label: 'Student' },
                  { value: 'staff', label: 'Faculty / Staff' },
                ]}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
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

            <Button type="submit" variant="primary" style={{ width: '100%', marginTop: '16px' }} isLoading={isLoading}>
              Create Account
            </Button>
          </form>

          <p className="res-auth-page__footer">
            Already registered?{' '}
            <Link to="/login" className="res-auth-page__link">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
