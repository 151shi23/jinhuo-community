'use client';

import { useState, useRef, useCallback, useEffect } from 'react';

interface BracketNode {
  id: string;
  x: number;
  y: number;
  slotA: { id: number; name: string } | null;
  slotB: { id: number; name: string } | null;
  winner: number | null;
  scheduledAt: string;
  connections: string[]; // target node IDs
  round: number;
}

interface TeamItem {
  id: number;
  name: string;
  logo: string;
}

interface BracketBuilderProps {
  teams: TeamItem[];
  nodes: BracketNode[];
  onChange: (nodes: BracketNode[]) => void;
  onSave: () => void;
}

export default function BracketBuilder({ teams, nodes: initialNodes, onChange, onSave }: BracketBuilderProps) {
  const [nodes, setNodes] = useState<BracketNode[]>(initialNodes);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [connecting, setConnecting] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [editingTime, setEditingTime] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [dragTeam, setDragTeam] = useState<TeamItem | null>(null);
  const [dropTarget, setDropTarget] = useState<{ nodeId: string; slot: 'A' | 'B' } | null>(null);

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes]);

  const updateNodes = useCallback((newNodes: BracketNode[]) => {
    setNodes(newNodes);
    onChange(newNodes);
  }, [onChange]);

  // 添加节点
  const addNode = () => {
    const maxRound = nodes.reduce((max, n) => Math.max(max, n.round), 0);
    const newNode: BracketNode = {
      id: `node_${Date.now()}`,
      x: 100 + (nodes.length % 4) * 250,
      y: 80 + Math.floor(nodes.length / 4) * 150,
      slotA: null,
      slotB: null,
      winner: null,
      scheduledAt: '',
      connections: [],
      round: maxRound + 1,
    };
    updateNodes([...nodes, newNode]);
  };

  // 删除节点
  const removeNode = (id: string) => {
    const updated = nodes
      .filter(n => n.id !== id)
      .map(n => ({ ...n, connections: n.connections.filter(c => c !== id) }));
    updateNodes(updated);
  };

  // 拖拽节点
  const handleMouseDown = (e: React.MouseEvent, nodeId: string) => {
    if ((e.target as HTMLElement).closest('.slot-area')) return;
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    setDragging(nodeId);
    setDragOffset({ x: e.clientX - node.x, y: e.clientY - node.y });
  };

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragging) {
      const updated = nodes.map(n =>
        n.id === dragging ? { ...n, x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y } : n
      );
      updateNodes(updated);
    }
  }, [dragging, dragOffset, nodes, updateNodes]);

  const handleMouseUp = useCallback(() => {
    setDragging(null);
    setDragTeam(null);
    setDropTarget(null);
  }, []);

  // 连线
  const startConnect = (nodeId: string) => {
    setConnecting(nodeId);
  };

  const endConnect = (targetId: string) => {
    if (!connecting || connecting === targetId) { setConnecting(null); return; }
    // 防止循环
    if (wouldCreateCycle(connecting, targetId)) {
      setErrors(['检测到循环连线，已阻止']);
      setTimeout(() => setErrors([]), 3000);
      setConnecting(null);
      return;
    }
    const updated = nodes.map(n =>
      n.id === connecting ? { ...n, connections: [...n.connections, targetId] } : n
    );
    updateNodes(updated);
    setConnecting(null);
  };

  const wouldCreateCycle = (from: string, to: string): boolean => {
    const visited = new Set<string>();
    const dfs = (id: string): boolean => {
      if (id === from) return true;
      if (visited.has(id)) return false;
      visited.add(id);
      const node = nodes.find(n => n.id === id);
      if (!node) return false;
      return node.connections.some(c => dfs(c));
    };
    return dfs(to);
  };

  // 队伍拖放到节点槽位
  const handleTeamDragStart = (team: TeamItem) => {
    setDragTeam(team);
  };

  const handleSlotDrop = (nodeId: string, slot: 'A' | 'B') => {
    if (!dragTeam) return;
    // 检查队伍是否已在其他节点
    const alreadyUsed = nodes.some(n =>
      (n.slotA?.id === dragTeam.id || n.slotB?.id === dragTeam.id) && n.id !== nodeId
    );
    if (alreadyUsed) {
      setErrors([`队伍「${dragTeam.name}」已在其他对阵中`]);
      setTimeout(() => setErrors([]), 3000);
      return;
    }
    const updated = nodes.map(n => {
      if (n.id !== nodeId) return n;
      return slot === 'A'
        ? { ...n, slotA: { id: dragTeam.id, name: dragTeam.name } }
        : { ...n, slotB: { id: dragTeam.id, name: dragTeam.name } };
    });
    updateNodes(updated);
    setDragTeam(null);
  };

  // 冲突校验
  const validate = (): boolean => {
    const errs: string[] = [];
    // 检查断连
    nodes.forEach(n => {
      if (n.slotA && !n.slotB && n.connections.length === 0) {
        errs.push(`节点 R${n.round} 只有单方选手且无连线`);
      }
    });
    // 检查同时段冲突
    const timeSlots = new Map<string, number[]>();
    nodes.forEach(n => {
      if (n.scheduledAt && n.slotA && n.slotB) {
        const teams = [n.slotA.id, n.slotB.id];
        teams.forEach(tid => {
          const existing = timeSlots.get(n.scheduledAt) || [];
          if (existing.includes(tid)) {
            errs.push(`同一队伍不能同时段两场比赛`);
          }
          existing.push(tid);
          timeSlots.set(n.scheduledAt, existing);
        });
      }
    });
    setErrors(errs);
    return errs.length === 0;
  };

  const handleSave = () => {
    if (validate()) {
      onSave();
    }
  };

  return (
    <div className="flex gap-4 h-[600px]">
      {/* 侧边栏：队伍列表 */}
      <div className="w-48 bg-[#181b22] rounded-xl border border-[#23272f] p-3 overflow-y-auto flex-shrink-0">
        <h4 className="text-xs font-medium text-[#f9fafb] mb-2">参赛队伍</h4>
        <div className="space-y-1">
          {teams.map(team => (
            <div
              key={team.id}
              draggable
              onDragStart={() => handleTeamDragStart(team)}
              className="flex items-center gap-2 bg-[#0f1117] rounded-lg px-2 py-1.5 cursor-grab active:cursor-grabbing hover:border-[#f59e0b] border border-transparent transition-colors"
            >
              {team.logo ? (
                <img src={team.logo} alt="" className="w-5 h-5 rounded-full object-cover" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-[#23272f] flex items-center justify-center text-[10px] text-[#f59e0b] font-bold">
                  {team.name.charAt(0)}
                </div>
              )}
              <span className="text-xs text-[#e5e7eb] truncate">{team.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 画布区域 */}
      <div className="flex-1 relative">
        {/* 工具栏 */}
        <div className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between">
          <div className="flex gap-2">
            <button onClick={addNode} className="px-3 py-1.5 bg-[#f59e0b] text-[#0f1117] text-xs font-medium rounded-lg hover:bg-[#d97706]">
              + 添加对阵节点
            </button>
            <button onClick={() => validate()} className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg hover:text-white">
              校验
            </button>
          </div>
          <button onClick={handleSave} className="px-4 py-1.5 bg-[#f59e0b] text-[#0f1117] text-xs font-medium rounded-lg hover:bg-[#d97706]">
            保存排赛
          </button>
        </div>

        {/* 错误提示 */}
        {errors.length > 0 && (
          <div className="absolute top-12 left-2 right-2 z-10 bg-red-500/20 border border-red-500/40 rounded-lg p-2">
            {errors.map((err, i) => (
              <p key={i} className="text-xs text-red-400">{err}</p>
            ))}
          </div>
        )}

        {/* 画布 */}
        <div
          ref={canvasRef}
          className="w-full h-full bg-[#0f1117] rounded-xl border border-[#23272f] overflow-auto relative"
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* SVG 连线 */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ minWidth: 1200, minHeight: 800 }}>
            {nodes.map(node =>
              node.connections.map(targetId => {
                const target = nodes.find(n => n.id === targetId);
                if (!target) return null;
                return (
                  <line
                    key={`${node.id}-${targetId}`}
                    x1={node.x + 100}
                    y1={node.y + 40}
                    x2={target.x + 100}
                    y2={target.y + 40}
                    stroke="#f59e0b"
                    strokeWidth={2}
                    strokeDasharray="4 2"
                    opacity={0.6}
                  />
                );
              })
            )}
          </svg>

          {/* 节点 */}
          {nodes.map(node => (
            <div
              key={node.id}
              className={`absolute bg-[#181b22] rounded-lg border p-3 cursor-move select-none ${
                connecting === node.id ? 'border-[#f59e0b] ring-2 ring-[#f59e0b]/30' :
                dragging === node.id ? 'border-[#f59e0b] shadow-lg' : 'border-[#23272f]'
              }`}
              style={{ left: node.x, top: node.y, width: 200 }}
              onMouseDown={e => handleMouseDown(e, node.id)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => {
                if (dropTarget) handleSlotDrop(dropTarget.nodeId, dropTarget.slot);
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-[#6b7280]">R{node.round}</span>
                <div className="flex gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); startConnect(node.id); }}
                    className="text-[10px] text-[#f59e0b] hover:text-[#d97706]"
                    title="连线到下一个节点"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101" /></svg>
                  </button>
                  {connecting && connecting !== node.id && (
                    <button
                      onClick={(e) => { e.stopPropagation(); endConnect(node.id); }}
                      className="text-[10px] text-emerald-400 hover:text-emerald-300"
                    >
                      连接
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); removeNode(node.id); }}
                    className="text-[10px] text-red-400 hover:text-red-300"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              </div>

              {/* 槽位 A */}
              <div
                className="slot-area flex items-center gap-2 bg-[#0f1117] rounded px-2 py-1.5 mb-1 border border-transparent hover:border-[#f59e0b]/50 transition-colors"
                onDragOver={(e) => { e.preventDefault(); setDropTarget({ nodeId: node.id, slot: 'A' }); }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={() => handleSlotDrop(node.id, 'A')}
              >
                <span className="text-[10px] text-[#6b7280] w-3">A</span>
                {node.slotA ? (
                  <span className="text-xs text-[#e5e7eb]">{node.slotA.name}</span>
                ) : (
                  <span className="text-xs text-[#6b7280]">拖入队伍</span>
                )}
              </div>

              {/* VS */}
              <div className="text-center text-[10px] text-[#6b7280] my-0.5">VS</div>

              {/* 槽位 B */}
              <div
                className="slot-area flex items-center gap-2 bg-[#0f1117] rounded px-2 py-1.5 mb-2 border border-transparent hover:border-[#f59e0b]/50 transition-colors"
                onDragOver={(e) => { e.preventDefault(); setDropTarget({ nodeId: node.id, slot: 'B' }); }}
                onDragLeave={() => setDropTarget(null)}
                onDrop={() => handleSlotDrop(node.id, 'B')}
              >
                <span className="text-[10px] text-[#6b7280] w-3">B</span>
                {node.slotB ? (
                  <span className="text-xs text-[#e5e7eb]">{node.slotB.name}</span>
                ) : (
                  <span className="text-xs text-[#6b7280]">拖入队伍</span>
                )}
              </div>

              {/* 时间 */}
              <div className="flex items-center gap-1">
                <input
                  type="datetime-local"
                  value={node.scheduledAt}
                  onChange={e => {
                    const updated = nodes.map(n => n.id === node.id ? { ...n, scheduledAt: e.target.value } : n);
                    updateNodes(updated);
                  }}
                  onClick={e => e.stopPropagation()}
                  className="w-full lg-input rounded px-1.5 py-0.5 text-[10px] text-[#e5e7eb] focus:border-[#f59e0b] outline-none"
                />
              </div>
            </div>
          ))}

          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <svg className="w-12 h-12 mx-auto text-[#2d323c] mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                </svg>
                <p className="text-sm text-[#6b7280]">点击「添加对阵节点」开始排赛</p>
                <p className="text-xs text-[#6b7280] mt-1">从左侧拖拽队伍到节点槽位</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
