import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Query,
  ParseFloatPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { AssetsService } from './assets.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('assets')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Roles('admin', 'supervisor', 'field_officer')
  @Post()
  create(@Body() createAssetDto: CreateAssetDto, @CurrentUser() user) {
    return this.assetsService.create(createAssetDto, user.id);
  }

  @Get('types')
  getAssetTypes() {
    return this.assetsService.getAssetTypes();
  }

  @Get('nearby')
  findNearby(
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
    @Query('radius', new DefaultValuePipe(1000), ParseFloatPipe) radius: number,
  ) {
    return this.assetsService.findNearby(lat, lng, radius);
  }

  @Get('code/:code')
  findByCode(@Param('code') code: string) {
    return this.assetsService.findByCode(code);
  }

  @Get()
  findAll(@Query('projectId') projectId?: string) {
    return this.assetsService.findAll(projectId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.assetsService.findOne(id);
  }

  @Roles('admin', 'supervisor', 'field_officer')
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAssetDto: Partial<CreateAssetDto>) {
    return this.assetsService.update(id, updateAssetDto);
  }

  @Roles('admin', 'manager')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.assetsService.remove(id);
  }
}
