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
    const durationSelect = selects[2]; // 3rd select is duration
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
});
