import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MyReservationsPage } from './MyReservationsPage';

const mockGetMyReservations = vi.fn();
const mockGetZones = vi.fn();

vi.mock('../../services/api', () => ({
  api: {
    getMyReservations: () => mockGetMyReservations(),
    getZones: () => mockGetZones(),
  },
}));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ socket: null }),
}));

const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
const futureEnd = new Date(future.getTime() + 2 * 60 * 60 * 1000);
const past = new Date(Date.now() - 24 * 60 * 60 * 1000);
const pastEnd = new Date(past.getTime() + 2 * 60 * 60 * 1000);

const RESERVATIONS = [
  {
    id: 1,
    referenceCode: 'RSV-00001',
    status: 'reserved',
    startTime: future.toISOString(),
    endTime: futureEnd.toISOString(),
    slot: { slotNumber: 'A-101', zone: { name: 'Campus A' } },
    vehicle: { plateNumber: 'ABC 1234', model: 'Vios', type: 'car' },
  },
  {
    id: 2,
    referenceCode: 'RSV-00002',
    status: 'expired',
    startTime: past.toISOString(),
    endTime: pastEnd.toISOString(),
    slot: { slotNumber: 'B-202', zone: { name: 'Campus B' } },
    vehicle: { plateNumber: 'XYZ 5678', model: 'Click', type: 'motorcycle' },
  },
  {
    id: 3,
    referenceCode: 'RSV-00003',
    status: 'cancelled',
    startTime: past.toISOString(),
    endTime: pastEnd.toISOString(),
    slot: { slotNumber: 'A-103', zone: { name: 'Campus A' } },
    vehicle: { plateNumber: 'DEF 9012', model: 'Montero', type: 'car' },
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <MyReservationsPage />
    </MemoryRouter>
  );
}

describe('MyReservationsPage filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMyReservations.mockResolvedValue({ reservations: RESERVATIONS });
    mockGetZones.mockResolvedValue({
      zones: [
        { id: 1, name: 'Campus A' },
        { id: 2, name: 'Campus B' },
      ],
    });
  });

  it('renders all bookings', async () => {
    renderPage();

    expect(await screen.findByText('RSV-00001')).toBeInTheDocument();
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
    expect(screen.getByText('RSV-00003')).toBeInTheDocument();
    expect(screen.getByText(/Showing 3 of 3 bookings/i)).toBeInTheDocument();
  });

  it('lists All Zones plus every campus zone in the zone dropdown', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    const zoneSelect = screen.getByLabelText('Filter reservations by zone');
    const optionLabels = Array.from(zoneSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(optionLabels).toEqual(['All Zones', 'Campus A', 'Campus B']);
  });

  it('searches bookings by reference code, plate number, slot, and zone', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    const search = screen.getByLabelText('Search my reservations');

    fireEvent.change(search, { target: { value: 'xyz 5678' } });
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00001')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'a-103' } });
    expect(screen.getByText('RSV-00003')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00002')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'rsv-00001' } });
    expect(screen.getByText('RSV-00001')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00003')).not.toBeInTheDocument();
  });

  it('filters bookings by zone', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    fireEvent.change(screen.getByLabelText('Filter reservations by zone'), {
      target: { value: 'Campus A' },
    });

    expect(screen.getByText('RSV-00001')).toBeInTheDocument();
    expect(screen.getByText('RSV-00003')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00002')).not.toBeInTheDocument();
  });

  it('combines the status tab with the search query', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    fireEvent.click(screen.getByRole('tab', { name: /Past \/ Cancelled/i }));
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00001')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search my reservations'), {
      target: { value: 'def 9012' },
    });
    expect(screen.getByText('RSV-00003')).toBeInTheDocument();
    expect(screen.queryByText('RSV-00002')).not.toBeInTheDocument();
  });

  it('filters bookings by date presets, a selected month, and a selected year', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    const dateSelect = screen.getByLabelText('Filter reservations by date');

    fireEvent.change(dateSelect, { target: { value: 'past-month' } });
    expect(screen.queryByText('RSV-00001')).not.toBeInTheDocument();
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
    expect(screen.getByText('RSV-00003')).toBeInTheDocument();

    const pastMonth = `${past.getFullYear()}-${String(past.getMonth() + 1).padStart(2, '0')}`;
    fireEvent.change(dateSelect, { target: { value: 'month' } });
    fireEvent.change(screen.getByLabelText('Select reservation month'), {
      target: { value: pastMonth },
    });
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();

    fireEvent.change(dateSelect, { target: { value: 'year' } });
    fireEvent.change(screen.getByLabelText('Select reservation year'), {
      target: { value: String(past.getFullYear()) },
    });
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
  });

  it('shows the no-match state and clears filters', async () => {
    renderPage();
    await screen.findByText('RSV-00001');

    fireEvent.change(screen.getByLabelText('Search my reservations'), {
      target: { value: 'nothing-matches' },
    });
    expect(screen.getByText(/No bookings match your filters/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Clear Filters/i })[0]);
    expect(screen.getByText('RSV-00001')).toBeInTheDocument();
    expect(screen.getByText('RSV-00002')).toBeInTheDocument();
  });
});
