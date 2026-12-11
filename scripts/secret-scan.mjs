import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const INCLUDE_HISTORY = process.argv.includes('--history');

const BINARY_OR_LOCK_EXT = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|eot|pdf|zip|bundle)$/i;
const SENSITIVE_ENV_KEYS =
  '(?:GEMINI_API_KEY|DEEPSEEK_API_KEY|NVIDIA_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GOOGLE_CLIENT_SECRET|OUTLOOK_CLIENT_SECRET|JWT_ACCESS_SECRET|JWT_REFRESH_SECRET)';

const RULES = [
  { name: 'GOOGLE_OR_GEMINI_KEY', regex: /AIza[0-9A-Za-z\-_]{20,}/g, redact: true },
  { name: 'NVIDIA_API_KEY', regex: /nvapi-[0-9A-Za-z\-_]{20,}/g, redact: true },
  { name: 'SK_API_KEY', regex: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9\-_]{20,}/g, redact: true },
  { name: 'GITHUB_TOKEN', regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/g, redact: true },
  { name: 'AWS_ACCESS_KEY', regex: /\bAKIA[0-9A-Z]{16}\b/g, redact: true },
  { name: 'PRIVATE_KEY_HEADER', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g, redact: true },
  {
    name: 'NON_EMPTY_SECRET_ENV',
    regex: new RegExp(`^\\s*${SENSITIVE_ENV_KEYS}\\s*=\\s*["']?([^"'\\s#]{6,})["']?`, 'g'),
    redact: true,
    allowPlaceholder: true,
  },
  {
    name: 'CREDENTIALED_POSTGRES_URL',
    regex: /postgres(?:ql)?:\/\/([^:\s/"'`]+):([^@\s/"'`]+)@[^\s"'`]+/g,
    redact: true,
    allowPlaceholderDsn: true,
  },
  {
    name: 'LOCAL_MACHINE_PATH',
    regex: /(?:[A-Za-z]:\\Users\\|file:\/\/\/[A-Za-z]:\/Users\/|\/Users\/(?!<))[A-Za-z0-9._% -]+/g,
    redact: false,
  },
];

const PLACEHOLDER_VALUE = /^(?:your_|replace_|change_me|placeholder|example|test_|mock_|<[^>]+>)/i;
const PLACEHOLDER_DSN_CREDS = new Set([
  'USER:PASSWORD',
  'username:password',
  '<USER>:<PASS>',
  'user:password',
]);

function isExcludedPath(relPath) {
  const norm = relPath.replace(/\\/g, '/');
  if (!norm) return true;
  if (norm.startsWith('.git/') || norm.includes('/node_modules/') || norm.startsWith('node_modules/')) return true;
  if (norm.endsWith('package-lock.json')) return true;
  if (BINARY_OR_LOCK_EXT.test(norm)) return true;
  if (/(^|\/)\.env(?:\.(?!example$|template$).+)?$/i.test(norm)) return true;
  // Exclude scanner itself and internal agent/test fixtures referencing regex/placeholder strings
  if (norm === 'scripts/secret-scan.mjs') return true;
  return false;
}

function scanText(sourceLabel, text, findings) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of RULES) {
      rule.regex.lastIndex = 0;
      let match;
      while ((match = rule.regex.exec(line)) !== null) {
        if (rule.allowPlaceholder) {
          const val = (match[1] || '').trim();
          if (!val || PLACEHOLDER_VALUE.test(val)) continue;
          // Skip docs/env code that documents default dev strings explicitly in env.ts
          if (sourceLabel.endsWith('backend/src/config/env.ts')) continue;
        }
        if (rule.allowPlaceholderDsn) {
          const pair = `${match[1]}:${match[2]}`;
          if (PLACEHOLDER_DSN_CREDS.has(pair)) continue;
          // Allow postgres:postgres only in backend/src/config/env.ts local dev fallback
          if (pair === 'postgres:postgres' && sourceLabel.endsWith('backend/src/config/env.ts')) continue;
        }
        findings.push({
          location: `${sourceLabel}:${i + 1}`,
          rule: rule.name,
          detail: rule.redact ? `<REDACTED len=${match[0].length}>` : match[0],
        });
      }
    }
  }
}

function scanWorkingTree() {
  const findings = [];
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter(Boolean);

  const files = Array.from(new Set([...tracked, ...untracked])).filter((f) => !isExcludedPath(f));
  for (const rel of files) {
    const full = path.resolve(ROOT, rel);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    const content = fs.readFileSync(full, 'utf8');
    scanText(rel.replace(/\\/g, '/'), content, findings);
  }

  // Also check frontend/dist bundle if built (without reading backend/.env)
  const distDir = path.resolve(ROOT, 'frontend/dist');
  if (fs.existsSync(distDir)) {
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(p);
        else if (/\.(js|css|html)$/i.test(entry.name)) {
          const rel = path.relative(ROOT, p).replace(/\\/g, '/');
          const content = fs.readFileSync(p, 'utf8');
          if (/password123|Password123!/.test(content)) {
            findings.push({
              location: rel,
              rule: 'DEMO_PASSWORD_IN_FRONTEND_DIST',
              detail: 'Found demo password marker in production frontend bundle',
            });
          }
          scanText(rel, content, findings);
        }
      }
    };
    walk(distDir);
  }

  return findings;
}

function scanGitHistory() {
  const findings = [];
  const refsOut = execFileSync('git', ['rev-list', '--all', '--objects'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  const seenBlobs = new Set();
  const candidates = [];
  for (const line of refsOut.split(/\r?\n/)) {
    const idx = line.indexOf(' ');
    if (idx === -1) continue;
    const hash = line.slice(0, idx).trim();
    const filePath = line.slice(idx + 1).trim();
    if (!filePath || isExcludedPath(filePath) || seenBlobs.has(hash)) continue;
    seenBlobs.add(hash);
    candidates.push({ hash, filePath });
  }

  if (candidates.length === 0) return findings;

  const batchInput = candidates.map((c) => c.hash).join('\n') + '\n';
  const batchBuf = execFileSync('git', ['cat-file', '--batch'], {
    cwd: ROOT,
    input: batchInput,
    maxBuffer: 128 * 1024 * 1024,
  });

  let offset = 0;
  let candidateIdx = 0;
  while (offset < batchBuf.length && candidateIdx < candidates.length) {
    const nlIdx = batchBuf.indexOf(0x0a, offset);
    if (nlIdx === -1) break;
    const header = batchBuf.subarray(offset, nlIdx).toString('utf8').trim();
    offset = nlIdx + 1;
    const { hash, filePath } = candidates[candidateIdx++];
    if (header.endsWith(' missing')) continue;

    const parts = header.split(' ');
    const type = parts[1];
    const size = parseInt(parts[2], 10);
    if (Number.isNaN(size)) break;

    const body = batchBuf.subarray(offset, offset + size);
    offset += size + 1; // skip trailing LF

    if (type !== 'blob') continue;
    scanText(`blob:${hash.slice(0, 8)}:${filePath}`, body.toString('utf8'), findings);
  }
  return findings;
}

const wtFindings = scanWorkingTree();
console.log(`[secret-scan] Working tree findings: ${wtFindings.length}`);
for (const f of wtFindings) {
  console.log(`  - ${f.location} | ${f.rule} | ${f.detail}`);
}

let histFindings = [];
if (INCLUDE_HISTORY) {
  histFindings = scanGitHistory();
  console.log(`[secret-scan] Historical Git object findings: ${histFindings.length}`);
  for (const f of histFindings) {
    console.log(`  - ${f.location} | ${f.rule} | ${f.detail}`);
  }
}

if (wtFindings.length > 0 || histFindings.length > 0) {
  process.exit(1);
}
console.log('[secret-scan] PASS: No secret or private path findings detected.');
