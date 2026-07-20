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
  ParseBoolPipe,
} from '@nestjs/common';
import { SurveysService } from './surveys.service';
import { CreateSurveyFormDto } from './dto/create-survey-form.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('surveys')
export class SurveysController {
  constructor(private readonly surveysService: SurveysService) {}

  @Roles('admin', 'supervisor')
  @Post()
  create(@Body() createSurveyFormDto: CreateSurveyFormDto, @CurrentUser() user) {
    return this.surveysService.create(createSurveyFormDto, user.id);
  }

  @Get()
  findAll(
    @Query('assetTypeId') assetTypeId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const activeFilter = isActive !== undefined ? isActive === 'true' : undefined;
    return this.surveysService.findAll(assetTypeId, activeFilter);
  }

  @Get('default/:assetTypeId')
  findDefault(@Param('assetTypeId') assetTypeId: string) {
    return this.surveysService.findDefaultByAssetType(assetTypeId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.surveysService.findOne(id);
  }

  @Roles('admin', 'supervisor')
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSurveyFormDto: Partial<CreateSurveyFormDto>) {
    return this.surveysService.update(id, updateSurveyFormDto);
  }

  @Roles('admin')
  @Delete(':id')
  deactivate(@Param('id') id: string) {
    return this.surveysService.deactivate(id);
  }
}
