import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);
router.get('/summary', authorize('ADMIN', 'INSTRUCTOR'), DashboardController.getSummary);

export default router;
