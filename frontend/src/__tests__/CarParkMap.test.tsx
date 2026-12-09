import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CarParkMap } from '../components/common/CarParkMap';
import { Slot, Zone } from '../services/api';

const setMapMock = vi.fn();

const createMockGoogleMaps = () => ({
  Map: vi.fn().mockImplementation(() => ({
    setMapTypeId: vi.fn(),
    panTo: vi.fn(),
    setZoom: vi.fn(),
    setTilt: vi.fn(),
  })),
  Polygon: vi.fn().mockImplementation(() => ({
    setMap: setMapMock,
    addListener: vi.fn(),
  })),
  Marker: vi.fn().mockImplementation(() => ({
    setMap: setMapMock,
    addListener: vi.fn(),
  })),
  Polyline: vi.fn().mockImplementation(() => ({
    setMap: setMapMock,
  })),
  SymbolPath: { CIRCLE: 0 },
});

vi.mock('../utils/googleMapsLoader', () => ({
  loadGoogleMaps: vi.fn(),
}));

import { loadGoogleMaps } from '../utils/googleMapsLoader';

const sampleZones: Zone[] = [
  {
    id: 1,
    name: 'Zone A',
    location: 'Main Campus',
    capacity: 2,
    operatingHours: '06:00 - 21:00',
    allowedVehicleType: 'mixed',
    status: 'open',
    latitude: 6.9135,
    longitude: 122.0608,
  },
];

const sampleSlots: Slot[] = [
  {
    id: 1,
    slotNumber: 'A1-01',
    zoneId: 1,
    vehicleType: 'car',
    status: 'available',
    layoutRow: 1,
    layoutCol: 1,
  },
  {
    id: 2,
    slotNumber: 'A1-02',
    zoneId: 1,
    vehicleType: 'motorcycle',
    status: 'reserved',
    layoutRow: 1,
    layoutCol: 2,
  },
];

describe('CarParkMap Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (loadGoogleMaps as ReturnType<typeof vi.fn>).mockResolvedValue(createMockGoogleMaps());
  });

  it('renders simplified slots availability overlay and allows hiding/showing it', async () => {
    render(
      <CarParkMap
        slots={sampleSlots}
        zones={sampleZones}
        selectedSlot={null}
        onSelectSlot={vi.fn()}
      />
    );

    const overlay = await screen.findByTestId('slots-availability-overlay');
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveTextContent('1');
    expect(overlay).toHaveTextContent('/ 2 available');
    expect(overlay).toHaveTextContent('Reserved: 1');

    await waitFor(() => {
      expect(loadGoogleMaps).toHaveBeenCalledTimes(1);
    });

    const toggleButton = screen.getByRole('button', { name: /hide overlay/i });
    expect(toggleButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(toggleButton);

    expect(screen.queryByTestId('slots-availability-overlay')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show overlay/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(setMapMock).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByRole('button', { name: /show overlay/i }));
    expect(screen.getByTestId('slots-availability-overlay')).toBeInTheDocument();
  });
});
