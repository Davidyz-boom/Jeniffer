import { Router } from 'express';
import { EnvironmentController } from '../controllers/environment.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);
router.get('/', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), EnvironmentController.getEnvironments);
router.post('/', authorize('ADMIN'), EnvironmentController.createEnvironment);
router.patch('/:id', authorize('ADMIN'), EnvironmentController.updateEnvironment);

export default router;
