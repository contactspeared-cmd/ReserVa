import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Button } from '../common/Button';
import { Callout } from '../common/Callout';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import { Textarea } from '../common/Input';
import { campusMinutes, formatTime } from '../../utils/format';
import { cutoffLabel, useRules } from '../../utils/rules';

const HALF_HOUR = 30 * 60000;

/** A parked driver staff should contact: they asked to stay, or stayed well past their booking. */
export const needsStayReview = (r) =>
  ['occupied', 'overstay'].includes(r.status) && Boolean(r.longStayAlertedAt || r.stayRequestedAt);

/** Times a driver could be allowed to stay until: every half hour up to campus closing. */
export function stayTimes(endTime, closeMinutes, now = Date.now()) {
  const closes = now + (closeMinutes - campusMinutes(now)) * 60000;
  const closeAt = Math.floor(closes / 60000) * 60000;
  const from = Math.max(now, new Date(endTime).getTime());
  const times = [];
  for (let t = Math.ceil((from + 60000) / HALF_HOUR) * HALF_HOUR; t < closeAt; t += HALF_HOUR) times.push(t);
  if (from < closeAt) times.push(closeAt);
  return times;
}

function StayDecision({ reservation: r, onClose, onDone }) {
  const toast = useToast();
  const rules = useRules();
  const [until, setUntil] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const times = r ? stayTimes(r.endTime, rules.campusCloseMinutes) : [];
  const chosen = times.some((t) => String(t) === until) ? until : String(times[0] ?? '');

  useEffect(() => {
    if (r) {
      setNote('');
      setUntil('');
    }
  }, [r]);

  const decide = async (decision) => {
    setBusy(decision);
    try {
      const res = await api.decideStay(r.id, {
        decision,
        note: note.trim() || undefined,
        ...(decision === 'allow' ? { until: new Date(Number(chosen)).toISOString() } : {}),
      });
      toast.success(res.message);
      onClose();
      await onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      isOpen={Boolean(r)}
      onClose={onClose}
      maxWidth="sm"
      title={`Can ${r?.user?.fullName || 'this driver'} stay?`}
      subtitle={r ? `${r.vehicle?.plateNumber} · slot ${r.slot?.slotNumber}` : undefined}
      footer={
        <>
          <Button variant="danger" isLoading={busy === 'leave'} disabled={Boolean(busy)} onClick={() => decide('leave')}>
            Ask to leave
          </Button>
          <Button isLoading={busy === 'allow'} disabled={Boolean(busy) || !chosen || note.trim().length < 3} onClick={() => decide('allow')}>
            Let them stay
          </Button>
        </>
      }
    >
      <div className="res-stack res-stack--sm">
        {r?.stayReason && <Callout tone="info" title="Their reason">{r.stayReason}</Callout>}
        {times.length ? (
          <Select
            label="Let them stay until"
            value={chosen}
            onChange={(e) => setUntil(e.target.value)}
            options={times.map((t) => ({ value: String(t), label: formatTime(t) }))}
            helperText={`Campus closes at ${cutoffLabel(rules.campusCloseMinutes)}. Anyone booked into this bay meanwhile is moved if another is free.`}
          />
        ) : (
          <Callout tone="warning">Campus closes at {cutoffLabel(rules.campusCloseMinutes)}, so they can’t be given more time.</Callout>
        )}
        <Textarea
          label="Note"
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Teaching until 7 PM"
          helperText="Needed to let them stay, and kept in the audit log. If you ask them to leave, the driver sees it."
        />
      </div>
    </Modal>
  );
}

/** Contact buttons and the stay/leave decision for one booking. */
export function StayReview({ reservation: r, onDone }) {
  const [open, setOpen] = useState(null);
  const phone = r.user?.phone;
  const bookedUntil = formatTime(r.originalEndTime || r.endTime);
  const text = `Hi ${r.user?.fullName}, this is WMSU parking about ${r.vehicle?.plateNumber} in slot ${r.slot?.slotNumber}. Your booking was until ${bookedUntil}. Please move your car or tell us why you need to stay.`;
  const link = 'res-btn res-btn--outline res-btn--sm';
  return (
    <>
      <Callout
        tone={r.stayDecision === 'leave' ? 'danger' : 'warning'}
        title={
          r.stayDecision === 'leave'
            ? `Asked to leave at ${formatTime(r.stayDecidedAt)}`
            : r.stayRequestedAt
              ? 'Asks to stay longer'
              : 'Still here past their time'
        }
      >
        {r.stayReason ? `“${r.stayReason}”` : `Booked until ${bookedUntil}. Contact the driver, then decide.`}
        <div className="res-cluster" style={{ marginTop: 'var(--space-2)' }}>
          {phone && <a className={link} href={`sms:${phone}?body=${encodeURIComponent(text)}`}>Text</a>}
          {phone && <a className={link} href={`tel:${phone}`}>Call</a>}
          {r.user?.email && (
            <a className={link} href={`mailto:${r.user.email}?subject=${encodeURIComponent('Your car at WMSU parking')}&body=${encodeURIComponent(text)}`}>Email</a>
          )}
          <Button size="sm" onClick={() => setOpen(r)}>{r.stayDecision === 'leave' ? 'Change decision' : 'Decide'}</Button>
        </div>
        {!phone && <span className="res-cell-secondary">No phone number on file.</span>}
      </Callout>
      <StayDecision reservation={open} onClose={() => setOpen(null)} onDone={onDone} />
    </>
  );
}
