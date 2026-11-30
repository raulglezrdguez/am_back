export type CreateUserInput = {
  name: string;
  email: string;
  firebaseUid?: string;
  displayName?: string | null;
  photoURL?: string | null;
  provider?: "password" | "google.com";
  emailVerified?: boolean;
};

export type UpdateUserInput = {
  name?: string;
  email?: string;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
};

export type User = {
  id: string;
  name: string;
  email: string;
  role: number;
  status: number;
  firebaseUid?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  provider?: string;
  emailVerified?: boolean;
  lastLogin?: string | null;
  createdAt?: string;
  updatedAt?: string;
};
