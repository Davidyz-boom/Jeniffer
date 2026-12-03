import { Router } from 'express';
import authRoutes from './auth.routes';
import loanRoutes from './loan.routes';

const router = Router();
router.use('/auth', authRoutes);
router.use('/loans', loanRoutes);

export default router;
