import { api } from './api.js';
import { Product, DashboardStats, ApiResponse, Pagination } from '../types/index.js';

export interface ProductListResponse {
  products: Product[];
  pagination: Pagination;
}

export const productService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const res = await api.get<ApiResponse<DashboardStats>>('/products/stats/summary');
    return res.data.data;
  },

  async getProducts(params?: {
    status?: string;
    language?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<ProductListResponse> {
    const res = await api.get<ApiResponse<ProductListResponse>>('/products', { params });
    return res.data.data;
  },

  async getProductById(id: string): Promise<Product> {
    const res = await api.get<ApiResponse<Product>>(`/products/${id}`);
    return res.data.data;
  },

  async createProduct(data: Partial<Product>): Promise<Product> {
    const res = await api.post<ApiResponse<Product>>('/products', data);
    return res.data.data;
  },

  async updateProduct(id: string, data: Partial<Product>): Promise<Product> {
    const res = await api.patch<ApiResponse<Product>>(`/products/${id}`, data);
    return res.data.data;
  },

  async approveProduct(id: string, data?: Partial<Product> & { note?: string }): Promise<Product> {
    const res = await api.patch<ApiResponse<Product>>(`/products/${id}/approve`, data || {});
    return res.data.data;
  },

  async rejectProduct(id: string, reason?: string): Promise<Product> {
    const res = await api.patch<ApiResponse<Product>>(`/products/${id}/reject`, { reason });
    return res.data.data;
  },

  async deleteProduct(id: string): Promise<void> {
    await api.delete(`/products/${id}`);
  },
};
