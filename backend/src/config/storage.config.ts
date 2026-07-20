import { registerAs } from '@nestjs/config';

export default registerAs('storage', () => ({
  endpoint: process.env.S3_ENDPOINT || 'localhost',
  port: parseInt(process.env.S3_PORT || '9000', 10),
  useSSL: process.env.S3_USE_SSL === 'true',
  accessKey: process.env.S3_ACCESS_KEY || 'geoinspect_admin',
  secretKey: process.env.S3_SECRET_KEY || 'geoinspect_admin_password',
  buckets: {
    photos: process.env.S3_BUCKET_PHOTOS || 'geoinspect-photos',
    voiceNotes: process.env.S3_BUCKET_VOICE_NOTES || 'geoinspect-voice-notes',
    reports: process.env.S3_BUCKET_REPORTS || 'geoinspect-reports',
  },
}));
