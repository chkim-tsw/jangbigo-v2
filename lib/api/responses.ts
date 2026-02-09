import type { ZodError } from "zod"

export function successResponse<T>(data: T, status = 200): Response {
  return Response.json({ success: true, data }, { status })
}

export function errorResponse(message: string, status = 400, code?: string): Response {
  return Response.json({ success: false, error: { message, code } }, { status })
}

export function validationErrorResponse(errors: ZodError): Response {
  return Response.json(
    {
      success: false,
      error: {
        message: "입력 데이터가 유효하지 않습니다",
        code: "VALIDATION_ERROR",
        details: errors.issues,
      },
    },
    { status: 400 }
  )
}
