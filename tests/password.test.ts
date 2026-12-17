import { describe, expect, it } from 'vitest';
import { evaluatePassword, validatePasswordStrict } from '../shared/password';

describe('password complexity policy', () => {
  it('rejects numeric-only passwords and missing character categories', () => {
    for (const weak of [
      '12345678',
      '123456789012',
      'abcdefgh',
      'Abcdef12',
      'Abcdef!@',
      '123456!@',
      'Ab1!a',
      'Aa1!Aa1!',
      'A1!aaaaa',
      ' Alice!2026',
    ]) {
      expect(validatePasswordStrict(weak, { email: 'alice@example.invalid', firstName: 'Alice' }).ok).toBe(false);
    }
  });

  it('rejects personal info or predictable words inside passwords', () => {
    expect(validatePasswordStrict('Alice2026!', { firstName: 'Alice', email: 'bob@example.invalid' }).ok).toBe(false);
    expect(validatePasswordStrict('Dupont#99', { lastName: 'Dupont', email: 'test@example.invalid' }).ok).toBe(false);
    expect(validatePasswordStrict('Banker@123', { email: 'banker@example.invalid' }).ok).toBe(false);
    expect(validatePasswordStrict('SecureBank1!', { email: 'test@example.invalid' }).ok).toBe(false);
  });

  it('accepts strong 8+ character passwords with letters, digits, and special characters', () => {
    for (const strong of ['Kmer#2026', 'V3r1f-Lab!2026#', 'MonCoffre_99!', 'Éclair7@Lab']) {
      const result = evaluatePassword(strong, { email: 'amina@example.invalid', firstName: 'Amina', lastName: 'Njoya' });
      expect(result.valid).toBe(true);
      expect(result.checks.minLength).toBe(true);
      expect(result.checks.hasLetter).toBe(true);
      expect(result.checks.hasDigit).toBe(true);
      expect(result.checks.hasSpecial).toBe(true);
    }
  });
});
