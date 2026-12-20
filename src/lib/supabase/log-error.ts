type SupabaseErrorDetails = {
  code?: string;
  message?: string;
};

export function logSupabaseError(operation: string, error: unknown) {
  if (error && typeof error === "object") {
    const details = error as SupabaseErrorDetails;
    console.error(`[Daily Service Hisab] ${operation}`, {
      code: details.code ?? "UNKNOWN",
      message: details.message ?? String(error),
    });
    return;
  }

  console.error(`[Daily Service Hisab] ${operation}`, {
    code: "UNKNOWN",
    message: error instanceof Error ? error.message : String(error),
  });
}
