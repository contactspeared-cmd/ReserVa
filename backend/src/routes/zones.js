import { Router } from 'express';
import { zoneController } from '../controllers/zoneController.js';

const router = Router();

router.get('/', zoneController.getZones);
router.post('/', zoneController.createZone);
router.put('/:id', zoneController.updateZone);
router.delete('/:id', zoneController.deleteZone);

export default router;
