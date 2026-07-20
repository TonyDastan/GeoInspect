import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsBoolean,
  IsNumber,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSurveyFormFieldDto {
  @IsString()
  @IsNotEmpty()
  fieldKey: string;

  @IsString()
  @IsNotEmpty()
  label: string;

  @IsString()
  @IsOptional()
  labelSw?: string;

  @IsString()
  @IsNotEmpty()
  fieldType: string; // text | number | select | multi_select | date | boolean | photo | voice_note | gps | signature | rating

  @IsArray()
  @IsOptional()
  options?: any[];

  @IsOptional()
  validationRules?: Record<string, any>;

  @IsNumber()
  @IsOptional()
  displayOrder?: number;

  @IsBoolean()
  @IsOptional()
  isRequired?: boolean;

  @IsString()
  @IsOptional()
  dependsOnField?: string;

  @IsString()
  @IsOptional()
  dependsOnValue?: string;

  @IsString()
  @IsOptional()
  section?: string;

  @IsString()
  @IsOptional()
  hint?: string;
}

export class CreateSurveyFormDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  assetTypeId?: string;

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateSurveyFormFieldDto)
  @IsOptional()
  fields?: CreateSurveyFormFieldDto[];
}
