import React from 'react';
import { Icon } from './Icon';

export const SlotGridCell = ({
  slotNumber,
  status,
  vehicleType,
  isYours = false,
  isSelected = false,
  isDimmed = false,
  onClick,
  disabled = false,
  allowBooked = false, // taken right now, but can still be booked for another time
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

  const isClickable = !disabled && (normStatus === 'available' || (allowBooked && normStatus !== 'maintenance') || isSelected || isYours);

  const style = {};
  if (isClickable) style.cursor = 'pointer';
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
      aria-pressed={isSelected}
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
