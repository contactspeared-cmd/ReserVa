import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CarParkMap, CAMPUS_COORDINATES, getGoogleMapsDirectionsUrl, getGoogleMapsPinUrl } from '../components/common/CarParkMap';

const setMapMock = vi.fn();

let createdPolygons = [];
const polygonMock = vi.fn().mockImplementation((options) => {
  const instance = {
    options,
    listeners: {},
    setMap: setMapMock,
    addListener: (event, cb) => {
      instance.listeners[event] = cb;
    },
  };
  createdPolygons.push(instance);
  return instance;
});

let createdMarkers = [];

const setOptionsMock = vi.fn();
const fitBoundsMock = vi.fn();

const createMockGoogleMaps = () => ({
  Map: vi.fn().mockImplementation(() => ({
    setMapTypeId: vi.fn(),
    setOptions: setOptionsMock,
    panTo: vi.fn(),
    setZoom: vi.fn(),
    setTilt: vi.fn(),
    fitBounds: fitBoundsMock,
    addListener: vi.fn(),
    getZoom: () => 17,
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
    createdPolygons = [];
    loadGoogleMaps.mockResolvedValue(createMockGoogleMaps());
  });

  it('points directions at the exact bay when the slot has coordinates', () => {
    const slot = { id: 7, slotNumber: 'A1-07', zoneId: 1, latitude: 6.91293, longitude: 122.06087 };
    expect(getGoogleMapsDirectionsUrl(slot)).toContain('destination=6.91293,122.06087');

    // A bare zone routes to its gate, not the lot centre.
    const zone = { id: 1, name: 'Campus A Parking', latitude: 6.912794, longitude: 122.060675 };
    expect(getGoogleMapsDirectionsUrl(zone)).toContain('destination=6.912193523549156,122.06024666166098');
  });

  it('ends the route exactly at the campus gate, keeping the bay in the app', () => {
    const slot = { id: 7, slotNumber: 'A1-07', zoneId: 1, latitude: 6.91293, longitude: 122.06087 };
    const zoneA = { id: 1, name: 'Campus A Parking' };
    const zoneB = { id: 2, name: 'Campus B Parking' };

    const urlA = getGoogleMapsDirectionsUrl(slot, zoneA);
    expect(urlA).toContain('destination=6.912193523549156,122.06024666166098');
    expect(urlA).not.toContain('waypoints');
    expect(urlA).not.toContain('6.91293,122.06087');

    const urlB = getGoogleMapsDirectionsUrl({ ...slot, zoneId: 2 }, zoneB);
    expect(urlB).toContain('destination=6.913344247886586,122.06366297474064');
    expect(urlB).not.toContain('waypoints');
  });

  it('builds a plain pin link for the exact bay', () => {
    const slot = { id: 7, slotNumber: 'A1-07', zoneId: 1, latitude: 6.91293, longitude: 122.06087 };
    expect(getGoogleMapsPinUrl(slot)).toBe('https://www.google.com/maps/search/?api=1&query=6.91293,122.06087');
  });

  it('renders 2D street map with clickable campus pins and landmarks toggle', async () => {
    const onSelectCampus = vi.fn();

    render(
      <MemoryRouter>
        <CarParkMap
          slots={sampleSlots}
          zones={sampleZones}
          onSelectCampus={onSelectCampus}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(loadGoogleMaps).toHaveBeenCalledTimes(1);
      const campusMarkers = createdMarkers.filter((m) => m.options.clickable);
      expect(campusMarkers).toHaveLength(2);
    });

    expect(polygonMock).toHaveBeenCalled();
    const bay = createdPolygons[0];
    expect(bay.options.paths).toHaveLength(4);
    expect(bay.options.strokeColor).toBe('#15803D');
    expect(bay.options.fillColor).toBe('#16A34A');

    // Clicking a bay opens its booking modal.
    bay.listeners.click();
    expect(await screen.findByText('Slot A1-01')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /book this slot/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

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

    render(
      <MemoryRouter>
        <CarParkMap slots={sampleSlots} zones={zonesWithoutCoords} />
      </MemoryRouter>
    );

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
