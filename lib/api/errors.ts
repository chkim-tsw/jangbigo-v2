// ==================== Custom Error Classes ====================

export class AuthError extends Error {
  statusCode = 401
  constructor(message = "인증이 필요합니다") {
    super(message)
    this.name = "AuthError"
  }
}

export class ForbiddenError extends Error {
  statusCode = 403
  constructor(message = "권한이 없습니다") {
    super(message)
    this.name = "ForbiddenError"
  }
}

export class NotFoundError extends Error {
  statusCode = 404
  constructor(resource = "리소스") {
    super(`${resource}를 찾을 수 없습니다`)
    this.name = "NotFoundError"
  }
}

export class ValidationError extends Error {
  statusCode = 400
  constructor(message = "입력 데이터가 유효하지 않습니다") {
    super(message)
    this.name = "ValidationError"
  }
}

// ==================== Error Handler Wrapper ====================

export function withErrorHandling(
  handler: (req: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>
) {
  return async (req: Request, context: { params: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      return await handler(req, context)
    } catch (error) {
      console.error("API Error:", error)

      if (error instanceof AuthError) {
        return Response.json(
          { success: false, error: { message: error.message, code: "UNAUTHORIZED" } },
          { status: 401 }
        )
      }
      if (error instanceof ForbiddenError) {
        return Response.json(
          { success: false, error: { message: error.message, code: "FORBIDDEN" } },
          { status: 403 }
        )
      }
      if (error instanceof NotFoundError) {
        return Response.json(
          { success: false, error: { message: error.message, code: "NOT_FOUND" } },
          { status: 404 }
        )
      }
      if (error instanceof ValidationError) {
        return Response.json(
          { success: false, error: { message: error.message, code: "VALIDATION_ERROR" } },
          { status: 400 }
        )
      }

      // Service layer errors (throw new Error("..."))
      if (error instanceof Error) {
        return Response.json(
          { success: false, error: { message: error.message, code: "BAD_REQUEST" } },
          { status: 400 }
        )
      }

      return Response.json(
        { success: false, error: { message: "서버 오류가 발생했습니다", code: "INTERNAL_SERVER_ERROR" } },
        { status: 500 }
      )
    }
  }
}
