import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, Public, TokenService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AppException } from '../common/errors.js';
import { type AuthUser, toUserView, type UserView } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  type DeleteAccountBody,
  deleteAccountSchema,
  type LoginBody,
  loginSchema,
  type RegisterBody,
  registerSchema,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';
import { RateLimit } from './rate-limit.js';

/** Body of a successful login (section 5.4). */
export interface LoginResponse {
  accessToken: string;
  /** Seconds until the token expires (SEC-006: at most one day). */
  expiresIn: number;
}

/** API-020, API-021: the same 401 for every wrong email or password. */
const invalidCredentials = () =>
  new AppException('INVALID_CREDENTIALS', 'Wrong email or password.');

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly tokens: TokenService,
    private readonly users: UsersRepository,
  ) {}

  /** POST /api/auth/register (5.4, API-020): 201 UserView, or 409 EMAIL_TAKEN. */
  @Public()
  @RateLimit('register')
  @Post('register')
  async register(
    @Body({ schema: registerSchema }) body: RegisterBody,
  ): Promise<UserView> {
    const user = await this.credentials.register(body.email, body.password);
    return toUserView(user);
  }

  /** POST /api/auth/login (5.4, API-020): 200 { accessToken, expiresIn }. */
  @Public()
  @RateLimit('login')
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) body: LoginBody,
  ): Promise<LoginResponse> {
    const user = await this.credentials.verify(body.email, body.password);
    if (user === null) {
      throw invalidCredentials();
    }
    const issued = await this.tokens.issue(user.id, { method: 'password' });
    // API-004: an explicit mapping, nothing else of the library's result.
    return { accessToken: issued.accessToken, expiresIn: issued.expiresIn };
  }

  /** GET /api/auth/me (5.4): the caller's own UserView. */
  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: AuthUser): UserView {
    return toUserView(user);
  }

  /**
   * DELETE /api/auth/me (5.4, API-021, PRIV-003): asks for the password again,
   * then deletes the account as DATA-006 describes. 204.
   */
  @Can.Anyone()
  @RateLimit('login')
  @Delete('me')
  @HttpCode(204)
  async deleteMe(
    @CurrentUser() user: AuthUser,
    @Body({ schema: deleteAccountSchema }) body: DeleteAccountBody,
  ): Promise<void> {
    if (!(await this.credentials.checkPassword(user.id, body.password))) {
      throw invalidCredentials();
    }
    await this.users.delete(user.id);
  }
}
