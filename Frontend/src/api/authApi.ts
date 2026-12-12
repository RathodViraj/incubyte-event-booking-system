import type {
  LoginRequest,
  LoginResponseData,
  RegisterRequest,
  RegisterResponseData,
} from '../types/api';
import { apiRequest } from './client';

export const authApi = {
  register(payload: RegisterRequest): Promise<RegisterResponseData> {
    return apiRequest<RegisterResponseData>('/auth/register', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  login(payload: LoginRequest): Promise<LoginResponseData> {
    return apiRequest<LoginResponseData>('/auth/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  adminLogin(payload: LoginRequest): Promise<LoginResponseData> {
    return apiRequest<LoginResponseData>('/auth/admin/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },

  staffLogin(payload: LoginRequest): Promise<LoginResponseData> {
    return apiRequest<LoginResponseData>('/auth/staff/login', {
      method: 'POST',
      body: payload,
      auth: false,
    });
  },
};
