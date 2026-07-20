import { IsString, IsNotEmpty, IsEnum, IsBoolean, IsOptional } from 'class-validator';

export class AssignOfficerDto {
  @IsString()
  @IsNotEmpty()
  officerId: string;

  @IsString()
  @IsOptional()
  @IsEnum(['field_officer', 'lead_officer', 'supervisor'])
  role?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
