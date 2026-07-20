import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { SurveyForm } from './survey-form.entity';

@Entity('survey_form_fields')
export class SurveyFormField {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'form_id', type: 'uuid' })
  formId: string;

  @ManyToOne(() => SurveyForm, (form) => form.fields, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'form_id' })
  form: SurveyForm;

  @Column({ name: 'field_key', length: 100 })
  fieldKey: string;

  @Column({ length: 255 })
  label: string;

  @Column({ name: 'label_sw', length: 255, nullable: true })
  labelSw: string; // Swahili label

  @Column({ name: 'field_type', length: 30 })
  fieldType: string; // text | number | select | multi_select | date | boolean | photo | voice_note | gps | signature | rating

  @Column({ type: 'jsonb', nullable: true })
  options: any; // array of options for select/multi_select

  @Column({ name: 'validation_rules', type: 'jsonb', nullable: true })
  validationRules: any; // e.g. { required: true, min: 1, max: 100, regex: '...' }

  @Column({ name: 'display_order', default: 0 })
  displayOrder: number;

  @Column({ name: 'is_required', default: false })
  isRequired: boolean;

  @Column({ name: 'depends_on_field', length: 100, nullable: true })
  dependsOnField: string;

  @Column({ name: 'depends_on_value', type: 'text', nullable: true })
  dependsOnValue: string;

  @Column({ length: 100, nullable: true })
  section: string;

  @Column({ type: 'text', nullable: true })
  hint: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
