import { Router } from 'express';
import { UserController } from '../controllers/user.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import {
  validateUserActivePayload,
  validateUserPayload,
  validateUserRolePayload,
  validateUserUpdatePayload
} from '../middlewares/validateUser.middleware';

const router = Router();

router.use(authenticate);

router.post('/', authorize('ADMIN'), validateUserPayload, UserController.createUser);
router.get('/', authorize('ADMIN'), UserController.getUsers);
router.get('/:id', authorize('ADMIN'), UserController.getUserById);
router.patch(
  '/:id',
  authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'),
  validateUserUpdatePayload,
  UserController.updateUser
);
router.patch(
  '/:id/active',
  authorize('ADMIN'),
  validateUserActivePayload,
  UserController.setUserActive
);
router.patch(
  '/:id/role',
  authorize('ADMIN'),
  validateUserRolePayload,
  UserController.changeUserRole
);

export default router;
