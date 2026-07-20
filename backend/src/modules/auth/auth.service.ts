import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { User } from '../../database/entities';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(username: string, pass: string): Promise<any> {
    // Check email first, then employee number
    let user = await this.usersService.findByEmail(username);
    if (!user) {
      user = await this.usersService.findByEmployeeNumber(username);
    }

    if (user && (await bcrypt.compare(pass, user.passwordHash))) {
      const { passwordHash: _, ...result } = user;
      return result;
    }
    return null;
  }

  async login(user: User, deviceId: string) {
    const roles = user.userRoles?.map((ur) => ur.role.name) || [];

    // Update last login details and device ID
    await this.usersService.updateLastLogin(user.id);

    const payload = {
      sub: user.id,
      email: user.email,
      employeeNumber: user.employeeNumber,
      roles,
      deviceId,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      refreshToken: this.jwtService.sign(payload, {
        expiresIn: '7d',
      }),
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        employeeNumber: user.employeeNumber,
        roles,
      },
    };
  }

  async refreshToken(oldRefreshToken: string) {
    try {
      const jwtSecret =
        this.configService.get<string>('jwt.secret') ||
        'super_secret_geoinspect_jwt_key_2026_tz_rea';

      const decoded = this.jwtService.verify(oldRefreshToken, {
        secret: jwtSecret,
      });

      const user = await this.usersService.findById(decoded.sub);
      if (!user || !user.isActive) {
        throw new UnauthorizedException('User not found or inactive');
      }

      const roles = user.userRoles?.map((ur) => ur.role.name) || [];
      const payload = {
        sub: user.id,
        email: user.email,
        employeeNumber: user.employeeNumber,
        roles,
        deviceId: decoded.deviceId,
      };

      return {
        accessToken: this.jwtService.sign(payload),
        refreshToken: this.jwtService.sign(payload, { expiresIn: '7d' }),
      };
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }
}
