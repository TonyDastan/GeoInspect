import { 
  Controller, 
  Post, 
  Get, 
  Param, 
  Body, 
  Query, 
  UseGuards 
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { InspectionsService } from './inspections.service';
import { CreateInspectionDto, ReviewInspectionDto } from './dto/create-inspection.dto';

@Controller('inspections')
export class InspectionsController {
  constructor(private readonly inspectionsService: InspectionsService) {}

  // Field Officer submits inspection record
  @UseGuards(JwtAuthGuard)
  @Post()
  async create(
    @Body() createDto: CreateInspectionDto,
    @CurrentUser() user: any,
  ) {
    return this.inspectionsService.create(createDto, user.id);
  }

  // List inspections with query filters
  @UseGuards(JwtAuthGuard)
  @Get()
  async findAll(
    @Query('projectId') projectId?: string,
    @Query('officerId') officerId?: string,
    @Query('status') status?: string,
    @Query('assetId') assetId?: string,
  ) {
    return this.inspectionsService.findAll({
      projectId,
      officerId,
      status,
      assetId,
    });
  }

  // Get single inspection details (including media files)
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.inspectionsService.findOne(id);
  }

  // Supervisor reviews (approves/rejects/flags) inspection
  @UseGuards(JwtAuthGuard)
  @Post(':id/review')
  async review(
    @Param('id') id: string,
    @Body() reviewDto: ReviewInspectionDto,
    @CurrentUser() user: any,
  ) {
    return this.inspectionsService.review(id, reviewDto, user.id);
  }
}
