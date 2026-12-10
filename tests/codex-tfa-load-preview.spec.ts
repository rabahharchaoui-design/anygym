import { test, expect, type Page } from './fixtures';

// SPEC 3 and 5.3: equipment answers belong to the user's gym and machine. A dev
// preview must exercise the controls without silently changing those saved answers.
async function activeGym(page: Page) {
  return page.evaluate(() => new Promise<{ bars: unknown; equipmentWeights: unknown; machineHorns?: unknown }>((resolve, reject) => {
    const request = indexedDB.open('anygym');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('gyms', 'readonly');
      const all = tx.objectStore('gyms').getAll();
      all.onsuccess = () => {
        const gym = all.result.find((g) => g.isActive);
        if (!gym) return reject(new Error('No active gym'));
        resolve({ bars: gym.bars, equipmentWeights: gym.equipmentWeights, machineHorns: gym.machineHorns });
      };
      all.onerror = () => reject(all.error);
      tx.oncomplete = () => db.close();
    };
  }));
}

for (const prompt of ['Smith', 'EZ curl', 'Trap bar', 'Stack', 'Plate machine'] as const) {
  // audit-audit-screen-dev-20261129.md finding 1: fixed in TF1 run D (the preview has its own gym copy).
  test(`load preview ${prompt} leaves the active gym's equipment answers unchanged @matrix`, async ({ page }) => {
    await page.goto('./?dev#/dev/loads');
    await expect(page.getByTestId('section-dumbbell')).toBeVisible();
    const before = await activeGym(page);

    if (prompt === 'Stack') {
      const section = page.getByTestId('section-stack');
      await section.getByRole('button', { name: 'Steps of 5 · Change' }).tap();
      const sheet = page.getByRole('dialog', { name: 'Weight steps' });
      await sheet.getByRole('button', { name: 'Goes up by 10 lb' }).tap();
      await expect(sheet).toBeHidden();
    } else if (prompt === 'Plate machine') {
      const section = page.getByTestId('section-plate-machine');
      await section.getByTestId('start-question').getByRole('button', { name: 'Plates only' }).tap();
      await expect(section.getByTestId('start-question')).toBeHidden();
    } else {
      await page.getByTestId('section-prompts').getByRole('button', { name: prompt }).tap();
      const title = prompt === 'Smith' ? 'Smith machine bar' : prompt === 'EZ curl' ? 'EZ curl bar' : 'Trap bar';
      const sheet = page.getByRole('dialog', { name: title });
      if (prompt === 'Smith') {
        await sheet.getByRole('button', { name: 'Count plates only' }).tap();
      } else {
        for (const digit of '25') await sheet.getByRole('button', { name: digit, exact: true }).tap();
        await sheet.getByRole('button', { name: 'Save bar weight' }).tap();
      }
      await expect(sheet).toBeHidden();
    }
    expect(await activeGym(page)).toEqual(before);
  });
}
