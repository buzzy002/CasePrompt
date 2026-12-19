import { PasswordHasher } from '@nestjs/authentication';
import type { UsersRepository } from '../users/users.repository.js';
import { CredentialsService } from './credentials.service.js';

describe('CredentialsService', () => {
  const hasher = new PasswordHasher({ logN: 10 });

  it('SEC-005: an unknown email is still checked, against a dummy hash', async () => {
    const users = {
      findCredentials: vi.fn().mockResolvedValue(null),
    } as unknown as UsersRepository;
    const verify = vi.spyOn(hasher, 'verify');
    const service = new CredentialsService(users, hasher);
    expect(await service.verify('nobody@test.local', 'password1')).toBeNull();
    expect(verify).toHaveBeenCalledWith('password1', undefined);
  });

  it('SEC-005: register stores a hash, never the password', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'u1' });
    const service = new CredentialsService(
      { create } as unknown as UsersRepository,
      hasher,
    );
    await service.register('ann@test.local', 'password1');
    const [, hash] = create.mock.calls[0] as [string, string];
    expect(hash).not.toContain('password1');
    expect(await hasher.verify('password1', hash)).toBe(true);
  });
});
