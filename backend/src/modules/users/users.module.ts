import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { NotificationsService } from './notifications.service';
import { UsersController } from './users.controller';
import { User, Role, UserRole, AuditLog } from '../../database/entities';

@Module({
  imports: [TypeOrmModule.forFeature([User, Role, UserRole, AuditLog])],
  controllers: [UsersController],
  providers: [UsersService, NotificationsService],
  exports: [UsersService, NotificationsService],
})
export class UsersModule {}
