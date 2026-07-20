import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SurveysService } from './surveys.service';
import { SurveysController } from './surveys.controller';
import { SurveyForm, SurveyFormField, AssetType } from '../../database/entities';

@Module({
  imports: [TypeOrmModule.forFeature([SurveyForm, SurveyFormField, AssetType])],
  controllers: [SurveysController],
  providers: [SurveysService],
  exports: [SurveysService],
})
export class SurveysModule {}
