import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DateTimePicker } from '../components/common/DateTimePicker';

describe('DateTimePicker Component - Booking Granularity & Rules', () => {
  it('renders date, start time, and duration selectors', () => {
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

    expect(screen.getByText('Date')).toBeInTheDocument();
    expect(screen.getByText('Start Time')).toBeInTheDocument();
    expect(screen.getByText('Duration')).toBeInTheDocument();
  });

  it('triggers onDurationChange when user selects different duration', () => {
    const handleDurationChange = vi.fn();
    render(
      <DateTimePicker
        selectedDate="2026-11-30"
        startTime="08:00"
        durationHours={2}
        onDateChange={vi.fn()}
        onStartTimeChange={vi.fn()}
        onDurationChange={handleDurationChange}
      />
    );

    const selects = screen.getAllByRole('combobox');
    const durationSelect = selects[2]; 
    fireEvent.change(durationSelect, { target: { value: '4' } });

    expect(handleDurationChange).toHaveBeenCalledWith(4);
  });

  it('renders validation error when error prop is provided', () => {
    render(
      <DateTimePicker
        selectedDate="2026-11-30"
        startTime="08:00"
        durationHours={2}
        onDateChange={vi.fn()}
        onStartTimeChange={vi.fn()}
        onDurationChange={vi.fn()}
        error="Selected time is outside operating hours"
      />
    );

    expect(screen.getByText('Selected time is outside operating hours')).toBeInTheDocument();
  });

  it('caps available start times so bookings cannot extend beyond 4:00 PM', () => {
    render(
      <DateTimePicker
        selectedDate="2026-12-10"
        startTime="08:00"
        durationHours={2}
        operatingHours={{ open: '05:30', close: '21:00' }}
        onDateChange={vi.fn()}
        onStartTimeChange={vi.fn()}
        onDurationChange={vi.fn()}
      />
    );

    const selects = screen.getAllByRole('combobox');
    const startTimeSelect = selects[1];
    const options = Array.from(startTimeSelect.querySelectorAll('option')).map((o) => o.value);
    expect(options).toContain('14:00');
    expect(options).not.toContain('14:15');
    expect(options).not.toContain('16:00');
  });
});
