import { Request, Response } from 'express';
import { isUserRole, type UserRole } from '../auth/roles';
import { userService } from '../container';
import {
  IChangeUserRoleDTO,
  ICreateUserDTO,
  IUpdateUserActiveDTO,
  IUpdateUserDTO
} from '../dtos/user.dto';
import { DomainError } from '../errors/domain.error';
import { UserFilters } from '../repositories/user.repository';

export class UserController {
  public static createUser = async (
    req: Request<Record<string, string>, unknown, ICreateUserDTO>,
    res: Response
  ): Promise<void> => {
    const user = await userService.createUser(
      req.body,
      req.user?.id,
      req.user?.rol
    );
    res.status(201).json({ success: true, data: user });
  };

  public static getUsers = async (
    req: Request,
    res: Response
  ): Promise<void> => {
    const { rol, activo, nombre, email } = req.query;

    if (rol !== undefined && !isUserRole(rol)) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro rol debe ser ADMIN, GUARDA o INSTRUCTOR.'
      );
    }

    if (
      activo !== undefined &&
      (typeof activo !== 'string' ||
        (activo !== 'true' && activo !== 'false'))
    ) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro activo debe ser true o false.'
      );
    }

    if (nombre !== undefined && typeof nombre !== 'string') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro nombre debe ser un texto.'
      );
    }

    if (typeof nombre === 'string' && nombre.trim().length > 150) {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro nombre no puede superar los 150 caracteres.'
      );
    }

    if (email !== undefined && typeof email !== 'string') {
      throw new DomainError(
        'VALIDATION_ERROR',
        'El filtro email debe ser un texto.'
      );
    }

    const filters: UserFilters = {
      rol: rol as UserRole | undefined,
      activo: activo === undefined ? undefined : activo === 'true',
      nombre,
      email
    };

    const users = await userService.getUsers(filters);
    res.status(200).json({ success: true, data: users });
  };

  public static getUserById = async (
    req: Request<{ id: string }>,
    res: Response
  ): Promise<void> => {
    const user = await userService.getUserDetail(req.params.id);
    res.status(200).json({ success: true, data: user });
  };

  public static updateUser = async (
    req: Request<{ id: string }, unknown, IUpdateUserDTO>,
    res: Response
  ): Promise<void> => {
    const user = await userService.updateUser(
      req.params.id,
      req.body,
      req.user?.id,
      req.user?.rol
    );
    res.status(200).json({ success: true, data: user });
  };

  public static setUserActive = async (
    req: Request<{ id: string }, unknown, IUpdateUserActiveDTO>,
    res: Response
  ): Promise<void> => {
    const user = await userService.setUserActive(
      req.params.id,
      req.body.activo,
      req.user?.id,
      req.user?.rol
    );
    res.status(200).json({ success: true, data: user });
  };

  public static changeUserRole = async (
    req: Request<{ id: string }, unknown, IChangeUserRoleDTO>,
    res: Response
  ): Promise<void> => {
    const user = await userService.changeUserRole(
      req.user?.id,
      req.user?.rol,
      req.params.id,
      req.body.rol
    );
    res.status(200).json({ success: true, data: user });
  };
}
