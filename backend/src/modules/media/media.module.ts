import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaService } from './media.service';
import { MediaController } from './media.controller';
import { Photo, VoiceNote } from '../../database/entities';

@Module({
  imports: [TypeOrmModule.forFeature([Photo, VoiceNote])],
  controllers: [MediaController],
  providers: [MediaService],
  exports: [MediaService],
})
export class MediaModule {}
