import { Request } from 'express';
import { UserRole } from '@prisma/client';

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

export interface UserResponse {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}
