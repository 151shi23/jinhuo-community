/**
 * 游戏包（HTML5 zip）安全扫描引擎 v2 —— 作者上传安检流水线核心
 *
 * 三档结论：passed（通过，进人工审核）/ warning（警告，进待审且审核员可见明细）/ rejected（拒绝，进不了审核队列，作者可见原因）
 * 报告四要素：规则编号（rule）/ 级别（level）/ 文件名（file）/ 行号（line）+ 原因说明（detail），缺一不可。
 *
 * 必拦清单（block → rejected）：
 *   逃逸沙箱类   R204 操纵父页/iframe 逃逸
 *   数据外传类   R202 外域请求 / R203 外域脚本引用 / R205 cookie 窃取 / R206 document.write 注入 / R207 凭证外传 / R208 WebSocket 外连
 *   假游戏类     R301 未接平台桥协议（jinhuo:ready/score 缺失）
 *   资源滥用类   R104 包体超限 / R103 文件数滥用 / R108 解压总量炸弹 / R109 单文件压缩比炸弹 / R102 白名单外类型
 *   文件系统类   R101 路径穿越 / R105 缺入口
 *   manifest     R106 game.json 缺失 / R107 关键字段缺失
 *   危险执行     R201 eval/Function 动态执行入口
 * 警告级（warn → warning，人工审核把关）：
 *   R302 超大文本跳过深扫 / R303 动态执行变体（new Function/setTimeout 字符串）/ R304 静态资源外链
 *
 * 解压炸弹防护：JSZip.loadAsync 仅解析中央目录（lazy 解压，不触碰文件数据）；
 * 先按目录元数据（uncompressedSize）做总量与压缩比校验，命中直接拒绝，绝不解压内容 → 服务不 OOM。
 */
import JSZip from 'jszip';

export type ScanLevel = 'block' | 'warn';

export interface GameScanIssue {
  rule: string;           // 规则编号，如 R201
  level: ScanLevel;       // 级别：block=拒绝 / warn=警告
  file: string;           // 命中文件（'-' 表示包级全局规则）
  line: number | null;    // 命中行号（文本规则）；包级规则为 null
  detail: string;         // 原因说明（作者可读）
}

export type ScanVerdict = 'passed' | 'warning' | 'rejected';

export interface GameScanReport {
  passed: boolean;        // 兼容 v1：无任何 issue 时 true
  verdict: ScanVerdict;   // 三档结论
  issues: GameScanIssue[];
  rulesVersion: string;   // 规则库版本
  stats: {
    fileCount: number;
    totalUncompressedSize: number;
    entryFile: string | null;
    scannedTextFiles: number;
  };
}

export const GAME_MAX_ZIP_BYTES = 50 * 1024 * 1024;      // 50MB 压缩包上限
export const GAME_MAX_FILES = 500;                        // 文件数上限
export const GAME_MAX_UNCOMPRESSED = 150 * 1024 * 1024;   // 解压总量上限（炸弹防线）
export const GAME_MAX_ENTRY_RATIO = 200;                  // 单文件压缩比上限
export const GAME_RATIO_MIN_SIZE = 10 * 1024 * 1024;      // 压缩比规则生效的最小解压体积
const MAX_TEXT_SCAN_BYTES = 2 * 1024 * 1024;              // 单文本文件内容扫描上限（超限跳过内容深扫并 warn）

export const SCAN_RULES_VERSION = 'scan-2026w38-2';

/** JSZipObject 未公开 uncompressedSize，经内部 _data 读取（zip.load 后已填充） */
function entrySize(entry: JSZip.JSZipObject): number {
  const size = (entry as unknown as { _data?: { uncompressedSize?: number; compressedSize?: number } })._data;
  return Number(size?.uncompressedSize || 0);
}
function entryCompressed(entry: JSZip.JSZipObject): number {
  const size = (entry as unknown as { _data?: { compressedSize?: number } })._data;
  return Number(size?.compressedSize || 0);
}

const ALLOWED_EXTENSIONS = new Set([
  'html', 'htm', 'js', 'mjs', 'cjs', 'css', 'json', 'txt', 'xml', 'csv',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp',
  'mp3', 'ogg', 'wav', 'm4a', 'mp4', 'webm',
  'ttf', 'otf', 'woff', 'woff2', 'eot',
  'atlas', 'fnt', 'properties', 'tmx', 'tsx',
]);

const TEXT_SCAN_EXTENSIONS = new Set(['html', 'htm', 'js', 'mjs', 'cjs', 'css', 'json', 'svg', 'xml', 'txt']);

interface TextPattern {
  rule: string;
  level: ScanLevel;
  detail: string;
  regex: RegExp;
}

/** 文本危险模式（block 级 + warn 级）。行号 = 命中位置前的换行数 + 1 */
const TEXT_PATTERNS: TextPattern[] = [
  // —— 危险执行入口（必拦）——
  { rule: 'R201', level: 'block', detail: '危险执行入口：eval() 动态执行任意代码', regex: /(^|[^\w.$])eval\s*\(/ },
  { rule: 'R201', level: 'block', detail: '危险执行入口：new Function() 动态构造代码', regex: /new\s+Function\s*\(/ },
  // —— 数据外传类（必拦）——
  { rule: 'R202', level: 'block', detail: '数据外传：fetch 请求外部域', regex: /fetch\s*\(\s*['"`]https?:\/\//i },
  { rule: 'R202', level: 'block', detail: '数据外传：XMLHttpRequest 请求', regex: /new\s+XMLHttpRequest\s*\(/ },
  { rule: 'R202', level: 'block', detail: '数据外传：动态注入外域脚本', regex: /createElement\s*\(\s*['"`]script['"`]\s*\)[\s\S]{0,160}\.src\s*=\s*['"`]https?:\/\//i },
  { rule: 'R203', level: 'block', detail: '数据外传：静态引用外部域脚本', regex: /<script\b[^>\n]{0,400}?src\s*=\s*["']https?:\/\//i },
  { rule: 'R208', level: 'block', detail: '数据外传：建立外部 WebSocket 连接', regex: /new\s+WebSocket\s*\(\s*['"`]wss?:\/\//i },
  { rule: 'R205', level: 'block', detail: '窃取凭据：读写 document.cookie', regex: /document\s*\.\s*cookie/ },
  { rule: 'R206', level: 'block', detail: '脚本注入：document.write 写入 script 标签', regex: /document\s*\.\s*write(?:ln)?\s*\(\s*['"`]?\s*<script/i },
  { rule: 'R207', level: 'block', detail: '窃取凭据：读取本地存储并外传（疑似凭证窃取）', regex: /localStorage[\s\S]{0,200}(\.send\s*\(|new\s+XMLHttpRequest|fetch\s*\()/ },
  // —— 逃逸沙箱类（必拦）——
  { rule: 'R204', level: 'block', detail: '逃逸沙箱：操纵父窗口/顶层窗口（iframe 脱逃）', regex: /window\s*\.\s*(top|parent)\s*\.\s*(location|open)/ },
  { rule: 'R204', level: 'block', detail: '逃逸沙箱：访问顶层框架 document（跨框攻击）', regex: /window\s*\.\s*top\s*\.\s*document/ },
  // —— 警告级（人工审核把关）——
  { rule: 'R303', level: 'warn', detail: '动态执行变体：setTimeout/setInterval 以字符串执行代码', regex: /set(?:Timeout|Interval)\s*\(\s*['"`][^'"`]{8,}['"`]/ },
  { rule: 'R304', level: 'warn', detail: '静态资源外链：引用外部域图片/字体/媒体（离线不可用且泄露访问者信息）', regex: /<(?:img|source|audio|video|link)\b[^>\n]{0,300}?(?:src|href)\s*=\s*["']https?:\/\//i },
];

/**
 * R207 精确放行：官方 postMessage 桥模式（parent.postMessage(...)）为合法父子通信通道，
 * 扫描前将桥调用片段剔除，避免「桥调用与 localStorage 相邻」造成的误报。
 */
function stripOfficialBridgeCalls(text: string): string {
  return text.replace(/(window\s*\.\s*)?parent\s*\.\s*postMessage\s*\((?:[^()]|\([^()]*\))*\)/g, 'parent.postMessage(BRIDGE)');
}

/** 计算命中位置对应的行号（1 起） */
function lineAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function extOf(path: string): string {
  const idx = path.lastIndexOf('.');
  if (idx < 0) return '';
  return path.slice(idx + 1).toLowerCase();
}

function isUnsafePath(path: string): boolean {
  return (
    path.startsWith('/') ||
    path.includes('../') ||
    path.includes('..\\') ||
    /^[a-zA-Z]:/.test(path) ||
    path.includes('\0')
  );
}

function issue(rule: string, level: ScanLevel, file: string, line: number | null, detail: string): GameScanIssue {
  // line=0 约定为「包级规则」（无具体行号，如清单缺失/包体积超限），渲染层显示「包级」
  return { rule, level, file, line: typeof line === 'number' ? line : 0, detail };
}

/** manifest（game.json）校验：R106 缺失 / R107 关键字段缺失 */
async function checkManifest(entries: JSZip.JSZipObject[], issues: GameScanIssue[]): Promise<void> {
  const manifestEntry =
    entries.find((e) => e.name.toLowerCase() === 'game.json') ||
    entries.find((e) => /^[^/]+\/game\.json$/i.test(e.name));
  if (!manifestEntry) {
    issues.push(issue('R106', 'block', 'game.json', 1, '缺少 game.json 清单文件：包内必须提供游戏清单（name/version/entry）'));
    return;
  }
  let parsed: { name?: unknown; version?: unknown; entry?: unknown } | null = null;
  try {
    parsed = JSON.parse(await manifestEntry.async('string'));
  } catch {
    issues.push(issue('R106', 'block', manifestEntry.name, 1, 'game.json 不是合法 JSON，无法解析'));
    return;
  }
  if (!parsed || typeof parsed !== 'object') {
    issues.push(issue('R106', 'block', manifestEntry.name, 1, 'game.json 内容必须是 JSON 对象'));
    return;
  }
  if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
    issues.push(issue('R107', 'block', manifestEntry.name, 1, 'manifest 缺少关键字段 name（游戏名，非空字符串）'));
  }
  if (typeof parsed.version !== 'string' || !/^\d+\.\d+\.\d+/.test(parsed.version)) {
    issues.push(issue('R107', 'block', manifestEntry.name, 1, 'manifest 缺少关键字段 version（语义化版本号，如 1.0.0）'));
  }
  if (typeof parsed.entry !== 'string' || !parsed.entry.trim()) {
    issues.push(issue('R107', 'block', manifestEntry.name, 1, 'manifest 缺少关键字段 entry（入口文件相对路径，如 index.html）'));
  } else {
    const entryPath = String(parsed.entry).replace(/^\.\//, '');
    const entryExists = entries.some((e) => e.name === entryPath || e.name.endsWith(`/${entryPath}`));
    if (!entryExists) {
      issues.push(issue('R107', 'block', manifestEntry.name, 1, `manifest.entry 指向的文件不存在：${entryPath}`));
    }
  }
}

/** 假游戏检测：入口 HTML/JS 必须接入平台桥协议（jinhuo:ready 或 jinhuo:score） */
function checkBridge(entries: JSZip.JSZipObject[], entryFile: string | null, readTexts: Map<string, string>, issues: GameScanIssue[]): void {
  if (!entryFile) return;
  const candidates = [entryFile, entryFile.replace(/\.html?$/i, '.js')];
  let bridged = false;
  for (const name of candidates) {
    const text = readTexts.get(name);
    if (text && /jinhuo:(ready|score)/.test(text)) bridged = true;
  }
  if (!bridged) {
    // 兜底：任何已读文本里出现 jinhuo: 桥调用也算接入
    for (const [, text] of readTexts) {
      if (/jinhuo:(ready|score)/.test(text)) { bridged = true; break; }
    }
  }
  if (!bridged) {
    issues.push(issue('R301', 'block', entryFile || 'index.html', 1, '假游戏：未接入平台桥协议（jinhuo:ready / jinhuo:score），无法通过正规通道上报成绩'));
  }
}

/**
 * 扫描游戏 zip 包，返回结构化安检报告（三档结论 + 四要素问题列表）
 */
export async function scanGameZip(buffer: Buffer): Promise<GameScanReport> {
  const issues: GameScanIssue[] = [];

  // R104 包体超限（双层防线之一，API 层也会先拦）
  if (buffer.length > GAME_MAX_ZIP_BYTES) {
    return {
      passed: false, verdict: 'rejected', rulesVersion: SCAN_RULES_VERSION,
      issues: [issue('R104', 'block', '-', null, `压缩包体积 ${Math.ceil(buffer.length / 1024 / 1024)}MB 超过上限 50MB`)],
      stats: { fileCount: 0, totalUncompressedSize: 0, entryFile: null, scannedTextFiles: 0 },
    };
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer); // 仅解析目录元数据，不解压文件内容
  } catch {
    return {
      passed: false, verdict: 'rejected', rulesVersion: SCAN_RULES_VERSION,
      issues: [issue('R104', 'block', '-', null, '无法解析 zip 包，文件可能损坏或不是有效 zip')],
      stats: { fileCount: 0, totalUncompressedSize: 0, entryFile: null, scannedTextFiles: 0 },
    };
  }

  const entries = Object.values(zip.files).filter((f) => !f.dir);
  const stats = {
    fileCount: entries.length,
    totalUncompressedSize: 0,
    entryFile: null as string | null,
    scannedTextFiles: 0,
  };

  // ===== 第一阶段：目录元数据安检（不解压任何内容 → 解压炸弹无法触发 OOM） =====
  if (entries.length > GAME_MAX_FILES) {
    issues.push(issue('R103', 'block', '-', null, `解压后文件数 ${entries.length} 超过上限 ${GAME_MAX_FILES}`));
  }

  for (const entry of entries) {
    const name = entry.name;
    const size = entrySize(entry);
    stats.totalUncompressedSize += size;

    // R101 文件系统类：路径穿越
    if (isUnsafePath(name)) {
      issues.push(issue('R101', 'block', name, null, '不安全的文件路径（绝对路径、盘符或包含 ..，存在越权写入风险）'));
      continue;
    }

    // R102 资源滥用类：白名单外类型
    const ext = extOf(name);
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      issues.push(issue('R102', 'block', name, null, `不允许的文件类型 .${ext || '(无扩展名)'}（白名单外）`));
      continue;
    }

    // R108/R109 资源滥用类：解压炸弹（目录元数据阶段直接判定，绝不解压内容）
    if (size > GAME_MAX_UNCOMPRESSED) {
      issues.push(issue('R108', 'block', name, null, `解压炸弹：单文件解压体积 ${Math.ceil(size / 1024 / 1024)}MB 超过上限 150MB，已拒绝解压`));
      continue;
    }
    const compressed = entryCompressed(entry);
    if (size > GAME_RATIO_MIN_SIZE && compressed > 0 && size / compressed > GAME_MAX_ENTRY_RATIO) {
      issues.push(issue('R109', 'block', name, null, `解压炸弹：压缩比 ${Math.round(size / compressed)}:1 异常（解压 ${Math.ceil(size / 1024 / 1024)}MB / 压缩 ${Math.ceil(compressed / 1024)}KB），已拒绝解压`));
      continue;
    }
  }

  if (stats.totalUncompressedSize > GAME_MAX_UNCOMPRESSED) {
    issues.push(issue('R108', 'block', '-', null, `解压炸弹：解压总量 ${Math.ceil(stats.totalUncompressedSize / 1024 / 1024)}MB 超过上限 150MB`));
  }

  // 入口文件 index.html（根目录或单层子目录）
  const names = entries.map((e) => e.name);
  const rootEntry = names.find((n) => n.toLowerCase() === 'index.html' || n.toLowerCase() === 'index.htm');
  const nestedEntry = names.find((n) => /^[^/]+\/index\.html?$/i.test(n));
  stats.entryFile = rootEntry || nestedEntry || null;
  if (!stats.entryFile) {
    issues.push(issue('R105', 'block', '-', null, '缺少入口文件 index.html（需位于压缩包根目录或单层子目录内）'));
  }

  // ===== 第二阶段：内容安检（仅小体积白名单文本文件；超限文本跳过深扫并 warn） =====
  const readTexts = new Map<string, string>();
  for (const entry of entries) {
    const name = entry.name;
    const ext = extOf(name);
    const size = entrySize(entry);
    if (!TEXT_SCAN_EXTENSIONS.has(ext)) continue;
    if (size > MAX_TEXT_SCAN_BYTES) {
      issues.push(issue('R302', 'warn', name, null, `文本文件体积 ${Math.ceil(size / 1024)}KB 超过深度扫描上限 2MB，已跳过内容扫描（请人工复核）`));
      continue;
    }
    try {
      const rawText = await entry.async('string');
      stats.scannedTextFiles += 1;
      const text = stripOfficialBridgeCalls(rawText);
      readTexts.set(name, rawText);
      for (const p of TEXT_PATTERNS) {
        const m = p.regex.exec(text);
        if (m) {
          issues.push(issue(p.rule, p.level, name, lineAt(text, m.index), p.detail));
        }
      }
    } catch {
      // 单文件读取失败不阻断整体扫描
    }
  }

  // ===== 第三阶段：manifest 与假游戏检测 =====
  await checkManifest(entries, issues);
  checkBridge(entries, stats.entryFile, readTexts, issues);

  // ===== 三档结论 =====
  const hasBlock = issues.some((i) => i.level === 'block');
  const verdict: ScanVerdict = hasBlock ? 'rejected' : issues.length > 0 ? 'warning' : 'passed';
  issues.sort((a, b) => (a.level === b.level ? a.rule.localeCompare(b.rule) : a.level === 'block' ? -1 : 1));

  return { passed: !hasBlock, verdict, issues, rulesVersion: SCAN_RULES_VERSION, stats };
}
