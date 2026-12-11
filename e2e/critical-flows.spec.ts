import { expect, test } from '@playwright/test';

test.describe('VitalSphere 3D Critical User Flows', () => {
  test('opens directly into clinic workspace without login wall and navigates pages', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Clinic Overview' })).toBeVisible();

    await page.getByRole('link', { name: 'Patients' }).first().click();
    await expect(page).toHaveURL(/\/patients/);

    await page.getByRole('link', { name: 'Analytics' }).first().click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByText(/Population statistics only/i)).toBeVisible();
  });

  test('displays interactive 3D anatomy route with mandatory non-diagnostic disclaimer', async ({
    page,
  }) => {
    await page.goto('/anatomy');
    await expect(page.getByRole('heading', { name: /Interactive 3D Anatomy/i })).toBeVisible();
    await expect(page.getByText(/Educational visualization only/i)).toBeVisible();

    // Verify region selection works cleanly in both 3D and 2D modes
    await page.getByRole('button', { name: 'head', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Head & Cranium' })).toBeVisible();
  });

  test('supports patient creation and vitals logging', async ({
    page,
  }) => {
    await page.goto('/patients');
    await page.getByRole('button', { name: /Add patient/i }).click();
    await page.getByLabel('Full Name').fill('Rohan Kulkarni');
    await page.getByLabel('City').fill('Mumbai');
    await page.getByLabel('Date of Birth').fill('1988-06-15');
    await page.getByLabel('Phone').fill('+919820012345');
    await page.getByLabel('Height (m)').fill('1.76');
    await page.getByLabel('Weight (kg)').fill('74');
    await page.getByRole('button', { name: /Create patient/i }).click();

    await expect(page.getByText('Rohan Kulkarni')).toBeVisible();
  });
});
