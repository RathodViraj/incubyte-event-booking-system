import { Router } from 'express';
import { validateRequest } from '../../middleware/validateRequest';
import { PrismaUserRepository } from '../users/user.repository';
import { AuthController } from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';
import { AuthService } from './auth.service';
import { BcryptPasswordHasher } from './password.hasher';
import { JwtTokenService } from './token.service';

export function createAuthRouter(controller?: AuthController): Router {
  const authController =
    controller ??
    new AuthController(
      new AuthService(
        new PrismaUserRepository(),
        new BcryptPasswordHasher(),
        new JwtTokenService()
      )
    );

  const router = Router();

  router.post(
    '/register',
    validateRequest({ body: registerSchema }),
    authController.register
  );

  router.post(
    '/login',
    validateRequest({ body: loginSchema }),
    authController.login
  );

  router.post(
    '/admin/login',
    validateRequest({ body: loginSchema }),
    authController.adminLogin
  );

  router.post(
    '/staff/login',
    validateRequest({ body: loginSchema }),
    authController.staffLogin
  );

  return router;
}
