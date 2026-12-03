import {
  ICreateIncidentDTO,
  IUpdateIncidentStatusDTO,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
  IncidentPriority,
  IncidentStatus
} from '../dtos/incident.dto';
import { DomainError } from '../errors/domain.error';
import { EquipmentRepository } from '../repositories/equipment.repository';
import {
  Incident,
  IncidentFilters,
  IncidentRepository,
  IncidentStatusChanges
} from '../repositories/incident.repository';
import { UserRepository } from '../repositories/user.repository';

const MAX_DESCRIPTION_LENGTH = 2000;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INCIDENT_ID_PATTERN = /^[1-9]\d*$/;

export class IncidentService {
  constructor(
    private readonly incidentRepository: IncidentRepository,
    private readonly equipmentRepository: EquipmentRepository,
    private readonly userRepository: UserRepository
  ) {}

  public async createIncident(
    input: ICreateIncidentDTO,
    reporterId: string
  ): Promise<Incident> {
    const reporter = await this.ensureActiveUser(
      reporterId,
      'registrar incidentes'
    );

    this.validateId(input.equipmentId, 'El identificador del equipo');
    this.validatePriority(input.prioridad);
    const descripcion = input.descripcion.trim();
    if (descripcion === '') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'La descripción del incidente es obligatoria.'
      );
    }
    if (descripcion.length > MAX_DESCRIPTION_LENGTH) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `La descripción del incidente no puede superar los ${MAX_DESCRIPTION_LENGTH} caracteres.`
      );
    }

    const equipment = await this.equipmentRepository.findById(input.equipmentId);
    if (!equipment) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un equipo con identificador ${input.equipmentId}.`
      );
    }

    const incident = await this.incidentRepository.create(
      {
        equipmentId: equipment.id,
        descripcion,
        prioridad: input.prioridad
      },
      reporter.id
    );

    if (input.prioridad === 'CRITICA') {
      const updatedEquipment = await this.equipmentRepository.updateStatus(
        equipment.id,
        'FUERA_DE_SERVICIO'
      );
      if (!updatedEquipment) {
        throw new DomainError(
          'NOT_FOUND',
          `No existe un equipo con identificador ${equipment.id}.`
        );
      }
    }

    return incident;
  }

  public async getIncidents(
    filters: IncidentFilters = {}
  ): Promise<Incident[]> {
    if (filters.estado !== undefined) {
      this.validateStatus(filters.estado);
    }
    if (filters.prioridad !== undefined) {
      this.validatePriority(filters.prioridad);
    }
    if (filters.equipmentId !== undefined) {
      this.validateId(
        filters.equipmentId,
        'El identificador del equipo'
      );
    }

    return this.incidentRepository.findAll({
      estado: filters.estado,
      prioridad: filters.prioridad,
      equipmentId: filters.equipmentId?.toLowerCase()
    });
  }

  public async getIncidentDetail(id: string): Promise<Incident> {
    this.validateIncidentId(id);
    const incident = await this.incidentRepository.findById(id);
    if (!incident) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un incidente con identificador ${id}.`
      );
    }
    return incident;
  }

  public async changeStatus(
    id: string,
    input: IUpdateIncidentStatusDTO,
    actorId: string
  ): Promise<Incident> {
    this.validateIncidentId(id);
    const actor = await this.ensureActiveUser(
      actorId,
      'cambiar el estado de incidentes'
    );

    const incident = await this.incidentRepository.findById(id);
    if (!incident) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un incidente con identificador ${id}.`
      );
    }

    const changes = this.resolveTransition(incident, input, actor.id);
    const updatedIncident = await this.incidentRepository.updateStatus(
      id,
      incident.estado,
      changes
    );
    if (updatedIncident) {
      return updatedIncident;
    }

    const currentIncident = await this.incidentRepository.findById(id);
    if (!currentIncident) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un incidente con identificador ${id}.`
      );
    }
    throw new DomainError(
      'CONFLICT',
      'El incidente cambió de estado mientras se procesaba la solicitud.'
    );
  }

  private resolveTransition(
    incident: Incident,
    input: IUpdateIncidentStatusDTO,
    actorId: string
  ): IncidentStatusChanges {
    const current = incident.estado;
    const target = input.estado;

    if (current === 'PENDIENTE' && target === 'EN_PROCESO') {
      return { estado: 'EN_PROCESO' };
    }

    if (current === 'EN_PROCESO' && target === 'RESUELTA') {
      const solucion = input.solucion?.trim();
      if (!solucion) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'La solución es obligatoria para resolver el incidente.'
        );
      }
      return {
        estado: 'RESUELTA',
        solucion,
        resolvedAt: new Date(),
        resolvedBy: actorId
      };
    }

    if (current === 'RESUELTA' && target === 'EN_PROCESO') {
      if (input.reabrir !== true) {
        throw new DomainError(
          'CONFLICT',
          'Para reabrir un incidente resuelto debe enviar reabrir: true.'
        );
      }
      return {
        estado: 'EN_PROCESO',
        solucion: null,
        resolvedAt: null,
        resolvedBy: null
      };
    }

    throw new DomainError(
      'CONFLICT',
      `No se puede cambiar un incidente de ${current} a ${target}.`
    );
  }

  private async ensureActiveUser(
    userId: string,
    action: string
  ): Promise<{ id: string }> {
    if (!userId || !UUID_PATTERN.test(userId)) {
      throw new DomainError(
        'UNAUTHORIZED',
        'Debes iniciar sesión para continuar.'
      );
    }

    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new DomainError(
        'UNAUTHORIZED',
        'El usuario autenticado no existe.'
      );
    }
    if (!user.activo) {
      throw new DomainError(
        'FORBIDDEN',
        `El usuario no está autorizado para ${action}.`
      );
    }
    return { id: user.id };
  }

  private validatePriority(prioridad: IncidentPriority): void {
    if (!INCIDENT_PRIORITIES.includes(prioridad)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'La prioridad debe ser BAJA, MEDIA, ALTA o CRITICA.'
      );
    }
  }

  private validateStatus(estado: IncidentStatus): void {
    if (!INCIDENT_STATUSES.includes(estado)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El estado debe ser PENDIENTE, EN_PROCESO o RESUELTA.'
      );
    }
  }

  private validateIncidentId(id: string): void {
    if (!INCIDENT_ID_PATTERN.test(id)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El identificador del incidente debe ser un entero positivo.'
      );
    }
  }

  private validateId(id: string, label: string): void {
    if (typeof id !== 'string' || !UUID_PATTERN.test(id)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `${label} debe ser un UUID válido.`
      );
    }
  }
}
