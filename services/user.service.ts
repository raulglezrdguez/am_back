import User, { USER_ROLES, USER_STATUSES } from "../models/user.model.ts";
import { UPDATE_OPTS } from "./utils.ts";
import type { CreateUserInput } from "../types/user.d.ts";
import { badInput, notFound } from "../errors/appError.ts";

export const createUser = async (input: CreateUserInput) =>
  // Solo perfil: las credenciales viven en Firebase. No hay password.
  await User.create(input);
export const findByEmail = async (email: string) =>
  await User.findOne({ email }).lean();
export const listUsers = async () => await User.find({}).lean();
export const getUserById = async (id: string) => await User.findById(id).lean();
export const updateUser = async (
  id: string,
  input: Partial<CreateUserInput>,
) => {
  // role/status tienen sus propios endpoints; la contraseña se gestiona en
  // Firebase y nunca pasa por aquí.
  const user = await User.findByIdAndUpdate(id, input, UPDATE_OPTS);
  if (!user) throw notFound("Resource not found");
  return user;
};

export const updateUserRole = async (id: string, role: number) => {
  if (!USER_ROLES.includes(role as any)) {
    throw badInput("Invalid input");
  }
  const user = await User.findByIdAndUpdate(id, { role }, UPDATE_OPTS);
  if (!user) throw notFound("Resource not found");
  return user;
};

export const updateUserStatus = async (id: string, status: number) => {
  if (!USER_STATUSES.includes(status as any)) {
    throw badInput("Invalid input");
  }
  const user = await User.findByIdAndUpdate(id, { status }, UPDATE_OPTS);
  if (!user) throw notFound("Resource not found");
  return user;
};

export const deleteUser = async (id: string) =>
  await User.findByIdAndDelete(id);
