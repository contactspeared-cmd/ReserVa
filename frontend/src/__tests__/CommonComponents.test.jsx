import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Tabs } from '../components/common/Tabs';
import { Modal } from '../components/common/Modal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { QRCodeSvg } from '../components/common/QRCodeSvg';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { DateTimePicker } from '../components/common/DateTimePicker';

describe('Tabs Component', () => {
  const tabs = [
    { id: 'one', label: 'First', count: 3 },
    { id: 'two', label: 'Second' },
  ];

  it('applies variant classes for underline, pill, and segmented', () => {
    const { rerender } = render(
      <Tabs tabs={tabs} activeTab="one" onChange={vi.fn()} variant="pill" />
    );
    expect(screen.getByRole('tablist')).toHaveClass('res-tabs--pill');
    expect(screen.getByRole('tab', { name: /First/i })).toHaveClass('res-tab--pill');

    rerender(<Tabs tabs={tabs} activeTab="one" onChange={vi.fn()} variant="segmented" />);
    expect(screen.getByRole('tablist')).toHaveClass('res-tabs--segmented');
    expect(screen.getByRole('tab', { name: /First/i })).toHaveClass('res-tab--segmented');
  });
});

describe('Modal & ConfirmModal Accessibility', () => {
  it('links dialog aria-labelledby to title and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Accessible Modal">
        <p>Body content</p>
      </Modal>
    );

    const dialog = screen.getByRole('dialog');
    const heading = screen.getByText('Accessible Modal');
    expect(dialog).toHaveAttribute('aria-labelledby', heading.id);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps focus on an input inside Modal across parent re-renders with new onClose references', () => {
    const Wrapper = () => {
      const [text, setText] = React.useState('');
      return (
        <Modal isOpen={true} onClose={() => {}} title="Typing Modal">
          <input
            aria-label="Plate input"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Modal>
      );
    };

    render(<Wrapper />);
    const input = screen.getByLabelText('Plate input');
    input.focus();
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'A' } });
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: 'AB' } });
    expect(document.activeElement).toBe(input);
    expect(input).toHaveValue('AB');
  });

  it('renders ConfirmModal with danger variant and loading state', () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmModal
        isOpen={true}
        onClose={vi.fn()}
        onConfirm={onConfirm}
        title="Delete Vehicle"
        message="Are you sure?"
        confirmLabel="Delete"
        variant="danger"
        isLoading={false}
      />
    );

    const confirmBtn = screen.getByRole('button', { name: 'Delete' });
    expect(confirmBtn).toHaveClass('res-btn--danger');
    fireEvent.click(confirmBtn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('QRCodeSvg Component', () => {
  it('renders deterministic SVG for a referenceCode', () => {
    const { container: c1 } = render(<QRCodeSvg value="RES-2026-ABC1" size={120} />);
    const { container: c2 } = render(<QRCodeSvg value="RES-2026-ABC1" size={120} />);
    expect(screen.getAllByRole('img', { name: /RES-2026-ABC1/i })).toHaveLength(2);
    expect(c1.innerHTML).toBe(c2.innerHTML);
  });
});

describe('ErrorBoundary Component', () => {
  it('catches rendering errors and displays fallback UI', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const ThrowingChild = () => {
      throw new Error('Test crash');
    };

    render(
      <ErrorBoundary>
        <ThrowingChild />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(screen.getByText('Test crash')).toBeInTheDocument();
    spy.mockRestore();
  });
});

describe('DateTimePicker label associations', () => {
  it('associates labels with select elements via htmlFor/id', () => {
    render(
      <DateTimePicker
        selectedDate="2026-11-30"
        startTime="08:00"
        durationHours={2}
        onDateChange={vi.fn()}
        onStartTimeChange={vi.fn()}
        onDurationChange={vi.fn()}
      />
    );

    expect(screen.getByLabelText('Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Start Time')).toBeInTheDocument();
    expect(screen.getByLabelText('Duration')).toBeInTheDocument();
  });
});
