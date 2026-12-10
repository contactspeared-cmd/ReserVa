import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DateTimePicker } from '../components/common/DateTimePicker';

const formatIsoDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const todayIso = () => formatIsoDate(new Date());

const tomorrowIso = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatIsoDate(d);
};

function renderPicker(props = {}) {
  const defaults = {
    selectedDate: tomorrowIso(),
    startTime: '08:00',
    durationHours: 2,
    onDateChange: vi.fn(),
    onStartTimeChange: vi.fn(),
    onDurationChange: vi.fn(),
  };
  return render(<DateTimePicker {...defaults} {...props} />);
}

describe('DateTimePicker Component - Booking Granularity & Rules', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders date, start time, and duration selectors', () => {
    renderPicker();

    expect(screen.getByText('Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveAttribute('type', 'date');
    expect(screen.getByLabelText('Start Time')).toHaveAttribute('type', 'time');
    expect(screen.getByLabelText('Duration')).toBeInTheDocument();
  });

  it('only allows dates from today up to the booking window', () => {
    const maxDaysAhead = 3;
    renderPicker({ maxDaysAhead });

    const dateInput = screen.getByLabelText('Date');
    const maxDate = new Date();
    maxDate.setDate(maxDate.getDate() + maxDaysAhead);

    expect(dateInput).toHaveAttribute('min', todayIso());
    expect(dateInput).toHaveAttribute('max', formatIsoDate(maxDate));
  });

  it('clamps a manually entered past date back to today', () => {
    const handleDateChange = vi.fn();
    renderPicker({ onDateChange: handleDateChange });

    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2020-01-01' } });

    expect(handleDateChange).toHaveBeenCalledWith(todayIso());
  });

  it('triggers onDurationChange when user selects different duration', () => {
    const handleDurationChange = vi.fn();
    renderPicker({ onDurationChange: handleDurationChange });

    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '4' } });

    expect(handleDurationChange).toHaveBeenCalledWith(4);
  });

  it('renders validation error when error prop is provided', () => {
    renderPicker({ error: 'Selected time is outside operating hours' });

    expect(screen.getByText('Selected time is outside operating hours')).toBeInTheDocument();
  });

  it('caps the start time so bookings cannot extend beyond 4:00 PM', () => {
    renderPicker({ operatingHours: { open: '05:30', close: '21:00' }, durationHours: 2 });

    expect(screen.getByLabelText('Start Time')).toHaveAttribute('max', '14:00');
  });

  it('flags a start time before the zone opens', () => {
    renderPicker({
      selectedDate: tomorrowIso(),
      startTime: '05:00',
      operatingHours: { open: '06:00', close: '21:00' },
    });

    expect(screen.getByText(/can't be earlier than the zone opening time/i)).toBeInTheDocument();
  });

  it('flags a booking that would extend past operating hours', () => {
    renderPicker({
      selectedDate: tomorrowIso(),
      startTime: '15:30',
      durationHours: 2,
      operatingHours: { open: '05:30', close: '21:00' },
    });

    expect(screen.getByText(/must start by 2:00 PM/i)).toBeInTheDocument();
  });

  it('keeps the duration input available but flags durations that exceed remaining time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 14, 30, 0));

    renderPicker({
      selectedDate: todayIso(),
      durationHours: 2,
      operatingHours: { open: '05:30', close: '21:00' },
    });

    // All durations remain selectable; the invalid one is reported instead.
    const durationOptions = Array.from(
      screen.getByLabelText('Duration').querySelectorAll('option')
    ).map((o) => Number(o.value));
    expect(durationOptions).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(screen.getByText(/does not fit in the remaining operating hours/i)).toBeInTheDocument();
  });

  it('does not overwrite the start time the user inputs', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 14, 30, 0));

    const handleStartTimeChange = vi.fn();
    renderPicker({
      selectedDate: todayIso(),
      startTime: '13:00',
      durationHours: 1,
      operatingHours: { open: '05:30', close: '21:00' },
      onStartTimeChange: handleStartTimeChange,
    });

    // The value stays as provided; the user gets an error instead of a reset.
    expect(screen.getByLabelText('Start Time')).toHaveValue('13:00');
    expect(handleStartTimeChange).not.toHaveBeenCalled();
    expect(screen.getByText(/can't be earlier than/i)).toBeInTheDocument();
  });

  it('shows a notice when no parking time remains today', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 16, 30, 0));

    renderPicker({ selectedDate: todayIso(), operatingHours: { open: '05:30', close: '21:00' } });

    expect(screen.getByText(/No remaining parking time today/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Start Time')).toBeDisabled();
    expect(screen.getByLabelText('Duration')).toBeDisabled();
  });
});
