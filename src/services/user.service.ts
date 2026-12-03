import bcrypt from 'bcryptjs';
import { isUserRole, type UserRole } from '../auth/roles';
import { ICreateUserDTO, IUpdateUserDTO } from '../dtos/user.dto';
import { DomainError } from '../errors/domain.error';
import {
  UpdateUserRecord,
  User,
  UserFilters,
  UserRepository
} from '../repositories/user.repository';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NAME_LENGTH = 150;
const MAX_EMAIL_LENGTH = 255;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;
const PASSWORD_SALT_ROUNDS = 10;

export class UserService {
  constructor(private readonly userRepository: UserRepository) {}

  public async createUser(
    input: ICreateUserDTO,
    requesterId?: string,
    requesterRole?: string
  ): Promise<User> {
    await this.ensureAdminRequester(
      requesterId,
      requesterRole,
      'crear usuarios'
    );

    this.validateName(input.nombre);
    const email = this.normalizeEmail(input.email);
    this.validateEmail(email);
    this.validateRole(input.rol);
    this.validatePassword(input.password);

    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw new DomainError(
        'CONFLICT',
        `Ya existe un usuario con el email ${email}.`
      );
    }

    const passwordHash = await bcrypt.hash(
      input.password,
      PASSWORD_SALT_ROUNDS
    );

    return this.userRepository.create({
      nombre: input.nombre.trim(),
      email,
      rol: input.rol,
      passwordHash
    });
  }

  public async getUsers(filters: UserFilters = {}): Promise<User[]> {
    if (filters.rol !== undefined) {
      this.validateRole(filters.rol);
    }

    const nombre =
      filters.nombre !== undefined ? filters.nombre.trim().toLowerCase() : '';

    return this.userRepository.findAll({
      rol: filters.rol,
      activo: filters.activo,
      nombre: nombre === '' ? undefined : nombre,
      email:
        filters.email !== undefined
          ? this.normalizeEmail(filters.email)
          : undefined
    });
  }

  public async getUserDetail(id: string): Promise<User> {
    this.validateId(id);
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${id}.`
      );
    }
    return user;
  }

  public async updateUser(
    id: string,
    input: IUpdateUserDTO,
    requesterId?: string,
    requesterRole?: string
  ): Promise<User> {
    this.validateId(id);

    if (!requesterId || !UUID_PATTERN.test(requesterId)) {
      throw new DomainError(
        'FORBIDDEN',
        'Se requiere una identidad autenticada.'
      );
    }

    if (requesterId.toLowerCase() !== id.toLowerCase()) {
      await this.ensureAdminRequester(
        requesterId,
        requesterRole,
        'editar otros usuarios'
      );
    }

    const currentUser = await this.userRepository.findById(id);
    if (!currentUser) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${id}.`
      );
    }

    const changes: UpdateUserRecord = {};

    if (input.nombre !== undefined) {
      this.validateName(input.nombre);
      changes.nombre = input.nombre.trim();
    }

    if (input.email !== undefined) {
      const email = this.normalizeEmail(input.email);
      this.validateEmail(email);
      const existingUser = await this.userRepository.findByEmail(email);
      if (existingUser && existingUser.id !== id) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un usuario con el email ${email}.`
        );
      }
      changes.email = email;
    }

    if (Object.keys(changes).length === 0) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'Debe enviar al menos un campo para actualizar.'
      );
    }

    const updatedUser = await this.userRepository.update(id, changes);
    if (!updatedUser) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${id}.`
      );
    }
    return updatedUser;
  }

  public async changeUserRole(
    requesterId: string | undefined,
    requesterRole: string | undefined,
    targetId: string,
    rol: UserRole
  ): Promise<User> {
    await this.ensureAdminRequester(
      requesterId,
      requesterRole,
      'cambiar roles'
    );

    this.validateId(targetId);
    this.validateRole(rol);

    const target = await this.userRepository.findById(targetId);
    if (!target) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${targetId}.`
      );
    }

    const updatedUser = await this.userRepository.update(targetId, { rol });
    if (!updatedUser) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${targetId}.`
      );
    }
    return updatedUser;
  }

  public async setUserActive(
    id: string,
    activo: boolean,
    requesterId?: string,
    requesterRole?: string
  ): Promise<User> {
    await this.ensureAdminRequester(
      requesterId,
      requesterRole,
      'cambiar el estado de usuarios'
    );

    this.validateId(id);
    const updatedUser = await this.userRepository.setActive(id, activo);
    if (!updatedUser) {
      throw new DomainError(
        'NOT_FOUND',
        `No existe un usuario con identificador ${id}.`
      );
    }
    return updatedUser;
  }

  private async ensureAdminRequester(
    requesterId: string | undefined,
    requesterRole: string | undefined,
    action: string
  ): Promise<User> {
    if (
      !requesterId ||
      !UUID_PATTERN.test(requesterId) ||
      requesterRole !== 'ADMIN'
    ) {
      throw new DomainError(
        'FORBIDDEN',
        'Se requiere una identidad autenticada con rol ADMIN.'
      );
    }

    const requester = await this.userRepository.findById(requesterId);
    if (!requester || !requester.activo || requester.rol !== 'ADMIN') {
      throw new DomainError(
        'FORBIDDEN',
        `El solicitante no está autorizado para ${action}.`
      );
    }

    return requester;
  }

  private validateName(nombre: string): void {
    if (typeof nombre !== 'string' || nombre.trim() === '') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El nombre del usuario es obligatorio.'
      );
    }
    if (nombre.trim().length > MAX_NAME_LENGTH) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `El nombre del usuario no puede superar los ${MAX_NAME_LENGTH} caracteres.`
      );
    }
  }

  private validateEmail(email: string): void {
    if (!EMAIL_PATTERN.test(email)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El email del usuario no es válido.'
      );
    }
    if (email.length > MAX_EMAIL_LENGTH) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `El email del usuario no puede superar los ${MAX_EMAIL_LENGTH} caracteres.`
      );
    }
  }

  private validatePassword(password: string): void {
    if (
      typeof password !== 'string' ||
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new DomainError(
        'VALIDATION_ERROR',
        `La contraseña debe tener entre ${MIN_PASSWORD_LENGTH} y ${MAX_PASSWORD_LENGTH} caracteres.`
      );
    }
  }

  private validateRole(rol: UserRole): void {
    if (!isUserRole(rol)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El rol debe ser ADMIN, GUARDA o INSTRUCTOR.'
      );
    }
  }

  private validateId(id: string): void {
    if (!UUID_PATTERN.test(id)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El identificador del usuario debe ser un UUID válido.'
      );
    }
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
