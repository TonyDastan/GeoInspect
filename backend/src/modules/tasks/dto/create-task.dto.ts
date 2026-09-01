import { IsUUID, IsNotEmpty, IsString, IsOptional, IsIn, IsDateString } from 'class-validator';

export class CreateTaskDto {
  @IsUUID()
  @IsNotEmpty()
  projectId: string;

  @IsUUID()
  @IsNotEmpty()
  assignedToUserId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @IsIn(['inspection', 'registration', 'survey', 're_inspection', 'maintenance'])
  taskType?: string;

  @IsUUID()
  @IsOptional()
  assetId?: string;

  @IsString()
  @IsOptional()
  @IsIn(['low', 'normal', 'high', 'urgent'])
  priority?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class UpdateTaskStatusDto {
  @IsString()
  @IsNotEmpty()
  @IsIn(['pending', 'in_progress', 'completed', 'cancelled'])
  status: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
