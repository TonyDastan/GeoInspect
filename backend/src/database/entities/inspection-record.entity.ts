import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Asset } from './asset.entity';
import { Project } from './project.entity';
import { Task } from './task.entity';
import { User } from './user.entity';
import { SurveyForm } from './survey-form.entity';
import { SurveyResponse } from './survey-response.entity';

@Entity('inspection_records')
export class InspectionRecord {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'asset_id', type: 'uuid', nullable: true })
  assetId: string;

  @ManyToOne(() => Asset)
  @JoinColumn({ name: 'asset_id' })
  asset: Asset;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @ManyToOne(() => Project)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column({ name: 'task_id', type: 'uuid', nullable: true })
  taskId: string;

  @ManyToOne(() => Task)
  @JoinColumn({ name: 'task_id' })
  task: Task;

  @Column({ name: 'officer_id', type: 'uuid' })
  officerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'officer_id' })
  officer: User;

  @Column({ name: 'form_id', type: 'uuid', nullable: true })
  formId: string;

  @ManyToOne(() => SurveyForm)
  @JoinColumn({ name: 'form_id' })
  form: SurveyForm;

  @Column({ name: 'record_type', length: 50 })
  recordType: string; // asset_inspection | progress_report | registration | re_inspection

  @Column({ length: 255, nullable: true })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'overall_condition', length: 30, nullable: true })
  overallCondition: string; // good | fair | poor | critical

  @Column({ name: 'issues_found', type: 'jsonb', nullable: true })
  issuesFound: any; // e.g. Array of issue strings or objects

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  location: any; // GPS coordinates captured during inspection

  @Column({ name: 'altitude_m', type: 'decimal', precision: 8, scale: 2, nullable: true })
  altitudeM: number;

  @Column({ name: 'gps_accuracy_m', type: 'decimal', precision: 6, scale: 2, nullable: true })
  gpsAccuracyM: number;

  @Column({ name: 'location_method', length: 30, default: 'gps' })
  locationMethod: string; // gps | manual | qr_scan

  @Column({ name: 'inspection_started_at', type: 'timestamptz', nullable: true })
  inspectionStartedAt: Date;

  @Column({ name: 'inspection_finished_at', type: 'timestamptz', nullable: true })
  inspectionFinishedAt: Date;

  @Column({ name: 'inspected_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  inspectedAt: Date;

  @Column({ name: 'device_id', length: 255, nullable: true })
  deviceId: string;

  @Column({ name: 'app_version', length: 20, nullable: true })
  appVersion: string;

  @Column({ name: 'os_version', length: 50, nullable: true })
  osVersion: string;

  @Column({ length: 30, default: 'submitted' })
  status: string; // draft | submitted | under_review | approved | flagged | rejected

  @Column({ name: 'supervisor_notes', type: 'text', nullable: true })
  supervisorNotes: string;

  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true })
  reviewedByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'reviewed_by' })
  reviewedByUser: User;

  @Column({ name: 'reviewed_at', type: 'timestamptz', nullable: true })
  reviewedAt: Date;

  @Column({ name: 'ai_validation_status', length: 30, default: 'pending' })
  aiValidationStatus: string; // pending | validated | flagged | skipped

  @Column({ name: 'ai_validated_at', type: 'timestamptz', nullable: true })
  aiValidatedAt: Date;

  // Sync variables
  @Column({ name: 'local_id', length: 36, unique: true })
  localId: string;

  @Column({ name: 'sync_status', length: 20, default: 'synced' })
  syncStatus: string; // synced | conflict

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date;

  @OneToMany(() => SurveyResponse, (response) => response.record, { cascade: true })
  responses: SurveyResponse[];
}
