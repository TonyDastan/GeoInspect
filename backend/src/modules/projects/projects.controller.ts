import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { AssignOfficerDto } from './dto/assign-officer.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Roles('admin', 'supervisor', 'manager')
  @Post()
  create(@Body() createProjectDto: CreateProjectDto, @CurrentUser() user) {
    return this.projectsService.create(createProjectDto, user.id);
  }

  @Get()
  findAll() {
    return this.projectsService.findAll();
  }

  // Route to get projects assigned specifically to the calling field officer (for Flutter sync)
  @Get('assigned')
  findAssigned(@CurrentUser() user) {
    return this.projectsService.findAssignedToOfficer(user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.projectsService.findOne(id);
  }

  @Roles('admin', 'supervisor', 'manager')
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateProjectDto: Partial<CreateProjectDto>) {
    return this.projectsService.update(id, updateProjectDto);
  }

  @Roles('admin', 'manager')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.projectsService.remove(id);
  }

  // Officer assignments routes
  @Roles('admin', 'supervisor', 'manager')
  @Post(':id/officers')
  assignOfficer(
    @Param('id') id: string,
    @Body() assignOfficerDto: AssignOfficerDto,
    @CurrentUser() user,
  ) {
    return this.projectsService.assignOfficer(id, assignOfficerDto, user.id);
  }

  @Roles('admin', 'supervisor', 'manager')
  @Delete(':id/officers/:userId')
  removeOfficer(@Param('id') id: string, @Param('userId') userId: string) {
    return this.projectsService.removeOfficer(id, userId);
  }

  @Roles('admin', 'supervisor', 'manager')
  @Get(':id/officers')
  getOfficers(@Param('id') id: string) {
    return this.projectsService.getOfficers(id);
  }
}
