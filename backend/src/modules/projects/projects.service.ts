import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project, ProjectOfficer, User } from '../../database/entities';
import { CreateProjectDto } from './dto/create-project.dto';
import { AssignOfficerDto } from './dto/assign-officer.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
    @InjectRepository(ProjectOfficer)
    private readonly projectOfficersRepository: Repository<ProjectOfficer>,
  ) {}

  async create(createProjectDto: CreateProjectDto, createdByUserId: string): Promise<Project> {
    const existing = await this.projectsRepository.findOne({
      where: { projectCode: createProjectDto.projectCode },
    });

    if (existing) {
      throw new ConflictException(`Project with code ${createProjectDto.projectCode} already exists`);
    }

    const project = this.projectsRepository.create({
      ...createProjectDto,
      createdByUserId,
    });

    return this.projectsRepository.save(project);
  }

  async findAll(): Promise<Project[]> {
    return this.projectsRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({
      where: { id },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  async update(id: string, updateProjectDto: Partial<CreateProjectDto>): Promise<Project> {
    const project = await this.findOne(id);
    Object.assign(project, updateProjectDto);
    return this.projectsRepository.save(project);
  }

  async remove(id: string): Promise<void> {
    const project = await this.findOne(id);
    await this.projectsRepository.softRemove(project);
  }

  // Find all projects assigned to a specific officer (for Flutter sync/download)
  async findAssignedToOfficer(officerId: string): Promise<Project[]> {
    const assignments = await this.projectOfficersRepository.find({
      where: { officerId, isActive: true },
      relations: { project: true },
    });
    return assignments.map((a) => a.project);
  }

  // Project Officer assignment actions
  async assignOfficer(projectId: string, assignOfficerDto: AssignOfficerDto, assignedBy: string): Promise<ProjectOfficer> {
    await this.findOne(projectId); // verify project exists

    const { officerId, role, isActive } = assignOfficerDto;

    const existing = await this.projectOfficersRepository.findOne({
      where: { projectId, officerId },
    });

    if (existing) {
      existing.role = role || existing.role;
      existing.isActive = isActive !== undefined ? isActive : existing.isActive;
      existing.assignedBy = assignedBy;
      return this.projectOfficersRepository.save(existing);
    }

    const assignment = this.projectOfficersRepository.create({
      projectId,
      officerId,
      role: role || 'field_officer',
      isActive: isActive !== undefined ? isActive : true,
      assignedBy,
    });

    return this.projectOfficersRepository.save(assignment);
  }

  async removeOfficer(projectId: string, officerId: string): Promise<void> {
    const assignment = await this.projectOfficersRepository.findOne({
      where: { projectId, officerId },
    });

    if (!assignment) {
      throw new NotFoundException(`Officer assignment not found for Project ${projectId}`);
    }

    await this.projectOfficersRepository.remove(assignment);
  }

  async getOfficers(projectId: string): Promise<any[]> {
    return this.projectOfficersRepository.find({
      where: { projectId },
      relations: { officer: true },
    });
  }
}
