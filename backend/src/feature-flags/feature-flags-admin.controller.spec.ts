import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/user.entity';
import { FeatureFlagsAdminController } from './feature-flags-admin.controller';
import type { FeatureFlagsAdminService } from './feature-flags-admin.service';

/** #237: the routes of the admin page are for admins and pass on who saves. */
describe('FeatureFlagsAdminController', () => {
  const admin = {
    findAll: jest.fn().mockResolvedValue([]),
    changes: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockResolvedValue({ key: 'reviews' }),
  };
  const controller = new FeatureFlagsAdminController(
    admin as unknown as FeatureFlagsAdminService,
  );

  it('is for admins only', () => {
    expect(
      new Reflector().get<UserRole[]>(ROLES_KEY, FeatureFlagsAdminController),
    ).toEqual([UserRole.ADMIN]);
  });

  it('lists the flags and the changes', async () => {
    await controller.findAll();
    await controller.changes();
    expect(admin.findAll).toHaveBeenCalled();
    expect(admin.changes).toHaveBeenCalled();
  });

  it('saves a flag in the name of the logged-in admin', async () => {
    await controller.update({ sub: 7 } as never, 'reviews', {
      enabled: true,
      associationIds: [1],
    });
    expect(admin.update).toHaveBeenCalledWith(
      'reviews',
      { enabled: true, associationIds: [1] },
      7,
    );
  });
});
