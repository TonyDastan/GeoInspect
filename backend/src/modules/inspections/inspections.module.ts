import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InspectionsController } from './inspections.controller';
import { InspectionsService } from './inspections.service';
import { InspectionRecord, SurveyResponse, Photo, VoiceNote, AIFlag } from '../../database/entities';
import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InspectionRecord, 
      SurveyResponse, 
      Photo, 
      VoiceNote,
      AIFlag,
    ]),
    BullModule.registerQueue({
      name: 'ai-validation',
    }),
  ],
  controllers: [InspectionsController],
  providers: [InspectionsService],
  exports: [InspectionsService],
})
export class InspectionsModule {}
