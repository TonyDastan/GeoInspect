import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { User } from './user.entity';

@Entity('sync_events')
export class SyncEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'officer_id', type: 'uuid' })
  officerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'officer_id' })
  officer: User;

  @Column({ name: 'device_id', length: 255, nullable: true })
  deviceId: string;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date;

  @Column({ length: 20, default: 'in_progress' })
  status: string; // in_progress | completed | partial | failed

  @Column({ name: 'records_uploaded', type: 'integer', default: 0 })
  recordsUploaded: number;

  @Column({ name: 'photos_uploaded', type: 'integer', default: 0 })
  photosUploaded: number;

  @Column({ name: 'voice_notes_uploaded', type: 'integer', default: 0 })
  voiceNotesUploaded: number;

  @Column({ name: 'bytes_uploaded', type: 'bigint', default: 0 })
  bytesUploaded: number;

  @Column({ name: 'records_downloaded', type: 'integer', default: 0 })
  recordsDownloaded: number;

  @Column({ name: 'bytes_downloaded', type: 'bigint', default: 0 })
  bytesDownloaded: number;

  @Column({ name: 'conflicts_detected', type: 'integer', default: 0 })
  conflictsDetected: number;

  @Column({ type: 'jsonb', nullable: true })
  errors: any;

  @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true })
  ipAddress: string;

  @Column({ name: 'network_type', length: 30, nullable: true })
  networkType: string; // wifi | cellular_4g | cellular_3g | cellular_2g
}
