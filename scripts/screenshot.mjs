import fs from 'fs';
import path from 'path';

let chromium;
try {
  const pw = await import('playwright-core');
  chromium = pw.chromium;
} catch (e1) {
  try {
    const pw = await import(path.resolve(process.cwd(), 'frontend/node_modules/playwright-core/index.mjs'));
    chromium = pw.chromium;
  } catch (e2) {
    try {
      const pw = await import(path.resolve(process.cwd(), 'node_modules/playwright-core/index.mjs'));
      chromium = pw.chromium;
    } catch (e3) {
      console.error('[screenshot] Could not load playwright-core:', e3.message);
      process.exit(1);
    }
  }
}

const routePath = process.argv[2] || '/shell';
const width = parseInt(process.argv[3] || '1280', 10);
const height = parseInt(process.argv[4] || '800', 10);
const outPath = process.argv[5] || 'design/checks/shell-desktop.png';
const baseUrl = process.env.VITE_URL || 'http://localhost:3000';

const channels = ['msedge', 'chrome'];

async function capture() {
  const fullOut = path.resolve(process.cwd(), outPath);
  fs.mkdirSync(path.dirname(fullOut), { recursive: true });

  let browser = null;
  let usedChannel = null;

  for (const channel of channels) {
    try {
      console.log(`[screenshot] Attempting to launch browser with channel "${channel}"...`);
      browser = await chromium.launch({
        channel,
        headless: true,
      });
      usedChannel = channel;
      console.log(`[screenshot] Successfully launched browser using channel "${channel}"`);
      break;
    } catch (err) {
      console.warn(`[screenshot] Could not launch channel "${channel}":`, err.message);
    }
  }

  if (!browser) {
    console.error('[screenshot] FAILED: Neither "msedge" nor "chrome" channels could be launched on this system.');
    process.exit(1);
  }

  try {
    const page = await browser.newPage({
      viewport: { width, height },
    });

    page.on('console', (msg) => console.log('[PAGE LOG]', msg.text()));

    const targetUrl = `${baseUrl}${routePath}`;
    console.log(`[screenshot] Navigating to ${targetUrl} (${width}x${height})...`);
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 15000 });

    // If mobile viewport (width < 1024) and target is drawer screenshot, click hamburger
    if (width < 1024 && outPath.includes('drawer')) {
      const menuBtn = await page.$('#metis-menu-button');
      if (menuBtn) {
        console.log('[screenshot] Opening mobile drawer for screenshot...');
        await menuBtn.click();
        await page.waitForTimeout(500); // allow drawer transition
      }
    }

    if (outPath.includes('chat-reduce')) {
      const reduceBtn = await page.$('button:has-text("Reduce to")');
      if (reduceBtn) {
        console.log('[screenshot] Clicking reduce button for chat-reduce screenshot...');
        await reduceBtn.click();
        await page.waitForTimeout(500);
      }
    }

    if (outPath.includes('settings-scheduling')) {
      const schedTab = await page.$('#tab-scheduling');
      if (schedTab) {
        console.log('[screenshot] Clicking scheduling tab...');
        await schedTab.click();
        await page.waitForTimeout(300);
      }
    }

    if (outPath.includes('settings-autoschedule-dialog')) {
      const schedTab = await page.$('#tab-scheduling');
      if (schedTab) {
        await schedTab.click();
        await page.waitForTimeout(300);
      }
      const autoCard = await page.$('#radio-auto');
      if (autoCard) {
        console.log('[screenshot] Clicking auto-schedule card to open dialog...');
        await autoCard.click();
        await page.waitForTimeout(400);
      }
    }

    if (outPath.includes('settings-validation-error')) {
      const startSelect = await page.$('#select-work-start');
      if (startSelect) {
        console.log('[screenshot] Triggering validation error by setting start time = 18:00...');
        await startSelect.selectOption('18:00');
        await page.waitForTimeout(300);
      }
    }

    await page.screenshot({ path: fullOut });
    console.log(`[screenshot] SUCCESS: Saved screenshot to ${fullOut}`);
  } catch (err) {
    console.error('[screenshot] Error during navigation/screenshot:', err);
    process.exit(1);
  } finally {
    await browser.close();
  }
}

capture();
