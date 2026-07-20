import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { InspectionRecord, AIFlag, Photo, Project, SurveyForm } from '../../database/entities';
import { ValidationService } from './validation.service';
import { ValidationProcessor } from './validation.processor';
import { ValidationController } from './validation.controller';
import { MediaModule } from '../media/media.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([InspectionRecord, AIFlag, Photo, Project, SurveyForm]),
    BullModule.registerQueue({
      name: 'ai-validation',
    }),
    MediaModule,
  ],
  controllers: [ValidationController],
  providers: [ValidationService, ValidationProcessor],
  exports: [ValidationService, BullModule],
})
export class ValidationModule {}
