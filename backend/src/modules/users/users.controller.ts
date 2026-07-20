import { Controller, Get, Post, Body, Param, UseGuards, Patch } from '@nestjs/common';
import { UsersService } from './users.service';
import { NotificationsService } from './notifications.service';
import { CreateUserDto } from './dto/create-user.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll() {
    return this.usersService.findAll();
  }

  @UseGuards(JwtAuthGuard)
  @Post('device-token')
  async registerDeviceToken(
    @Body('token') token: string,
    @CurrentUser() user: any,
  ) {
    await this.usersService.updateDeviceToken(user.id, token);
    return { success: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get('audit-logs')
  getAuditLogs() {
    return this.usersService.getAuditLogs();
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/notify')
  async sendSimulatedNotification(
    @Param('id') userId: string,
    @Body('title') title: string,
    @Body('body') body: string,
  ) {
    const success = await this.notificationsService.sendPushNotification(userId, title, body);
    return { success };
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateUserDto: any) {
    return this.usersService.update(id, updateUserDto);
  }
}
