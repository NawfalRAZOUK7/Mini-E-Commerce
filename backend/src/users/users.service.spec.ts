import { UnauthorizedException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { type User, UserRole } from './user.entity';
import { UsersService } from './users.service';

describe('UsersService.findActor', () => {
  let findOneBy: jest.Mock;
  let service: UsersService;

  beforeEach(() => {
    findOneBy = jest.fn();
    service = new UsersService({ findOneBy } as unknown as Repository<User>);
  });

  it('reads the role and the association from the database', async () => {
    findOneBy.mockResolvedValue({
      id: 4,
      role: UserRole.MANAGER,
      associationId: 2,
    } as User);

    await expect(service.findActor(4)).resolves.toEqual({
      id: 4,
      role: UserRole.MANAGER,
      associationId: 2,
    });
    expect(findOneBy).toHaveBeenCalledWith({ id: 4 });
  });

  it('refuses a token whose account was deleted (401)', async () => {
    findOneBy.mockResolvedValue(null);

    await expect(service.findActor(99)).rejects.toThrow(UnauthorizedException);
  });
});
