import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RegisterPage } from './RegisterPage';

const mockRequest = vi.fn();

vi.mock('../../services/api', () => ({ api: { requestAccess: (p) => mockRequest(p) } }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({}) }));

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

const fillStep2AndContinue = () => {
  fireEvent.change(screen.getByLabelText(/WMSU Email/i), { target: { value: 'maria@wmsu.edu.ph' } });
  fireEvent.change(screen.getByLabelText(/Student \/ Employee ID/i), { target: { value: '2022-01458' } });
  fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '09171234567' } });
  fireEvent.click(screen.getByRole('button', { name: /Next/i }));
};

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('paginates account creation into steps with Back and Next navigation', () => {
    renderRegisterPage();

    // Step 1: personal info only
    expect(screen.getByLabelText(/First Name/i)).toBeVisible();
    expect(screen.getByLabelText(/Middle Initial/i)).toBeVisible();
    expect(screen.getByLabelText(/WMSU Email/i)).not.toBeVisible();
    expect(screen.queryByRole('button', { name: /Back/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Member Type/i)).not.toBeInTheDocument();

    // Step 2: campus details
    fillStep1AndContinue();
    expect(screen.getByLabelText(/WMSU Email/i)).toBeVisible();
    expect(screen.getByLabelText(/College \/ Department/i)).toBeVisible();
    expect(screen.getByLabelText(/First Name/i)).not.toBeVisible();

    // Step 3: why they need to park. No password: that comes with approval.
    fillStep2AndContinue();
    expect(screen.getByLabelText(/Why do you need to park/i)).toBeVisible();
    expect(screen.queryByLabelText(/Password/i)).not.toBeInTheDocument();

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

    fillStep2AndContinue();
    const send = () => fireEvent.click(screen.getByRole('button', { name: /Send request/i }));
    fireEvent.change(screen.getByLabelText(/I am a/i), { target: { value: 'student' } });
    fireEvent.change(screen.getByLabelText(/Why do you need to park/i), { target: { value: 'I commute from far away' } });
    send();
    expect(await screen.findByRole('alert')).toHaveTextContent(/permitted you/i);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('sends a student request and says an email is coming', async () => {
    mockRequest.mockResolvedValueOnce({});
    renderRegisterPage();
    fillStep1AndContinue();
    fillStep2AndContinue();
    fireEvent.change(screen.getByLabelText(/I am a/i), { target: { value: 'student' } });
    fireEvent.change(screen.getByLabelText(/Who permitted you/i), { target: { value: 'Dean Santos' } });
    fireEvent.change(screen.getByLabelText(/Why do you need to park/i), { target: { value: 'I commute from far away' } });
    fireEvent.click(screen.getByRole('button', { name: /Send request/i }));

    expect(await screen.findByText(/Request sent/i)).toBeInTheDocument();
    const sent = mockRequest.mock.calls[0][0];
    expect(sent).toMatchObject({ email: 'maria@wmsu.edu.ph', applicantType: 'student', permittedBy: 'Dean Santos', phone: '09171234567' });
    expect(sent).not.toHaveProperty('password');
  });
});
