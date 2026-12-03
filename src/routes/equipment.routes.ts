import { Router } from 'express';
import { EquipmentController } from '../controllers/equipment.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import {
  validateEquipmentFilters,
  validateEquipmentIdParam,
  validateEquipmentMovePayload,
  validateEquipmentPayload,
  validateEquipmentStatusPayload,
  validateEquipmentUpdatePayload
} from '../middlewares/validateEquipment.middleware';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize('ADMIN'),
  validateEquipmentPayload,
  EquipmentController.createEquipment
);
router.get('/', validateEquipmentFilters, EquipmentController.getEquipments);
router.get(
  '/:id',
  validateEquipmentIdParam,
  EquipmentController.getEquipmentById
);
router.patch(
  '/:id/status',
  authorize('ADMIN'),
  validateEquipmentIdParam,
  validateEquipmentStatusPayload,
  EquipmentController.updateEquipmentStatus
);
router.patch(
  '/:id/move',
  authorize('ADMIN'),
  validateEquipmentIdParam,
  validateEquipmentMovePayload,
  EquipmentController.moveEquipment
);
router.patch(
  '/:id',
  authorize('ADMIN'),
  validateEquipmentIdParam,
  validateEquipmentUpdatePayload,
  EquipmentController.updateEquipment
);

export default router;
