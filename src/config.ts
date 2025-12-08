import promptSync from "prompt-sync";
import moment from "moment";

const prompt = promptSync({ sigint: true });

/**
 * Get value from environment variable or prompt user.
 * Masks password values in output.
 */
export function getEnvOrPrompt(envKey: string, promptText: string): string {
  const envValue = process.env[envKey];
  if (envValue) {
    const displayValue = envKey === "SIFRE" ? "***" : envValue;
    console.log(`📌 [ENV] ${envKey} = ${displayValue}`);
    return envValue;
  }
  return prompt(promptText);
}

/**
 * Prompt with retry logic. Returns null if user chooses to exit.
 */
export function promptWithRetry<T>(
  promptText: string,
  validator: (input: string) => T | null,
  errorMessage: string
): T | null {
  while (true) {
    const input = prompt(promptText);
    
    if (input.toLowerCase() === "q") {
      console.log("Çıkış yapılıyor...");
      return null;
    }

    const result = validator(input);
    if (result !== null) {
      return result;
    }

    console.log(`❌ ${errorMessage}`);
    console.log("Tekrar deneyin veya çıkmak için 'Q' yazın.");
  }
}

/**
 * Get value from env or prompt with retry on invalid input.
 */
export function getEnvOrPromptWithRetry<T>(
  envKey: string,
  promptText: string,
  validator: (input: string) => T | null,
  errorMessage: string
): T | null {
  const envValue = process.env[envKey];
  
  if (envValue) {
    const result = validator(envValue);
    if (result !== null) {
      const displayValue = envKey === "SIFRE" ? "***" : envValue;
      console.log(`📌 [ENV] ${envKey} = ${displayValue}`);
      return result;
    }
    console.log(`⚠️ [ENV] ${envKey} geçersiz değer: ${envValue}`);
  }

  return promptWithRetry(promptText, validator, errorMessage);
}

/**
 * Parse date input. Supports:
 * - "bugün" or "today" → today
 * - "+N" → N days from today  
 * - "DD.MM.YYYY" → specific date
 */
export function parseDate(input: string, isEndDate: boolean = false): string | null {
  const lower = input.toLowerCase().trim();
  
  if (lower === "bugün" || lower === "today") {
    return moment().format("YYYY-MM-DD HH:mm:ss");
  }
  
  // Relative days: +5, +10, etc.
  if (lower.startsWith("+")) {
    const days = parseInt(lower.substring(1), 10);
    if (!isNaN(days) && days >= 1 && days <= 30) {
      return moment().add(days, "days").format("YYYY-MM-DD HH:mm:ss");
    }
    return null;
  }
  
  // Specific date: DD.MM.YYYY
  const parsed = moment(input, "DD.MM.YYYY", true);
  if (parsed.isValid()) {
    // For end date, set to end of day
    if (isEndDate) {
      return parsed.endOf("day").format("YYYY-MM-DD HH:mm:ss");
    }
    return parsed.startOf("day").format("YYYY-MM-DD HH:mm:ss");
  }
  
  return null;
}

/**
 * Validate number in range
 */
export function validateNumberInRange(min: number, max: number) {
  return (input: string): number | null => {
    const num = parseInt(input, 10);
    if (isNaN(num) || num < min || num > max) {
      return null;
    }
    return num;
  };
}

/**
 * Debug mode check
 */
export function isDebugMode(): boolean {
  return process.env.DEBUG === "true";
}

/**
 * CSV logging enabled check
 */
export function isCsvLoggingEnabled(): boolean {
  return process.env.LOG_CSV === "true";
}
