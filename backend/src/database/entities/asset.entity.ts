import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { AssetType } from './asset-type.entity';
import { Project } from './project.entity';
import { User } from './user.entity';

@Entity('assets')
export class Asset {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'asset_code', unique: true, length: 100 })
  assetCode: string;

  @Column({ name: 'asset_type_id', type: 'uuid' })
  assetTypeId: string;

  @ManyToOne(() => AssetType)
  @JoinColumn({ name: 'asset_type_id' })
  assetType: AssetType;

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  projectId: string;

  @ManyToOne(() => Project)
  @JoinColumn({ name: 'project_id' })
  project: Project;

  @Column({ length: 255, nullable: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
  })
  location: any; // Point GeoJSON/WKT

  @Column({ name: 'altitude_m', type: 'decimal', precision: 8, scale: 2, nullable: true })
  altitudeM: number;

  @Column({ type: 'text', nullable: true })
  address: string;

  @Column({ length: 100, nullable: true })
  village: string;

  @Column({ length: 100, nullable: true })
  ward: string;

  @Column({ length: 100, nullable: true })
  district: string;

  @Column({ length: 100, nullable: true })
  region: string;

  @Column({ length: 30, default: 'active' })
  status: string; // active | decommissioned | under_construction | damaged

  @Column({ length: 30, nullable: true })
  condition: string; // good | fair | poor | critical | unknown

  @Column({ name: 'installation_date', type: 'date', nullable: true })
  installationDate: string;

  @Column({ length: 100, nullable: true })
  manufacturer: string;

  @Column({ name: 'model_number', length: 100, nullable: true })
  modelNumber: string;

  @Column({ name: 'serial_number', length: 100, nullable: true })
  serialNumber: string;

  @Column({ type: 'jsonb', nullable: true })
  specifications: Record<string, any>;

  @Column({ name: 'qr_code_data', type: 'text', nullable: true })
  qrCodeData: string;

  @Column({ name: 'registered_by', type: 'uuid' })
  registeredByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'registered_by' })
  registeredByUser: User;

  @CreateDateColumn({ name: 'registered_at', type: 'timestamptz' })
  registeredAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date;

  // Offline-first sync tracking fields
  @Column({ name: 'local_id', length: 36, nullable: true })
  localId: string;

  @Column({ name: 'is_synced', default: false })
  isSynced: boolean;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date;
}
