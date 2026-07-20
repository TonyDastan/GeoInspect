import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TracksController } from './tracks.controller';
import { TracksService } from './tracks.service';
import { GPSTrack, GPSTrackPoint } from '../../database/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([GPSTrack, GPSTrackPoint])
  ],
  controllers: [TracksController],
  providers: [TracksService],
  exports: [TracksService],
})
export class TracksModule {}
