import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SlotGridCell } from '../components/common/SlotGridCell';

describe('SlotGridCell Component - Interactive Parking Cell', () => {
  it('renders slot code and available status badge', () => {
    render(<SlotGridCell slotNumber="A1-01" status="available" vehicleType="car" />);
    expect(screen.getByText('A1-01')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('renders PWD indicator when vehicleType is pwd', () => {
    render(<SlotGridCell slotNumber="A1-02" status="available" vehicleType="pwd" />);
    const button = screen.getByRole('button', { name: /Slot A1-02, pwd, Available/i });
    expect(button).toBeInTheDocument();
  });

  it('renders Motorcycle indicator when vehicleType is motorcycle', () => {
    render(<SlotGridCell slotNumber="A3-01" status="available" vehicleType="motorcycle" />);
    const button = screen.getByRole('button', { name: /Slot A3-01, motorcycle, Available/i });
    expect(button).toBeInTheDocument();
  });

  it('calls onClick when an available slot is clicked', () => {
    const handleClick = vi.fn();
    render(
      <SlotGridCell
        slotNumber="A1-05"
        status="available"
        vehicleType="car"
        onClick={handleClick}
      />
    );
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables clicking on occupied slot', () => {
    const handleClick = vi.fn();
    render(
      <SlotGridCell
        slotNumber="A1-06"
        status="occupied"
        vehicleType="car"
        onClick={handleClick}
      />
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('renders selection ring when isSelected is true', () => {
    render(
      <SlotGridCell
        slotNumber="A1-07"
        status="available"
        vehicleType="car"
        isSelected
      />
    );
    const button = screen.getByRole('button');
    expect(button).toHaveClass('ring-2');
    expect(button).toHaveClass('ring-[#A6192E]');
  });
});
