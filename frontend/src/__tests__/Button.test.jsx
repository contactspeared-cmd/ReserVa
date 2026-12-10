import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from '../components/common/Button';

describe('Button Component - WCAG 44px Touch Target & States', () => {
  it('renders primary button with correct BEM class', () => {
    render(<Button variant="primary">Reserve Now</Button>);
    const btn = screen.getByRole('button', { name: /Reserve Now/i });
    expect(btn).toBeInTheDocument();
    expect(btn).toHaveClass('res-btn--primary');
    expect(btn).toHaveClass('res-btn');
  });

  it('renders secondary button with secondary BEM modifier', () => {
    render(<Button variant="secondary">View Details</Button>);
    const btn = screen.getByRole('button', { name: /View Details/i });
    expect(btn).toHaveClass('res-btn--secondary');
  });

  it('renders danger button with danger BEM modifier', () => {
    render(<Button variant="danger">Cancel</Button>);
    const btn = screen.getByRole('button', { name: /Cancel/i });
    expect(btn).toHaveClass('res-btn--danger');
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

  it('renders loading state and disables button when isLoading is true', () => {
    render(<Button isLoading>Submitting</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    const spinner = btn.querySelector('.res-spinner');
    expect(spinner).toBeInTheDocument();
  });

  it('renders size modifiers', () => {
    render(<Button size="lg">Big Button</Button>);
    const btn = screen.getByRole('button', { name: /Big Button/i });
    expect(btn).toHaveClass('res-btn--lg');
  });

  it('renders pill modifier when requested', () => {
    render(<Button pill>Pill Default</Button>);
    const btn = screen.getByRole('button', { name: /Pill Default/i });
    expect(btn).toHaveClass('res-btn--pill');
  });
});
