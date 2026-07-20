import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('asset_types')
export class AssetType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 50 })
  code: string; // POLE | TRANSFORMER | POWER_LINE | DISTRIBUTION_BOX | SUBSTATION | CONSTRUCTION_SITE

  @Column({ length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'icon_name', length: 100, nullable: true })
  iconName: string;

  @Column({ name: 'color_hex', length: 7, nullable: true })
  colorHex: string;

  @Column({ name: 'form_template_id', type: 'uuid', nullable: true })
  formTemplateId: string;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
