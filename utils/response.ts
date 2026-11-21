import type { Response } from "express";

import type { ErrorCode } from "../errors/errorCatalog.ts";

export type FieldIssue = { field: string; code: string };

export const ok = <T>(res: Response, data: T, message = "OK", status = 200) =>
  res.status(status).json({
    success: true,
    data,
    message,
  });

export const fail = (
  res: Response,
  status: number,
  message: string,
  code: ErrorCode,
  errors?: FieldIssue[],
) =>
  res.status(status).json({
    success: false,
    data: null,
    message,
    code,
    ...(errors && errors.length > 0 ? { errors } : {}),
  });
