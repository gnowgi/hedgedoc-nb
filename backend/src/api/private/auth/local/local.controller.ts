/*
 * SPDX-FileCopyrightText: 2025 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { AuthProviderType } from '@hedgedoc/commons';
import { FieldNameIdentity, FieldNameUser } from '@hedgedoc/database';
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { AccountEmailService } from '../../../../auth/local/account-email.service';
import { LocalService } from '../../../../auth/local/local.service';
import { SessionGuard } from '../../../../auth/session.guard';
import { AccountNameDto } from '../../../../dtos/account-name.dto';
import { ConfirmEmailDto } from '../../../../dtos/confirm-email.dto';
import { EmailStatusDto } from '../../../../dtos/email-status.dto';
import { LoginDto } from '../../../../dtos/login.dto';
import { RegisterDto } from '../../../../dtos/register.dto';
import { RequestPasswordResetDto } from '../../../../dtos/request-password-reset.dto';
import { ResetPasswordDto } from '../../../../dtos/reset-password.dto';
import { UpdateEmailDto } from '../../../../dtos/update-email.dto';
import { UpdatePasswordDto } from '../../../../dtos/update-password.dto';
import { NoLocalIdentityError } from '../../../../errors/errors';
import { ConsoleLoggerService } from '../../../../logger/console-logger.service';
import { UsersService } from '../../../../users/users.service';
import { OpenApi } from '../../../utils/decorators/openapi.decorator';
import { RequestUserId } from '../../../utils/decorators/request-user-id.decorator';
import { LoginEnabledGuard } from '../../../utils/guards/login-enabled.guard';
import { RegistrationEnabledGuard } from '../../../utils/guards/registration-enabled.guard';
import { RequestWithSession } from '../../../utils/request.type';

@ApiTags('auth')
@Controller('/auth/local')
export class LocalController {
  constructor(
    private readonly logger: ConsoleLoggerService,
    private usersService: UsersService,
    private localIdentityService: LocalService,
    private accountEmailService: AccountEmailService,
  ) {
    this.logger.setContext(LocalController.name);
  }

  @UseGuards(RegistrationEnabledGuard)
  @Post()
  @OpenApi(201, 400, 403, 409)
  async registerUser(
    @Req() request: RequestWithSession,
    @Body() registerDto: RegisterDto,
  ): Promise<void> {
    await this.localIdentityService.checkPasswordStrength(registerDto.password);
    const userId = await this.localIdentityService.createUserWithLocalIdentity(
      registerDto.username,
      registerDto.password,
      registerDto.displayName,
    );
    // Log the user in after registration
    request.session.loginAuthProviderType = AuthProviderType.LOCAL;
    request.session.userId = userId;
    request.session.pendingUser = null;
    if (registerDto.email !== undefined) {
      // The account exists already. Therefore, a problem with the email must not let the registration fail.
      this.accountEmailService
        .sendConfirmation(userId, registerDto.email)
        .catch((error: Error) => this.logger.error(error.message, undefined, 'registerUser'));
    }
  }

  @UseGuards(LoginEnabledGuard, SessionGuard)
  @Put()
  @OpenApi(200, 400, 401, 403, 429)
  async updatePassword(
    @RequestUserId() userId: number,
    @Body() changePasswordDto: UpdatePasswordDto,
  ): Promise<void> {
    await this.checkPasswordOfUser(userId, changePasswordDto.currentPassword);
    await this.localIdentityService.updateLocalPassword(userId, changePasswordDto.newPassword);
  }

  @UseGuards(LoginEnabledGuard)
  @Post('login')
  @OpenApi(201, 400, 401, 429)
  async login(
    @Req()
    request: RequestWithSession,
    @Body() loginDto: LoginDto,
  ): Promise<void> {
    try {
      const identity = await this.localIdentityService.checkLocalPassword(
        loginDto.username,
        loginDto.password,
      );
      request.session.userId = identity[FieldNameIdentity.userId];
      request.session.loginAuthProviderType = AuthProviderType.LOCAL;
      request.session.pendingUser = null;
    } catch (error) {
      this.logger.log(`Failed to log in user: ${String(error)}`, 'login');
      throw new UnauthorizedException('Invalid username or password');
    }
  }

  @UseGuards(LoginEnabledGuard, SessionGuard)
  @Get('email')
  @OpenApi(200, 401, 403, 429)
  async getEmail(@RequestUserId({ forbidGuests: true }) userId: number): Promise<EmailStatusDto> {
    return await this.accountEmailService.getStatus(userId);
  }

  @UseGuards(LoginEnabledGuard, SessionGuard)
  @Put('email')
  @OpenApi(200, 400, 401, 403, 429, 503)
  async updateEmail(
    @RequestUserId({ forbidGuests: true }) userId: number,
    @Body() updateEmailDto: UpdateEmailDto,
  ): Promise<void> {
    await this.checkPasswordOfUser(userId, updateEmailDto.password);
    await this.accountEmailService.sendConfirmation(userId, updateEmailDto.email);
  }

  @UseGuards(LoginEnabledGuard, SessionGuard)
  @Post('email/resend')
  @OpenApi(201, 400, 401, 403, 429, 503)
  async resendConfirmation(@RequestUserId({ forbidGuests: true }) userId: number): Promise<void> {
    await this.accountEmailService.resendConfirmation(userId);
  }

  @UseGuards(LoginEnabledGuard)
  @Post('email/confirm')
  @OpenApi(201, 400, 401, 403, 429)
  async confirmEmail(@Body() confirmEmailDto: ConfirmEmailDto): Promise<AccountNameDto> {
    return await this.accountEmailService.confirmEmail(confirmEmailDto.token);
  }

  @UseGuards(LoginEnabledGuard)
  @Post('password-reset')
  @OpenApi(201, 400, 403, 429)
  requestPasswordReset(@Body() requestPasswordResetDto: RequestPasswordResetDto): void {
    // The response doesn't wait for the result, so that nobody can find out which addresses are in use
    this.accountEmailService
      .sendPasswordReset(requestPasswordResetDto.email)
      .catch((error: Error) => this.logger.error(error.message, undefined, 'requestPasswordReset'));
  }

  @UseGuards(LoginEnabledGuard)
  @Post('password-reset/confirm')
  @OpenApi(201, 400, 401, 403, 429)
  async resetPassword(@Body() resetPasswordDto: ResetPasswordDto): Promise<AccountNameDto> {
    return await this.accountEmailService.resetPassword(
      resetPasswordDto.token,
      resetPasswordDto.newPassword,
    );
  }

  private async checkPasswordOfUser(userId: number, password: string): Promise<void> {
    const user = await this.usersService.getUserById(userId);
    const username = user[FieldNameUser.username];
    if (username === null) {
      throw new NoLocalIdentityError('User has no username assigned');
    }
    await this.localIdentityService.checkLocalPassword(username, password);
  }
}
