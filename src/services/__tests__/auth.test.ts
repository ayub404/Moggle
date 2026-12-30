import { beforeEach, describe, expect, it } from 'vitest';
import { authService, AuthError } from '../auth';

beforeEach(() => {
  localStorage.clear();
});

describe('authService (local V1 persistence)', () => {
  it('signs up a real local account and persists the session', async () => {
    const user = await authService.signup('Kid@Example.com', 'secret6');
    expect(user.email).toBe('kid@example.com');
    expect(user.isGuest).toBe(false);
    expect(authService.getCurrentUser()?.id).toBe(user.id);

    await authService.logout();
    expect(authService.getCurrentUser()).toBeNull();

    const loggedIn = await authService.login('kid@example.com', 'secret6');
    expect(loggedIn.id).toBe(user.id);
  });

  it('rejects duplicate sign-up and wrong passwords', async () => {
    await authService.signup('a@b.com', 'secret6');
    await expect(authService.signup('a@b.com', 'secret6')).rejects.toBeInstanceOf(AuthError);
    await authService.logout();
    await expect(authService.login('a@b.com', 'wrong-pass')).rejects.toBeInstanceOf(AuthError);
    await expect(authService.login('ghost@b.com', 'secret6')).rejects.toBeInstanceOf(AuthError);
  });

  it('never stores the plain password', async () => {
    await authService.signup('c@d.com', 'hunter22');
    const raw = localStorage.getItem('facemetric.auth.users.v1') ?? '';
    expect(raw).not.toContain('hunter22');
  });

  it('continues as guest with a persisted guest session until logout', async () => {
    const guest = await authService.continueAsGuest();
    expect(guest.isGuest).toBe(true);
    expect(authService.getCurrentUser()?.id).toBe(guest.id);
    expect((await authService.continueAsGuest()).id).toBe(guest.id);
    await authService.logout();
    expect(authService.getCurrentUser()).toBeNull();
  });

  it('clears local accounts when all local data is deleted', async () => {
    await authService.signup('wipe@example.com', 'secret6');
    expect(authService.getCurrentUser()?.email).toBe('wipe@example.com');
    await authService.clearLocalAuth();
    expect(authService.getCurrentUser()).toBeNull();
    await expect(authService.login('wipe@example.com', 'secret6')).rejects.toBeInstanceOf(AuthError);
  });
});
