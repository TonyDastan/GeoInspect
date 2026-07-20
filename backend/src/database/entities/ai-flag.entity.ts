import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { InspectionRecord } from './inspection-record.entity';
import { Photo } from './photo.entity';
import { User } from './user.entity';

@Entity('ai_flags')
export class AIFlag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_id', type: 'uuid' })
  recordId: string;

  @ManyToOne(() => InspectionRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'record_id' })
  record: InspectionRecord;

  @Column({ name: 'photo_id', type: 'uuid', nullable: true })
  photoId: string;

  @ManyToOne(() => Photo, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'photo_id' })
  photo: Photo;

  @Column({ name: 'flag_type', length: 50 })
  flagType: string; // invalid_gps | duplicate_record | missing_photo | blurry_photo | wrong_asset_type | unrealistic_spacing | missing_required_field | gps_mismatch | outside_project_area

  @Column({ length: 20, default: 'warning' })
  severity: string; // info | warning | error | critical

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'jsonb', nullable: true })
  details: any;

  @Column({ name: 'is_resolved', default: false })
  isResolved: boolean;

  @Column({ name: 'resolved_by', type: 'uuid', nullable: true })
  resolvedByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'resolved_by' })
  resolvedByUser: User;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date;

  @Column({ name: 'resolution_notes', type: 'text', nullable: true })
  resolutionNotes: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
