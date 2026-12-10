import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Modal } from '../components/common/Modal';
import { Input } from '../components/common/Input';
import { Table } from '../components/common/Table';
import { Pagination } from '../components/common/Pagination';
import { Tabs } from '../components/common/Tabs';
import { ToastProvider, useToast } from '../context/ToastContext';

describe('Modal focus trap', () => {
  it('wraps Tab from the last control back to the first', () => {
    render(
      <Modal isOpen onClose={() => {}} title="Trap">
        <button type="button">Inside A</button>
        <button type="button">Inside B</button>
      </Modal>
    );
    const close = screen.getByRole('button', { name: /close dialog/i });
    const last = screen.getByRole('button', { name: 'Inside B' });
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
  });

  it('renders into document.body via a portal', () => {
    const { container } = render(
      <Modal isOpen onClose={() => {}} title="Portal">
        <p>x</p>
      </Modal>
    );
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  });
});

describe('Input', () => {
  it('toggles password visibility', () => {
    render(<Input label="Password" type="password" defaultValue="secret" />);
    const field = screen.getByLabelText('Password');
    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(field).toHaveAttribute('type', 'text');
  });

  it('links error text with aria-describedby', () => {
    render(<Input label="Plate" error="Plate is required" />);
    const field = screen.getByLabelText('Plate');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(document.getElementById(field.getAttribute('aria-describedby'))).toHaveTextContent('Plate is required');
  });
});

describe('Table', () => {
  const rows = [
    { id: 1, name: 'B2-10', n: 3 },
    { id: 2, name: 'A1-02', n: 10 },
    { id: 3, name: 'A1-10', n: 1 },
  ];
  const columns = [
    { key: 'name', header: 'Slot', sortable: true },
    { key: 'n', header: 'Count', sortable: true },
  ];

  it('sorts client-side and cycles direction', () => {
    render(<Table columns={columns} data={rows} keyExtractor={(r) => r.id} />);
    const header = screen.getByRole('button', { name: /slot/i });
    fireEvent.click(header);
    let cells = screen.getAllByRole('cell').filter((c) => c.dataset.label === 'Slot').map((c) => c.textContent);
    expect(cells).toEqual(['A1-02', 'A1-10', 'B2-10']);
    fireEvent.click(header);
    cells = screen.getAllByRole('cell').filter((c) => c.dataset.label === 'Slot').map((c) => c.textContent);
    expect(cells).toEqual(['B2-10', 'A1-10', 'A1-02']);
    expect(screen.getByRole('columnheader', { name: /slot/i })).toHaveAttribute('aria-sort', 'descending');
  });

  it('labels cells for the mobile card layout', () => {
    render(<Table columns={columns} data={rows} keyExtractor={(r) => r.id} />);
    expect(screen.getAllByRole('cell')[0]).toHaveAttribute('data-label', 'Slot');
  });

  it('supports row selection', () => {
    const onSelectionChange = vi.fn();
    render(
      <Table columns={columns} data={rows} keyExtractor={(r) => r.id} selectable selectedKeys={[]} onSelectionChange={onSelectionChange} />
    );
    fireEvent.click(screen.getByLabelText(/select all rows/i));
    expect(onSelectionChange).toHaveBeenCalledWith([1, 2, 3]);
  });

  it('shows a custom empty state', () => {
    render(<Table columns={columns} data={[]} keyExtractor={(r) => r.id} emptyMessage="No slots yet." />);
    expect(screen.getByText('No slots yet.')).toBeInTheDocument();
  });
});

describe('Pagination', () => {
  it('summarises the visible range', () => {
    render(<Pagination currentPage={2} totalPages={3} total={60} pageSize={25} noun="reservation" onPageChange={() => {}} />);
    expect(screen.getByText('Showing 26–50 of 60 reservations')).toBeInTheDocument();
  });
});

describe('Tabs keyboard navigation', () => {
  it('moves with arrow keys', () => {
    const onChange = vi.fn();
    render(<Tabs tabs={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} activeTab="a" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole('tab', { name: 'A' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('ToastProvider', () => {
  it('shows and dismisses toasts', () => {
    vi.useFakeTimers();
    const Trigger = () => {
      const toast = useToast();
      return <button type="button" onClick={() => toast.success('Slot saved')}>go</button>;
    };
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByText('Slot saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByText('Slot saved')).toBeNull();
    vi.useRealTimers();
  });
});
