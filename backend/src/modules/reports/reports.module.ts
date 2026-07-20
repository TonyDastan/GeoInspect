import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { Project, Asset, InspectionRecord, AIFlag, User } from '../../database/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Project, Asset, InspectionRecord, AIFlag, User])
  ],
  controllers: [ReportsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
