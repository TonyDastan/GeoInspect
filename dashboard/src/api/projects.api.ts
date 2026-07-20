import { apiClient } from './client';

export interface Project {
  id: string;
  projectCode: string;
  name: string;
  description?: string;
  region: string;
  district?: string;
  ward?: string;
  status: string;
  startDate?: string;
  endDate?: string;
  targetPoles?: number;
  targetTransformers?: number;
  targetKmLines?: number;
  boundary?: any; // GeoJSON Polygon
  centroid?: any; // GeoJSON Point
  createdAt: string;
  updatedAt: string;
}

export interface AssignOfficerDto {
  officerId: string;
  role?: string;
  isActive?: boolean;
}

export interface ProjectOfficer {
  projectId: string;
  officerId: string;
  role: string;
  isActive: boolean;
  officer?: {
    id: string;
    fullName: string;
    employeeNumber: string;
    email: string;
  };
}

export const projectsApi = {
  getProjects: async () => {
    const response = await apiClient.get<Project[]>('/projects');
    return response.data;
  },

  getAssignedProjects: async () => {
    const response = await apiClient.get<Project[]>('/projects/assigned');
    return response.data;
  },

  getProject: async (id: string) => {
    const response = await apiClient.get<Project>(`/projects/${id}`);
    return response.data;
  },

  createProject: async (data: Partial<Project>) => {
    const response = await apiClient.post<Project>('/projects', data);
    return response.data;
  },

  updateProject: async (id: string, data: Partial<Project>) => {
    const response = await apiClient.patch<Project>(`/projects/${id}`, data);
    return response.data;
  },

  deleteProject: async (id: string) => {
    await apiClient.delete(`/projects/${id}`);
  },

  getOfficers: async (projectId: string) => {
    const response = await apiClient.get<ProjectOfficer[]>(`/projects/${projectId}/officers`);
    return response.data;
  },

  assignOfficer: async (projectId: string, data: AssignOfficerDto) => {
    const response = await apiClient.post<ProjectOfficer>(`/projects/${projectId}/officers`, data);
    return response.data;
  },

  removeOfficer: async (projectId: string, userId: string) => {
    await apiClient.delete(`/projects/${projectId}/officers/${userId}`);
  },
};
