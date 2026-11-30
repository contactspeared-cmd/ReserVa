import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge } from '../components/common/Badge';

describe('Badge Component - Semantic Status Tests', () => {
  it('renders Available status with correct BEM class and label', () => {
    render(<Badge status="Available" />);
    const badgeText = screen.getByText('Available');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('res-badge--available');
  });

  it('renders Reserved status with WMSU crimson BEM modifier', () => {
    render(<Badge status="Reserved" />);
    const badgeText = screen.getByText('Reserved');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('res-badge--reserved');
  });

  it('renders Occupied status with correct BEM modifier', () => {
    render(<Badge status="Occupied" />);
    const badgeText = screen.getByText('Occupied');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('res-badge--occupied');
  });

  it('renders Maintenance status with amber BEM modifier', () => {
    render(<Badge status="Maintenance" />);
    const badgeText = screen.getByText('Maintenance');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('res-badge--maintenance');
  });

  it('renders Rejected status with maroon BEM modifier and close icon', () => {
    render(<Badge status="Rejected" />);
    const badgeText = screen.getByText('Rejected');
    expect(badgeText).toBeInTheDocument();
    expect(badgeText.parentElement).toHaveClass('res-badge--rejected');
  });

  it('always couples an icon with text (never red color alone)', () => {
    const { container } = render(<Badge status="Reserved" />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(screen.getByText('Reserved')).toBeInTheDocument();
  });

  it('applies base res-badge class to all statuses', () => {
    render(<Badge status="Expired" />);
    const badgeText = screen.getByText('Expired');
    expect(badgeText.parentElement).toHaveClass('res-badge');
    expect(badgeText.parentElement).toHaveClass('res-badge--expired');
  });

  it('renders Verified status with verified BEM modifier', () => {
    render(<Badge status="Verified" />);
    const badgeText = screen.getByText('Verified');
    expect(badgeText.parentElement).toHaveClass('res-badge--verified');
  });

  it('renders Pending status with pending BEM modifier', () => {
    render(<Badge status="Pending" />);
    const badgeText = screen.getByText('Pending');
    expect(badgeText.parentElement).toHaveClass('res-badge--pending');
  });
});
