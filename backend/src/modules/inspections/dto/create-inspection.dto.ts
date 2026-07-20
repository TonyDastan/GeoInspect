import { 
  IsString, 
  IsNotEmpty, 
  IsOptional, 
  IsUUID, 
  IsArray, 
  ValidateNested, 
  IsNumber, 
  IsBoolean 
} from 'class-validator';
import { Type } from 'class-transformer';

export class SurveyResponseDto {
  @IsUUID()
  @IsNotEmpty()
  fieldId: string;

  @IsString()
  @IsNotEmpty()
  fieldKey: string;

  @IsString()
  @IsOptional()
  responseText?: string;

  @IsNumber()
  @IsOptional()
  responseNumber?: number;

  @IsBoolean()
  @IsOptional()
  responseBoolean?: boolean;

  @IsString()
  @IsOptional()
  responseDate?: string;

  @IsOptional()
  responseJson?: any;
}

export class CreateInspectionDto {
  @IsUUID()
  @IsNotEmpty()
  projectId: string;

  @IsUUID()
  @IsOptional()
  assetId?: string;

  @IsUUID()
  @IsOptional()
  taskId?: string;

  @IsUUID()
  @IsOptional()
  formId?: string;

  @IsString()
  @IsNotEmpty()
  recordType: string; // asset_inspection | progress_report | registration | re_inspection

  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  overallCondition?: string; // good | fair | poor | critical

  @IsOptional()
  issuesFound?: any;

  @IsNumber()
  @IsOptional()
  latitude?: number;

  @IsNumber()
  @IsOptional()
  longitude?: number;

  @IsNumber()
  @IsOptional()
  altitudeM?: number;

  @IsNumber()
  @IsOptional()
  gpsAccuracyM?: number;

  @IsString()
  @IsOptional()
  locationMethod?: string; // gps | manual | qr_scan

  @IsString()
  @IsOptional()
  inspectionStartedAt?: string;

  @IsString()
  @IsOptional()
  inspectionFinishedAt?: string;

  @IsString()
  @IsOptional()
  inspectedAt?: string;

  @IsString()
  @IsOptional()
  deviceId?: string;

  @IsString()
  @IsOptional()
  appVersion?: string;

  @IsString()
  @IsOptional()
  osVersion?: string;

  @IsString()
  @IsNotEmpty()
  localId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SurveyResponseDto)
  @IsOptional()
  responses?: SurveyResponseDto[];
}

export class ReviewInspectionDto {
  @IsString()
  @IsNotEmpty()
  status: string; // approved | flagged | rejected

  @IsString()
  @IsOptional()
  supervisorNotes?: string;
}
