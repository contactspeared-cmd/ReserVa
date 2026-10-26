import React from 'react';

export const STORAGE_KEY = 'campuspark_vehicles_v1';

export function createId() {
  return 'vehicle_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function getVehicles() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(saved)) {
      return saved;
    }
  } catch (error) {
    console.error('Unable to load vehicles:', error);
  }
  return [];
}

export function saveVehicles(vehicles) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles));
}

export function vehicleIcon(type) {
  const t = (type || '').toLowerCase();
  if (t === 'motorcycle') {
    return React.createElement('i', { className: 'fa-solid fa-motorcycle', 'aria-hidden': 'true' });
  }
  if (t === 'bicycle') {
    return React.createElement('i', { className: 'fa-solid fa-bicycle', 'aria-hidden': 'true' });
  }
  if (t === 'pwd') {
    return React.createElement('i', { className: 'fa-solid fa-wheelchair', 'aria-hidden': 'true' });
  }
  return React.createElement('i', { className: 'fa-solid fa-car', 'aria-hidden': 'true' });
}

export function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Unknown date';
  }
  return date.toLocaleDateString();
}

export function getVehicleName(vehicle) {
  if (!vehicle) return 'Vehicle';
  const make = (vehicle.make || '').trim();
  const model = (vehicle.model || '').trim();
  if (!make && !model) return 'Vehicle';
  if (!make) return model;
  if (!model) return make;
  if (model.toLowerCase().startsWith(make.toLowerCase())) {
    return model;
  }
  return `${make} ${model}`;
}
