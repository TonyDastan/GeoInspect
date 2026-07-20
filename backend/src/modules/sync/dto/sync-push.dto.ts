import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class SyncSurveyResponseDto {
  @IsString()
  fieldKey: string;

  @IsOptional()
  @IsString()
  responseText?: string;

  @IsOptional()
  @IsNumber()
  responseNumber?: number;

  @IsOptional()
  @IsBoolean()
  responseBoolean?: boolean;
}

export class SyncAssetDto {
  @IsString()
  localId: string;

  @IsString()
  assetCode: string;

  @IsString()
  assetTypeCode: string;

  @IsOptional()
  @IsString()
  assetTypeId?: string;

  @IsString()
  projectId: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsOptional()
  @IsNumber()
  altitude?: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  condition?: string;

  @IsOptional()
  @IsString()
  qrCodeData?: string;
}

export class SyncInspectionDto {
  @IsString()
  localId: string;

  @IsOptional()
  @IsString()
  assetId?: string;

  @IsString()
  projectId: string;

  @IsOptional()
  @IsString()
  taskId?: string;

  @IsOptional()
  @IsString()
  recordType?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  overallCondition?: string;

  @IsOptional()
  @IsNumber()
  latitude?: number;

  @IsOptional()
  @IsNumber()
  longitude?: number;

  @IsOptional()
  @IsNumber()
  altitude?: number;

  @IsOptional()
  @IsNumber()
  gpsAccuracy?: number;

  @IsOptional()
  @IsString()
  locationMethod?: string;

  @IsString()
  inspectedAt: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncSurveyResponseDto)
  responses?: SyncSurveyResponseDto[];
}

export class SyncPushDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncAssetDto)
  assets?: SyncAssetDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SyncInspectionDto)
  inspections?: SyncInspectionDto[];
}
