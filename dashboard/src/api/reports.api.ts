import { apiClient } from './client';

export interface ReportsSummary {
  totalAssets: number;
  completedInspections: number;
  activeAiFlags: number;
  activeOfficersCount: number;
  conditionBreakdown: {
    good: number;
    fair: number;
    poor: number;
    critical: number;
  };
  aiValidationBreakdown: {
    pending: number;
    validated: number;
    flagged: number;
    skipped: number;
  };
  officers: Array<{
    id: string;
    fullName: string;
    email: string;
    lastLoginAt?: string;
    lastSyncAt?: string;
    inspectionsCount: number;
    assetsCount: number;
  }>;
}

export const reportsApi = {
  getSummary: async (projectId?: string): Promise<ReportsSummary> => {
    const params = projectId ? { projectId } : {};
    const response = await apiClient.get<ReportsSummary>('/reports/summary', { params });
    return response.data;
  },

  getGeoJson: async (projectId?: string): Promise<any> => {
    const params = projectId ? { projectId } : {};
    const response = await apiClient.get<any>('/reports/geojson', { params });
    return response.data;
  },

  downloadCsv: async (projectId?: string): Promise<Blob> => {
    const params = projectId ? { projectId } : {};
    const response = await apiClient.get('/reports/csv', {
      params,
      responseType: 'blob',
    });
    return response.data;
  }
};
