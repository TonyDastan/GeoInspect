import { apiClient } from './client';
import type { Project } from './projects.api';
import type { Asset } from './assets.api';

export interface Task {
  id: string;
  projectId: string;
  project?: Project;
  assignedToUserId: string;
  assignedToUser?: {
    id: string;
    fullName: string;
    email: string;
    employeeNumber?: string;
  };
  assignedByUserId: string;
  assignedByUser?: {
    id: string;
    fullName: string;
    email: string;
  };
  title: string;
  description?: string;
  taskType: string;
  assetId?: string;
  asset?: Asset;
  area?: any;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  dueDate?: string;
  completedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskPayload {
  projectId: string;
  assignedToUserId: string;
  title: string;
  description?: string;
  taskType?: string;
  assetId?: string;
  priority?: string;
  dueDate?: string;
  notes?: string;
}

export interface UpdateTaskStatusPayload {
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
}

export const tasksApi = {
  getTasks: async (filters?: { projectId?: string; assignedToUserId?: string; status?: string }) => {
    const response = await apiClient.get<Task[]>('/tasks', { params: filters });
    return response.data;
  },

  getTask: async (id: string) => {
    const response = await apiClient.get<Task>(`/tasks/${id}`);
    return response.data;
  },

  createTask: async (data: CreateTaskPayload) => {
    const response = await apiClient.post<Task>('/tasks', data);
    return response.data;
  },

  updateStatus: async (id: string, data: UpdateTaskStatusPayload) => {
    const response = await apiClient.patch<Task>(`/tasks/${id}/status`, data);
    return response.data;
  },

  deleteTask: async (id: string) => {
    const response = await apiClient.delete(`/tasks/${id}`);
    return response.data;
  },
};
