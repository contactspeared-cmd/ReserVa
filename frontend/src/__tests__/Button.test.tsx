import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../components/common/Button';

describe('Button Component - WCAG 44px Touch Target & States', () => {
  it('renders primary button with WMSU crimson background and 44px min height', () => {
    render(<Button variant="primary">Reserve Now</Button>);
    const btn = screen.getByRole('button', { name: /Reserve Now/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveClass('min-h-11'); // 44px touch target
    expect(btn).toHaveClass('bg-[#A6192E]');
  });

  it('renders secondary button with border and white background', () => {
    render(<Button variant="secondary">View Details</Button>);
    const btn = screen.getByRole('button', { name: /View Details/i });
    expect(btn).toHaveClass('bg-white');
    expect(btn).toHaveClass('border-zinc-200');
  });

  it('handles click events properly when enabled', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Click Me</Button>);
    fireEvent.click(screen.getByRole('button', { name: /Click Me/i }));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('prevents click events when disabled', () => {
    const handleClick = vi.fn();
    render(<Button disabled onClick={handleClick}>Disabled</Button>);
    const btn = screen.getByRole('button', { name: /Disabled/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('renders loading spinner when isLoading is true', () => {
    render(<Button isLoading>Submitting</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    const spinner = btn.querySelector('.animate-spin');
    expect(spinner).toBeInTheDocument();
  });
});
