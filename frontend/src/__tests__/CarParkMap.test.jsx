import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CarParkMap, CAMPUS_COORDINATES } from '../components/common/CarParkMap';
import { CampusBookingModal } from '../components/common/CampusBookingModal';

const setMapMock = vi.fn();
const polygonMock = vi.fn().mockImplementation(() => ({
  setMap: setMapMock,
  addListener: vi.fn(),
}));

let createdMarkers = [];

const setOptionsMock = vi.fn();

const createMockGoogleMaps = () => ({
  Map: vi.fn().mockImplementation(() => ({
    setMapTypeId: vi.fn(),
    setOptions: setOptionsMock,
    panTo: vi.fn(),
    setZoom: vi.fn(),
    setTilt: vi.fn(),
  })),
  Polygon: polygonMock,
  Marker: vi.fn().mockImplementation((options) => {
    const instance = {
      options,
      listeners: {},
      setMap: setMapMock,
      addListener: (event, cb) => {
        instance.listeners[event] = cb;
      },
    };
    createdMarkers.push(instance);
    return instance;
  }),
  SymbolPath: { CIRCLE: 0 },
});

vi.mock('../utils/googleMapsLoader', () => ({
  loadGoogleMaps: vi.fn(),
}));

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      getMyVehicles: vi.fn(),
      getSlots: vi.fn(),
      createReservation: vi.fn(),
    },
  };
});

import { loadGoogleMaps } from '../utils/googleMapsLoader';
import { api } from '../services/api';

const sampleZones = [
  {
    id: 1,
    name: 'Campus A Parking',
    location: 'WMSU Main Campus, University Parking Lot',
    capacity: 180,
    operatingHours: '05:30 - 21:00',
    allowedVehicleType: 'mixed',
    status: 'open',
    latitude: CAMPUS_COORDINATES.A.lat,
    longitude: CAMPUS_COORDINATES.A.lng,
  },
  {
    id: 2,
    name: 'Campus B Parking',
    location: 'WMSU Campus B, San Jose Road',
    capacity: 100,
    operatingHours: '06:00 - 20:00',
    allowedVehicleType: 'mixed',
    status: 'open',
    latitude: CAMPUS_COORDINATES.B.lat,
    longitude: CAMPUS_COORDINATES.B.lng,
  },
];

const sampleSlots = [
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
    slotNumber: 'B1-01',
    zoneId: 2,
    vehicleType: 'car',
    status: 'available',
    layoutRow: 1,
    layoutCol: 1,
  },
];

describe('CarParkMap Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createdMarkers = [];
    loadGoogleMaps.mockResolvedValue(createMockGoogleMaps());
  });

  it('renders 2D street map with clickable campus pins and landmarks toggle', async () => {
    const onSelectCampus = vi.fn();

    render(
      <CarParkMap
        slots={sampleSlots}
        zones={sampleZones}
        onSelectCampus={onSelectCampus}
      />
    );

    await waitFor(() => {
      expect(loadGoogleMaps).toHaveBeenCalledTimes(1);
      const campusMarkers = createdMarkers.filter((m) => m.options.clickable);
      expect(campusMarkers).toHaveLength(2);
    });

    expect(polygonMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('slots-availability-overlay')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /3D/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hybrid/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Satellite/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('map-pin-hint')).toBeInTheDocument();

    const campusMarkers = createdMarkers.filter((m) => m.options.clickable);
    expect(campusMarkers[0].options.position).toEqual({
      lat: 6.912794,
      lng: 122.060675,
    });
    expect(campusMarkers[1].options.position).toEqual({
      lat: 6.912679,
      lng: 122.063213,
    });

    campusMarkers[1].listeners.click();
    expect(onSelectCampus).toHaveBeenCalledWith(sampleZones[1]);

    const toggleBtn = screen.getByRole('button', { name: /hide landmarks/i });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole('button', { name: /show landmarks/i })).toBeInTheDocument();
    expect(setOptionsMock).toHaveBeenLastCalledWith({
      styles: [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }],
    });
  });

  it('uses exact Campus A and B fallback coordinates when zone coordinates are omitted', async () => {
    const zonesWithoutCoords = [
      { ...sampleZones[0], latitude: undefined, longitude: undefined },
      { ...sampleZones[1], latitude: undefined, longitude: undefined },
    ];

    render(<CarParkMap slots={sampleSlots} zones={zonesWithoutCoords} />);

    await waitFor(() => {
      const campusMarkers = createdMarkers.filter((m) => m.options.clickable);
      expect(campusMarkers).toHaveLength(2);
    });

    const campusMarkers = createdMarkers.filter((m) => m.options.clickable);
    expect(campusMarkers[0].options.position).toEqual({
      lat: 6.912794,
      lng: 122.060675,
    });
    expect(campusMarkers[1].options.position).toEqual({
      lat: 6.912679,
      lng: 122.063213,
    });
  });
});

describe('CampusBookingModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getMyVehicles.mockResolvedValue({
      vehicles: [
        {
          id: 10,
          userId: 1,
          plateNumber: 'ZAM-1234',
          type: 'car',
          verificationStatus: 'verified',
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
    });
    api.getSlots.mockResolvedValue({
      data: [sampleSlots[0]],
    });
    api.createReservation.mockResolvedValue({
      reservation: {
        id: 42,
        referenceCode: 'WMSU-RES-0042',
        userId: 1,
        vehicleId: 10,
        slotId: 1,
        startTime: '2026-12-10T08:00:00.000Z',
        endTime: '2026-12-10T10:00:00.000Z',
        status: 'reserved',
        createdAt: '2026-12-10T00:00:00.000Z',
        slot: { id: 1, slotNumber: 'A1-01', vehicleType: 'car' },
      },
    });
  });

  it('loads vehicles and available slots and creates a reservation on confirm', async () => {
    const onReservationCreated = vi.fn();

    render(
      <MemoryRouter>
        <CampusBookingModal
          isOpen={true}
          zone={sampleZones[0]}
          onClose={vi.fn()}
          onReservationCreated={onReservationCreated}
        />
      </MemoryRouter>
    );

    expect(await screen.findByText('ZAM-1234')).toBeInTheDocument();
    expect(await screen.findByText(/Selected: A1-01/i)).toBeInTheDocument();

    // Book tomorrow at a fixed time so the test is independent of the current time of day.
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: tomorrowIso } });
    fireEvent.change(screen.getByLabelText('Start Time'), { target: { value: '08:00' } });

    const confirmBtn = screen.getByRole('button', { name: /confirm & book slot/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(api.createReservation).toHaveBeenCalledWith(
        expect.objectContaining({
          vehicleId: 10,
          slotId: 1,
        })
      );
      expect(onReservationCreated).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('WMSU-RES-0042')).toBeInTheDocument();
    const directionsLink = screen.getByRole('link', { name: /open google maps directions/i });
    expect(directionsLink).toHaveAttribute(
      'href',
      'https://www.google.com/maps/dir/?api=1&destination=6.912794,122.060675&travelmode=driving'
    );
  });
});
