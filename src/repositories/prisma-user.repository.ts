import { Prisma, PrismaClient, User as PrismaUser } from '@prisma/client';
import { isUserRole, type UserRole } from '../auth/roles';
import { DomainError } from '../errors/domain.error';
import {
  AuthUser,
  CreateUserRecord,
  UpdateUserRecord,
  User,
  UserFilters,
  UserRepository
} from './user.repository';

const toUserRole = (value: string): UserRole => {
  if (isUserRole(value)) {
    return value;
  }
  throw new Error(`Rol de usuario no reconocido en la base de datos: ${value}`);
};

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly database: PrismaClient) {}

  public async create(input: CreateUserRecord): Promise<User> {
    try {
      const user = await this.database.user.create({
        data: {
          nombre: input.nombre,
          email: input.email,
          rol: input.rol,
          passwordHash: input.passwordHash
        }
      });
      return this.toDomain(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un usuario con el email ${input.email}.`
        );
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2004')
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del usuario incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async findAll(filters: UserFilters = {}): Promise<User[]> {
    const users = await this.database.user.findMany({
      where: {
        rol: filters.rol,
        activo: filters.activo,
        nombre: filters.nombre
          ? { contains: filters.nombre, mode: 'insensitive' }
          : undefined,
        email: filters.email
          ? { contains: filters.email, mode: 'insensitive' }
          : undefined
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }]
    });
    return users.map((user) => this.toDomain(user));
  }

  public async findById(id: string): Promise<User | null> {
    const user = await this.database.user.findUnique({ where: { id } });
    return user ? this.toDomain(user) : null;
  }

  public async findByEmail(email: string): Promise<AuthUser | null> {
    const user = await this.database.user.findUnique({ where: { email } });
    return user ? this.toAuthUser(user) : null;
  }

  public async update(
    id: string,
    changes: UpdateUserRecord
  ): Promise<User | null> {
    try {
      const user = await this.database.user.update({
        where: { id },
        data: {
          nombre: changes.nombre,
          email: changes.email,
          rol: changes.rol
        }
      });
      return this.toDomain(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return null;
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainError(
          'CONFLICT',
          `Ya existe un usuario con el email ${changes.email ?? ''}.`
        );
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2003' || error.code === 'P2004')
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'Los datos del usuario incumplen una restricción de la base de datos.'
        );
      }
      throw error;
    }
  }

  public async setActive(id: string, activo: boolean): Promise<User | null> {
    try {
      const user = await this.database.user.update({
        where: { id },
        data: { activo }
      });
      return this.toDomain(user);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return null;
      }
      throw error;
    }
  }

  private toDomain(user: PrismaUser): User {
    return {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: toUserRole(user.rol),
      activo: user.activo,
      createdAt: user.createdAt.toISOString()
    };
  }

  private toAuthUser(user: PrismaUser): AuthUser {
    return {
      ...this.toDomain(user),
      passwordHash: user.passwordHash
    };
  }
}
