import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { 
  Asset, 
  InspectionRecord, 
  Project, 
  AssetType, 
  SurveyForm,
  Photo,
  VoiceNote,
  AIFlag
} from '../../database/entities';

import { BullModule } from '@nestjs/bullmq';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Asset, 
      InspectionRecord, 
      Project, 
      AssetType, 
      SurveyForm,
      Photo,
      VoiceNote,
      AIFlag
    ]),
    BullModule.registerQueue({
      name: 'ai-validation',
    }),
  ],
  controllers: [SyncController],
  providers: [SyncService],
  exports: [SyncService],
})
export class SyncModule {}
