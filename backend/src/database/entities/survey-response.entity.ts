import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { InspectionRecord } from './inspection-record.entity';
import { SurveyFormField } from './survey-form-field.entity';

@Entity('survey_responses')
export class SurveyResponse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'record_id', type: 'uuid' })
  recordId: string;

  @ManyToOne(() => InspectionRecord, (record) => record.responses, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'record_id' })
  record: InspectionRecord;

  @Column({ name: 'field_id', type: 'uuid' })
  fieldId: string;

  @ManyToOne(() => SurveyFormField)
  @JoinColumn({ name: 'field_id' })
  field: SurveyFormField;

  @Column({ name: 'field_key', length: 100 })
  fieldKey: string;

  @Column({ name: 'response_text', type: 'text', nullable: true })
  responseText: string;

  @Column({ name: 'response_number', type: 'numeric', precision: 15, scale: 5, nullable: true })
  responseNumber: number;

  @Column({ name: 'response_boolean', type: 'boolean', nullable: true })
  responseBoolean: boolean;

  @Column({ name: 'response_date', type: 'date', nullable: true })
  responseDate: string;

  @Column({ name: 'response_json', type: 'jsonb', nullable: true })
  responseJson: any;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
