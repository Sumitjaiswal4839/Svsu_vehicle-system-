/**
 * Sanitizes a plain-text string input by stripping script/style blocks,
 * HTML tags, and control characters, trimming whitespace, and limiting length to 500 characters.
 * Implemented without DOM/jsdom so serverless routes never fail at module load.
 */
export function sanitizeString(input: string): string {
  return input
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, 500);
}
