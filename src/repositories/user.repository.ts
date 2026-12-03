import type { UserRole } from '../auth/roles';

export interface User {
  id: string;
  nombre: string;
  email: string;
  rol: UserRole;
  activo: boolean;
  createdAt: string;
}

export interface AuthUser extends User {
  passwordHash: string | null;
}

export interface CreateUserRecord {
  nombre: string;
  email: string;
  rol: UserRole;
  passwordHash: string;
}

export interface UpdateUserRecord {
  nombre?: string;
  email?: string;
  rol?: UserRole;
}

export interface UserFilters {
  rol?: UserRole;
  activo?: boolean;
  nombre?: string;
  email?: string;
}

export interface UserRepository {
  create(input: CreateUserRecord): Promise<User>;
  findAll(filters?: UserFilters): Promise<User[]>;
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<AuthUser | null>;
  update(id: string, changes: UpdateUserRecord): Promise<User | null>;
  setActive(id: string, activo: boolean): Promise<User | null>;
}
