import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ValidationService } from './validation.service';

@Controller('validation')
export class ValidationController {
  constructor(private readonly validationService: ValidationService) {}

  @UseGuards(JwtAuthGuard)
  @Get('flags')
  async getUnresolvedFlags() {
    return this.validationService.getUnresolvedFlags();
  }

  @UseGuards(JwtAuthGuard)
  @Post('flags/:id/resolve')
  async resolveFlag(
    @Param('id') id: string,
    @Body('notes') notes: string,
    @CurrentUser() user: any,
  ) {
    return this.validationService.resolveFlag(id, user.id, notes);
  }
}
