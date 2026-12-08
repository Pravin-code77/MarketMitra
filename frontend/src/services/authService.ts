import { api } from './api.js';
import { User, ApiResponse } from '../types/index.js';

export interface AuthResponseData {
  token: string;
  user: User;
}

export const authService = {
  async register(data: {
    name: string;
    email: string;
    password: string;
    businessName?: string;
    phone?: string;
  }): Promise<AuthResponseData> {
    const res = await api.post<ApiResponse<AuthResponseData>>('/auth/register', data);
    return res.data.data;
  },

  async login(data: { email: string; password: string }): Promise<AuthResponseData> {
    const res = await api.post<ApiResponse<AuthResponseData>>('/auth/login', data);
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      await api.post('/auth/logout');
    } finally {
      localStorage.removeItem('marketmitra_token');
      localStorage.removeItem('marketmitra_user');
    }
  },

  async getMe(): Promise<User> {
    const res = await api.get<ApiResponse<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },
};
