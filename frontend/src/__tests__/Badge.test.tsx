import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge } from '../components/common/Badge';

describe('Badge Component - Semantic Status Tests', () => {
  it('renders Available status with green theme and label', () => {
    render(<Badge status="Available" />);
    const badgeText = screen.getByText('Available');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('text-emerald-800');
  });

  it('renders Reserved status with WMSU crimson theme', () => {
    render(<Badge status="Reserved" />);
    const badgeText = screen.getByText('Reserved');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('text-[#A6192E]');
  });

  it('renders Occupied status with dark gray theme', () => {
    render(<Badge status="Occupied" />);
    const badgeText = screen.getByText('Occupied');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('text-zinc-900');
  });

  it('renders Maintenance status with amber theme', () => {
    render(<Badge status="Maintenance" />);
    const badgeText = screen.getByText('Maintenance');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('text-amber-800');
  });

  it('renders Rejected status with maroon theme and close icon', () => {
    render(<Badge status="Rejected" />);
    const badgeText = screen.getByText('Rejected');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('text-[#7A1020]');
  });

  it('always couples an icon with text (never red color alone)', () => {
    const { container } = render(<Badge status="Reserved" />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(screen.getByText('Reserved')).toBeInTheDocument();
  });
});
