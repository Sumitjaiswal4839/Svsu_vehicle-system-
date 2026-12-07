import { describe, expect, it } from 'vitest';
import { sanitizeString } from './sanitize';

describe('sanitizeString', () => {
  it('strips HTML tags and script blocks while preserving normal text', () => {
    expect(sanitizeString('  <b>Aarav</b> <script>alert(1)</script>Sharma  ')).toBe(
      'Aarav Sharma'
    );
  });

  it('truncates to 500 characters', () => {
    expect(sanitizeString('a'.repeat(600)).length).toBe(500);
  });
});
