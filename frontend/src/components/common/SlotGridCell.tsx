import React from 'react';
import { Icon } from './Icon';

export type SlotStatus = 'available' | 'reserved' | 'occupied' | 'maintenance';

export interface SlotGridCellProps {
  slotNumber: string;
  status: SlotStatus;
  vehicleType: 'car' | 'motorcycle' | 'pwd' | string;
  isYours?: boolean;
  isSelected?: boolean;
  isDimmed?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  gridRow?: number;
  gridCol?: number;
}

export const SlotGridCell: React.FC<SlotGridCellProps> = ({
  slotNumber,
  status,
  vehicleType,
  isYours = false,
  isSelected = false,
  isDimmed = false,
  onClick,
  disabled = false,
  className = '',
  gridRow,
  gridCol,
}) => {
  const normStatus = (status || 'available').toLowerCase();
  
  const classes = [
    'res-slot-cell',
    `res-slot-cell--${normStatus}`,
    isSelected ? 'res-slot-cell--selected' : '',
    isYours ? 'res-slot-cell--yours' : '',
    isDimmed ? 'res-slot-cell--dimmed' : '',
    className,
  ].filter(Boolean).join(' ');

  const isClickable = !disabled && (normStatus === 'available' || isSelected || isYours);

  const style: React.CSSProperties = {};
  if (gridRow) style.gridRow = gridRow;
  if (gridCol) style.gridColumn = gridCol;

  return (
    <button
      type="button"
      onClick={isClickable ? onClick : undefined}
      disabled={!isClickable}
      className={classes}
      style={style}
      aria-label={`Slot ${slotNumber}, ${vehicleType}, ${status}`}
    >
      <div className="res-slot-cell__num">{slotNumber}</div>
      <div className="res-slot-cell__type">
        {vehicleType === 'motorcycle' ? 'Moto' : vehicleType.toUpperCase()}
      </div>
      <div style={{ marginTop: '2px' }}>
        {normStatus === 'available' && <Icon name="check" size={10} />}
        {normStatus === 'reserved' && <Icon name="clock" size={10} />}
        {normStatus === 'occupied' && <Icon name="car" size={10} />}
        {normStatus === 'maintenance' && <Icon name="warning" size={10} />}
      </div>
    </button>
  );
};
