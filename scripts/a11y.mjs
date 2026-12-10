import path from 'path';
import AxeBuilder from '@axe-core/playwright';

let chromium;
try {
  const pw = await import('playwright-core');
  chromium = pw.chromium;
} catch (e1) {
  try {
    const pw = await import(path.resolve(process.cwd(), 'node_modules/playwright-core/index.mjs'));
    chromium = pw.chromium;
  } catch (e2) {
    console.error('[a11y] Could not load playwright-core:', e2.message);
    process.exit(1);
  }
}

const baseUrl = process.env.VITE_URL || 'http://localhost:3000';
const channels = ['msedge', 'chrome'];

const routes = [
  { name: 'Home', path: '/' },
  { name: 'New Task (fits)', path: '/new-task?state=fits' },
  { name: 'New Task (shortfall)', path: '/new-task?state=shortfall' },
  { name: 'Plan', path: '/plan' },
  { name: 'Stats', path: '/stats' },
  { name: 'Goals', path: '/goals' },
  { name: 'New Goal', path: '/goals/new' },
  { name: 'What Metis learned', path: '/learned' },
  { name: 'AI Chat', path: '/chat' },
  { name: 'Settings (Planning tab)', path: '/settings' },
  {
    name: 'Settings (Scheduling tab)',
    path: '/settings',
    setup: async (page) => {
      const tab = await page.$('#tab-scheduling');
      if (tab) {
        await tab.click();
        await page.waitForTimeout(300);
      }
    },
  },
  { name: 'Auth', path: '/auth' },
  { name: 'Onboarding', path: '/onboarding' },
];

async function runAudit() {
  console.log('================================================================');
  console.log('Metis Accessibility Audit (axe-core / Playwright)');
  console.log(`Base URL: ${baseUrl}`);
  console.log('================================================================\n');

  let browser = null;
  for (const channel of channels) {
    try {
      browser = await chromium.launch({ channel, headless: true });
      console.log(`[a11y] Browser launched using channel "${channel}"\n`);
      break;
    } catch {
      // try next channel
    }
  }

  if (!browser) {
    console.error('[a11y] FAILED: Neither "msedge" nor "chrome" channels could be launched.');
    process.exit(1);
  }

  const routeResults = [];
  let grandTotalViolations = 0;

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();

    for (const route of routes) {
      const fullUrl = `${baseUrl}${route.path}`;
      process.stdout.write(`Auditing [${route.name}] (${route.path})... `);

      try {
        await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 15000 });
        if (new URL(page.url()).pathname !== new URL(fullUrl).pathname) throw new Error('Unexpected route after navigation');
        await page.locator('h1').first().waitFor({state:'visible',timeout:5000});
        if (route.setup) {
          await route.setup(page);
        }

        const axe = new AxeBuilder({ page });
        const results = await axe.analyze();
        const violations = results.violations || [];

        routeResults.push({
          name: route.name,
          path: route.path,
          count: violations.length,
          violations,
        });

        grandTotalViolations += violations.length;

        if (violations.length === 0) {
          console.log('PASS (0 violations)');
        } else {
          console.log(`FOUND ${violations.length} violation(s)`);
          for (const v of violations) {
            console.log(`  Rule: [${v.id}] (${v.impact}) — ${v.help}`);
            for (const node of v.nodes) {
              const selector = node.target.join(' ');
              console.log(`    Target: ${selector}`);
              if (node.failureSummary) {
                console.log(`    Detail: ${node.failureSummary.split('\n')[0]}`);
              }
            }
          }
          console.log('');
        }
      } catch (err) {
        console.log(`ERROR: ${err.message}`);
        routeResults.push({
          name: route.name,
          path: route.path,
          count: -1,
          error: err.message,
        });
      }
    }

    console.log('\n================================================================');
    console.log('ACCESSIBILITY AUDIT SUMMARY PER ROUTE:');
    console.log('================================================================');
    for (const res of routeResults) {
      const status = res.count === 0 ? '✓ PASS (0)' : res.count > 0 ? `✗ ${res.count} violation(s)` : `! ERROR`;
      console.log(`- ${res.name.padEnd(30)} : ${status}`);
    }
    console.log('----------------------------------------------------------------');
    if (routeResults.some(route => route.count !== 0)) process.exitCode = 1;
    console.log(`Total Violations across all routes: ${grandTotalViolations}`);
    console.log('================================================================\n');
  } finally {
    await browser.close();
  }
}

runAudit();
