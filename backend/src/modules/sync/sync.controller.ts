import { Controller, Post, Get, Body, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SyncService } from './sync.service';
import { SyncPushDto } from './dto/sync-push.dto';

@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  // Push local batch updates
  @UseGuards(JwtAuthGuard)
  @Post('push')
  async push(
    @Body() dto: SyncPushDto,
    @CurrentUser() user: any,
  ) {
    console.log(`📥 Sync push received — userId: ${user?.id}, assets: ${dto.assets?.length ?? 0}, inspections: ${dto.inspections?.length ?? 0}`);
    if (dto.assets?.length) {
      console.log(`   First asset sample:`, JSON.stringify(dto.assets[0]));
    }
    return this.syncService.push(dto, user.id);
  }

  // Pull delta updates since lastSyncedAt
  @UseGuards(JwtAuthGuard)
  @Get('pull')
  async pull(
    @Query('lastSyncedAt') lastSyncedAt?: string,
    @CurrentUser() user?: any,
  ) {
    return this.syncService.pull(lastSyncedAt, user);
  }
}
