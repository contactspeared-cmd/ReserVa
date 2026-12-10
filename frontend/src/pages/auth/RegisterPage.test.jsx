import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RegisterPage } from './RegisterPage';

const mockRegister = vi.fn();
const mockNavigate = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    register: mockRegister,
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

function renderRegisterPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders split name fields, WMSU email, college dropdown, and omits Member Type', () => {
    renderRegisterPage();

    expect(screen.getByLabelText(/First Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Last Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Middle Initial/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Suffix/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/WMSU Email \(@wmsu\.edu\.ph\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/College \/ Department/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirm Password/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Member Type/i)).not.toBeInTheDocument();
  });

  it('enforces input limitations on Middle Initial, Phone Number, and Student / Employee ID', () => {
    renderRegisterPage();

    const miInput = screen.getByLabelText(/Middle Initial/i);
    fireEvent.change(miInput, { target: { value: 'c1d2e' } });
    expect(miInput.value).toBe('CD');

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    fireEvent.change(phoneInput, { target: { value: '0917abc1234567' } });
    expect(phoneInput.value).toBe('09171234567');

    const idInput = screen.getByLabelText(/Student \/ Employee ID/i);
    fireEvent.change(idInput, { target: { value: '2022-@01458!_EXTRA123456' } });
    expect(idInput.value).toBe('2022-01458EXTRA12345');
  });

  it('validates WMSU email, strong password, and confirm password before calling register', async () => {
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@gmail.com' } });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: 'Strong@123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Strong@123' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    const emailInput = screen.getByLabelText(/WMSU Email/i);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveClass('res-input-field--error');
    expect(emailInput).toHaveAccessibleDescription(/valid WMSU email/i);
    expect(screen.getByLabelText(/First Name/i)).not.toHaveAttribute('aria-invalid');
    expect(mockRegister).not.toHaveBeenCalled();

    fireEvent.change(emailInput, { target: { value: 'maria@wmsu.edu.ph' } });
    expect(emailInput).not.toHaveAttribute('aria-invalid');
    expect(emailInput).not.toHaveClass('res-input-field--error');

    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Mismatch@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    const confirmInput = screen.getByLabelText(/Confirm Password/i);
    expect(confirmInput).toHaveAttribute('aria-invalid', 'true');
    expect(confirmInput).toHaveAccessibleDescription(/do not match/i);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('marks every empty required field red when submitting a blank form', () => {
    renderRegisterPage();

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    for (const label of [/First Name/i, /Last Name/i, /WMSU Email/i, /^Password \*/i, /Confirm Password/i]) {
      expect(screen.getByLabelText(label)).toHaveClass('res-input-field--error');
    }
    expect(screen.getByLabelText(/Phone Number/i)).not.toHaveClass('res-input-field--error');
    expect(screen.getByLabelText(/First Name/i)).toHaveFocus();
  });

  it('shows and hides the password with the eye button', () => {
    renderRegisterPage();

    const passwordInput = screen.getByLabelText(/^Password \*/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const [toggle] = screen.getAllByRole('button', { name: /show password/i });
    fireEvent.click(toggle);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(toggle).toHaveAccessibleName(/hide password/i);

    fireEvent.click(toggle);
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/Confirm Password/i)).toHaveAttribute('type', 'password');
  });

  it('puts a duplicate-email server error on the email field', async () => {
    mockRegister.mockRejectedValueOnce(
      Object.assign(new Error('An account with this email already exists.'), { status: 409, fieldErrors: [] })
    );
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: 'Strong@123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Strong@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(screen.getByLabelText(/WMSU Email/i)).toHaveAccessibleDescription(/already exists/i);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('submits valid registration payload without memberType and redirects to login for manual sign-in', async () => {
    mockRegister.mockResolvedValueOnce({ id: 1, role: 'user' });
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
    fireEvent.change(screen.getByLabelText(/Middle Initial/i), { target: { value: 'c' } });
    fireEvent.change(screen.getByLabelText(/Suffix/i), { target: { value: 'Jr.' } });
    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
    fireEvent.change(screen.getByLabelText(/Student \/ Employee ID/i), { target: { value: '2022-01458' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '09171234567' } });
    fireEvent.change(screen.getByLabelText(/College \/ Department/i), { target: { value: 'College of Engineering' } });
    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: 'Strong@123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Strong@123' } });

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));

    await waitFor(() => {
      expect(mockRegister).toHaveBeenCalledWith({
        firstName: 'Maria',
        lastName: 'Santos',
        middleInitial: 'C',
        suffix: 'Jr.',
        email: 'maria@wmsu.edu.ph',
        password: 'Strong@123',
        confirmPassword: 'Strong@123',
        idNumber: '2022-01458',
        college: 'College of Engineering',
        phone: '09171234567',
      });
    });
    expect(mockNavigate).toHaveBeenCalledWith('/login', {
      state: { message: 'Account created successfully! Please sign in with your new account.' },
    });
  });
});
