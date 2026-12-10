import React from 'react';
import { Table } from '../common/Table';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { VEHICLE_TYPE_LABEL } from '../../utils/format';

/**
 * Slot list shared by admin and staff. Admin gets edit/delete; both get the
 * maintenance toggle. Slots with live bookings cannot enter maintenance.
 */
export function SlotsTable({
  rows,
  isLoading,
  showZone = false,
  pageSize,
  onToggleMaintenance,
  onEdit,
  onDelete,
  busyId,
  selectable = false,
  selectedKeys,
  onSelectionChange,
  empty,
}) {
  const columns = [
    {
      key: 'slotNumber',
      header: 'Slot',
      sortable: true,
      render: (s) => <span className="res-code" style={{ fontSize: 'var(--font-size-base)' }}>{s.slotNumber}</span>,
    },
    ...(showZone
      ? [{ key: 'zone', header: 'Zone', sortable: true, sortValue: (s) => s.zone?.name, render: (s) => s.zone?.name || '—' }]
      : []),
    {
      key: 'vehicleType',
      header: 'Type',
      sortable: true,
      render: (s) => VEHICLE_TYPE_LABEL[s.vehicleType] || s.vehicleType,
    },
    {
      key: 'layout',
      header: 'Position',
      sortable: true,
      sortValue: (s) => (s.layoutRow || 0) * 1000 + (s.layoutCol || 0),
      render: (s) => <span className="res-nums res-text-muted">Row {s.layoutRow}, col {s.layoutCol}</span>,
    },
    { key: 'status', header: 'Status', sortable: true, render: (s) => <Badge status={s.status} size="sm" /> },
    {
      key: 'actions',
      header: '',
      label: 'Actions',
      align: 'right',
      render: (s) => {
        const canToggle = ['available', 'maintenance'].includes(s.status);
        return (
          <div className="res-table__actions">
            {onToggleMaintenance && (
              <Button
                size="sm"
                variant="outline"
                icon={s.status === 'maintenance' ? 'check' : 'warning'}
                disabled={!canToggle || Boolean(busyId)}
                isLoading={busyId === s.id}
                title={canToggle ? undefined : 'Slots with a live booking cannot change state here'}
                onClick={() => onToggleMaintenance(s)}
              >
                {s.status === 'maintenance' ? 'Reopen' : 'Maintenance'}
              </Button>
            )}
            {onEdit && <Button size="sm" variant="ghost" icon="edit" aria-label={`Edit slot ${s.slotNumber}`} onClick={() => onEdit(s)} />}
            {onDelete && (
              <Button size="sm" variant="ghost" icon="trash" aria-label={`Delete slot ${s.slotNumber}`} onClick={() => onDelete(s)} />
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Table
      columns={columns}
      data={rows}
      isLoading={isLoading}
      keyExtractor={(s) => s.id}
      defaultSort={{ key: 'slotNumber', dir: 'asc' }}
      selectable={selectable}
      selectedKeys={selectedKeys}
      onSelectionChange={onSelectionChange}
      isRowSelectable={(s) => ['available', 'maintenance'].includes(s.status)}
      empty={empty}
      caption="Parking slots"
      pageSize={pageSize}
      noun="slot"
    />
  );
}
