import promptSync from "prompt-sync";
import moment from "moment";
import type { Gender } from "./api";

const prompt = promptSync({ sigint: true });

/**
 * Get value from environment variable or prompt user.
 * Masks credential values in output.
 */
export function getEnvOrPrompt(envKey: string, promptText: string): string {
  const envValue = process.env[envKey];
  if (envValue) {
    const displayValue = isSensitiveEnvKey(envKey) ? "[REDACTED]" : envValue;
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
    
    if (input.trim().toLowerCase() === "q") {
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
      const displayValue = isSensitiveEnvKey(envKey) ? "[REDACTED]" : envValue;
      console.log(`📌 [ENV] ${envKey} = ${displayValue}`);
      return result;
    }
    const displayValue = isSensitiveEnvKey(envKey) ? "[REDACTED]" : envValue;
    console.log(`⚠️ [ENV] ${envKey} geçersiz değer: ${displayValue}`);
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
  if (/^\+\d+$/.test(lower)) {
    const days = Number(lower.substring(1));
    if (days >= 1 && days <= 30) {
      return moment().add(days, "days").format("YYYY-MM-DD HH:mm:ss");
    }
    return null;
  }
  
  // Specific date: DD.MM.YYYY
  const parsed = moment(lower, "DD.MM.YYYY", true);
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
    const normalized = input.trim();
    if (!/^\d+$/.test(normalized)) {
      return null;
    }

    const num = Number(normalized);
    if (num < min || num > max) {
      return null;
    }
    return num;
  };
}

/** Empty gender input means no gender preference. */
export function validateGender(input: string): Gender | null {
  const gender = input.trim().toUpperCase();
  if (gender === "") {
    return "F";
  }
  if (gender === "E" || gender === "K" || gender === "F") {
    return gender;
  }
  return null;
}

function isSensitiveEnvKey(envKey: string): boolean {
  return envKey === "TC_KIMLIK" || envKey === "SIFRE";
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
