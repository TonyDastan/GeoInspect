import { apiClient } from './client';

export interface User {
  id: string;
  employeeNumber: string;
  fullName: string;
  email: string;
  phone?: string;
  isActive: boolean;
  region?: string;
  roles: string[];
}

export interface CreateUserPayload {
  employeeNumber: string;
  fullName: string;
  email: string;
  phone?: string;
  password?: string;
  region?: string;
  roles: string[];
}

export const usersApi = {
  getUsers: async () => {
    // Falls back to /users endpoint
    const response = await apiClient.get<User[]>('/users');
    return response.data;
  },
  createUser: async (payload: CreateUserPayload) => {
    const response = await apiClient.post<User>('/users', payload);
    return response.data;
  },
  updateUser: async (id: string, payload: Partial<CreateUserPayload> & { isActive?: boolean }) => {
    const response = await apiClient.patch<User>(`/users/${id}`, payload);
    return response.data;
  },
  getAuditLogs: async () => {
    const response = await apiClient.get<AuditLog[]>('/users/audit-logs');
    return response.data;
  },
  sendNotification: async (userId: string, title: string, body: string) => {
    const response = await apiClient.post<{ success: boolean }>(`/users/${userId}/notify`, { title, body });
    return response.data;
  },
};

export interface AuditLog {
  id: string;
  userId?: string;
  user?: User;
  action: string;
  entityType: string;
  entityId?: string;
  oldValue?: any;
  newValue?: any;
  ipAddress?: string;
  deviceId?: string;
  userAgent?: string;
  createdAt: string;
}
