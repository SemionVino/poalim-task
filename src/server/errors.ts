/** An expected failure. The message is in Hebrew and safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(400, message);
  }
}

/** Used both for "does not exist" and "not yours", so that a response never reveals another branch's data. */
export class NotFoundError extends AppError {
  constructor(message = 'הפריט לא נמצא או שאינו נגיש לך.') {
    super(404, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}
