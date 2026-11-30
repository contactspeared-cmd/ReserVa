import React, { useState } from 'react';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Input } from '../components/common/Input';
import { Select } from '../components/common/Select';
import { DateTimePicker } from '../components/common/DateTimePicker';
import { Chip } from '../components/common/Chip';
import { Card } from '../components/common/Card';
import { Modal } from '../components/common/Modal';
import { Toast } from '../components/common/Toast';
import { Tabs } from '../components/common/Tabs';
import { Table } from '../components/common/Table';
import { SlotGridCell } from '../components/common/SlotGridCell';
import { OccupancyDonutChart, UsageBarChart } from '../components/common/Charts';

export const DesignSystemPage: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error' | 'warning' | 'info'>('success');
  const [activeTab, setActiveTab] = useState('campusA');
  const [activeChip, setActiveChip] = useState('All');
  const [selectedDate, setSelectedDate] = useState('2026-11-30');
  const [selectedTime, setSelectedTime] = useState('08:00');
  const [selectedDuration, setSelectedDuration] = useState(2);
  const [selectedSlot, setSelectedSlot] = useState('A1-04');

  const showToast = (msg: string, type: 'success' | 'error' | 'warning' | 'info' = 'success') => {
    setToastType(type);
    setToastMessage(msg);
  };

  const sampleTableData = [
    { id: '1', slot: 'A1-01', campus: 'Campus A', vehicle: 'Car', status: 'Available' },
    { id: '2', slot: 'A1-02', campus: 'Campus A', vehicle: 'Car', status: 'Reserved' },
    { id: '3', slot: 'A1-03', campus: 'Campus A', vehicle: 'Motorcycle', status: 'Occupied' },
    { id: '4', slot: 'B1-01', campus: 'Campus B', vehicle: 'Car', status: 'Maintenance' },
  ];

  return (
    <div style={{ padding: '32px 16px', maxWidth: '1100px', margin: '0 auto' }}>
      <div style={{ marginBottom: '32px', borderBottom: '1px solid var(--color-border)', paddingBottom: '24px' }}>
        <Logo size="lg" />
        <h1 style={{ fontSize: '28px', fontWeight: 800, marginTop: '16px', color: 'var(--color-text)' }}>
          WMSU ReserVa Design System & Components
        </h1>
        <p style={{ color: 'var(--color-text-muted)', marginTop: '4px' }}>
          Pure CSS design tokens, WCAG AA compliance, and accessible campus parking components.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <Card title="Brand Color Tokens & Semantic Indicators">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px' }}>
            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: 'var(--color-primary)', color: '#FFFFFF' }}>
              <strong>Primary Crimson</strong>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>#A6192E</div>
            </div>
            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: 'var(--color-primary-maroon)', color: '#FFFFFF' }}>
              <strong>Maroon Header</strong>
              <div style={{ fontSize: '12px', opacity: 0.9 }}>#7A1020</div>
            </div>
            <div style={{ padding: '16px', borderRadius: '8px', backgroundColor: 'var(--color-primary-tint)', color: 'var(--color-primary)' }}>
              <strong>Crimson Tint</strong>
              <div style={{ fontSize: '12px' }}>#FDECEE</div>
            </div>
          </div>
          <div style={{ marginTop: '16px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <Badge status="Available" />
            <Badge status="Reserved" />
            <Badge status="Occupied" />
            <Badge status="Expired" />
            <Badge status="Maintenance" />
            <Badge status="Cancelled" />
            <Badge status="Pending" />
            <Badge status="Verified" />
            <Badge status="Rejected" />
          </div>
        </Card>

        <Card title="Buttons & Interactive Controls">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
            <Button variant="primary" onClick={() => showToast('Primary button triggered!', 'success')}>Primary Pill</Button>
            <Button variant="secondary" onClick={() => showToast('Secondary button triggered!', 'info')}>Secondary</Button>
            <Button variant="outline" onClick={() => showToast('Outline button triggered!', 'warning')}>Outline</Button>
            <Button variant="danger" onClick={() => showToast('Danger action triggered!', 'error')}>Danger</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="primary" isLoading>Loading</Button>
            <Button variant="primary" onClick={() => setModalOpen(true)}>Open Modal</Button>
          </div>
        </Card>

        <Card title="Form Inputs, Selects & Date-Time Pickers">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            <Input label="Student ID Number" placeholder="e.g. 2023-01234" helperText="Enter your official WMSU student ID" />
            <Select
              label="Vehicle Type"
              options={[
                { value: 'car', label: 'Automobile (Car/SUV/Van)' },
                { value: 'motorcycle', label: 'Motorcycle / Scooter' },
              ]}
            />
          </div>
          <div style={{ marginTop: '16px' }}>
            <DateTimePicker
              label="Reservation Booking Window"
              selectedDate={selectedDate}
              startTime={selectedTime}
              durationHours={selectedDuration}
              onDateChange={setSelectedDate}
              onStartTimeChange={setSelectedTime}
              onDurationChange={setSelectedDuration}
            />
          </div>
        </Card>

        <Card title="Filter Chips & Tabs">
          <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
            {['All', 'Campus A', 'Campus B', 'Cars', 'Motorcycles'].map((c) => (
              <Chip key={c} label={c} active={activeChip === c} onClick={() => setActiveChip(c)} />
            ))}
          </div>
          <Tabs
            tabs={[
              { id: 'campusA', label: 'Campus A (Normal Road)', count: 180 },
              { id: 'campusB', label: 'Campus B (San Jose)', count: 100 },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
          />
        </Card>

        <Card title="Interactive 2D Slot Grid Cells">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))', gap: '8px' }}>
            <SlotGridCell slotNumber="A1-01" status="available" vehicleType="car" />
            <SlotGridCell slotNumber="A1-02" status="reserved" vehicleType="car" />
            <SlotGridCell slotNumber="A1-03" status="occupied" vehicleType="car" />
            <SlotGridCell slotNumber="A1-04" status="available" vehicleType="car" isSelected={selectedSlot === 'A1-04'} onClick={() => setSelectedSlot('A1-04')} />
            <SlotGridCell slotNumber="A1-05" status="maintenance" vehicleType="car" />
            <SlotGridCell slotNumber="M1-01" status="available" vehicleType="motorcycle" />
            <SlotGridCell slotNumber="A1-06" status="available" vehicleType="car" isYours />
          </div>
        </Card>

        <Card title="Hand-Built SVG Charts">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
            <div>
              <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>Real-time Occupancy Donut</h4>
              <OccupancyDonutChart
                segments={[
                  { label: 'Available', count: 142, color: 'var(--color-status-available)' },
                  { label: 'Reserved', count: 28, color: 'var(--color-status-reserved)' },
                  { label: 'Occupied', count: 96, color: 'var(--color-status-occupied)' },
                  { label: 'Maintenance', count: 14, color: 'var(--color-status-maintenance)' },
                ]}
              />
            </div>
            <div>
              <h4 style={{ fontSize: '14px', marginBottom: '12px' }}>Daily Parking Utilization</h4>
              <UsageBarChart
                data={[
                  { label: 'Mon', value: 165 },
                  { label: 'Tue', value: 190 },
                  { label: 'Wed', value: 210 },
                  { label: 'Thu', value: 185 },
                  { label: 'Fri', value: 220 },
                  { label: 'Sat', value: 130 },
                ]}
              />
            </div>
          </div>
        </Card>

        <Card title="Table & Data Listing">
          <Table
            columns={[
              { key: 'slot', header: 'Slot #' },
              { key: 'campus', header: 'Campus Location' },
              { key: 'vehicle', header: 'Vehicle' },
              { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
            ]}
            data={sampleTableData}
            keyExtractor={(r) => r.id}
          />
        </Card>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Sample Reservation Modal"
        subtitle="Confirm parking slot assignment"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => { setModalOpen(false); showToast('Confirmed reservation!', 'success'); }}>Confirm Booking</Button>
          </>
        }
      >
        <p style={{ fontSize: '14px', color: 'var(--color-text)' }}>
          You are reserving Slot <strong>A1-04</strong> at <strong>Campus A Parking (Normal Road)</strong>.
        </p>
      </Modal>

      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastType}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
};
