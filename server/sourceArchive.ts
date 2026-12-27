import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.aistudio',
  '.angular',
  'out-tsc',
  '__pycache__',
  'drizzle',
  'data',
]);

const EXCLUDED_FILE_NAMES = new Set([
  'server.js',
  '.DS_Store',
]);

function isExcludedFile(name: string): boolean {
  if (EXCLUDED_FILE_NAMES.has(name)) return true;
  if (name === '.env' || name.startsWith('.env.')) {
    return name !== '.env.example';
  }
  if (name.endsWith('.pyc') || name.endsWith('.sqlite3') || name.endsWith('.sqlite3-wal') || name.endsWith('.sqlite3-shm')) {
    return true;
  }
  return false;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTimeDate(mtime: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, mtime.getFullYear());
  const month = mtime.getMonth() + 1;
  const day = mtime.getDate();
  const hours = mtime.getHours();
  const minutes = mtime.getMinutes();
  const seconds = Math.floor(mtime.getSeconds() / 2);
  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function collectFiles(rootDir: string, currentDir: string, out: Array<{ absPath: string; relPath: string }>): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const absPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      collectFiles(rootDir, absPath, out);
    } else if (entry.isFile()) {
      if (isExcludedFile(entry.name)) continue;
      const stat = fs.statSync(absPath);
      if (stat.size > 10 * 1024 * 1024) continue;
      const rel = path.relative(rootDir, absPath).split(path.sep).join('/');
      out.push({ absPath, relPath: `arthapaper/${rel}` });
    }
  }
}

/** Build a clean ZIP archive of the project source tree (no secrets, node_modules, or build outputs). */
export function buildProjectSourceZip(rootDir: string = process.cwd()): {
  buffer: Buffer;
  fileCount: number;
} {
  const resolvedRoot = path.resolve(rootDir);
  const files: Array<{ absPath: string; relPath: string }> = [];
  collectFiles(resolvedRoot, resolvedRoot, files);

  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const raw = fs.readFileSync(f.absPath);
    const stat = fs.statSync(f.absPath);
    const { dosTime, dosDate } = dosTimeDate(stat.mtime);
    const nameBuf = Buffer.from(f.relPath, 'utf8');
    const crc = crc32(raw);
    const compressed = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = compressed.length < raw.length;
    const data = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, data);
    centralParts.push(centralHeader, nameBuf);

    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return {
    buffer: Buffer.concat([...localParts, ...centralParts, eocd]),
    fileCount: files.length,
  };
}
