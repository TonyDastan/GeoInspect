import { IsString, IsNotEmpty, IsOptional, IsNumber, IsObject, IsDateString, IsUUID } from 'class-validator';

export class CreateAssetDto {
  @IsString()
  @IsNotEmpty()
  assetCode: string;

  @IsUUID()
  @IsNotEmpty()
  assetTypeId: string;

  @IsUUID()
  @IsOptional()
  projectId?: string;

  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsNotEmpty()
  latitude: number;

  @IsNumber()
  @IsNotEmpty()
  longitude: number;

  @IsNumber()
  @IsOptional()
  altitudeM?: number;

  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  condition?: string;

  @IsDateString()
  @IsOptional()
  installationDate?: string;

  @IsString()
  @IsOptional()
  manufacturer?: string;

  @IsString()
  @IsOptional()
  modelNumber?: string;

  @IsString()
  @IsOptional()
  serialNumber?: string;

  @IsObject()
  @IsOptional()
  specifications?: Record<string, any>;

  @IsString()
  @IsOptional()
  qrCodeData?: string;

  @IsString()
  @IsOptional()
  localId?: string;
}
