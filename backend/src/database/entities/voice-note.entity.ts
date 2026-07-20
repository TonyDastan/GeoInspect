import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { InspectionRecord } from './inspection-record.entity';
import { User } from './user.entity';

@Entity('voice_notes')
export class VoiceNote {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_id', type: 'uuid', nullable: true })
  recordId: string;

  @ManyToOne(() => InspectionRecord, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'record_id' })
  record: InspectionRecord;

  @Column({ name: 'storage_key', length: 500 })
  storageKey: string; // MinIO/S3 path

  @Column({ name: 'original_filename', length: 255, nullable: true })
  originalFilename: string;

  @Column({ name: 'mime_type', length: 50, default: 'audio/mpeg' })
  mimeType: string;

  @Column({ name: 'file_size_bytes', type: 'integer', nullable: true })
  fileSizeBytes: number;

  @Column({ name: 'duration_seconds', type: 'integer', nullable: true })
  durationSeconds: number;

  @Column({ type: 'text', nullable: true })
  transcription: string;

  @Column({ name: 'transcription_language', length: 10, default: 'sw' })
  transcriptionLanguage: string; // sw | en

  @Column({ name: 'transcription_confidence', type: 'decimal', precision: 5, scale: 3, nullable: true })
  transcriptionConfidence: number;

  // Sync variables
  @Column({ name: 'local_id', length: 36, nullable: true })
  localId: string;

  @Column({ name: 'is_synced', default: false })
  isSynced: boolean;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date;

  @Column({ type: 'text', nullable: true })
  caption: string;

  @Column({ name: 'recorded_by', type: 'uuid', nullable: true })
  recordedByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'recorded_by' })
  recordedByUser: User;

  @CreateDateColumn({ name: 'recorded_at', type: 'timestamptz' })
  recordedAt: Date;
}
