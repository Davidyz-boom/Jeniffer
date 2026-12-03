import { Request, Response, NextFunction } from 'express';
import {
  ICreateIncidentDTO,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
  IncidentPriority,
  IncidentStatus
} from '../dtos/incident.dto';

const CREATE_FIELDS = new Set(['equipmentId', 'descripcion', 'prioridad']);
const STATUS_FIELDS = new Set(['estado', 'solucion', 'reabrir']);
const FILTER_FIELDS = new Set(['estado', 'prioridad', 'equipmentId']);
const MAX_DESCRIPTION_LENGTH = 2000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INCIDENT_ID_PATTERN = /^[1-9]\d*$/;

const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_PATTERN.test(value);

const isDescription = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.trim() !== '' &&
  value.trim().length <= MAX_DESCRIPTION_LENGTH;

const isSolution = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const isPriority = (value: unknown): value is IncidentPriority =>
  typeof value === 'string' &&
  INCIDENT_PRIORITIES.includes(value as IncidentPriority);

const isStatus = (value: unknown): value is IncidentStatus =>
  typeof value === 'string' &&
  INCIDENT_STATUSES.includes(value as IncidentStatus);

const isCreateIncidentDTO = (
  value: unknown
): value is ICreateIncidentDTO => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const incident = value as Record<string, unknown>;
  return (
    Object.keys(incident).every((key) => CREATE_FIELDS.has(key)) &&
    isUuid(incident.equipmentId) &&
    isDescription(incident.descripcion) &&
    isPriority(incident.prioridad)
  );
};

const isUpdateIncidentStatusDTO = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const body = value as Record<string, unknown>;
  if (!Object.keys(body).every((key) => STATUS_FIELDS.has(key))) {
    return false;
  }
  if (!isStatus(body.estado)) {
    return false;
  }
  if (body.solucion !== undefined && !isSolution(body.solucion)) {
    return false;
  }
  if (body.reabrir !== undefined && typeof body.reabrir !== 'boolean') {
    return false;
  }
  if (body.estado === 'RESUELTA' && !isSolution(body.solucion)) {
    return false;
  }

  return true;
};

const reject = (res: Response, error: string): void => {
  res.status(400).json({
    success: false,
    error
  });
};

export const validateIncidentPayload = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const body: unknown = req.body;
  if (!isCreateIncidentDTO(body)) {
    reject(res, 'Datos del incidente inválidos.');
    return;
  }
  next();
};

export const validateIncidentIdParam = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { id } = req.params;
  if (typeof id !== 'string' || !INCIDENT_ID_PATTERN.test(id)) {
    reject(res, 'El identificador del incidente debe ser un entero positivo.');
    return;
  }
  next();
};

export const validateIncidentFilters = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const { estado, prioridad, equipmentId } = req.query;
  if (
    !Object.keys(req.query).every((key) => FILTER_FIELDS.has(key)) ||
    (estado !== undefined && !isStatus(estado)) ||
    (prioridad !== undefined && !isPriority(prioridad)) ||
    (equipmentId !== undefined && !isUuid(equipmentId))
  ) {
    reject(res, 'Filtros del incidente inválidos.');
    return;
  }
  next();
};

export const validateIncidentStatusPayload = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const body: unknown = req.body;
  if (!isUpdateIncidentStatusDTO(body)) {
    reject(res, 'El estado del incidente no es válido.');
    return;
  }
  next();
};
