import { apiClient } from './client';

export interface AssetType {
  id: string;
  code: string;
  name: string;
  description?: string;
  iconName?: string;
  colorHex?: string;
  isActive: boolean;
}

export interface Asset {
  id: string;
  assetCode: string;
  assetTypeId: string;
  assetType?: AssetType;
  projectId?: string;
  name?: string;
  description?: string;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  altitudeM?: number;
  address?: string;
  village?: string;
  ward?: string;
  district?: string;
  region?: string;
  status: string;
  condition?: string;
  installationDate?: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  specifications?: Record<string, any>;
  qrCodeData?: string;
  registeredByUserId: string;
  registeredAt: string;
  updatedAt: string;
  localId?: string;
  isSynced: boolean;
}

export const assetsApi = {
  getAssets: async (projectId?: string) => {
    const params = projectId ? { projectId } : {};
    const response = await apiClient.get<Asset[]>('/assets', { params });
    return response.data;
  },

  getAssetTypes: async () => {
    const response = await apiClient.get<AssetType[]>('/assets/types');
    return response.data;
  },

  getAsset: async (id: string) => {
    const response = await apiClient.get<Asset>(`/assets/${id}`);
    return response.data;
  },

  getAssetByCode: async (code: string) => {
    const response = await apiClient.get<Asset>(`/assets/code/${code}`);
    return response.data;
  },

  getNearbyAssets: async (lat: number, lng: number, radius: number = 1000) => {
    const response = await apiClient.get<Asset[]>('/assets/nearby', {
      params: { lat, lng, radius },
    });
    return response.data;
  },

  createAsset: async (data: any) => {
    const response = await apiClient.post<Asset>('/assets', data);
    return response.data;
  },

  updateAsset: async (id: string, data: any) => {
    const response = await apiClient.patch<Asset>(`/assets/${id}`, data);
    return response.data;
  },

  deleteAsset: async (id: string) => {
    await apiClient.delete(`/assets/${id}`);
  },
};
