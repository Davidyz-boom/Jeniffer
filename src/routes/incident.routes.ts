import { Router } from 'express';
import { IncidentController } from '../controllers/incident.controller';
import { authenticate, authorize } from '../middlewares/auth.middleware';
import {
  validateIncidentFilters,
  validateIncidentIdParam,
  validateIncidentPayload,
  validateIncidentStatusPayload
} from '../middlewares/validateIncident.middleware';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'),
  validateIncidentPayload,
  IncidentController.createIncident
);
router.get(
  '/',
  authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'),
  validateIncidentFilters,
  IncidentController.getIncidents
);
router.get(
  '/:id',
  authorize('ADMIN', 'GUARDA', 'INSTRUCTOR'),
  validateIncidentIdParam,
  IncidentController.getIncidentById
);
router.patch(
  '/:id/status',
  authorize('ADMIN', 'GUARDA'),
  validateIncidentIdParam,
  validateIncidentStatusPayload,
  IncidentController.updateIncidentStatus
);

export default router;
