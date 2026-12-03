import { Router } from 'express';
import { IncidentController } from '../controllers/incident.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate);
router.post('/', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), IncidentController.createIncident);
router.get('/', authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'), IncidentController.getIncidents);
router.patch('/:id', authorize('ADMIN'), IncidentController.updateIncident);

export default router;
