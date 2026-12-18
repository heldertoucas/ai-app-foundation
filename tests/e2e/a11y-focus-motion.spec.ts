/**
 * Accessibility, Keyboard Focus & Reduced-Motion E2E Spec
 *
 * Note: This spec is executed on Mac/CI after human diff review
 * (Playwright/Chromium is intentionally not run in the isolated Cloud Shell workspace).
 */
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

interface ManifestKit {
  id: string;
  html?: { entries?: string[] } | null;
}

const manifest = JSON.parse(fs.readFileSync('foundation.manifest.json', 'utf8')) as {
  kits: ManifestKit[];
};

const HTML_KIT_URLS: string[] = manifest.kits.flatMap((kit) =>
  (kit.html?.entries ?? []).map((entry) => '/' + entry.replace(/^public\//, '')),
);

const TARGET_URLS: string[] = Array.from(new Set(['/bento-operations', ...HTML_KIT_URLS]));

function attachErrorListeners(page: Page): { pageErrors: string[]; consoleErrors: string[] } {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  return { pageErrors, consoleErrors };
}

async function assertNoHorizontalOverflow(page: Page) {
  const clipped = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const view = document.querySelector('.du-view-container');
    return docOverflow + (view ? Math.max(0, view.scrollWidth - view.clientWidth) : 0);
  });
  expect(clipped).toBe(0);
}

test.describe('a11y runtime & keyboard focus', () => {
  for (const url of TARGET_URLS) {
    test(`${url} loads without pageerror/console errors and supports visible Tab focus`, async ({ page }) => {
      const { pageErrors, consoleErrors } = attachErrorListeners(page);

      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(url);
      await expect(page.locator('main')).toHaveCount(1);

      await page.keyboard.press('Tab');
      const focusState = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return { tag: null, isBodyOrRoot: true, focusVisible: false };
        const tag = el.tagName.toLowerCase();
        const isBodyOrRoot = el === document.body || el === document.documentElement;
        const focusVisible = el.matches(':focus-visible');
        return { tag, isBodyOrRoot, focusVisible };
      });

      expect(focusState.isBodyOrRoot).toBe(false);
      expect(focusState.focusVisible).toBe(true);
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const url of TARGET_URLS) {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 375, height: 812 },
    ]) {
      test(`${url} renders cleanly under reducedMotion at ${viewport.width}x${viewport.height}`, async ({ page }) => {
        const { pageErrors, consoleErrors } = attachErrorListeners(page);

        await page.setViewportSize(viewport);
        await page.goto(url);
        await expect(page.locator('main')).toHaveCount(1);

        await assertNoHorizontalOverflow(page);
        expect(pageErrors).toEqual([]);
        expect(consoleErrors).toEqual([]);
      });
    }
  }
});
