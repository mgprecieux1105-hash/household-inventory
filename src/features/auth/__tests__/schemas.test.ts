import { describe, expect, it } from '@jest/globals';

import { resetPasswordSchema, signInSchema, signUpSchema, validate } from '../schemas';

describe('validation des formulaires d’authentification', () => {
  it('normalise l’e-mail (espaces, majuscules)', () => {
    const r = validate(signInSchema, { email: '  Lylia@Example.FR ', password: 'x' });
    expect(r.ok && r.data.email).toBe('lylia@example.fr');
  });

  it('refuse un e-mail invalide ou vide avec un message en français', () => {
    expect(validate(signInSchema, { email: 'pas-un-email', password: 'x' })).toEqual({
      ok: false,
      errors: { email: 'Adresse e-mail invalide.' },
    });
    const empty = validate(signInSchema, { email: '', password: '' });
    expect(empty.ok).toBe(false);
    if (!empty.ok) {
      expect(empty.errors.email).toBe('Saisissez votre adresse e-mail.');
      expect(empty.errors.password).toBe('Saisissez votre mot de passe.');
    }
  });

  const base = { displayName: 'Lylia', email: 'a@b.fr', password: 'motdepasse1', confirm: 'motdepasse1' };

  it('accepte une inscription valide', () => {
    expect(validate(signUpSchema, base).ok).toBe(true);
  });

  it.each([
    ['court1', 'Au moins 10 caractères.'],
    ['seulementdeslettres', 'Utilisez au moins une lettre et un chiffre.'],
    ['12345678901', 'Utilisez au moins une lettre et un chiffre.'],
    ['a1'.repeat(37), '72 caractères maximum.'],
  ])('refuse le mot de passe %s', (password, message) => {
    const r = validate(signUpSchema, { ...base, password, confirm: password });
    expect(r.ok ? null : r.errors.password).toBe(message);
  });

  it('exige une confirmation identique', () => {
    const r = validate(signUpSchema, { ...base, confirm: 'autrechose1' });
    expect(r.ok ? null : r.errors.confirm).toBe('Les mots de passe ne correspondent pas.');
    expect(validate(resetPasswordSchema, { password: 'motdepasse1', confirm: 'x' }).ok).toBe(false);
  });

  it('exige un nom affiché non vide', () => {
    const r = validate(signUpSchema, { ...base, displayName: '   ' });
    expect(r.ok ? null : r.errors.displayName).toBe('Indiquez votre prénom ou un pseudo.');
  });
});
