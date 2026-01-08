export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  createdAt: Date;
}

export interface Document {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Comment {
  id: string;
  documentId: string;
  userId: string;
  content: string;
  sentimentScore?: number;
  createdAt: Date;
}

export interface Collaborator {
  documentId: string;
  userId: string;
  permission: 'view' | 'edit' | 'admin';
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}
