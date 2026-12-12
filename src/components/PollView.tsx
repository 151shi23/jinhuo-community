'use client';

import { useState, useEffect } from 'react';

interface PollOption {
  id: number;
  optionText: string;
  optionImageUrl?: string;
  voteCount: number;
  isCustom?: boolean;
}

interface PollData {
  id: number;
  question: string;
  pollType: 'single' | 'multiple';
  maxChoices: number;
  allowCustomOption: boolean;
  isAnonymous: boolean;
  showResultsBeforeVote: boolean;
  totalVotes: number;
  endsAt?: string;
  options: PollOption[];
  hasVoted?: boolean;
  userVotes?: number[];
}

interface PollViewProps {
  poll: PollData;
  postId: string;
  userId?: number;
  onVote?: (optionIds: number[]) => void;
}

export default function PollView({ poll, postId, userId, onVote }: PollViewProps) {
  const [selectedOptions, setSelectedOptions] = useState<number[]>([]);
  const [isVoting, setIsVoting] = useState(false);
  const [hasVoted, setHasVoted] = useState(poll.hasVoted || false);
  const [userVotes, setUserVotes] = useState<number[]>(poll.userVotes || []);
  const [totalVotes, setTotalVotes] = useState(poll.totalVotes);
  const [options, setOptions] = useState(poll.options);
  const [customOptionText, setCustomOptionText] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  
  const isEnded = poll.endsAt && new Date(poll.endsAt) < new Date();
  const canVote = !hasVoted && !isEnded && userId;
  const showResults = hasVoted || isEnded || (poll.showResultsBeforeVote && !canVote);

  const handleSelectOption = (optionId: number) => {
    if (!canVote) return;
    
    if (poll.pollType === 'single') {
      setSelectedOptions([optionId]);
    } else {
      if (selectedOptions.includes(optionId)) {
        setSelectedOptions(selectedOptions.filter(id => id !== optionId));
      } else if (selectedOptions.length < poll.maxChoices) {
        setSelectedOptions([...selectedOptions, optionId]);
      }
    }
  };

  const handleVote = async () => {
    if (selectedOptions.length === 0 || !userId) return;
    
    setIsVoting(true);
    try {
      const response = await fetch('/api/polls/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId: poll.id,
          optionIds: selectedOptions,
          userId,
        }),
      });
      
      const data = await response.json();
      if (data.success) {
        setHasVoted(true);
        setUserVotes(selectedOptions);
        setTotalVotes(data.totalVotes);
        setOptions(data.options);
        onVote?.(selectedOptions);
      } else {
        alert(data.error || '投票失败');
      }
    } catch (error) {
      console.error('投票失败:', error);
      alert('投票失败');
    } finally {
      setIsVoting(false);
    }
  };

  const handleAddCustomOption = async () => {
    if (!customOptionText.trim() || !userId) return;
    
    try {
      const response = await fetch('/api/polls/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pollId: poll.id,
          optionText: customOptionText.trim(),
          userId,
        }),
      });
      
      const data = await response.json();
      if (data.success) {
        setOptions([...options, data.option]);
        setCustomOptionText('');
        setShowCustomInput(false);
      }
    } catch (error) {
      console.error('添加选项失败:', error);
    }
  };

  const getPercentage = (voteCount: number) => {
    if (totalVotes === 0) return 0;
    return Math.round((voteCount / totalVotes) * 100);
  };

  const formatTimeLeft = () => {
    if (!poll.endsAt) return null;
    const end = new Date(poll.endsAt);
    const now = new Date();
    const diff = end.getTime() - now.getTime();
    
    if (diff <= 0) return '已结束';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) return `剩余 ${days} 天 ${hours} 小时`;
    return `剩余 ${hours} 小时`;
  };

  return (
    <div className="lg-soft rounded-xl p-4 mt-4">
      {/* 问题 */}
      <h3 className="font-medium text-[#f9fafb] mb-3">{poll.question}</h3>
      
      {/* 选项 */}
      <div className="space-y-2">
        {options.map((option) => {
          const isSelected = selectedOptions.includes(option.id);
          const isVoted = userVotes.includes(option.id);
          const percentage = showResults ? getPercentage(option.voteCount) : 0;
          
          return (
            <button
              key={option.id}
              onClick={() => handleSelectOption(option.id)}
              disabled={!canVote}
              className={`w-full relative overflow-hidden rounded-lg border-2 transition-all ${
                isVoted || isSelected
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-[#2d323c] bg-[#181b22] hover:border-[#2d323c]'
              } ${!canVote ? 'cursor-default' : 'cursor-pointer'}`}
            >
              {/* 进度条 */}
              {showResults && (
                <div
                  className="absolute inset-0 bg-blue-500/15 transition-all duration-500"
                  style={{ width: `${percentage}%` }}
                />
              )}
              
              <div className="relative flex items-center justify-between px-3 py-2">
                <div className="flex items-center gap-2">
                  {canVote && (
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      poll.pollType === 'single' ? 'rounded-full' : 'rounded-sm'
                    } ${isSelected || isVoted ? 'border-blue-500 bg-blue-500' : 'border-[#2d323c]'}`}>
                      {(isSelected || isVoted) && (
                        <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 12 12">
                          <path d="M10.28 2.28L4 8.56 1.72 6.28a.75.75 0 00-1.06 1.06l3 3a.75.75 0 001.06 0l7-7a.75.75 0 00-1.06-1.06z" />
                        </svg>
                      )}
                    </div>
                  )}
                  <span className="text-sm text-[#e5e7eb]">{option.optionText}</span>
                  {option.isCustom && (
                    <span className="text-xs text-[#6b7280]">(用户添加)</span>
                  )}
                </div>
                
                {showResults && (
                  <span className="text-sm font-medium text-[#9ca3af]">{percentage}%</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* 添加自定义选项 */}
      {canVote && poll.allowCustomOption && !showCustomInput && (
        <button
          onClick={() => setShowCustomInput(true)}
          className="w-full mt-2 py-2 border-2 border-dashed border-[#2d323c] rounded-lg text-sm text-[#9ca3af] hover:border-gray-400 hover:text-[#9ca3af] transition-colors"
        >
          + 添加选项
        </button>
      )}

      {showCustomInput && (
        <div className="flex gap-2 mt-2">
          <input
            type="text"
            value={customOptionText}
            onChange={(e) => setCustomOptionText(e.target.value)}
            placeholder="输入自定义选项..."
            className="flex-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm focus:outline-none focus:border-blue-500"
            maxLength={100}
          />
          <button
            onClick={handleAddCustomOption}
            disabled={!customOptionText.trim()}
            className="px-4 py-2 bg-blue-500 text-white text-sm rounded-lg disabled:opacity-50"
          >
            添加
          </button>
        </div>
      )}

      {/* 投票按钮 */}
      {canVote && (
        <button
          onClick={handleVote}
          disabled={selectedOptions.length === 0 || isVoting}
          className="w-full mt-3 py-2 bg-blue-500 text-white text-sm font-medium rounded-lg disabled:opacity-50 hover:bg-blue-600 transition-colors"
        >
          {isVoting ? '投票中...' : '投票'}
        </button>
      )}

      {/* 统计信息 */}
      <div className="mt-3 flex items-center justify-between text-xs text-[#9ca3af]">
        <span>{totalVotes} 人参与</span>
        <div className="flex items-center gap-2">
          {poll.isAnonymous && <span>匿名投票</span>}
          {poll.pollType === 'multiple' && <span>多选 ({poll.maxChoices}项)</span>}
          {formatTimeLeft() && <span className="text-orange-500">{formatTimeLeft()}</span>}
        </div>
      </div>
    </div>
  );
}
