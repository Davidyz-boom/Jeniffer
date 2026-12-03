import {
  ICreateIncidentDTO,
  IncidentPriority,
  IncidentStatus
} from '../dtos/incident.dto';

export interface Incident extends ICreateIncidentDTO {
  id: string;
  reportedBy: string;
  estado: IncidentStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  solucion: string | null;
}

export interface IncidentFilters {
  estado?: IncidentStatus;
  prioridad?: IncidentPriority;
  equipmentId?: string;
}

export interface IncidentStatusChanges {
  estado: IncidentStatus;
  solucion?: string | null;
  resolvedAt?: Date | null;
  resolvedBy?: string | null;
}

export interface IncidentRepository {
  create(input: ICreateIncidentDTO, reportedBy: string): Promise<Incident>;
  findAll(filters?: IncidentFilters): Promise<Incident[]>;
  findById(id: string): Promise<Incident | null>;
  updateStatus(
    id: string,
    expectedStatus: IncidentStatus,
    changes: IncidentStatusChanges
  ): Promise<Incident | null>;
}
