import { EquipmentType } from '../dtos/equipment.dto';
import { ICreateRoomDTO, IUpdateRoomDTO, RoomStatus } from '../dtos/room.dto';
import type { UserRole } from '../auth/roles';
import { DomainError } from '../errors/domain.error';
import { EquipmentRepository } from '../repositories/equipment.repository';
import {
  Loan,
  LoanRepository,
  LoanStatus
} from '../repositories/loan.repository';
import {
  Room,
  RoomFilters,
  RoomRepository
} from '../repositories/room.repository';
import { UserRepository } from '../repositories/user.repository';

const ROOM_STATUSES: readonly RoomStatus[] = [
  'OPERATIVO',
  'MANTENIMIENTO',
  'INACTIVO'
];
const EQUIPMENT_TYPES: readonly EquipmentType[] = [
  'COMPUTADOR',
  'MOUSE',
  'TECLADO',
  'CARGADOR',
  'TELEVISOR',
  'CONTROL_TV'
];
const APPROVED_LOAN_STATUSES: readonly LoanStatus[] = [
  'APROBADO_Y_FIRMADO'
];
const MAX_NAME_LENGTH = 100;
const MAX_BLOCK_LENGTH = 50;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RoomDetail extends Room {
  equiposPorTipo: Record<EquipmentType, number>;
  enPrestamo: boolean;
  prestamoActivo: Loan | null;
}

export class RoomService {
  constructor(
    private readonly roomRepository: RoomRepository,
    private readonly equipmentRepository: EquipmentRepository,
    private readonly userRepository: UserRepository,
    private readonly loanRepository: LoanRepository
  ) {}

  public async createRoom(
    input: ICreateRoomDTO,
    requesterId?: string,
    requesterRole?: string
  ): Promise<Room> {
    await this.ensureRequester(
      requesterId,
      requesterRole,
      ['ADMIN'],
      'crear ambientes'
    );

    this.validateName(input.nombre);
    this.validateBlock(input.bloque);
    this.validateCapacity(input.capacidadPcs);

    const nombre = input.nombre.trim();
    const existingRoom = await this.roomRepository.findByName(nombre);
    if (existingRoom) {
      throw new DomainError(
        'CONFLICT',
        `Ya existe un ambiente con el nombre ${nombre}.`
      );
    }

    return this.roomRepository.create({
      nombre,
      bloque: input.bloque.trim(),
      capacidadPcs: input.capacidadPcs
    });
  }

  public async getRooms(filters: RoomFilters = {}): Promise<Room[]> {
    if (filters.estado !== undefined) {
      this.validateStatus(filters.estado);
    }

    return this.roomRepository.findAll({
      nombre: filters.nombre?.trim(),
      bloque: filters.bloque?.trim(),
      estado: filters.estado
    });
  }

  public async getRoomDetail(id: string): Promise<RoomDetail> {
    this.validateId(id);
    const room = await this.roomRepository.findById(id);
    if (!room) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un ambiente con identificador ${id}.`
      );
    }

    const equipment = await this.equipmentRepository.findAll({ roomId: id });
    const equiposPorTipo = EQUIPMENT_TYPES.reduce(
      (counts, tipo) => {
        counts[tipo] = 0;
        return counts;
      },
      {} as Record<EquipmentType, number>
    );
    for (const item of equipment) {
      equiposPorTipo[item.tipo] += 1;
    }

    const loans = await this.loanRepository.findAll({
      roomId: id,
      estados: [...APPROVED_LOAN_STATUSES]
    });

    return {
      ...room,
      equiposPorTipo,
      enPrestamo: loans.length > 0,
      prestamoActivo: loans[0] ?? null
    };
  }

  public async updateRoom(
    id: string,
    input: IUpdateRoomDTO,
    requesterId?: string,
    requesterRole?: string
  ): Promise<Room> {
    await this.ensureRequester(
      requesterId,
      requesterRole,
      ['ADMIN'],
      'modificar ambientes'
    );

    this.validateId(id);
    const currentRoom = await this.roomRepository.findById(id);
    if (!currentRoom) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un ambiente con identificador ${id}.`
      );
    }

    const changes: Partial<ICreateRoomDTO> = {};

    if (input.nombre !== undefined) {
      this.validateName(input.nombre);
      const nombre = input.nombre.trim();
      const existingRoom = await this.roomRepository.findByName(nombre);
      if (existingRoom && existingRoom.id !== id) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un ambiente con el nombre ${nombre}.`
        );
      }
      changes.nombre = nombre;
    }

    if (input.bloque !== undefined) {
      this.validateBlock(input.bloque);
      changes.bloque = input.bloque.trim();
    }

    if (input.capacidadPcs !== undefined) {
      this.validateCapacity(input.capacidadPcs);
      const installedComputers =
        await this.equipmentRepository.countByRoomAndType(id, 'COMPUTADOR');
      if (input.capacidadPcs < installedComputers) {
        throw new DomainError(
          'CONFLICT',
          `No se puede reducir la capacidad por debajo de los ${installedComputers} computadores instalados.`
        );
      }
      changes.capacidadPcs = input.capacidadPcs;
    }

    if (Object.keys(changes).length === 0) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'Debe enviar al menos un campo para actualizar.'
      );
    }

    const updatedRoom = await this.roomRepository.update(id, changes);
    if (!updatedRoom) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un ambiente con identificador ${id}.`
      );
    }
    return updatedRoom;
  }

  public async updateRoomStatus(
    id: string,
    estado: RoomStatus,
    requesterId?: string,
    requesterRole?: string
  ): Promise<Room> {
    await this.ensureRequester(
      requesterId,
      requesterRole,
      ['ADMIN', 'GUARDA'],
      'cambiar el estado de ambientes'
    );

    this.validateId(id);
    this.validateStatus(estado);
    const updatedRoom = await this.roomRepository.updateStatus(id, estado);
    if (!updatedRoom) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un ambiente con identificador ${id}.`
      );
    }
    return updatedRoom;
  }

  private async ensureRequester(
    requesterId: string | undefined,
    requesterRole: string | undefined,
    allowedRoles: readonly UserRole[],
    action: string
  ): Promise<void> {
    if (
      !requesterId ||
      !UUID_PATTERN.test(requesterId) ||
      !requesterRole ||
      !allowedRoles.includes(requesterRole as UserRole)
    ) {
      throw new DomainError(
        'FORBIDDEN',
        `Se requiere una identidad autenticada con rol ${allowedRoles.join(' o ')}.`
      );
    }

    const requester = await this.userRepository.findById(requesterId);
    if (
      !requester ||
      !requester.activo ||
      !allowedRoles.includes(requester.rol)
    ) {
      throw new DomainError(
        'FORBIDDEN',
        `El solicitante no está autorizado para ${action}.`
      );
    }
  }

  private validateName(nombre: string): void {
    if (typeof nombre !== 'string' || nombre.trim() === '') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El nombre del ambiente es obligatorio.'
      );
    }
    if (nombre.trim().length > MAX_NAME_LENGTH) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `El nombre del ambiente no puede superar los ${MAX_NAME_LENGTH} caracteres.`
      );
    }
  }

  private validateBlock(bloque: string): void {
    if (typeof bloque !== 'string' || bloque.trim() === '') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El bloque del ambiente es obligatorio.'
      );
    }
    if (bloque.trim().length > MAX_BLOCK_LENGTH) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `El bloque del ambiente no puede superar los ${MAX_BLOCK_LENGTH} caracteres.`
      );
    }
  }

  private validateCapacity(capacidadPcs: number): void {
    if (!Number.isInteger(capacidadPcs) || capacidadPcs < 0) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'La capacidad de PCs debe ser un entero mayor o igual a 0.'
      );
    }
  }

  private validateStatus(estado: RoomStatus): void {
    if (!ROOM_STATUSES.includes(estado)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El estado debe ser OPERATIVO, MANTENIMIENTO o INACTIVO.'
      );
    }
  }

  private validateId(id: string): void {
    if (!UUID_PATTERN.test(id)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El identificador del ambiente debe ser un UUID válido.'
      );
    }
  }
}
