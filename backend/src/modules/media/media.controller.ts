import { 
  Controller, 
  Post, 
  Get, 
  Param, 
  UseInterceptors, 
  UploadedFile, 
  UseGuards, 
  Res, 
  HttpStatus,
  Body
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  // Upload photo
  @UseGuards(JwtAuthGuard)
  @Post('upload/photo')
  @UseInterceptors(FileInterceptor('file'))
  async uploadPhoto(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
    @Body() body: {
      recordId?: string;
      assetId?: string;
      photoType?: string;
      caption?: string;
      latitude?: string;
      longitude?: string;
      altitude?: string;
      capturedAt?: string;
      deviceId?: string;
      localId?: string;
    },
  ) {
    const lat = body.latitude ? parseFloat(body.latitude) : undefined;
    const lng = body.longitude ? parseFloat(body.longitude) : undefined;
    const alt = body.altitude ? parseFloat(body.altitude) : undefined;

    return this.mediaService.uploadPhoto(file, {
      recordId: body.recordId,
      assetId: body.assetId,
      photoType: body.photoType,
      caption: body.caption,
      latitude: lat,
      longitude: lng,
      altitude: alt,
      capturedAt: body.capturedAt,
      deviceId: body.deviceId,
      localId: body.localId,
      uploadedByUserId: user.id,
    });
  }

  // Upload voice note
  @UseGuards(JwtAuthGuard)
  @Post('upload/voice-note')
  @UseInterceptors(FileInterceptor('file'))
  async uploadVoiceNote(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: any,
    @Body() body: {
      recordId?: string;
      durationSeconds?: string;
      transcription?: string;
      caption?: string;
      localId?: string;
    },
  ) {
    const duration = body.durationSeconds ? parseInt(body.durationSeconds, 10) : undefined;

    return this.mediaService.uploadVoiceNote(file, {
      recordId: body.recordId,
      durationSeconds: duration,
      transcription: body.transcription,
      caption: body.caption,
      localId: body.localId,
      recordedByUserId: user.id,
    });
  }

  // Stream a media file securely (requires JWT authentication)
  @UseGuards(JwtAuthGuard)
  @Get('file/:bucket/:key')
  async getFile(
    @Param('bucket') bucket: string,
    @Param('key') key: string,
    @Res() res: any,
  ) {
    // Validate bucket type
    if (bucket !== 'photos' && bucket !== 'voiceNotes') {
      return res.status(HttpStatus.BAD_REQUEST).json({ message: 'Invalid bucket type' });
    }

    try {
      const stream = await this.mediaService.getFileStream(bucket, key);
      
      // Guess mime-type based on bucket/extension
      const fileExt = key.split('.').pop()?.toLowerCase();
      let contentType = 'application/octet-stream';
      if (bucket === 'photos') {
        contentType = fileExt === 'png' ? 'image/png' : 'image/jpeg';
      } else if (bucket === 'voiceNotes') {
        contentType = fileExt === 'wav' ? 'audio/wav' : 'audio/mpeg';
      }

      res.setHeader('Content-Type', contentType);
      stream.pipe(res);
    } catch (error) {
      return res.status(HttpStatus.NOT_FOUND).json({ message: error.message });
    }
  }
}
