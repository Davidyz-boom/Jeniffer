import { Router } from 'express';
import { RoomController } from '../controllers/room.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import {
  validateRoomFilters,
  validateRoomIdParam,
  validateRoomPayload,
  validateRoomStatusPayload,
  validateRoomUpdatePayload
} from '../middlewares/validateRoom.middleware';

const router = Router();

router.use(authenticate);

router.post('/', authorize('ADMIN'), validateRoomPayload, RoomController.createRoom);
router.get('/', validateRoomFilters, RoomController.getRooms);
router.get('/:id', validateRoomIdParam, RoomController.getRoomById);
router.patch(
  '/:id/status',
  authorize('ADMIN', 'GUARDA'),
  validateRoomIdParam,
  validateRoomStatusPayload,
  RoomController.updateRoomStatus
);
router.patch(
  '/:id',
  authorize('ADMIN'),
  validateRoomIdParam,
  validateRoomUpdatePayload,
  RoomController.updateRoom
);

export default router;
