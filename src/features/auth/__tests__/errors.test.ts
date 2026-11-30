import { describe, expect, it } from '@jest/globals';

import { authErrorMessage, GENERIC_ERROR, NETWORK_ERROR } from '../errors';

describe('messages d’erreur d’authentification', () => {
  it('traduit les codes connus', () => {
    expect(authErrorMessage({ code: 'invalid_credentials', status: 400 })).toBe('E-mail ou mot de passe incorrect.');
    expect(authErrorMessage({ code: 'email_not_confirmed' })).toMatch(/Confirmez/);
  });

  it('détecte une coupure réseau', () => {
    expect(authErrorMessage({ name: 'AuthRetryableFetchError', status: 0 })).toBe(NETWORK_ERROR);
  });

  it('traite la limitation de débit', () => {
    expect(authErrorMessage({ status: 429 })).toMatch(/Trop de tentatives/);
  });

  it('ne montre jamais le message technique brut', () => {
    expect(authErrorMessage({ code: 'inconnu', message: 'pg error at line 3' })).toBe(GENERIC_ERROR);
    expect(authErrorMessage(null)).toBe(GENERIC_ERROR);
  });
});
