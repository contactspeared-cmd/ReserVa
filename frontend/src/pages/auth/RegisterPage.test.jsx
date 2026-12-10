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

const fillStep1AndContinue = () => {
  fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
  fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/i }));
};

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates account creation into steps with Back and Next navigation', () => {
    renderRegisterPage();

    // Step 1: personal info only
    expect(screen.getByLabelText(/First Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Middle Initial/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/WMSU Email/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Back/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Member Type/i)).not.toBeInTheDocument();

    // Step 2: campus details
    fillStep1AndContinue();
    expect(screen.getByLabelText(/WMSU Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/College \/ Department/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/First Name/i)).not.toBeInTheDocument();

    // Step 3: account security
    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(screen.getByLabelText(/^Password \*/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirm Password/i)).toBeInTheDocument();

    // Back returns to the previous step
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByLabelText(/WMSU Email/i)).toBeInTheDocument();
  });

  it('enforces input limitations on Middle Initial, Phone Number, and Student / Employee ID', () => {
    renderRegisterPage();

    const miInput = screen.getByLabelText(/Middle Initial/i);
    fireEvent.change(miInput, { target: { value: 'c1d2e' } });
    expect(miInput.value).toBe('CD');

    fillStep1AndContinue();

    const phoneInput = screen.getByLabelText(/Phone Number/i);
    fireEvent.change(phoneInput, { target: { value: '0917abc1234567' } });
    expect(phoneInput.value).toBe('09171234567');

    const idInput = screen.getByLabelText(/Student \/ Employee ID/i);
    fireEvent.change(idInput, { target: { value: '2022-@01458!_EXTRA123456' } });
    expect(idInput.value).toBe('2022-01458EXTRA12345');
  });

  it('validates each step before advancing', async () => {
    renderRegisterPage();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/First name is required/i);

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@gmail.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/@wmsu\.edu\.ph/i);
    expect(screen.getByLabelText(/WMSU Email/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/^Password \*/i), { target: { value: 'Strong@123' } });
    fireEvent.change(screen.getByLabelText(/Confirm Password/i), { target: { value: 'Mismatch@123' } });
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('submits valid registration payload without memberType and redirects to login for manual sign-in', async () => {
    mockRegister.mockResolvedValueOnce({ id: 1, role: 'user' });
    renderRegisterPage();

    fireEvent.change(screen.getByLabelText(/First Name/i), { target: { value: 'Maria' } });
    fireEvent.change(screen.getByLabelText(/Last Name/i), { target: { value: 'Santos' } });
    fireEvent.change(screen.getByLabelText(/Middle Initial/i), { target: { value: 'c' } });
    fireEvent.change(screen.getByLabelText(/Suffix/i), { target: { value: 'Jr.' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

    fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
    fireEvent.change(screen.getByLabelText(/Student \/ Employee ID/i), { target: { value: '2022-01458' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '09171234567' } });
    fireEvent.change(screen.getByLabelText(/College \/ Department/i), { target: { value: 'College of Engineering' } });
    fireEvent.click(screen.getByRole('button', { name: /Next/i }));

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
