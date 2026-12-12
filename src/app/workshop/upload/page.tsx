'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { getAuthToken, clearAuthAndRedirect } from '@/lib/auth-fetch';
import { GAME_CATEGORIES } from '@/lib/games/constants';

interface ScanIssue {
  rule: string;
  level: string;
  file: string;
  line: number;
  detail: string;
}

interface ScanReport {
  verdict: 'passed' | 'warning' | 'rejected';
  passed: boolean;
  issues: ScanIssue[];
  stats: {
    fileCount: number;
    totalUncompressedSize: number;
    entryFile: string | null;
    scannedTextFiles: number;
  };
}

const SCAN_ITEMS = [
  { key: 'size', label: '包体积 ≤ 50MB' },
  { key: 'entry', label: 'manifest 与入口 index.html' },
  { key: 'count', label: '文件数 ≤ 500' },
  { key: 'extension', label: '文件类型白名单' },
  { key: 'path', label: '无路径穿越/越权' },
  { key: 'code', label: '无危险代码/外域外传' },
];

// R 编码 → 前端安检动画项映射（R1xx 资源/文件系统类 R2xx 危险代码类 R3xx 游戏完整性类）
function issueRuleToKey(rule: string): string {
  const m = /^R(\d)/.exec(rule);
  const cls = m ? m[1] : '';
  if (cls === '2') return 'code';
  if (cls === '3') return 'entry';
  if (rule.startsWith('R101') || rule.startsWith('R102') || rule.startsWith('R105')) return 'path';
  if (rule.startsWith('R103')) return 'count';
  if (rule.startsWith('R104') || rule.startsWith('R108') || rule.startsWith('R109')) return 'size';
  if (rule.startsWith('R106') || rule.startsWith('R107')) return 'entry';
  return 'code';
}

export default function WorkshopUploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('casual');
  const [coverUrl, setCoverUrl] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [slug, setSlug] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState('');
  const [toastType, setToastType] = useState<'ok' | 'err'>('ok');
  const [lastReport, setLastReport] = useState<ScanReport | null>(null);

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast(msg);
    setToastType(type);
    setTimeout(() => setToast(''), 3000);
  };

  const pickFile = (f: File | null) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.zip')) {
      showToast('仅支持 .zip 格式的游戏包', 'err');
      return;
    }
    if (f.size > 50 * 1024 * 1024) {
      showToast('游戏包大小不能超过 50MB', 'err');
      return;
    }
    setFile(f);
    if (!name) setName(f.name.replace(/\.zip$/i, '').slice(0, 60));
    setCheckedItems([]);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files?.[0] || null);
  }, []);

  // 模拟安检逐项打勾动画（视觉展示，真实结果由后端返回）
  const runScanAnimation = () => {
    setCheckedItems([]);
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setCheckedItems(SCAN_ITEMS.slice(0, i).map((s) => s.key));
      if (i >= SCAN_ITEMS.length) clearInterval(timer);
    }, 220);
  };

  useEffect(() => {
    if (!getAuthToken()) {
      clearAuthAndRedirect('请先登录后提交作品');
    }
  }, []);

  const submit = async () => {
    if (!getAuthToken()) {
      clearAuthAndRedirect('请先登录后提交作品');
      return;
    }
    if (!file) {
      showToast('请先选择游戏 zip 包', 'err');
      return;
    }
    if (!name.trim()) {
      showToast('请填写游戏名称', 'err');
      return;
    }
    setScanning(true);
    runScanAnimation();
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('name', name.trim());
      formData.append('description', description.trim());
      formData.append('category', category);
      formData.append('coverUrl', coverUrl.trim());
      formData.append('version', version.trim() || '1.0.0');
      if (slug.trim()) formData.append('slug', slug.trim().toLowerCase());

      const res = await fetch('/api/workshop/games', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
        body: formData,
      });
      const json = await res.json();

      if (json.success) {
        const report: ScanReport | undefined = json.data?.scanReport;
        if (report) setLastReport(report);
        if (report?.verdict === 'warning') {
          showToast('安检通过但有警告项，已进入人工审核（见下方报告）');
        } else {
          showToast('安检通过，已提交人工审核');
        }
        setTimeout(() => router.push('/workshop'), 2500);
      } else {
        const report: ScanReport | undefined = json.data?.scanReport;
        if (report) {
          setLastReport(report);
          const failedKeys = Array.from(new Set(report.issues.map((it) => issueRuleToKey(it.rule))));
          setCheckedItems(SCAN_ITEMS.filter((s) => !failedKeys.includes(s.key)).map((s) => s.key));
          showToast(`安检拒绝（${report.issues.length} 项问题），详见下方报告`, 'err');
        } else {
          showToast(json.error || '提交失败', 'err');
        }
      }
    } catch {
      showToast('网络错误，请稍后重试', 'err');
    } finally {
      setScanning(false);
      setSubmitting(false);
    }
  };

  return (
    <ResponsiveLayout title="上架提交">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        {/* Header */}
        <div className="border-b border-[#23272f]">
          <div className="max-w-5xl mx-auto px-4 py-6">
            <h1 className="text-2xl font-bold text-[#f9fafb] mb-1">上架提交</h1>
            <p className="text-sm text-[#6b7280]">上传 GDevelop 导出的 HTML5 zip 包，通过安检与审核后上架</p>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 左列：上传 + 表单 */}
          <div className="lg:col-span-7 space-y-5">
            {/* zip 上传区 */}
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
              <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">游戏包（HTML5 zip）</h2>
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragOver ? 'border-[#f59e0b] bg-[#f59e0b]/5' : 'border-[#23272f] hover:border-[#f59e0b]/40'}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".zip"
                  className="hidden"
                  onChange={(e) => pickFile(e.target.files?.[0] || null)}
                />
                <svg className="w-10 h-10 mx-auto text-[#f59e0b]/70 mb-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>
                {file ? (
                  <div>
                    <p className="text-sm text-[#e5e7eb] font-medium">{file.name}</p>
                    <p className="mt-1 text-xs text-[#6b7280]">{(file.size / 1024 / 1024).toFixed(2)} MB · 点击可更换</p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm text-[#9ca3af]">拖拽 zip 到此处，或点击选择文件</p>
                    <p className="mt-1 text-xs text-[#6b7280]">≤ 50MB · 解压后 ≤ 500 个文件 · 根目录需含 index.html</p>
                  </div>
                )}
              </div>

              {/* 安检 6 项 */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SCAN_ITEMS.map((item) => {
                  const checked = checkedItems.includes(item.key);
                  return (
                    <div
                      key={item.key}
                      className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs border transition-all duration-300 ${checked ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-[#23272f] bg-[#0f1117] text-[#6b7280]'}`}
                    >
                      {checked ? (
                        <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                      ) : (
                        <span className="w-3.5 h-3.5 rounded-full border border-[#2d323c] shrink-0" />
                      )}
                      {item.label}
                    </div>
                  );
                })}
              </div>

              {/* 安检报告（三档结论 + 四要素明细） */}
              {lastReport && (
                <div className="mt-4 rounded-lg border border-[#23272f] bg-[#0f1117] p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${lastReport.verdict === 'passed' ? 'bg-emerald-500/15 text-emerald-400' : lastReport.verdict === 'warning' ? 'bg-amber-500/15 text-amber-400' : 'bg-red-500/15 text-red-400'}`}>
                      {lastReport.verdict === 'passed' ? '安检通过' : lastReport.verdict === 'warning' ? '警告：进入人工审核' : '拒绝：不可上架'}
                    </span>
                    <span className="text-xs text-[#6b7280]">
                      共 {lastReport.stats.fileCount} 个文件 · 解压 {Math.round(lastReport.stats.totalUncompressedSize / 1024)}KB · 深扫 {lastReport.stats.scannedTextFiles} 个文本
                    </span>
                  </div>
                  {lastReport.issues.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[#9ca3af] border-b border-[#23272f]">
                            <th className="text-left py-1.5 pr-2 font-medium">规则编号</th>
                            <th className="text-left py-1.5 pr-2 font-medium">级别</th>
                            <th className="text-left py-1.5 pr-2 font-medium">文件:行号</th>
                            <th className="text-left py-1.5 font-medium">原因说明</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lastReport.issues.map((it, i) => (
                            <tr key={i} className="border-b border-[#23272f]/50 align-top">
                              <td className="py-1.5 pr-2 font-mono text-[#f59e0b] whitespace-nowrap">{it.rule}</td>
                              <td className="py-1.5 pr-2 whitespace-nowrap">
                                <span className={it.level === 'block' ? 'text-red-400' : 'text-amber-400'}>{it.level === 'block' ? '拒绝' : '警告'}</span>
                              </td>
                              <td className="py-1.5 pr-2 font-mono text-[#9ca3af] whitespace-nowrap">
                                {it.file}
                                {typeof it.line === 'number' ? (it.line > 0 ? `:${it.line}` : ':包级') : ''}
                              </td>
                              <td className="py-1.5 text-[#e5e7eb]">{it.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-emerald-400">未发现任何风险项</p>
                  )}
                </div>
              )}
            </div>

            {/* 游戏资料 */}
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4 space-y-4">
              <h2 className="text-sm font-semibold text-[#f9fafb]">游戏资料</h2>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">游戏名称 *</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 60))}
                  placeholder="给自己的游戏起个响亮的名字"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">游戏简介</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value.slice(0, 2000))}
                  placeholder="介绍一下玩法、特色和操作方式（≤ 2000 字）"
                  rows={4}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 resize-none transition-colors"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">分类</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full appearance-none px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/40 cursor-pointer"
                  >
                    {GAME_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9ca3af] mb-1.5">版本号</label>
                  <input
                    value={version}
                    onChange={(e) => setVersion(e.target.value.slice(0, 20))}
                    className="w-full px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">封面图 URL（可选）</label>
                <div className="flex gap-3 items-start">
                  <input
                    value={coverUrl}
                    onChange={(e) => setCoverUrl(e.target.value.trim())}
                    placeholder="https://... 建议使用社区图床链接"
                    className="flex-1 px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
                  />
                  {coverUrl && /^https?:\/\//.test(coverUrl) && (
                    <img
                      src={coverUrl}
                      alt="封面预览"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      className="w-20 h-12 object-cover rounded-md border border-[#23272f]"
                    />
                  )}
                </div>
              </div>

              {/* 高级选项 */}
              <div>
                <button onClick={() => setShowAdvanced(!showAdvanced)} className="text-xs text-[#f59e0b] hover:underline">
                  {showAdvanced ? '收起高级选项' : '高级选项（自定义游戏地址）'}
                </button>
                {showAdvanced && (
                  <div className="mt-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#6b7280] shrink-0">/games/</span>
                      <input
                        value={slug}
                        onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40))}
                        placeholder="my-cool-game（3-40 位小写字母/数字/连字符）"
                        className="flex-1 px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#6b7280]">留空则自动生成游戏地址</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 右列：须知 + 提交 */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
              <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">上架须知</h3>
              <ul className="space-y-2 text-xs text-[#9ca3af] leading-relaxed">
                <li>· 仅允许上传自制的 HTML5 游戏（GDevelop 导出包最理想），禁止搬运他人作品</li>
                <li>· 包内不得包含外域请求、eval、cookie 读取等危险代码（系统会自动扫描）</li>
                <li>· 游戏内容需遵守社区规范，含违规内容将被拒绝并按情节处罚</li>
                <li>· 提交后进入人工审核，审核结果会通过站内通知告知</li>
                <li>· 上架后游戏运行在沙箱 iframe 中，与社区数据完全隔离</li>
              </ul>
            </div>
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
              <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">审核流程</h3>
              <ol className="space-y-3">
                {[
                  ['提交上架', '安检 + 资料校验'],
                  ['自动安检', '包体积 / 入口 / 白名单 / 危险代码'],
                  ['人工审核', '管理员确认内容与质量'],
                  ['上架', '进入游戏中心，全社区可玩'],
                ].map(([title, desc], i) => (
                  <li key={i} className="flex gap-3">
                    <span className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${i === 0 ? 'bg-[#f59e0b] text-[#0f1117]' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                      {i + 1}
                    </span>
                    <div>
                      <p className="text-sm text-[#e5e7eb]">{title}</p>
                      <p className="text-xs text-[#6b7280]">{desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <button
              onClick={submit}
              disabled={submitting || !file || !name.trim()}
              className="w-full py-3.5 rounded-xl bg-[#f59e0b] text-[#0f1117] text-sm font-semibold hover:bg-[#fbbf24] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {submitting ? '安检扫描中...' : '提交上架申请'}
            </button>
            <p className="text-center text-xs text-[#6b7280]">提交即表示你已阅读并同意上架须知</p>
          </div>
        </div>

        {toast && (
          <div className={`fixed top-16 left-1/2 -translate-x-1/2 px-4 py-2 rounded-lg shadow-lg z-[9999] text-sm bg-[#181b22] border ${toastType === 'ok' ? 'border-[#f59e0b]/40' : 'border-red-500/40 text-red-300'}`}>
            {toast}
          </div>
        )}
      </div>
      <BottomNavigation />
    </ResponsiveLayout>
  );
}
