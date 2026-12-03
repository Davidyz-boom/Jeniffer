import { NextFunction, Request, Response } from 'express';
import { incidentService } from '../container';
import {
  ICreateIncidentDTO,
  IUpdateIncidentStatusDTO,
  IncidentPriority,
  IncidentStatus
} from '../dtos/incident.dto';
import { DomainError } from '../errors/domain.error';
import { IncidentFilters } from '../repositories/incident.repository';

export class IncidentController {
  public static createIncident = async (
    req: Request<Record<string, string>, unknown, ICreateIncidentDTO>,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new DomainError(
          'UNAUTHORIZED',
          'Debes iniciar sesión para continuar.'
        );
      }
      const incident = await incidentService.createIncident(
        req.body,
        req.user.id
      );
      res.status(201).json({ success: true, data: incident });
    } catch (error) {
      next(error);
    }
  };

  public static getIncidents = async (
    req: Request<
      Record<string, string>,
      unknown,
      unknown,
      { estado?: string; prioridad?: string; equipmentId?: string }
    >,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const filters: IncidentFilters = {
        estado: req.query.estado as IncidentStatus | undefined,
        prioridad: req.query.prioridad as IncidentPriority | undefined,
        equipmentId: req.query.equipmentId
      };
      const incidents = await incidentService.getIncidents(filters);
      res.status(200).json({ success: true, data: incidents });
    } catch (error) {
      next(error);
    }
  };

  public static getIncidentById = async (
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const incident = await incidentService.getIncidentDetail(req.params.id);
      res.status(200).json({ success: true, data: incident });
    } catch (error) {
      next(error);
    }
  };

  public static updateIncidentStatus = async (
    req: Request<{ id: string }, unknown, IUpdateIncidentStatusDTO>,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user) {
        throw new DomainError(
          'UNAUTHORIZED',
          'Debes iniciar sesión para continuar.'
        );
      }
      const incident = await incidentService.changeStatus(
        req.params.id,
        req.body,
        req.user.id
      );
      res.status(200).json({ success: true, data: incident });
    } catch (error) {
      next(error);
    }
  };
}
