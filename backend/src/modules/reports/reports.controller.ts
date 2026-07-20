import { Controller, Get, Query, UseGuards, Res } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('summary')
  async getSummary(@Query('projectId') projectId?: string) {
    return this.reportsService.getSummary(projectId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('geojson')
  async getGeoJson(@Query('projectId') projectId?: string) {
    return this.reportsService.getGeoJson(projectId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('csv')
  async getCsv(
    @Res() res: any,
    @Query('projectId') projectId?: string,
  ) {
    const csvContent = await this.reportsService.getCsv(projectId);
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=geoinspect-assets-${projectId || 'all'}-${Date.now()}.csv`);
    
    return res.status(200).send(csvContent);
  }
}
