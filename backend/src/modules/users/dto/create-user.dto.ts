import { IsString, IsEmail, IsOptional, IsNotEmpty, Length, Matches } from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @Length(4, 50)
  employeeNumber: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 255)
  fullName: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  @Matches(/^\+?[0-9]{10,15}$/, { message: 'Phone number must be a valid national or international format' })
  phone?: string;

  @IsString()
  @IsNotEmpty()
  @Length(6, 100)
  password: string;

  @IsString()
  @IsOptional()
  region?: string;

  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  roles: string[]; // e.g. ['field_officer', 'supervisor']
}
