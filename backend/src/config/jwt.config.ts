import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  secret: process.env.JWT_SECRET || 'super_secret_geoinspect_jwt_key_2026_tz_rea',
  expiration: process.env.JWT_EXPIRATION || '15m',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'super_secret_geoinspect_refresh_jwt_key_2026_tz_rea',
  refreshExpiration: process.env.JWT_REFRESH_EXPIRATION || '7d',
}));
