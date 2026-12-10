import React from 'react';
import { Input } from '../common/Input';
import { Select } from '../common/Select';

export const SLOT_STATUS_OPTIONS = [
  { value: 'all', label: 'Any status' },
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'occupied', label: 'Occupied' },
  { value: 'maintenance', label: 'Maintenance' },
];

export const VEHICLE_TYPE_OPTIONS = [
  { value: 'all', label: 'Any type' },
  { value: 'car', label: 'Car' },
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'pwd', label: 'PWD' },
];

/** Search + status + type (+ optional zone) filter bar for slot lists. */
export function SlotFilters({ filters, onChange, zones }) {
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });
  return (
    <div className="res-filter-bar">
      <Input
        groupClassName="res-filter-bar__search res-form-group--flush"
        label="Search"
        type="search"
        leftIcon="search"
        placeholder="Slot code, e.g. A1-07"
        value={filters.search}
        onChange={set('search')}
      />
      {zones && (
        <Select
          label="Zone"
          groupClassName="res-form-group--flush"
          value={filters.zoneId}
          onChange={set('zoneId')}
          options={[{ value: 'all', label: 'All zones' }, ...zones.map((z) => ({ value: String(z.id), label: z.name }))]}
        />
      )}
      <Select label="Status" groupClassName="res-form-group--flush" value={filters.status} onChange={set('status')} options={SLOT_STATUS_OPTIONS} />
      <Select label="Vehicle type" groupClassName="res-form-group--flush" value={filters.vehicleType} onChange={set('vehicleType')} options={VEHICLE_TYPE_OPTIONS} />
    </div>
  );
}
