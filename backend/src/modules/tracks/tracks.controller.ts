import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { TracksService } from './tracks.service';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';

@ApiTags('GPS Tracks')
@ApiBearerAuth()
@Controller('tracks')
export class TracksController {
  constructor(private readonly tracksService: TracksService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: 'Upload and save officer GPS tracking logs' })
  @ApiResponse({ status: 201, description: 'GPS Track successfully saved.' })
  async uploadTrack(
    @Body() data: any,
    @CurrentUser() user: any,
  ) {
    return this.tracksService.uploadTrack(user.id, data);
  }
}
