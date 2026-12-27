import { execFile } from 'child_process';
import path from 'path';

const ALLOWED_SCRIPTS = new Set([
  'goal_planner.py',
  'intraday_scanner.py',
  'backtest_engine.py',
  'optimizer_montecarlo.py',
  'strategy_arena.py',
  'portfolio_analytics.py',
  'custom_runner.py',
]);

const PYTHON_DIR = path.resolve(process.cwd(), 'python');
const PYTHON_BIN = process.platform === 'win32' ? 'python' : 'python3';

const SENSITIVE_ENV_PREFIXES = ['SQL_', 'UPSTOX_', 'TELEGRAM_', 'FIREBASE_'];
const SENSITIVE_ENV_KEYS = new Set([
  'CREDENTIALS_ENCRYPTION_KEY',
  'JWT_SECRET',
  'MSSQL_CONNECTION_STRING',
  'GEMINI_API_KEY',
  'DATABASE_URL',
]);

function buildPythonEnv(scriptName: string): NodeJS.ProcessEnv | undefined {
  if (scriptName !== 'custom_runner.py') {
    return undefined;
  }
  const cleanEnv: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (SENSITIVE_ENV_KEYS.has(k)) continue;
    if (SENSITIVE_ENV_PREFIXES.some((prefix) => k.startsWith(prefix))) continue;
    cleanEnv[k] = v;
  }
  cleanEnv.PYTHONDONTWRITEBYTECODE = '1';
  return cleanEnv;
}

export function runPythonJson<T = Record<string, unknown>>(
  scriptName: string,
  payload: Record<string, unknown>,
  timeoutMs = 20000
): Promise<T> {
  if (!ALLOWED_SCRIPTS.has(scriptName)) {
    return Promise.reject(new Error(`Disallowed script: ${scriptName}`));
  }
  const scriptPath = path.resolve(PYTHON_DIR, scriptName);
  if (!scriptPath.startsWith(PYTHON_DIR + path.sep)) {
    return Promise.reject(new Error('Invalid script path'));
  }

  return new Promise((resolve, reject) => {
    const child = execFile(
      PYTHON_BIN,
      [scriptPath],
      {
        timeout: timeoutMs,
        maxBuffer: 8 * 1024 * 1024,
        env: buildPythonEnv(scriptName),
      },
      (error, stdout, stderr) => {
        if (error) {
          return reject(new Error(stderr?.trim() || error.message));
        }
        try {
          const parsed = JSON.parse(stdout) as T;
          resolve(parsed);
        } catch (parseErr) {
          reject(new Error(`Invalid JSON from ${scriptName}: ${(parseErr as Error).message}`));
        }
      }
    );

    if (child.stdin) {
      child.stdin.write(JSON.stringify(payload));
      child.stdin.end();
    }
  });
}
