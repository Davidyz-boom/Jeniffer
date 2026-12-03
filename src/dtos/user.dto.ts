import type { UserRole } from '../auth/roles';

export interface ICreateUserDTO {
  nombre: string;
  email: string;
  rol: UserRole;
  password: string;
}

export interface IUpdateUserDTO {
  nombre?: string;
  email?: string;
}

export interface IUpdateUserActiveDTO {
  activo: boolean;
}

export interface IChangeUserRoleDTO {
  rol: UserRole;
}
