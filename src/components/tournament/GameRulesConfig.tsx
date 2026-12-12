'use client';

import { useState, useEffect } from 'react';
import {
  MinecraftRules,
  HonorOfKingsRules,
  DeltaForceRules,
  MC_BANNED_ITEMS,
  MC_BANNED_ENCHANTMENTS,
  MC_BANNED_POTIONS,
  HOK_BP_MODES,
} from '@/lib/tournament/engine';

interface GameRulesConfigProps {
  gameName: string;
  rules: string;
  onChange: (rules: string) => void;
}

const defaultMCRules: MinecraftRules = {
  gameMode: 'survival',
  mapType: 'skywars',
  bannedItems: [],
  bannedEnchantments: [],
  bannedPotions: [],
  killTarget: 0,
  timeLimitMinutes: 0,
  autoResetMap: true,
};

const defaultHoKRules: HonorOfKingsRules = {
  bpMode: 'standard_bp',
  banCount: 5,
  dynamicBP: false,
  gameVersion: '',
  winCondition: 'standard',
  serverRegion: '',
};

const defaultDFRules: DeltaForceRules = {
  winCondition: 'total_value',
  timeLimitMinutes: 25,
  maxArmorLevel: 6,
  restrictedAmmo: [],
  restrictedWeapons: [],
  rescueLimit: -1,
  allowRescue: true,
  bonusRules: [],
};

export default function GameRulesConfig({ gameName, rules, onChange }: GameRulesConfigProps) {
  const [mcRules, setMcRules] = useState<MinecraftRules>(defaultMCRules);
  const [hokRules, setHokRules] = useState<HonorOfKingsRules>(defaultHoKRules);
  const [dfRules, setDfRules] = useState<DeltaForceRules>(defaultDFRules);
  const [previewLines, setPreviewLines] = useState<string[]>([]);

  useEffect(() => {
    try {
      if (rules) {
        const parsed = JSON.parse(rules);
        if (gameName === 'minecraft') setMcRules({ ...defaultMCRules, ...parsed });
        else if (gameName === 'honor_of_kings') setHokRules({ ...defaultHoKRules, ...parsed });
        else if (gameName === 'delta_force') setDfRules({ ...defaultDFRules, ...parsed });
      }
    } catch { /* ignore */ }
  }, [gameName]);

  useEffect(() => {
    const lines = generatePreviewLines();
    setPreviewLines(lines);
    if (gameName === 'minecraft') onChange(JSON.stringify(mcRules));
    else if (gameName === 'honor_of_kings') onChange(JSON.stringify(hokRules));
    else if (gameName === 'delta_force') onChange(JSON.stringify(dfRules));
  }, [mcRules, hokRules, dfRules]);

  function generatePreviewLines(): string[] {
    const lines: string[] = [];
    if (gameName === 'minecraft') {
      const modeNames: Record<string, string> = { survival: '生存', creative: '创造', adventure: '冒险', hardcore: '极限' };
      const mapNames: Record<string, string> = { skywars: '空岛战争', crystal_wars: '水晶战争', plains_pvp: '常规平原PVP', custom: '自定义' };
      lines.push(`游戏模式：${modeNames[mcRules.gameMode]}`);
      lines.push(`地图类型：${mapNames[mcRules.mapType]}`);
      if (mcRules.bannedItems.length) lines.push(`禁用物品：${mcRules.bannedItems.join('、')}`);
      if (mcRules.bannedEnchantments.length) lines.push(`禁用附魔：${mcRules.bannedEnchantments.join('、')}`);
      if (mcRules.bannedPotions.length) lines.push(`禁用药水：${mcRules.bannedPotions.join('、')}`);
      if (mcRules.killTarget > 0) lines.push(`击杀目标：先达到 ${mcRules.killTarget} 杀获胜`);
      if (mcRules.timeLimitMinutes > 0) lines.push(`单局时长上限：${mcRules.timeLimitMinutes} 分钟`);
      if (mcRules.autoResetMap) lines.push('每局结束后自动重置/加载全新初始地图');
    } else if (gameName === 'honor_of_kings') {
      const bpNames: Record<string, string> = { global_bp: '全局BP', standard_bp: '常规征召BP', entertainment: '娱乐模式' };
      const winNames: Record<string, string> = { standard: '标准推塔制', speed_push: '速推制', kill_count: '击杀数判胜', economy_lead: '经济领先差判胜' };
      lines.push(`BP规则：${bpNames[hokRules.bpMode]}`);
      if (hokRules.bpMode !== 'entertainment') lines.push(`禁用英雄数量：${hokRules.banCount} 个`);
      if (hokRules.dynamicBP) lines.push('动态BP：前几局使用过的英雄后续局自动禁用');
      if (hokRules.gameVersion) lines.push(`游戏版本锁定：${hokRules.gameVersion}`);
      lines.push(`胜负结算：${winNames[hokRules.winCondition]}`);
      if (hokRules.serverRegion) lines.push(`服务器区域：${hokRules.serverRegion}`);
    } else if (gameName === 'delta_force') {
      const winNames: Record<string, string> = { total_value: '三局总价值评分制', highest_extraction: '单局最高撤离价值制' };
      lines.push(`胜负判定：${winNames[dfRules.winCondition]}`);
      lines.push(`单局时长：${dfRules.timeLimitMinutes} 分钟（超时强制撤离）`);
      if (dfRules.maxArmorLevel < 6) lines.push(`护甲限制：禁止 ${dfRules.maxArmorLevel + 1} 级及以上护甲`);
      if (dfRules.restrictedAmmo.length) lines.push(`限制弹药：${dfRules.restrictedAmmo.join('、')}`);
      if (dfRules.restrictedWeapons.length) lines.push(`限制武器：${dfRules.restrictedWeapons.join('、')}`);
      if (!dfRules.allowRescue) lines.push('禁止救援，全员阵亡即判当局0收益');
      else if (dfRules.rescueLimit >= 0) lines.push(`救援次数限制：${dfRules.rescueLimit} 次`);
      if (dfRules.bonusRules.length) {
        lines.push('额外加分规则：');
        dfRules.bonusRules.forEach(b => lines.push(`  · 带出「${b.item}」额外加 ${b.points} 分`));
      }
      lines.push('未撤离（全员阵亡）本局计0分');
    }
    return lines;
  }

  if (!gameName || gameName === 'call_of_duty') {
    return (
      <div className="lg-card rounded-xl p-4">
        <p className="text-sm text-[#6b7280]">该游戏暂无专属规则配置，使用通用赛制规则。</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* 左侧：配置面板 */}
      <div className="lg:col-span-2 lg-card rounded-xl p-4 space-y-4">
        {gameName === 'minecraft' && <MinecraftPanel rules={mcRules} onChange={setMcRules} />}
        {gameName === 'honor_of_kings' && <HonorOfKingsPanel rules={hokRules} onChange={setHokRules} />}
        {gameName === 'delta_force' && <DeltaForcePanel rules={dfRules} onChange={setDfRules} />}
      </div>

      {/* 右侧：实时规则预览 */}
      <div className="lg-card rounded-xl p-4">
        <h4 className="text-sm font-medium text-[#f9fafb] mb-3 flex items-center gap-2">
          <svg className="w-4 h-4 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          实时规则预览
        </h4>
        <div className="space-y-1.5">
          {previewLines.length === 0 ? (
            <p className="text-xs text-[#6b7280]">配置左侧选项后自动生成规则描述</p>
          ) : (
            previewLines.map((line, i) => (
              <p key={i} className={`text-xs ${line.startsWith('  ·') ? 'text-[#9ca3af] pl-3' : 'text-[#e5e7eb]'}`}>
                {line}
              </p>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Minecraft PVP 配置面板
// ============================================================
function MinecraftPanel({ rules, onChange }: { rules: MinecraftRules; onChange: (r: MinecraftRules) => void }) {
  const toggleItem = (list: string[], item: string) =>
    list.includes(item) ? list.filter(i => i !== item) : [...list, item];

  return (
    <>
      <h3 className="text-sm font-medium text-[#f9fafb]">我的世界 PVP 赛制配置</h3>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">游戏模式</label>
          <select value={rules.gameMode} onChange={e => onChange({ ...rules, gameMode: e.target.value as MinecraftRules['gameMode'] })} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none">
            <option value="survival">生存</option>
            <option value="creative">创造</option>
            <option value="adventure">冒险</option>
            <option value="hardcore">极限</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">地图类型</label>
          <select value={rules.mapType} onChange={e => onChange({ ...rules, mapType: e.target.value as MinecraftRules['mapType'] })} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none">
            <option value="skywars">空岛战争</option>
            <option value="crystal_wars">水晶战争</option>
            <option value="plains_pvp">常规平原PVP</option>
            <option value="custom">自定义</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">禁用物品</label>
        <div className="flex flex-wrap gap-1.5">
          {MC_BANNED_ITEMS.map(item => (
            <button key={item} onClick={() => onChange({ ...rules, bannedItems: toggleItem(rules.bannedItems, item) })}
              className={`text-xs px-2 py-1 rounded-full border transition-colors ${rules.bannedItems.includes(item) ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">禁用附魔</label>
        <div className="flex flex-wrap gap-1.5">
          {MC_BANNED_ENCHANTMENTS.map(item => (
            <button key={item} onClick={() => onChange({ ...rules, bannedEnchantments: toggleItem(rules.bannedEnchantments, item) })}
              className={`text-xs px-2 py-1 rounded-full border transition-colors ${rules.bannedEnchantments.includes(item) ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">禁用药水</label>
        <div className="flex flex-wrap gap-1.5">
          {MC_BANNED_POTIONS.map(item => (
            <button key={item} onClick={() => onChange({ ...rules, bannedPotions: toggleItem(rules.bannedPotions, item) })}
              className={`text-xs px-2 py-1 rounded-full border transition-colors ${rules.bannedPotions.includes(item) ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">击杀数目标 (0=不限)</label>
          <input type="number" value={rules.killTarget} onChange={e => onChange({ ...rules, killTarget: parseInt(e.target.value) || 0 })} min={0} max={100} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">单局时长上限/分钟 (0=不限)</label>
          <input type="number" value={rules.timeLimitMinutes} onChange={e => onChange({ ...rules, timeLimitMinutes: parseInt(e.target.value) || 0 })} min={0} max={120} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
        <input type="checkbox" checked={rules.autoResetMap} onChange={e => onChange({ ...rules, autoResetMap: e.target.checked })} className="accent-[#f59e0b]" />
        每局结束后自动重置/加载全新初始地图
      </label>
    </>
  );
}

// ============================================================
// 王者荣耀 配置面板
// ============================================================
function HonorOfKingsPanel({ rules, onChange }: { rules: HonorOfKingsRules; onChange: (r: HonorOfKingsRules) => void }) {
  return (
    <>
      <h3 className="text-sm font-medium text-[#f9fafb]">王者荣耀 征召/娱乐赛制配置</h3>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">BP规则</label>
        <div className="grid grid-cols-3 gap-2">
          {HOK_BP_MODES.map(mode => (
            <button key={mode.key} onClick={() => onChange({ ...rules, bpMode: mode.key as HonorOfKingsRules['bpMode'] })}
              className={`text-xs px-3 py-2 rounded-lg border text-left transition-colors ${rules.bpMode === mode.key ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
              <div className="font-medium">{mode.name}</div>
              <div className="text-[10px] mt-0.5 opacity-70">{mode.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {rules.bpMode !== 'entertainment' && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">禁用英雄数量</label>
            <select value={rules.banCount} onChange={e => onChange({ ...rules, banCount: parseInt(e.target.value) })} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none">
              <option value={3}>3 个</option>
              <option value={5}>5 个</option>
              <option value={10}>10 个</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">服务器区域</label>
            <input type="text" value={rules.serverRegion} onChange={e => onChange({ ...rules, serverRegion: e.target.value })} placeholder="如：微信区 / QQ区" className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
        <input type="checkbox" checked={rules.dynamicBP} onChange={e => onChange({ ...rules, dynamicBP: e.target.checked })} className="accent-[#f59e0b]" />
        动态BP（BO3/BO5中前几局用过的英雄后续局自动禁用）
      </label>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1">游戏版本锁定</label>
        <input type="text" value={rules.gameVersion} onChange={e => onChange({ ...rules, gameVersion: e.target.value })} placeholder="如：v3.85.1.2" className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">胜负结算侧重点</label>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'standard', name: '标准推塔制' },
            { key: 'speed_push', name: '速推制' },
            { key: 'kill_count', name: '击杀数判胜' },
            { key: 'economy_lead', name: '经济领先差判胜' },
          ].map(opt => (
            <button key={opt.key} onClick={() => onChange({ ...rules, winCondition: opt.key as HonorOfKingsRules['winCondition'] })}
              className={`text-xs px-3 py-2 rounded-lg border transition-colors ${rules.winCondition === opt.key ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
              {opt.name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ============================================================
// 三角洲行动 烽火地带 配置面板
// ============================================================
function DeltaForcePanel({ rules, onChange }: { rules: DeltaForceRules; onChange: (r: DeltaForceRules) => void }) {
  const addBonusRule = () => {
    onChange({ ...rules, bonusRules: [...rules.bonusRules, { item: '', points: 10 }] });
  };
  const removeBonusRule = (idx: number) => {
    onChange({ ...rules, bonusRules: rules.bonusRules.filter((_, i) => i !== idx) });
  };
  const updateBonusRule = (idx: number, field: 'item' | 'points', value: string | number) => {
    const updated = [...rules.bonusRules];
    if (field === 'item') updated[idx].item = value as string;
    else updated[idx].points = value as number;
    onChange({ ...rules, bonusRules: updated });
  };

  return (
    <>
      <h3 className="text-sm font-medium text-[#f9fafb]">三角洲行动 - 烽火地带（摸金撤离）配置</h3>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">胜负判定标准</label>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => onChange({ ...rules, winCondition: 'total_value' })}
            className={`text-xs px-3 py-2 rounded-lg border transition-colors ${rules.winCondition === 'total_value' ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
            三局总价值评分制
          </button>
          <button onClick={() => onChange({ ...rules, winCondition: 'highest_extraction' })}
            className={`text-xs px-3 py-2 rounded-lg border transition-colors ${rules.winCondition === 'highest_extraction' ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
            单局最高撤离价值制
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">单局游戏时长</label>
          <select value={rules.timeLimitMinutes} onChange={e => onChange({ ...rules, timeLimitMinutes: parseInt(e.target.value) })} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none">
            <option value={15}>15 分钟</option>
            <option value={25}>25 分钟</option>
            <option value={30}>30 分钟</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1">最高护甲等级限制</label>
          <select value={rules.maxArmorLevel} onChange={e => onChange({ ...rules, maxArmorLevel: parseInt(e.target.value) })} className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none">
            <option value={6}>不限制 (6级)</option>
            <option value={5}>禁止6级</option>
            <option value={4}>禁止5-6级</option>
            <option value={3}>禁止4-6级</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1">限制弹药/枪械（逗号分隔）</label>
        <input type="text" value={rules.restrictedAmmo.join(',')} onChange={e => onChange({ ...rules, restrictedAmmo: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })} placeholder="如：4级穿甲弹, 5级穿甲弹" className="w-full lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">救援与复活机制</label>
        <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer mb-2">
          <input type="checkbox" checked={rules.allowRescue} onChange={e => onChange({ ...rules, allowRescue: e.target.checked })} className="accent-[#f59e0b]" />
          允许救援
        </label>
        {rules.allowRescue && (
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1">救援次数限制 (-1=无限)</label>
            <input type="number" value={rules.rescueLimit} onChange={e => onChange({ ...rules, rescueLimit: parseInt(e.target.value) || -1 })} min={-1} max={10} className="w-24 lg-input rounded-lg px-3 py-2 text-sm text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs text-[#9ca3af]">额外加分规则</label>
          <button onClick={addBonusRule} className="text-xs text-[#f59e0b] hover:text-[#d97706]">+ 添加</button>
        </div>
        {rules.bonusRules.map((rule, idx) => (
          <div key={idx} className="flex items-center gap-2 mb-2">
            <input type="text" value={rule.item} onChange={e => updateBonusRule(idx, 'item', e.target.value)} placeholder="物品名称" className="flex-1 lg-input rounded-lg px-3 py-1.5 text-xs text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
            <span className="text-xs text-[#6b7280]">加</span>
            <input type="number" value={rule.points} onChange={e => updateBonusRule(idx, 'points', parseInt(e.target.value) || 0)} className="w-16 lg-input rounded-lg px-2 py-1.5 text-xs text-[#e5e7eb] focus:border-[#f59e0b] outline-none" />
            <span className="text-xs text-[#6b7280]">分</span>
            <button onClick={() => removeBonusRule(idx)} className="text-xs text-red-400 hover:text-red-300">删除</button>
          </div>
        ))}
      </div>
    </>
  );
}
