import React from 'react';
import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SlotGridCell } from '../components/common/SlotGridCell';

const show = (props) => {
  const onClick = vi.fn();
  const { unmount } = render(<SlotGridCell slotNumber="A1-01" vehicleType="car" onClick={onClick} {...props} />);
  fireEvent.click(screen.getByRole('button'));
  unmount();
  return onClick.mock.calls.length;
};

it('a bay taken right now stays clickable where it can be booked for another time', () => {
  expect(show({ status: 'reserved', allowBooked: true })).toBe(1);
  expect(show({ status: 'occupied', allowBooked: true })).toBe(1);
  expect(show({ status: 'maintenance', allowBooked: true })).toBe(0);
  expect(show({ status: 'reserved' })).toBe(0);
  expect(show({ status: 'reserved', allowBooked: true, disabled: true })).toBe(0);
});
