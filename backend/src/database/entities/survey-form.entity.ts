import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { AssetType } from './asset-type.entity';
import { User } from './user.entity';
import { SurveyFormField } from './survey-form-field.entity';

@Entity('survey_forms')
export class SurveyForm {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ default: 1 })
  version: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ name: 'asset_type_id', type: 'uuid', nullable: true })
  assetTypeId: string | null;

  @ManyToOne(() => AssetType)
  @JoinColumn({ name: 'asset_type_id' })
  assetType: AssetType;

  @Column({ name: 'is_default', default: false })
  isDefault: boolean;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'uuid' })
  createdByUserId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by' })
  createdByUser: User;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => SurveyFormField, (field) => field.form, { cascade: true })
  fields: SurveyFormField[];
}
