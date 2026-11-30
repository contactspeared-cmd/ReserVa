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
import { OccupancyChart } from '../components/common/OccupancyChart';
import { Icon } from '../components/common/Icon';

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
    <div className="min-h-screen bg-[#F7F7F8] p-4 sm:p-8 md:p-12 text-zinc-900">
      <div className="mx-auto max-w-5xl space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <Logo />
            <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900">
              Design System & Component Library
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              WMSU Fighting Crimsons theme · WCAG AA Contrast · 44px Touch Targets
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
              Living System Preview
            </span>
          </div>
        </div>

        {/* 01. Brand Colors */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-4">
            01 · Brand Palette
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            {[
              ['Crimson', '#A6192E', 'text-white'],
              ['Maroon', '#7A1020', 'text-white'],
              ['Primary Tint', '#FDECEE', 'text-[#7A1020]'],
              ['Surface', '#FFFFFF', 'text-zinc-900'],
              ['Background', '#F7F7F8', 'text-zinc-900'],
              ['Border', '#E4E4E7', 'text-zinc-900'],
            ].map(([name, hex, textCol]) => (
              <div key={name} className="flex flex-col">
                <div
                  className={`h-20 w-full rounded-xl border border-zinc-200 shadow-xs flex items-end p-2 ${textCol}`}
                  style={{ backgroundColor: hex }}
                >
                  <span className="text-[10px] font-mono font-bold opacity-90">{hex}</span>
                </div>
                <span className="mt-2 text-xs font-bold text-zinc-900">{name}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 02. Semantic Status */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-2">
            02 · Semantic Status Badges
          </h2>
          <p className="text-xs text-zinc-500 mb-4">
            Red alone is never used for status: each status badge couples a distinct icon with a clear text label.
          </p>
          <div className="flex flex-wrap gap-2.5">
            {['Available', 'Reserved', 'Occupied', 'Expired', 'Maintenance', 'Pending', 'Verified', 'Rejected', 'Cancelled'].map(
              (st) => (
                <Badge key={st} status={st} />
              )
            )}
          </div>
        </section>

        {/* 03. Buttons & Actions */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-4">
            03 · Buttons & Triggers (44px Minimum Touch Targets)
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" icon="check" onClick={() => showToast('Primary action triggered!', 'success')}>
              Reserve Slot
            </Button>
            <Button variant="secondary" icon="arrow" iconPosition="right" onClick={() => showToast('Secondary action triggered!', 'info')}>
              View Details
            </Button>
            <Button variant="outline" icon="clock" onClick={() => showToast('Cancellation window checked', 'warning')}>
              Cancel Window
            </Button>
            <Button variant="danger" icon="trash" onClick={() => showToast('Delete simulation triggered', 'error')}>
              Delete Item
            </Button>
            <Button variant="ghost" icon="settings">
              Settings
            </Button>
            <Button variant="primary" isLoading>
              Loading
            </Button>
            <Button variant="primary" disabled>
              Disabled
            </Button>
          </div>
        </section>

        {/* 04. Form Controls */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs space-y-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E]">
            04 · Form Inputs & Controls
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <Input label="Vehicle Plate Number" placeholder="e.g. ABC 1234" leftIcon="car" />
            <Input label="Search Parking Slots" placeholder="Search by slot ID..." leftIcon="search" />
            <Input label="Invalid Field Example" defaultValue="Invalid Plate" error="Plate must be 3 letters and 4 numbers" leftIcon="warning" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Select Parking Zone"
              options={[
                { value: 'zoneA', label: 'Campus A - Main Grounds (180 Slots)' },
                { value: 'zoneB', label: 'Campus B - San Jose Road (100 Slots)' },
              ]}
            />
            <Select
              label="Vehicle Type Filter"
              options={[
                { value: 'all', label: 'All Vehicle Types' },
                { value: 'car', label: '4-Wheel Cars' },
                { value: 'motorcycle', label: 'Motorcycles / Scooters' },
              ]}
            />
          </div>

          {/* DateTimePicker Component */}
          <div className="border-t border-zinc-100 pt-5">
            <DateTimePicker
              label="Reservation Booking Window (15-min Intervals, 1-8h Duration)"
              selectedDate={selectedDate}
              startTime={selectedTime}
              durationHours={selectedDuration}
              onDateChange={setSelectedDate}
              onStartTimeChange={setSelectedTime}
              onDurationChange={setSelectedDuration}
            />
          </div>
        </section>

        {/* 05. Chips & Filters */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-4">
            05 · Filter Chips & Segmented Navigation
          </h2>
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {['All', 'Cars Only', 'Motorcycles', 'PWD Friendly', 'Available Now'].map((chipLabel) => (
              <Chip
                key={chipLabel}
                label={chipLabel}
                active={activeChip === chipLabel}
                count={chipLabel === 'All' ? 280 : chipLabel === 'Cars Only' ? 190 : 80}
                onClick={() => setActiveChip(chipLabel)}
              />
            ))}
          </div>

          <Tabs
            variant="segmented"
            tabs={[
              { id: 'campusA', label: 'Campus A Parking', icon: 'map', count: '180 slots' },
              { id: 'campusB', label: 'Campus B Parking', icon: 'map', count: '100 slots' },
            ]}
            activeTab={activeTab}
            onChange={setActiveTab}
          />
        </section>

        {/* 06. Interactive Slot Grid Cells */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E] mb-2">
            06 · Parking Slot Grid Cells (Interactive)
          </h2>
          <p className="text-xs text-zinc-500 mb-4">
            Click available cells to select. PWD and Motorcycle indicators adapt automatically.
          </p>
          <div className="flex flex-wrap gap-3">
            <SlotGridCell
              slotNumber="A1-01"
              status="available"
              vehicleType="pwd"
              isSelected={selectedSlot === 'A1-01'}
              onClick={() => setSelectedSlot('A1-01')}
            />
            <SlotGridCell
              slotNumber="A1-02"
              status="available"
              vehicleType="car"
              isSelected={selectedSlot === 'A1-02'}
              onClick={() => setSelectedSlot('A1-02')}
            />
            <SlotGridCell
              slotNumber="A1-03"
              status="available"
              vehicleType="motorcycle"
              isSelected={selectedSlot === 'A1-03'}
              onClick={() => setSelectedSlot('A1-03')}
            />
            <SlotGridCell
              slotNumber="A1-04"
              status="available"
              vehicleType="car"
              isYours
              isSelected={selectedSlot === 'A1-04'}
              onClick={() => setSelectedSlot('A1-04')}
            />
            <SlotGridCell slotNumber="A1-05" status="reserved" vehicleType="car" />
            <SlotGridCell slotNumber="A1-06" status="occupied" vehicleType="car" />
            <SlotGridCell slotNumber="A1-07" status="maintenance" vehicleType="car" />
          </div>
          <div className="mt-3 text-xs text-zinc-600">
            Currently Selected Slot: <span className="font-bold text-[#A6192E]">{selectedSlot}</span>
          </div>
        </section>

        {/* 07. Charts & Visualizations */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <OccupancyChart />

          <Card
            title="Campus Parking Summary"
            subtitle="Real-time capacity tracking"
            headerAction={<Badge status="Available" />}
          >
            <div className="space-y-4 pt-1">
              <div className="flex justify-between items-center text-sm border-b border-zinc-100 pb-2">
                <span className="text-zinc-600">Campus A Capacity</span>
                <span className="font-bold text-zinc-900">180 slots (78 occupied)</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-zinc-100 pb-2">
                <span className="text-zinc-600">Campus B Capacity</span>
                <span className="font-bold text-zinc-900">100 slots (42 occupied)</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-zinc-100 pb-2">
                <span className="text-zinc-600">Operating Hours</span>
                <span className="font-medium text-zinc-700">Mon–Sat 5:30 AM – 9:00 PM</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon="eye"
                className="w-full"
                onClick={() => setModalOpen(true)}
              >
                Open Modal Demonstration
              </Button>
            </div>
          </Card>
        </section>

        {/* 08. Responsive Data Table */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#A6192E]">
            08 · Responsive Data Table
          </h2>
          <Table
            columns={[
              { key: 'slot', header: 'Slot Code' },
              { key: 'campus', header: 'Campus' },
              { key: 'vehicle', header: 'Vehicle Type' },
              {
                key: 'status',
                header: 'Live Status',
                render: (row) => <Badge status={row.status} />,
              },
            ]}
            data={sampleTableData}
            keyExtractor={(row) => row.id}
          />
        </section>
      </div>

      {/* Modal Dialog */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Parking Slot Details"
        subtitle="Slot A1-04 · Campus A Grounds"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Close
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setModalOpen(false);
                showToast('Slot reserved successfully!', 'success');
              }}
            >
              Confirm Reservation
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-zinc-50 p-3">
            <span className="font-medium text-zinc-600">Designated Vehicle:</span>
            <span className="font-bold text-zinc-900">4-Wheel Car (Standard)</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-zinc-50 p-3">
            <span className="font-medium text-zinc-600">Location:</span>
            <span className="font-bold text-zinc-900">Zone A1 (Near Normal Road Gate)</span>
          </div>
          <p className="text-xs text-zinc-500 pt-2">
            Notice: Per university guidelines, 15 minutes leeway is provided after scheduled start time. Unoccupied slots are released automatically.
          </p>
        </div>
      </Modal>

      {/* Toast Notification */}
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
