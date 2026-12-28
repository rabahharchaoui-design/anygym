// PLAN YOU1: your name and photo on the You tab. The giant title is the first name ("You" without
// one) on one line at any width and text size; the 56 pt circle above it holds the photo or the
// first letter; no name and no photo leaves the header as it was. The Name row edits in place; the
// photo comes through the phone's picker (a file input, no camera), survives a reload, Remove (with
// Undo) and a backup, wipe and restore. Name and photo never leave the phone: not in a report, the
// share image, the console or any request. Invented names only; the photo is a generated solid colour.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestText, largestTextExact } from './helpers/largeText';
import { pastIntake } from './helpers/quick';
import { mockReportApi } from './helpers/reportApi';

const SHOTS = 'reports/monolith/you1';
const LONG = 'Aleksandrina-Konstantina'; // 24 characters, no space
type Rec = Record<string, unknown>;

const PHONES = ['320 floor', 'iPhone SE', 'iPhone 15'];
test.beforeEach(() => test.skip(!PHONES.includes(test.info().project.name), 'YOU1 runs on the 320 floor, iPhone SE and iPhone 15 (393 x 852)'));

const dbAll = (page: Page, store: string) =>
  page.evaluate(
    (s) =>
      new Promise<Rec[]>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onsuccess = () => {
          const q = req.result.transaction(s, 'readonly').objectStore(s).getAll();
          q.onsuccess = () => (req.result.close(), resolve(q.result as Rec[]));
          q.onerror = () => reject(q.error);
        };
        req.onerror = () => reject(req.error);
      }),
    store,
  );

/** A generated picture: 640 x 480, left half one flat colour, right half another (never a real photo). */
const testPicture = (page: Page, left = '#2f6f5e') =>
  page.evaluate(async (colour) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 480;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = colour;
    ctx.fillRect(0, 0, 320, 480);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(320, 0, 320, 480);
    return c.toDataURL('image/png').split(',')[1]!;
  }, left);

const you = async (page: Page) => {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};
const title = (page: Page) => page.getByRole('heading', { level: 1 });

async function setName(page: Page, name: string) {
  await page.getByTestId('profile-name').tap();
  const input = page.getByTestId('name-row-input');
  await expect(input).toBeFocused();
  await input.fill(name);
  await input.press('Enter');
  await expect(page.getByTestId('profile-name')).toBeVisible();
}

async function setPhoto(page: Page, left?: string) {
  const png = Buffer.from(await testPicture(page, left), 'base64');
  await page.getByTestId('you-photo-file').setInputFiles({ name: 'test-colour.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByTestId('you-photo')).toBeVisible();
}

/** The giant title fits its line: one line of text, nothing past the edge, the page never wider. */
async function titleFits(page: Page, what: string) {
  const r = await title(page).evaluate((h) => {
    const range = document.createRange();
    range.selectNodeContents(h);
    const lines = new Set(Array.from(range.getClientRects()).map((x) => Math.round(x.top)));
    const box = h.getBoundingClientRect();
    const text = range.getBoundingClientRect();
    return { lines: lines.size, left: text.left, right: text.right, boxRight: box.right, scroll: h.scrollWidth, client: h.clientWidth, page: document.documentElement.scrollWidth, vw: innerWidth };
  });
  expect(r.lines, `${what}: one line`).toBe(1);
  expect(r.scroll, `${what}: nothing past the title's edge`).toBeLessThanOrEqual(r.client + 1);
  expect(r.right, `${what}: inside the screen`).toBeLessThanOrEqual(r.vw);
  expect(r.page, `${what}: the page never wider than the phone`).toBeLessThanOrEqual(r.vw);
}

test.describe('YOU1 name and photo on the You tab @matrix', () => {
  test('no name and no photo: "You", no circle, the header as it always was', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await expect(title(page)).toHaveText('You');
    await expect(page.getByTestId('you-circle')).toHaveCount(0);
    // The header block holds only the title, with the attributes it always had. Since 5.2 (Dec 15) the
    // level line (you-level) sits under it on purpose; it is not counted here.
    const head = await title(page).evaluate((h) => ({ children: [...h.parentElement!.children].filter((c) => c.getAttribute('data-testid') !== 'you-level').length, attrs: h.getAttributeNames().sort() }));
    expect(head).toEqual({ children: 1, attrs: ['class', 'data-giant', 'style'] });
    await expect(page.getByTestId('profile-name-value')).toHaveText('Add');
    await expect(page.getByTestId('tab-you')).toHaveText('You');
    await titleFits(page, 'You');
    await shotIn(page, SHOTS, 'none');
  });

  test('a short name: the first name as the title, its letter in the circle; the tab still says You', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    const row = await page.getByTestId('profile-name').boundingBox();
    await setName(page, '  Mira   Okafor ');
    await expect(page.getByTestId('profile-name-value')).toHaveText('Mira Okafor');
    expect((await page.getByTestId('profile-name').boundingBox())!.height, 'the row keeps its height').toBeCloseTo(row!.height, 0);
    await expect(title(page)).toHaveText('Mira');
    await expect(page.getByTestId('you-monogram')).toHaveText('M');
    await expect(page.getByTestId('tab-you')).toHaveText('You');
    // Ice blue letter on graphite, a true circle of 56 pt.
    const circle = await page.getByTestId('you-circle').evaluate((el) => {
      const s = getComputedStyle(el);
      const letter = getComputedStyle(el.querySelector('[data-testid="you-monogram"]')!);
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      const probe = document.createElement('i');
      probe.style.color = accent;
      document.body.append(probe);
      const accentRgb = getComputedStyle(probe).color;
      probe.remove();
      const b = el.getBoundingClientRect();
      return { w: b.width, h: b.height, radius: s.borderRadius, round: el.getAttribute('data-round'), color: letter.color, accentRgb };
    });
    expect(circle).toMatchObject({ w: 56, h: 56, radius: '50%', round: 'ok' });
    expect(circle.color).toBe(circle.accentRgb);
    // The circle sits above the name, at its left edge.
    const c = (await page.getByTestId('you-circle').boundingBox())!;
    const t = (await title(page).boundingBox())!;
    expect(c.y + c.height).toBeLessThanOrEqual(t.y + 1);
    await titleFits(page, 'Mira');
    await page.reload();
    await expect(title(page)).toHaveText('Mira');
    await expect(page.getByTestId('profile-name-value')).toHaveText('Mira Okafor');
    await shotIn(page, SHOTS, 'monogram');
    // Empty clears it: "You" again, no circle.
    await setName(page, '   ');
    await expect(title(page)).toHaveText('You');
    await expect(page.getByTestId('you-circle')).toHaveCount(0);
    expect((await dbAll(page, 'profile'))[0]!.name).toBeUndefined();
  });

  test('a 24 character name with no space: one line, never broken, at the largest text too', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, `${LONG}xyz`);
    await expect(page.getByTestId('profile-name-value')).toHaveText(LONG);
    await expect(title(page)).toHaveText(LONG);
    await titleFits(page, 'long name');
    await shotIn(page, SHOTS, 'long-name');
    await largestTextExact(page);
    await titleFits(page, 'long name, largest text');
    await shotIn(page, SHOTS, 'long-name-largest-text');
  });

  // PLAN M19b (screenshot defect): at the largest text the Name value stays a row value: no bigger
  // than the Gyms row's value, the whole word, one line, the row as tall as its neighbour. Both text
  // size helpers, since the one-pass helper used to scale the inherited value many times over.
  for (const [how, scale] of [['one pass', largestText], ['exact', largestTextExact]] as const) {
    for (const name of ['', LONG]) {
      test(`M19b the Name value at the largest text (${how}, ${name ? '24 characters' : 'no name'}): a row value, whole, one line @matrix`, async ({ page }) => {
        await pastIntake(page);
        await you(page);
        if (name) await setName(page, name);
        const value = page.getByTestId('profile-name-value');
        await expect(value).toHaveText(name || 'Add');
        await scale(page);
        await page.waitForTimeout(300);
        const m = await page.evaluate(() => {
          const v = document.querySelector<HTMLElement>('[data-testid="profile-name-value"]')!;
          const g = document.querySelector<HTMLElement>('[data-testid="settings-gyms-value"]')!;
          const row = v.closest('button')!.getBoundingClientRect();
          const gymRow = g.closest('button')!.getBoundingClientRect();
          const line = parseFloat(getComputedStyle(v).lineHeight) || parseFloat(getComputedStyle(v).fontSize) * 1.3;
          return { size: parseFloat(getComputedStyle(v).fontSize), gym: parseFloat(getComputedStyle(g).fontSize), cut: v.scrollWidth > v.clientWidth + 0.5, h: v.getBoundingClientRect().height, line, row: row.height, gymRow: gymRow.height, right: v.getBoundingClientRect().right, w: innerWidth };
        });
        expect(m.size, 'no bigger than the Gyms value').toBeLessThanOrEqual(m.gym + 0.01);
        // A row value is 16 px; the largest text scales it once (130%), never again per parent.
        expect(m.gym, 'the Gyms value: scaled once').toBeLessThanOrEqual(16 * 1.3 + 0.1);
        expect(m.cut, 'the whole word, never cut').toBe(false);
        expect(m.h, 'one line').toBeLessThanOrEqual(m.line * 1.5);
        expect(Math.abs(m.row - m.gymRow), 'as tall as the Gyms row').toBeLessThanOrEqual(2);
        expect(m.right).toBeLessThanOrEqual(m.w);
        await expect(page.getByTestId('settings-badges')).toBeAttached();
      });
    }
  }

  test('a photo through the file input: a centred 256 px JPEG under 60 KB, kept after a reload; Remove with Undo', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await expect(page.getByTestId('you-photo-file')).toHaveAttribute('accept', 'image/*');
    expect(await page.getByTestId('you-photo-file').getAttribute('capture')).toBeNull();
    await setPhoto(page);
    const [row] = await dbAll(page, 'profilePhoto');
    expect(row).toMatchObject({ id: 'me', bytes: expect.any(Number), updatedAt: expect.any(Number) });
    expect(String(row!.jpeg).startsWith('/9j/')).toBe(true);
    expect(row!.bytes as number).toBeLessThanOrEqual(60_000);
    const size = await page.getByTestId('you-photo').evaluate((img) => [(img as HTMLImageElement).naturalWidth, (img as HTMLImageElement).naturalHeight]);
    expect(size).toEqual([256, 256]);
    // Centred: the middle of a 640 x 480 picture split at 320 shows both colours, half each.
    const halves = await page.getByTestId('you-photo').evaluate((img) => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img as HTMLImageElement, 0, 0);
      const px = (x: number) => Array.from(ctx.getImageData(x, 128, 1, 1).data.slice(0, 3));
      return { left: px(60), right: px(196) };
    });
    expect(halves.left[1]!).toBeGreaterThan(halves.left[0]!); // the green of the left half
    expect(halves.right[0]!).toBeGreaterThan(halves.right[2]!); // the gold of the right half
    await page.reload();
    await expect(page.getByTestId('you-photo')).toBeVisible();
    await expect(page.getByTestId('you-monogram')).toHaveCount(0);
    await titleFits(page, 'Mira with a photo');
    await shotIn(page, SHOTS, 'photo');
    // Remove, from the sheet; Undo puts the same photo back; Remove again.
    await page.getByTestId('you-circle').tap();
    await expect(page.getByTestId('you-photo-sheet')).toBeVisible();
    await page.getByTestId('you-photo-remove').tap();
    await expect(page.getByTestId('you-monogram')).toHaveText('M');
    await page.getByRole('status').getByRole('button', { name: 'Undo' }).tap();
    await expect(page.getByTestId('you-photo')).toBeVisible();
    expect((await dbAll(page, 'profilePhoto'))[0]!.jpeg).toBe(row!.jpeg);
    await page.getByTestId('you-circle').tap();
    await page.getByTestId('you-photo-remove').tap();
    await expect(page.getByTestId('you-monogram')).toHaveText('M');
    await page.reload();
    await expect(page.getByTestId('you-photo')).toHaveCount(0);
    expect(await dbAll(page, 'profilePhoto')).toEqual([]);
  });

  test('a new photo picked after Remove: the removal can no longer be undone over it', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await setPhoto(page);
    const [first] = await dbAll(page, 'profilePhoto');
    await page.getByTestId('you-circle').tap();
    await page.getByTestId('you-photo-remove').tap();
    const undo = page.getByRole('status').getByRole('button', { name: 'Undo' });
    await expect(undo).toBeVisible();
    await setPhoto(page, '#7a2f8f');
    // Well inside the 5 s an Undo stays up by itself: the offer went because of the new photo.
    await expect(undo).toHaveCount(0, { timeout: 1500 });
    const [second] = await dbAll(page, 'profilePhoto');
    expect(second!.jpeg).not.toBe(first!.jpeg);
    await page.reload();
    await expect(page.getByTestId('you-photo')).toBeVisible();
    expect(await dbAll(page, 'profilePhoto')).toEqual([second]);
  });

  test('a file that is not a picture, picked after Remove: the removed photo can still be brought back', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await setPhoto(page);
    const before = await dbAll(page, 'profilePhoto');
    await page.getByTestId('you-circle').tap();
    await page.getByTestId('you-photo-remove').tap();
    await expect(page.getByTestId('you-monogram')).toHaveText('M');
    await page.getByTestId('you-photo-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    const error = page.getByRole('status').filter({ hasText: 'That file is not a picture this phone can open.' });
    await expect(error).toBeVisible();
    await error.getByRole('button', { name: 'Undo' }).tap();
    await expect(page.getByTestId('you-photo')).toBeVisible();
    expect(await dbAll(page, 'profilePhoto')).toEqual(before);
    // Brought back: a later error has nothing to undo.
    await page.getByTestId('you-photo-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(error).toBeVisible();
    await expect(error.getByRole('button')).toHaveCount(0);
  });

  for (const mode of ['replace', 'merge'] as const) {
    test(`a backup with no photo restored after Remove (${mode}): the removed photo is not offered again`, async ({ page }) => {
      await page.addInitScript(() => {
        for (const k of ['share', 'canShare']) Object.defineProperty(Navigator.prototype, k, { value: undefined, configurable: true });
      });
      await pastIntake(page);
      await you(page);
      await setName(page, 'Mira');
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
      const path = await download.path();
      await setPhoto(page);
      await page.getByTestId('you-circle').tap();
      await page.getByTestId('you-photo-remove').tap();
      await expect(page.getByTestId('you-monogram')).toHaveText('M');
      await page.getByTestId('restore-file').setInputFiles(path);
      const choice = page.getByTestId(`restore-${mode}`);
      await choice.tap();
      if (mode === 'replace') await choice.tap();
      await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
      await page.getByTestId('you-photo-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
      const error = page.getByRole('status').filter({ hasText: 'That file is not a picture this phone can open.' });
      await expect(error).toBeVisible();
      // Counted at once: waiting for none would also pass when the message leaves by itself.
      expect(await error.getByRole('button').count()).toBe(0);
      expect(await dbAll(page, 'profilePhoto')).toEqual([]);
    });
  }

  test('Undo goes away once it has worked, and when another copy of the app saved a newer photo', async ({ page, context }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await setPhoto(page);
    const undo = page.getByRole('status').getByRole('button', { name: 'Undo' });
    const remove = async () => {
      await page.getByTestId('you-circle').tap();
      await page.getByTestId('you-photo-remove').tap();
      await expect(undo).toBeVisible();
    };
    const other = await context.newPage();
    await you(other);
    await expect(other.getByTestId('you-photo')).toBeVisible();
    await page.bringToFront();
    await remove();
    await undo.tap();
    // Well inside the 5 s an Undo stays up by itself.
    await expect(undo).toHaveCount(0, { timeout: 1500 });
    await expect(page.getByTestId('you-photo')).toBeVisible();
    await remove();
    await setPhoto(other, '#7a2f8f');
    await expect(undo).toHaveCount(0, { timeout: 1500 });
    await expect(page.getByTestId('you-photo')).toBeVisible();
    await other.close();
  });

  test('a file that is not a picture: one plain sentence, nothing saved', async ({ page }) => {
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await page.getByTestId('you-photo-file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
    await expect(page.getByText('That file is not a picture this phone can open.')).toBeVisible();
    expect(await dbAll(page, 'profilePhoto')).toEqual([]);
  });

  test('backup, wipe, restore: the name and the photo come back', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
      Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
    });
    await pastIntake(page);
    await you(page);
    await setName(page, 'Mira');
    await setPhoto(page);
    const [photo] = await dbAll(page, 'profilePhoto');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
    const path = await download.path();
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.deleteDatabase('anygym');
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        }),
    );
    await page.reload();
    await page.goto('./#/settings');
    await expect(title(page)).toHaveText('You');
    await page.getByTestId('restore-file').setInputFiles(path);
    const replace = page.getByTestId('restore-replace');
    await replace.tap();
    await replace.tap();
    await expect(page.getByRole('dialog', { name: 'Restore backup' })).toHaveCount(0);
    await expect(title(page)).toHaveText('Mira');
    await expect(page.getByTestId('you-photo')).toBeVisible();
    expect(await dbAll(page, 'profilePhoto')).toEqual([photo]);
  });
});

test.describe('YOU1 the name and photo never leave the phone', () => {
  test('no request, report, console line or share image carries them', async ({ page, context }) => {
    test.skip(test.info().project.name !== 'iPhone 15', 'once is enough');
    const NAME = 'Zorbalina';
    const leaks: string[] = [];
    const logs: string[] = [];
    const sent = await mockReportApi(context);
    page.on('console', (m) => logs.push(m.text()));
    let photoB64 = '';
    const carries = (text: string | null | undefined) => !!text && (text.includes(NAME) || (photoB64 !== '' && text.includes(photoB64.slice(40, 120))));
    page.on('request', (r) => {
      if (carries(r.url()) || carries(r.postData())) leaks.push(`${r.method()} ${r.url()}`);
      if (r.method() !== 'GET' && /image\/jpeg/.test(r.headers()['content-type'] ?? '')) leaks.push(`jpeg ${r.url()}`);
    });
    await page.addInitScript(() => {
      const w = window as unknown as { __drawn: string[]; __images: string[]; __shared: number };
      w.__drawn = [];
      w.__images = [];
      w.__shared = 0;
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: [number, number, number?]) {
        w.__drawn.push(String(text));
        return fill.call(this, text, ...rest);
      };
      const draw = CanvasRenderingContext2D.prototype.drawImage as (...a: unknown[]) => void;
      CanvasRenderingContext2D.prototype.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
        const src = a[0] as { src?: string; currentSrc?: string } | undefined;
        w.__images.push(String(src?.currentSrc || src?.src || (a[0] as object)?.constructor?.name));
        return draw.apply(this, a);
      } as typeof CanvasRenderingContext2D.prototype.drawImage;
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async () => void w.__shared++ });
    });
    await pastIntake(page);
    await you(page);
    await setName(page, NAME);
    await setPhoto(page);
    photoB64 = String((await dbAll(page, 'profilePhoto'))[0]!.jpeg);
    const photoUrl = (await page.getByTestId('you-photo').getAttribute('src'))!;
    expect(photoUrl.startsWith('blob:')).toBe(true);

    // A problem report: its payload has no name and no photo.
    await page.getByTestId('report-problem').tap();
    await page.getByTestId('report-text').fill('The timer froze');
    await page.getByTestId('report-send').tap();
    await expect(page.getByTestId('report-done')).toBeVisible();
    expect(sent.length).toBeGreaterThan(0);
    for (const r of sent) expect(carries(JSON.stringify(r.body)), `report ${r.path}`).toBe(false);

    // The share image of a finished workout: no name drawn, the photo never drawn.
    const gym = (await dbAll(page, 'gyms')).find((g) => g.isActive)!;
    const start = Date.now() - 86_400_000;
    await page.evaluate(
      ({ gymId, start }) =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open('anygym');
          req.onsuccess = () => {
            const tx = req.result.transaction(['sessions', 'sets'], 'readwrite');
            tx.objectStore('sessions').put({ id: 'you1-done', gymId, startedAt: start, endedAt: start + 2_880_000, imported: false, exerciseIds: ['barbell-back-squat'] });
            for (let i = 0; i < 3; i++) tx.objectStore('sets').put({ id: `you1-done-${i}`, sessionId: 'you1-done', exerciseId: 'barbell-back-squat', order: i, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } });
            tx.oncomplete = () => (req.result.close(), resolve());
            tx.onerror = () => reject(tx.error);
          };
          req.onerror = () => reject(req.error);
        }),
      { gymId: gym.id as string, start },
    );
    await page.goto('./#/workout/you1-done/done');
    await page.getByTestId('finish-hero').tap();
    await expect.poll(() => page.getByTestId('finish-screen').getAttribute('data-phase')).toBe('end');
    await expect(page.getByTestId('finish-share')).toBeEnabled();
    await page.getByTestId('finish-share').tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: number }).__shared)).toBe(1);
    const drawn = await page.evaluate(() => (window as unknown as { __drawn: string[] }).__drawn);
    const images = await page.evaluate(() => (window as unknown as { __images: string[] }).__images);
    expect(drawn.length).toBeGreaterThan(3);
    expect(drawn.join(' | ')).not.toContain(NAME);
    expect(images, 'the photo is never drawn').not.toContain(photoUrl);
    expect(images.filter((s) => s.startsWith('data:image/jpeg')), 'no JPEG picture is drawn').toEqual([]);

    expect(logs.filter((t) => carries(t)), 'console').toEqual([]);
    expect(leaks, 'requests').toEqual([]);
  });
});
