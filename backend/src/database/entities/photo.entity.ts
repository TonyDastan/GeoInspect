import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { InspectionRecord } from './inspection-record.entity';
import { Asset } from './asset.entity';
import { User } from './user.entity';

@Entity('photos')
export class Photo {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string;

  @ManyToOne(() => InspectionRecord, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'record_id' })
  record: InspectionRecord;

  @Column({ name: 'asset_id', type: 'uuid', nullable: true })
  assetId: string;

  @ManyToOne(() => Asset, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'asset_id' })
  asset: Asset;

  @Column({ name: 'storage_key', length: 500 })
  storageKey: string; // MinIO/S3 path

  @Column({ name: 'thumbnail_key', length: 500, nullable: true })
  thumbnailKey: string;

  @Column({ name: 'original_filename', length: 255, nullable: true })
  originalFilename: string;

  @Column({ name: 'mime_type', length: 50, default: 'image/jpeg' })
  mimeType: string;

  @Column({ name: 'file_size_bytes', type: 'integer', nullable: true })
  fileSizeBytes: number;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  location: any; // GPS coordinates from photo metadata (EXIF)

  @Column({ name: 'altitude_m', type: 'decimal', precision: 8, scale: 2, nullable: true })
  altitudeM: number;

  @Column({ name: 'captured_at', type: 'timestamptz', nullable: true })
  capturedAt: Date;

  @Column({ name: 'device_id', length: 255, nullable: true })
  deviceId: string;

  @Column({ name: 'photo_type', length: 50, default: 'inspection' })
  photoType: string; // inspection | asset_front | asset_side | damage | construction | general

  @Column({ type: 'text', nullable: true })
  caption: string;

  @Column({ name: 'is_blurry', default: false })
  isBlurry: boolean;

  @Column({ name: 'blur_score', type: 'decimal', precision: 5, scale: 3, nullable: true })
  blurScore: number;

  @Column({ name: 'ai_labels', type: 'jsonb', nullable: true })
  aiLabels: any; // labels detected from computer vision

  @Column({ name: 'ai_confidence', type: 'decimal', precision: 5, scale: 3, nullable: true })
  aiConfidence: number;

  // Sync variables
  @Column({ name: 'local_id', length: 36, nullable: true })
  localId: string;

  @Column({ name: 'is_synced', default: false })
  isSynced: boolean;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date;

  @Column({ name: 'uploaded_by', type: 'uuid', nullable: true })
  uploadedByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'uploaded_by' })
  uploadedByUser: User;

  @CreateDateColumn({ name: 'uploaded_at', type: 'timestamptz' })
  uploadedAt: Date;
}
