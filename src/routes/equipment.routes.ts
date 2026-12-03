import { Router } from 'express';
import { EquipmentController } from '../controllers/equipment.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);
router.get('/', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), EquipmentController.getEquipments);
router.post('/', authorize('ADMIN'), EquipmentController.createEquipment);
router.patch('/:id', authorize('ADMIN'), EquipmentController.updateEquipment);

export default router;
