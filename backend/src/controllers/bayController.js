import prisma from '../prisma.js';
import { parsePositiveIntId } from '../middleware/validate.js';
import { signBayToken, verifyBayToken } from '../utils/bayToken.js';
import { syncBayPositions } from '../services/bayLayoutService.js';
import { ACTIVE_RESERVATION_STATUSES } from '../config/constants.js';

/** Admin: per-bay QR tokens for printing stickers. */
export async function getZoneBayTokens(req, res, next) {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const zone = await prisma.zone.findUnique({ where: { id: zoneId } });
    if (!zone) {
      res.status(404).json({ success: false, message: 'Parking zone not found.' });
      return;
    }

    const slots = await prisma.slot.findMany({
      where: { zoneId, archivedAt: null },
      orderBy: { slotNumber: 'asc' },
    });

    res.json({
      success: true,
      zone: { id: zone.id, name: zone.name },
      bays: slots.map((slot) => ({
        slotId: slot.id,
        slotNumber: slot.slotNumber,
        vehicleType: slot.vehicleType,
        latitude: slot.latitude,
        longitude: slot.longitude,
        token: signBayToken(slot.id),
      })),
    });
  } catch (err) {
    next(err);
  }
}

/** Admin: recompute the stored bay positions of a zone right now. */
export async function resyncZoneBays(req, res, next) {
  try {
    const zoneId = parsePositiveIntId(req.params.id);
    if (!zoneId) {
      res.status(400).json({ success: false, message: 'Invalid zone ID.' });
      return;
    }

    const updated = await syncBayPositions(zoneId);
    res.json({ success: true, message: `Re-positioned ${updated} parking bay(s).`, updated });
  } catch (err) {
    next(err);
  }
}

/** Staff: resolve a scanned bay sticker to the slot and its current booking. */
export async function scanBayQr(req, res, next) {
  try {
    const slotId = verifyBayToken(req.body?.token);
    if (!slotId) {
      res.status(400).json({ success: false, message: 'That QR code is not a valid bay sticker.' });
      return;
    }

    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { zone: { select: { id: true, name: true, operatingHours: true, status: true } } },
    });

    if (!slot || slot.archivedAt) {
      res.status(404).json({ success: false, message: 'This bay no longer exists.' });
      return;
    }

    if (req.user.role === 'staff' && !req.user.zoneIds.includes(slot.zoneId)) {
      res.status(403).json({ success: false, message: `Bay ${slot.slotNumber} is not in your assigned zone.` });
      return;
    }

    const reservation = await prisma.reservation.findFirst({
      where: { slotId, status: { in: ACTIVE_RESERVATION_STATUSES } },
      orderBy: { startTime: 'asc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        vehicle: { select: { id: true, plateNumber: true, type: true, model: true, color: true } },
        slot: { select: { id: true, slotNumber: true, vehicleType: true } },
      },
    });

    res.json({
      success: true,
      slot: {
        id: slot.id,
        slotNumber: slot.slotNumber,
        vehicleType: slot.vehicleType,
        status: slot.status,
        zone: slot.zone,
      },
      reservation,
    });
  } catch (err) {
    next(err);
  }
}
