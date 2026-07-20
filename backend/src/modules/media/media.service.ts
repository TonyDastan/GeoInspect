import { Injectable, OnModuleInit, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as Minio from 'minio';
import { Photo, VoiceNote } from '../../database/entities';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';

@Injectable()
export class MediaService implements OnModuleInit {
  private minioClient: Minio.Client;
  private buckets: { photos: string; voiceNotes: string; reports: string };

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(Photo)
    private readonly photoRepository: Repository<Photo>,
    @InjectRepository(VoiceNote)
    private readonly voiceNoteRepository: Repository<VoiceNote>,
  ) {}

  async onModuleInit() {
    const endpoint = this.configService.get<string>('storage.endpoint') || 'localhost';
    const port = this.configService.get<number>('storage.port') || 9000;
    const useSSL = this.configService.get<boolean>('storage.useSSL') || false;
    const accessKey = this.configService.get<string>('storage.accessKey') || 'geoinspect_admin';
    const secretKey = this.configService.get<string>('storage.secretKey') || 'geoinspect_admin_password';

    this.buckets = {
      photos: this.configService.get<string>('storage.buckets.photos') || 'geoinspect-photos',
      voiceNotes: this.configService.get<string>('storage.buckets.voiceNotes') || 'geoinspect-voice-notes',
      reports: this.configService.get<string>('storage.buckets.reports') || 'geoinspect-reports',
    };

    try {
      this.minioClient = new Minio.Client({
        endPoint: endpoint,
        port: port,
        useSSL: useSSL,
        accessKey: accessKey,
        secretKey: secretKey,
      });
    } catch (error) {
      console.error('Failed to initialize MinIO Client', error);
    }
  }

  // Upload an inspection photo
  async uploadPhoto(
    file: Express.Multer.File,
    metadata: {
      recordId?: string;
      assetId?: string;
      photoType?: string;
      caption?: string;
      latitude?: number;
      longitude?: number;
      altitude?: number;
      capturedAt?: string;
      deviceId?: string;
      localId?: string;
      uploadedByUserId: string;
    },
  ): Promise<Photo> {
    const fileExt = file.originalname.split('.').pop();
    const objectKey = `${randomUUID()}.${fileExt}`;
    const bucketName = this.buckets.photos;

    try {
      // Upload file buffer to MinIO
      await this.minioClient.putObject(
        bucketName,
        objectKey,
        file.buffer,
        file.size,
        { 'Content-Type': file.mimetype }
      );

      // Construct geometry location if coords are present
      let location: any = null;
      if (metadata.latitude !== undefined && metadata.longitude !== undefined) {
        location = {
          type: 'Point',
          coordinates: [metadata.longitude, metadata.latitude], // standard GeoJSON [longitude, latitude]
        };
      }

      // Save record to database
      return await this.photoRepository.save({
        recordId: metadata.recordId || null,
        assetId: metadata.assetId || null,
        storageKey: objectKey,
        originalFilename: file.originalname,
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
        location,
        altitudeM: metadata.altitude ? parseFloat(metadata.altitude.toString()) : null,
        capturedAt: metadata.capturedAt ? new Date(metadata.capturedAt) : new Date(),
        deviceId: metadata.deviceId || null,
        photoType: metadata.photoType || 'inspection',
        caption: metadata.caption || null,
        localId: metadata.localId || null,
        isSynced: true,
        syncedAt: new Date(),
        uploadedByUserId: metadata.uploadedByUserId,
      } as any);
    } catch (error) {
      console.error('Photo upload error to MinIO:', error);
      throw new InternalServerErrorException('Failed to upload image file');
    }
  }

  // Upload a voice note audio file
  async uploadVoiceNote(
    file: Express.Multer.File,
    metadata: {
      recordId?: string;
      durationSeconds?: number;
      transcription?: string;
      caption?: string;
      localId?: string;
      recordedByUserId: string;
    },
  ): Promise<VoiceNote> {
    const fileExt = file.originalname.split('.').pop();
    const objectKey = `${randomUUID()}.${fileExt}`;
    const bucketName = this.buckets.voiceNotes;

    try {
      // Upload file buffer to MinIO
      await this.minioClient.putObject(
        bucketName,
        objectKey,
        file.buffer,
        file.size,
        { 'Content-Type': file.mimetype }
      );

      // Save record to database
      return await this.voiceNoteRepository.save({
        recordId: metadata.recordId || null,
        storageKey: objectKey,
        originalFilename: file.originalname,
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
        durationSeconds: metadata.durationSeconds ? parseInt(metadata.durationSeconds.toString(), 10) : null,
        transcription: metadata.transcription || null,
        caption: metadata.caption || null,
        localId: metadata.localId || null,
        isSynced: true,
        syncedAt: new Date(),
        recordedByUserId: metadata.recordedByUserId,
      } as any);
    } catch (error) {
      console.error('Voice note upload error to MinIO:', error);
      throw new InternalServerErrorException('Failed to upload audio file');
    }
  }

  // Get file download stream from MinIO
  async getFileStream(bucketType: 'photos' | 'voiceNotes', objectKey: string): Promise<Readable> {
    const bucketName = bucketType === 'photos' ? this.buckets.photos : this.buckets.voiceNotes;
    try {
      return await this.minioClient.getObject(bucketName, objectKey);
    } catch (error) {
      throw new NotFoundException(`File not found in bucket: ${bucketName}/${objectKey}`);
    }
  }

  // Delete file from MinIO
  async deleteFile(bucketType: 'photos' | 'voiceNotes', objectKey: string): Promise<void> {
    const bucketName = bucketType === 'photos' ? this.buckets.photos : this.buckets.voiceNotes;
    try {
      await this.minioClient.removeObject(bucketName, objectKey);
    } catch (error) {
      console.error(`Failed to delete file from MinIO: ${bucketName}/${objectKey}`, error);
    }
  }
}
