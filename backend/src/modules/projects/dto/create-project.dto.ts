import { IsString, IsNotEmpty, IsOptional, IsInt, IsNumber, IsDateString, IsEnum, IsObject } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  projectCode: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  region: string;

  @IsString()
  @IsOptional()
  district?: string;

  @IsString()
  @IsOptional()
  ward?: string;

  @IsString()
  @IsOptional()
  @IsEnum(['planning', 'active', 'paused', 'completed', 'cancelled'])
  status?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsInt()
  @IsOptional()
  targetPoles?: number;

  @IsInt()
  @IsOptional()
  targetTransformers?: number;

  @IsNumber()
  @IsOptional()
  targetKmLines?: number;

  @IsObject()
  @IsOptional()
  boundary?: any; // GeoJSON Polygon object e.g. { type: 'Polygon', coordinates: [...] }

  @IsObject()
  @IsOptional()
  centroid?: any; // GeoJSON Point object e.g. { type: 'Point', coordinates: [...] }
}
