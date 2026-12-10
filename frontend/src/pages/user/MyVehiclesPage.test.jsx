import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MyVehiclesPage } from './MyVehiclesPage';

const mockGetMyVehicles = vi.fn();

vi.mock('../../services/api', () => ({
  api: {
    getMyVehicles: () => mockGetMyVehicles(),
  },
}));

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const VEHICLES = [
  {
    id: 1,
    plateNumber: 'ABC 1234',
    type: 'car',
    make: 'Toyota',
    model: 'Vios',
    color: 'Red',
    verificationStatus: 'verified',
    orCrDocument: 'doc.pdf',
    createdAt: daysAgo(0),
  },
  {
    id: 2,
    plateNumber: 'XYZ 5678',
    type: 'motorcycle',
    make: 'Honda',
    model: 'Click',
    color: 'Black',
    verificationStatus: 'pending',
    orCrDocument: null,
    createdAt: daysAgo(10),
  },
  {
    id: 3,
    plateNumber: 'DEF 9012',
    type: 'car',
    make: 'Mitsubishi',
    model: 'Montero',
    color: 'White',
    verificationStatus: 'rejected',
    rejectionReason: 'Blurry OR/CR document',
    orCrDocument: 'doc.pdf',
    createdAt: daysAgo(400),
  },
];

describe('MyVehiclesPage filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetMyVehicles.mockResolvedValue({ vehicles: VEHICLES });
  });

  it('renders all registered vehicles', async () => {
    render(<MyVehiclesPage />);

    expect(await screen.findByText('ABC 1234')).toBeInTheDocument();
    expect(screen.getByText('XYZ 5678')).toBeInTheDocument();
    expect(screen.getByText('DEF 9012')).toBeInTheDocument();
    expect(screen.getByText(/Showing 3 of 3 vehicles/i)).toBeInTheDocument();
  });

  it('filters vehicles by search query across plate, make, model, and color', async () => {
    render(<MyVehiclesPage />);
    await screen.findByText('ABC 1234');

    const search = screen.getByLabelText('Search my vehicles');

    fireEvent.change(search, { target: { value: 'honda' } });
    expect(screen.getByText('XYZ 5678')).toBeInTheDocument();
    expect(screen.queryByText('ABC 1234')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'white' } });
    expect(screen.getByText('DEF 9012')).toBeInTheDocument();
    expect(screen.queryByText('XYZ 5678')).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: 'abc' } });
    expect(screen.getByText('ABC 1234')).toBeInTheDocument();
    expect(screen.queryByText('DEF 9012')).not.toBeInTheDocument();
  });

  it('filters by verification status and vehicle type', async () => {
    render(<MyVehiclesPage />);
    await screen.findByText('ABC 1234');

    fireEvent.change(screen.getByLabelText('Filter vehicles by verification status'), {
      target: { value: 'verified' },
    });
    expect(screen.getByText('ABC 1234')).toBeInTheDocument();
    expect(screen.queryByText('XYZ 5678')).not.toBeInTheDocument();
    expect(screen.queryByText('DEF 9012')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter vehicles by type'), {
      target: { value: 'motorcycle' },
    });
    expect(screen.getByText(/No vehicles match your filters/i)).toBeInTheDocument();
  });

  it('filters vehicles by date added presets and a selected year', async () => {
    render(<MyVehiclesPage />);
    await screen.findByText('ABC 1234');

    const dateSelect = screen.getByLabelText('Filter vehicles by date added');

    fireEvent.change(dateSelect, { target: { value: 'past-month' } });
    expect(screen.getByText('ABC 1234')).toBeInTheDocument();
    expect(screen.getByText('XYZ 5678')).toBeInTheDocument();
    expect(screen.queryByText('DEF 9012')).not.toBeInTheDocument();

    const oldYear = String(new Date(VEHICLES[2].createdAt).getFullYear());
    fireEvent.change(dateSelect, { target: { value: 'year' } });
    fireEvent.change(screen.getByLabelText('Select vehicle year'), { target: { value: oldYear } });
    expect(screen.getByText('DEF 9012')).toBeInTheDocument();
    expect(screen.queryByText('ABC 1234')).not.toBeInTheDocument();
  });

  it('clears all filters and restores the full list', async () => {
    render(<MyVehiclesPage />);
    await screen.findByText('ABC 1234');

    fireEvent.change(screen.getByLabelText('Search my vehicles'), { target: { value: 'nothing-matches' } });
    expect(screen.getByText(/No vehicles match your filters/i)).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: /Clear Filters/i })[0]);
    expect(screen.getByText('ABC 1234')).toBeInTheDocument();
    expect(screen.getByText('XYZ 5678')).toBeInTheDocument();
    expect(screen.getByText('DEF 9012')).toBeInTheDocument();
  });
});
