import { ICreateLoanDTO } from '../dtos/loan.dto';
import { DomainError } from '../errors/domain.error';
import { EquipmentRepository } from '../repositories/equipment.repository';
import {
  Loan,
  LoanFilters,
  LoanRepository
} from '../repositories/loan.repository';
import { RoomRepository } from '../repositories/room.repository';
import { UserRepository } from '../repositories/user.repository';

export class LoanService {
  constructor(
    private readonly loanRepository: LoanRepository,
    private readonly userRepository: UserRepository,
    private readonly roomRepository: RoomRepository,
    private readonly equipmentRepository: EquipmentRepository
  ) {}

  public async createLoan(input: ICreateLoanDTO): Promise<Loan> {
    if (!Number.isInteger(input.numeroPc) || input.numeroPc <= 0) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El número de PCs debe ser un entero positivo.'
      );
    }

    const instructorId = input.instructorId.toLowerCase();
    const guardaId = input.guardaId.toLowerCase();
    const roomId = input.roomId.toLowerCase();

    const instructor = await this.userRepository.findById(instructorId);
    if (!instructor) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un instructor con identificador ${instructorId}.`
      );
    }
    if (!instructor.activo) {
      throw new DomainError(
        'CONFLICT',
        'El instructor asignado no está activo.'
      );
    }
    if (!(await this.loanRepository.isActiveInstructor(instructorId))) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El instructor seleccionado no existe o no está activo.'
      );
    }

    const guarda = await this.userRepository.findById(guardaId);
    if (!guarda) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un guarda con identificador ${guardaId}.`
      );
    }
    if (!guarda.activo) {
      throw new DomainError(
        'CONFLICT',
        'El guarda asignado no está activo.'
      );
    }

    const room = await this.roomRepository.findById(roomId);
    if (!room) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un ambiente con identificador ${roomId}.`
      );
    }
    if (room.estado !== 'OPERATIVO') {
      throw new DomainError(
        'CONFLICT',
        'El ambiente asignado no está operativo.'
      );
    }

    const availableComputers = await this.equipmentRepository.findAll({
      roomId,
      tipo: 'COMPUTADOR',
      estado: 'OPERATIVO'
    });
    if (availableComputers.length < input.numeroPc) {
      throw new DomainError(
        'CONFLICT',
        'No hay suficientes computadores operativos en el ambiente.'
      );
    }

    return this.loanRepository.create({
      roomId,
      instructorId,
      guardaId,
      numeroPc: input.numeroPc
    });
  }

  public async getLoans(filters: LoanFilters = {}): Promise<Loan[]> {
    if (filters.roomId !== undefined && !this.isUuid(filters.roomId)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro roomId debe ser un UUID válido.'
      );
    }
    return this.loanRepository.findAll({
      ...filters,
      roomId: filters.roomId?.toLowerCase()
    });
  }

  public async getLoanDetail(
    id: string,
    ownership: Pick<LoanFilters, 'instructorId' | 'guardaId'> = {}
  ): Promise<Loan> {
    this.validateId(id);
    const loan = await this.loanRepository.findById(id);
    if (!loan) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un préstamo con identificador ${id}.`
      );
    }
    if (
      (ownership.instructorId && loan.instructorId !== ownership.instructorId) ||
      (ownership.guardaId && loan.guardaId !== ownership.guardaId)
    ) {
      throw new DomainError('FORBIDDEN', 'No tienes permiso para consultar este préstamo.');
    }
    return loan;
  }

  public async acceptLoan(id: string, instructorId: string): Promise<Loan> {
    this.validateId(id);
    await this.getLoanDetail(id, { instructorId });
    const updatedLoan = await this.loanRepository.updateStatus(
      id,
      'PENDIENTE_APROBACION',
      'APROBADO_Y_FIRMADO'
    );
    if (updatedLoan) {
      return updatedLoan;
    }

    const currentLoan = await this.loanRepository.findById(id);
    if (!currentLoan) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un préstamo con identificador ${id}.`
      );
    }
    if (currentLoan.instructorId !== instructorId) {
      throw new DomainError('FORBIDDEN', 'No tienes permiso para aceptar este préstamo.');
    }
    throw new DomainError(
      'CONFLICT',
      'El préstamo ya fue aceptado y no puede aceptarse nuevamente.'
    );
  }

  private validateId(id: string): void {
    if (!/^[1-9]\d*$/.test(id)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El identificador del préstamo debe ser un entero positivo.'
      );
    }
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
}
