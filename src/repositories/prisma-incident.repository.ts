import { Incident as PrismaIncident, Prisma, PrismaClient } from '@prisma/client';
import {
  ICreateIncidentDTO,
  IncidentPriority,
  IncidentStatus
} from '../dtos/incident.dto';
import { DomainError } from '../errors/domain.error';
import {
  Incident,
  IncidentFilters,
  IncidentRepository,
  IncidentStatusChanges
} from './incident.repository';

const toIncidentPriority = (value: string): IncidentPriority => {
  if (
    value === 'BAJA' ||
    value === 'MEDIA' ||
    value === 'ALTA' ||
    value === 'CRITICA'
  ) {
    return value;
  }
  throw new Error(
    `Prioridad de incidente no reconocida en la base de datos: ${value}`
  );
};

const toIncidentStatus = (value: string): IncidentStatus => {
  if (value === 'PENDIENTE' || value === 'EN_PROCESO' || value === 'RESUELTA') {
    return value;
  }
  throw new Error(
    `Estado de incidente no reconocido en la base de datos: ${value}`
  );
};

const isKnownError = (
  error: unknown,
  code: string
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export class PrismaIncidentRepository implements IncidentRepository {
  constructor(private readonly database: PrismaClient) {}

  public async create(
    input: ICreateIncidentDTO,
    reportedBy: string
  ): Promise<Incident> {
    try {
      const incident = await this.database.incident.create({
        data: {
          equipmentId: input.equipmentId,
          reportedBy,
          descripcion: input.descripcion,
          prioridad: input.prioridad
        }
      });
      return this.toDomain(incident);
    } catch (error) {
      if (isKnownError(error, 'P2003')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'El equipo o el reportante indicados no existen.'
        );
      }
      if (isKnownError(error, 'P2004')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del incidente incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async findAll(filters: IncidentFilters = {}): Promise<Incident[]> {
    const incidents = await this.database.incident.findMany({
      where: {
        estado: filters.estado,
        prioridad: filters.prioridad,
        equipmentId: filters.equipmentId
      },
      orderBy: { createdAt: 'desc' }
    });
    return incidents.map((incident) => this.toDomain(incident));
  }

  public async findById(id: string): Promise<Incident | null> {
    const incident = await this.database.incident.findUnique({
      where: { id: BigInt(id) }
    });
    return incident ? this.toDomain(incident) : null;
  }

  public async updateStatus(
    id: string,
    expectedStatus: IncidentStatus,
    changes: IncidentStatusChanges
  ): Promise<Incident | null> {
    const result = await this.database.incident.updateMany({
      where: {
        id: BigInt(id),
        estado: expectedStatus
      },
      data: {
        estado: changes.estado,
        solucion: changes.solucion,
        resolvedAt: changes.resolvedAt,
        resolvedBy: changes.resolvedBy
      }
    });

    return result.count === 0 ? null : this.findById(id);
  }

  private toDomain(incident: PrismaIncident): Incident {
    return {
      id: incident.id.toString(),
      equipmentId: incident.equipmentId,
      reportedBy: incident.reportedBy,
      descripcion: incident.descripcion,
      prioridad: toIncidentPriority(incident.prioridad),
      estado: toIncidentStatus(incident.estado),
      createdAt: incident.createdAt.toISOString(),
      resolvedAt: incident.resolvedAt?.toISOString() ?? null,
      resolvedBy: incident.resolvedBy,
      solucion: incident.solucion
    };
  }
}
