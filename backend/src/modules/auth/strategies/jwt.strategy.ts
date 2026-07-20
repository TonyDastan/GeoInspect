import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secret') || 'super_secret_geoinspect_jwt_key_2026_tz_rea',
    });
  }

  async validate(payload: any) {
    return {
      id: payload.sub,
      email: payload.email,
      employeeNumber: payload.employeeNumber,
      roles: payload.roles,
      deviceId: payload.deviceId,
    };
  }
}
