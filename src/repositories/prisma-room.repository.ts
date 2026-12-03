import { Prisma, PrismaClient, Room as PrismaRoom } from '@prisma/client';
import { ICreateRoomDTO, RoomStatus } from '../dtos/room.dto';
import { DomainError } from '../errors/domain.error';
import {
  Room,
  RoomFilters,
  RoomRepository
} from './room.repository';

const toRoomStatus = (value: string): RoomStatus => {
  if (
    value === 'OPERATIVO' ||
    value === 'MANTENIMIENTO' ||
    value === 'INACTIVO'
  ) {
    return value;
  }
  throw new Error(`Estado de ambiente no reconocido en la base de datos: ${value}`);
};

const isKnownError = (
  error: unknown,
  code: string
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;

export class PrismaRoomRepository implements RoomRepository {
  constructor(private readonly database: PrismaClient) {}

  public async create(input: ICreateRoomDTO): Promise<Room> {
    try {
      const room = await this.database.room.create({
        data: {
          nombre: input.nombre,
          bloque: input.bloque,
          capacidadPcs: input.capacidadPcs,
          estado: 'OPERATIVO'
        }
      });
      return this.toDomain(room);
    } catch (error) {
      if (isKnownError(error, 'P2002')) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un ambiente con el nombre ${input.nombre}.`
        );
      }
      if (
        isKnownError(error, 'P2003') ||
        isKnownError(error, 'P2004')
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del ambiente incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async findAll(filters: RoomFilters = {}): Promise<Room[]> {
    const rooms = await this.database.room.findMany({
      where: {
        nombre: filters.nombre
          ? { contains: filters.nombre, mode: 'insensitive' }
          : undefined,
        bloque: filters.bloque
          ? { contains: filters.bloque, mode: 'insensitive' }
          : undefined,
        estado: filters.estado
      },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }]
    });
    return rooms.map((room) => this.toDomain(room));
  }

  public async findById(id: string): Promise<Room | null> {
    const room = await this.database.room.findUnique({ where: { id } });
    return room ? this.toDomain(room) : null;
  }

  public async findByName(nombre: string): Promise<Room | null> {
    const room = await this.database.room.findFirst({
      where: {
        nombre: { equals: nombre, mode: 'insensitive' }
      }
    });
    return room ? this.toDomain(room) : null;
  }

  public async update(
    id: string,
    changes: Partial<ICreateRoomDTO>
  ): Promise<Room | null> {
    try {
      const room = await this.database.room.update({
        where: { id },
        data: {
          nombre: changes.nombre,
          bloque: changes.bloque,
          capacidadPcs: changes.capacidadPcs
        }
      });
      return this.toDomain(room);
    } catch (error) {
      if (isKnownError(error, 'P2025')) {
        return null;
      }
      if (isKnownError(error, 'P2002')) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un ambiente con el nombre ${changes.nombre ?? ''}.`
        );
      }
      if (
        isKnownError(error, 'P2003') ||
        isKnownError(error, 'P2004')
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del ambiente incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async updateStatus(
    id: string,
    estado: RoomStatus
  ): Promise<Room | null> {
    try {
      const room = await this.database.room.update({
        where: { id },
        data: { estado }
      });
      return this.toDomain(room);
    } catch (error) {
      if (isKnownError(error, 'P2025')) {
        return null;
      }
      if (
        isKnownError(error, 'P2003') ||
        isKnownError(error, 'P2004')
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del ambiente incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  private toDomain(room: PrismaRoom): Room {
    return {
      id: room.id,
      nombre: room.nombre,
      bloque: room.bloque,
      capacidadPcs: room.capacidadPcs,
      estado: toRoomStatus(room.estado)
    };
  }
}
