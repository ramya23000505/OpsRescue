import { test, expect } from '@playwright/test';

const roles = [
  { name: 'ADMIN', email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD },
  { name: 'OPERATIONS_MANAGER', email: process.env.E2E_OPERATIONS_MANAGER_EMAIL, password: process.env.E2E_OPERATIONS_MANAGER_PASSWORD },
  { name: 'OPERATIONS_USER', email: process.env.E2E_OPERATIONS_USER_EMAIL, password: process.env.E2E_OPERATIONS_USER_PASSWORD },
];

for (const role of roles) {
  test(`${role.name} can authenticate and access events`, async ({ request }) => {
    test.skip(!role.email || !role.password, `Not executed: E2E_${role.name}_EMAIL/E2E_${role.name}_PASSWORD is not configured`);

    const login = await request.post('/api/auth/login', {
      data: { emailOrUsername: role.email, password: role.password },
    });
    expect(login.ok()).toBeTruthy();
    const body = await login.json();
    expect(body.token).toBeTruthy();

    const events = await request.get('/api/events', {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    expect(events.ok()).toBeTruthy();
  });
}

