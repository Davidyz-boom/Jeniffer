import { Equipment as PrismaEquipment, Prisma, PrismaClient } from '@prisma/client';
import {
  EquipmentStatus,
  EquipmentType,
  ICreateEquipmentDTO
} from '../dtos/equipment.dto';
import { DomainError } from '../errors/domain.error';
import {
  Equipment,
  EquipmentFilters,
  EquipmentRepository,
  EquipmentUpdate
} from './equipment.repository';

const toEquipmentType = (value: string): EquipmentType => {
  if (
    value === 'COMPUTADOR' ||
    value === 'MOUSE' ||
    value === 'TECLADO' ||
    value === 'CARGADOR' ||
    value === 'TELEVISOR' ||
    value === 'CONTROL_TV'
  ) {
    return value;
  }
  throw new Error(`Tipo de equipo no reconocido en la base de datos: ${value}`);
};

const toEquipmentStatus = (value: string): EquipmentStatus => {
  if (
    value === 'OPERATIVO' ||
    value === 'MANTENIMIENTO' ||
    value === 'FUERA_DE_SERVICIO'
  ) {
    return value;
  }
  throw new Error(`Estado de equipo no reconocido en la base de datos: ${value}`);
};

const isKnownError = (
  error: unknown,
  code: string
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export class PrismaEquipmentRepository implements EquipmentRepository {
  constructor(private readonly database: PrismaClient) {}

  public async create(input: ICreateEquipmentDTO): Promise<Equipment> {
    try {
      const equipment = await this.database.equipment.create({
        data: {
          placaSena: input.placaSena,
          codigoActivo: input.codigoActivo,
          tipo: input.tipo,
          roomId: input.roomId,
          estado: input.estado ?? 'OPERATIVO'
        }
      });
      return this.toDomain(equipment);
    } catch (error) {
      if (isKnownError(error, 'P2002')) {
        throw this.uniqueConflict(
          error,
          input.placaSena,
          input.codigoActivo
        );
      }
      if (isKnownError(error, 'P2003')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'La sala indicada no existe.'
        );
      }
      if (isKnownError(error, 'P2004')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del equipo incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async findAll(
    filters: EquipmentFilters = {}
  ): Promise<Equipment[]> {
    const equipment = await this.database.equipment.findMany({
      where: {
        roomId: filters.roomId,
        estado: filters.estado,
        tipo: filters.tipo,
        placaSena: filters.placaSena
          ? { contains: filters.placaSena, mode: 'insensitive' }
          : undefined,
        codigoActivo: filters.codigoActivo
          ? { contains: filters.codigoActivo, mode: 'insensitive' }
          : undefined
      },
      orderBy: [{ placaSena: 'asc' }, { id: 'asc' }]
    });
    return equipment.map((item) => this.toDomain(item));
  }

  public async findById(id: string): Promise<Equipment | null> {
    const equipment = await this.database.equipment.findUnique({ where: { id } });
    return equipment ? this.toDomain(equipment) : null;
  }

  public async findByPlacaSena(
    placaSena: string
  ): Promise<Equipment | null> {
    const equipment = await this.database.equipment.findFirst({
      where: {
        placaSena: { equals: placaSena, mode: 'insensitive' }
      }
    });
    return equipment ? this.toDomain(equipment) : null;
  }

  public async findByCodigoActivo(
    codigoActivo: string
  ): Promise<Equipment | null> {
    const equipment = await this.database.equipment.findFirst({
      where: {
        codigoActivo: { equals: codigoActivo, mode: 'insensitive' }
      }
    });
    return equipment ? this.toDomain(equipment) : null;
  }

  public async update(
    id: string,
    changes: EquipmentUpdate
  ): Promise<Equipment | null> {
    try {
      const equipment = await this.database.equipment.update({
        where: { id },
        data: {
          placaSena: changes.placaSena,
          codigoActivo: changes.codigoActivo,
          tipo: changes.tipo
        }
      });
      return this.toDomain(equipment);
    } catch (error) {
      if (isKnownError(error, 'P2025')) {
        return null;
      }
      if (isKnownError(error, 'P2002')) {
        throw this.uniqueConflict(
          error,
          changes.placaSena,
          changes.codigoActivo
        );
      }
      if (isKnownError(error, 'P2004')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del equipo incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async updateStatus(
    id: string,
    estado: EquipmentStatus
  ): Promise<Equipment | null> {
    try {
      const equipment = await this.database.equipment.update({
        where: { id },
        data: { estado }
      });
      return this.toDomain(equipment);
    } catch (error) {
      if (isKnownError(error, 'P2025')) {
        return null;
      }
      if (isKnownError(error, 'P2004')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del equipo incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async move(id: string, roomId: string): Promise<Equipment | null> {
    try {
      const equipment = await this.database.equipment.update({
        where: { id },
        data: { roomId }
      });
      return this.toDomain(equipment);
    } catch (error) {
      if (isKnownError(error, 'P2025')) {
        return null;
      }
      if (isKnownError(error, 'P2003')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'La sala indicada no existe.'
        );
      }
      if (isKnownError(error, 'P2004')) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del equipo incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async countByRoomAndType(
    roomId: string,
    tipo: EquipmentType
  ): Promise<number> {
    return this.database.equipment.count({
      where: { roomId, tipo }
    });
  }

  private uniqueConflict(
    error: Prisma.PrismaClientKnownRequestError,
    placaSena?: string,
    codigoActivo?: string
  ): DomainError {
    const rawTarget = error.meta?.target;
    const target = Array.isArray(rawTarget)
      ? rawTarget.join(',')
      : typeof rawTarget === 'string'
        ? rawTarget
        : '';

    if (target.includes('codigo') && !target.includes('placa')) {
      return new DomainError(
        'CONFLICT',
        `Ya existe un equipo con el código de activo ${codigoActivo ?? ''}.`
      );
    }

    if (
      !target &&
      placaSena === undefined &&
      codigoActivo !== undefined
    ) {
      return new DomainError(
        'CONFLICT',
        `Ya existe un equipo con el código de activo ${codigoActivo}.`
      );
    }

    return new DomainError(
      'CONFLICT',
      `Ya existe un equipo con la placa SENA ${placaSena ?? ''}.`
    );
  }

  private toDomain(equipment: PrismaEquipment): Equipment {
    return {
      id: equipment.id,
      placaSena: equipment.placaSena,
      codigoActivo: equipment.codigoActivo,
      tipo: toEquipmentType(equipment.tipo),
      roomId: equipment.roomId,
      estado: toEquipmentStatus(equipment.estado)
    };
  }
}
