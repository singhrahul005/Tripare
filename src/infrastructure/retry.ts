export interface RetryOptions {
  attempts: number;
  delayMs: number;
  onError?: (error: unknown, attempt: number) => void;
}

export async function retry(task: () => Promise<void>, options: RetryOptions): Promise<void> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= options.attempts; attempt += 1) {
    try {
      await task();
      return;
    } catch (error) {
      lastError = error;
      options.onError?.(error, attempt);
      if (attempt < options.attempts) {
        await new Promise((resolve) => {
          setTimeout(resolve, options.delayMs);
        });
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Retry attempts exhausted');
}
