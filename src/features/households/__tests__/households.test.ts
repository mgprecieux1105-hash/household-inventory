import { describe, expect, it } from '@jest/globals';

import { serverErrorMessage } from '@/lib/server-errors';

import { buildInviteLink, parseInviteCode } from '../invite-link';
import { assignableRoles, canManageMembers, canRemove } from '../roles';

const CODE = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4';

describe('liens d’invitation', () => {
  it('place le code dans le fragment (jamais envoyé au serveur web)', () => {
    expect(buildInviteLink('https://x.app/', CODE)).toBe(`https://x.app/rejoindre#invitation=${CODE}`);
  });

  it('retrouve le code depuis un lien, un fragment, un paramètre ou le code seul', () => {
    expect(parseInviteCode(buildInviteLink('https://x.app', CODE))).toBe(CODE);
    expect(parseInviteCode(`#invitation=${CODE}`)).toBe(CODE);
    expect(parseInviteCode(`https://x.app/rejoindre?code=${CODE.toUpperCase()}`)).toBe(CODE);
    expect(parseInviteCode(`  ${CODE}  `)).toBe(CODE);
  });

  it('refuse ce qui n’est pas un code valide', () => {
    expect(parseInviteCode('')).toBeNull();
    expect(parseInviteCode(undefined)).toBeNull();
    expect(parseInviteCode('#code=123')).toBeNull();
    expect(parseInviteCode(`${CODE}00`)).toBeNull();
    expect(parseInviteCode('https://x.app/rejoindre#access_token=abc')).toBeNull();
  });
});

describe('règles de rôles (miroir de la base)', () => {
  it('n’attribue que des rôles inférieurs au sien, jamais propriétaire', () => {
    expect(assignableRoles('owner')).toEqual(['admin', 'member', 'viewer']);
    expect(assignableRoles('admin')).toEqual(['member', 'viewer']);
    expect(assignableRoles('member')).toEqual(['viewer']);
    expect(assignableRoles('viewer')).toEqual([]);
  });

  it('seuls propriétaire et administrateur gèrent les membres', () => {
    expect(canManageMembers('owner')).toBe(true);
    expect(canManageMembers('admin')).toBe(true);
    expect(canManageMembers('member')).toBe(false);
    expect(canManageMembers(undefined)).toBe(false);
  });

  it('retrait : jamais le propriétaire, soi-même toujours, sinon rang inférieur', () => {
    expect(canRemove('owner', 'me', { userId: 'me', role: 'owner' })).toBe(false);
    expect(canRemove('member', 'me', { userId: 'me', role: 'member' })).toBe(true);
    expect(canRemove('owner', 'me', { userId: 'x', role: 'admin' })).toBe(true);
    expect(canRemove('admin', 'me', { userId: 'x', role: 'admin' })).toBe(false);
    expect(canRemove('member', 'me', { userId: 'x', role: 'viewer' })).toBe(false);
  });
});

describe('messages d’erreur serveur', () => {
  it('affiche les messages rédigés par nos fonctions SQL', () => {
    expect(serverErrorMessage({ code: '42501', message: 'Invitation invalide ou expirée' })).toBe(
      'Invitation invalide ou expirée.',
    );
  });

  it('masque les erreurs techniques', () => {
    expect(serverErrorMessage({ code: '42P01', message: 'relation "x" does not exist' })).toMatch(/Une erreur/);
    expect(serverErrorMessage({ name: 'TypeError', message: 'Failed to fetch' })).toMatch(/injoignable/);
  });
});
