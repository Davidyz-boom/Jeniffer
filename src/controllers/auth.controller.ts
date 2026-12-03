import { NextFunction, Request, Response } from 'express';
import { authService } from '../container';
import { LoginDTO } from '../dtos/auth.dto';
import { DomainError } from '../errors/domain.error';

export class AuthController {
  public static login = async (
    req: Request<Record<string, string>, unknown, LoginDTO>,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const result = await authService.login(req.body.email, req.body.password);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  };

  public static me = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new DomainError('UNAUTHORIZED', 'Debes iniciar sesión para continuar.'));
      return;
    }
    res.status(200).json({ success: true, data: req.user });
  };
}
