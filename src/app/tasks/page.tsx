'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  RefreshIcon,
  SearchIcon,
  TrophyIcon,
  ZapIcon,
  UploadIcon,
  CheckIcon,
  XIcon,
  AlertIcon,
  ChevronRightIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface User {
  id: number;
  email: string;
  contribution_points?: number;
}

interface Task {
  id: number;
  title: string;
  description: string;
  reward: number;
  ai_prompt: string;
  is_active: boolean;
  created_at: string;
}

interface TaskSubmission {
  id: number;
  task_id: number;
  user_id?: number;
  status: string;
  created_at: string;
}

export default function TasksPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showSubmission, setShowSubmission] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      setUser(userData);

      await fetchUserData(userData.id);
      await fetchTasks();
      await fetchSubmissions(userData.id);
      setLoading(false);
    };

    initPage();

    // 定时刷新贡献点
    const refreshInterval = setInterval(() => {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const userData = JSON.parse(userStr);
        fetchUserData(userData.id);
      }
    }, 30000);

    return () => clearInterval(refreshInterval);
  }, [router]);

  const fetchTasks = async () => {
    try {
      const response = await fetch('/api/tasks/list');
      const data = await response.json();
      if (data.success) {
        setTasks(data.tasks);
      }
    } catch (error) {
      console.error('获取任务列表失败:', error);
    }
  };

  const fetchSubmissions = async (userId: number) => {
    try {
      const response = await fetch(`/api/tasks/submissions?limit=100`);
      const data = await response.json();
      if (data.submissions) {
        // 过滤出当前用户的提交记录
        const userSubmissions = data.submissions.filter((s: TaskSubmission) => s.user_id === userId);
        setSubmissions(userSubmissions);
      }
    } catch (error) {
      console.error('获取任务提交记录失败:', error);
    }
  };

  const fetchUserData = async (userId: number) => {
    try {
      const response = await fetch(`/api/users/me`);
      const data = await response.json();
      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (error) {
      console.error('获取用户数据失败:', error);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    if (user) {
      await fetchUserData(user.id);
      await fetchTasks();
      await fetchSubmissions(user.id);
    }
    setRefreshing(false);
  }, [user]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length > 5) {
      showMessage('error', '最多只能上传5张图片');
      return;
    }
    setFiles(selectedFiles);
  };

  const handleSubmit = async () => {
    if (!selectedTask || !user) return;

    if (files.length === 0) {
      showMessage('error', '请至少上传一张截图');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('taskId', selectedTask.id.toString());
      files.forEach(file => {
        formData.append('files', file);
      });

      const response = await fetch('/api/tasks/submissions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user.id}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        showMessage('success', data.message || '任务提交成功');
        setFiles([]);
        setShowSubmission(false);
        setSelectedTask(null);
        await fetchTasks();
        await fetchSubmissions(user.id);
        await fetchUserData(user.id);
      } else {
        showMessage('error', data.error || data.details || '提交失败');
      }
    } catch (error) {
      showMessage('error', '网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const getTaskStatus = (taskId: number) => {
    const taskSubmission = submissions.find(s => s.task_id === taskId);
    if (!taskSubmission) return null;

    const statusMap: Record<string, { text: string; className: string }> = {
      pending: { text: '待审核', className: 'bg-yellow-500/10 text-yellow-300 px-2 py-0.5 rounded-lg text-xs font-medium' },
      approved: { text: '已通过', className: 'bg-green-500/10 text-green-300 px-2 py-0.5 rounded-lg text-xs font-medium' },
      rejected: { text: '已拒绝', className: 'bg-red-500/10 text-red-300 px-2 py-0.5 rounded-lg text-xs font-medium' },
    };

    return statusMap[taskSubmission.status] || null;
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / 3600000);

    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours}小时前`;
    if (hours < 168) return `${Math.floor(hours / 24)}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="每日任务" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {selectedTask || showSubmission ? (
              <button 
                onClick={() => {
                  setSelectedTask(null);
                  setShowSubmission(false);
                  setFiles([]);
                }}
                className="flex items-center gap-1 text-[#9ca3af] active:text-[#f9fafb]"
              >
                <ChevronRightIcon size={16} className="rotate-180" />
                <span className="text-sm">返回</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#f9fafb]">任务中心</span>
              </div>
            )}
            
            {(selectedTask || showSubmission) && (
              <h1 className="text-base font-semibold text-[#f9fafb]">
                {showSubmission ? '提交任务' : '任务详情'}
              </h1>
            )}
            
            <div className="flex items-center gap-1">
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 text-[#6b7280] active:text-[#9ca3af]"
              >
                <RefreshIcon size={18} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 消息提示 */}
      {message && (
        <div className={`px-4 py-3 border-b ${
          message.type === 'success' 
            ? 'bg-green-500/10 border-green-500/20 text-green-300' 
            : 'bg-red-500/10 border-red-500/20 text-red-300'
        }`}>
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            {message.type === 'success' ? (
              <CheckIcon size={16} />
            ) : (
              <AlertIcon size={16} />
            )}
            <span className="text-sm">{message.text}</span>
            <button 
              onClick={() => setMessage(null)}
              className="ml-auto text-current"
            >
              <XIcon size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 主内容区域 */}
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        {/* 任务列表视图 */}
        {!selectedTask && !showSubmission && (
          <>
            {/* 余额卡片 */}
            <div className="mb-4 p-4 bg-[#0f1117] rounded-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center">
                    <TrophyIcon size={20} className="text-white" />
                  </div>
                  <div>
                    <p className="text-xs text-[#6b7280]">我的贡献点</p>
                    <p className="text-2xl font-bold text-[#f9fafb]">{user?.contribution_points || 0}</p>
                  </div>
                </div>
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="px-3 py-1.5 bg-[#181b22] border border-[#2d323c] rounded-lg text-xs font-medium active:bg-[#0f1117]"
                >
                  刷新
                </button>
              </div>
            </div>

            {/* 广告位 */}
            <div className="mb-4">
              <AdBanner slotId="tasks_top" type="banner" className="rounded-xl overflow-hidden" />
            </div>

            {/* 任务列表 */}
            {tasks.length === 0 ? (
              <div className="p-6 bg-[#0f1117] rounded-xl text-center">
                <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
                  <ZapIcon size={24} />
                </div>
                <p className="text-sm text-[#6b7280]">暂无可用任务</p>
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => {
                  const taskStatus = getTaskStatus(task.id);
                  return (
                    <button
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="w-full p-4 bg-[#181b22] border border-[#23272f] rounded-xl text-left active:bg-[#0f1117] active:border-[#2d323c]"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-base font-semibold text-[#f9fafb]">{task.title}</h3>
                            {taskStatus && (
                              <span className={taskStatus.className}>{taskStatus.text}</span>
                            )}
                          </div>
                          <p className="text-sm text-[#9ca3af] line-clamp-2">{task.description}</p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <div className="flex items-baseline gap-0.5">
                            <span className="text-lg font-bold text-[#f9fafb]">+{task.reward}</span>
                            <span className="text-xs text-[#6b7280]">点</span>
                          </div>
                          <ChevronRightIcon size={14} className="text-[#6b7280]" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 提交记录 */}
            {submissions.length > 0 && (
              <div className="mt-6">
                <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">我的提交记录</h2>
                <div className="space-y-2">
                  {submissions.map((submission) => (
                    <div key={submission.id} className="p-3 bg-[#0f1117] rounded-xl">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[#6b7280]">
                          任务 #{submission.task_id}
                        </span>
                        <span className="text-xs text-[#6b7280]">
                          {formatTime(submission.created_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {submission.status === 'approved' && (
                          <span className="bg-green-500/10 text-green-300 px-2 py-0.5 rounded-lg text-xs font-medium">
                            已通过
                          </span>
                        )}
                        {submission.status === 'pending' && (
                          <span className="bg-yellow-500/10 text-yellow-300 px-2 py-0.5 rounded-lg text-xs font-medium">
                            待审核
                          </span>
                        )}
                        {submission.status === 'rejected' && (
                          <span className="bg-red-500/10 text-red-300 px-2 py-0.5 rounded-lg text-xs font-medium">
                            已拒绝
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* 任务详情视图 */}
        {selectedTask && !showSubmission && (
          <div>
            <div className="mb-4">
              <h1 className="text-xl font-bold text-[#f9fafb] mb-2">{selectedTask.title}</h1>
              <p className="text-sm text-[#9ca3af] leading-relaxed mb-4">{selectedTask.description}</p>
              
              <div className="flex items-center gap-4 p-4 bg-[#0f1117] rounded-xl">
                <div className="flex items-center gap-2">
                  <ZapIcon size={18} className="text-[#6b7280]" />
                  <span className="text-sm text-[#9ca3af]">奖励</span>
                </div>
                <div className="flex items-baseline gap-0.5">
                  <span className="text-2xl font-bold text-[#f9fafb]">+{selectedTask.reward}</span>
                  <span className="text-xs text-[#6b7280]">贡献点</span>
                </div>
              </div>
            </div>

            {/* 温馨提示 */}
            <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
              <div className="flex gap-3">
                <AlertIcon size={18} className="text-yellow-400 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-300">
                  <p className="font-semibold mb-1">任务须知</p>
                  <ul className="space-y-1 text-yellow-300">
                    <li>• 请上传真实的任务完成截图</li>
                    <li>• 最多支持上传5张图片</li>
                    <li>• 每张图片大小不超过5MB</li>
                    <li>• 提交后需要审核，审核通过后发放奖励</li>
                  </ul>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowSubmission(true)}
              className="w-full py-4 bg-gray-900 text-white rounded-xl font-semibold active:bg-gray-800"
            >
              开始提交
            </button>
          </div>
        )}

        {/* 提交任务视图 */}
        {showSubmission && selectedTask && (
          <div>
            <div className="mb-4 p-4 bg-[#0f1117] rounded-xl">
              <h3 className="font-semibold text-[#f9fafb] mb-1">{selectedTask.title}</h3>
              <p className="text-sm text-[#9ca3af]">完成任务可获得 +{selectedTask.reward} 贡献点</p>
            </div>

            {/* 图片上传区域 */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-[#f9fafb] mb-3">上传截图</label>
              <div className="border-2 border-dashed border-[#2d323c] rounded-xl p-6">
                <input
                  type="file"
                  id="task-images"
                  multiple
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <label
                  htmlFor="task-images"
                  className="flex flex-col items-center justify-center cursor-pointer"
                >
                  <UploadIcon size={32} className="text-[#6b7280] mb-2" />
                  <p className="text-sm text-[#9ca3af] mb-1">点击上传图片</p>
                  <p className="text-xs text-[#6b7280]">最多5张，每张不超过5MB</p>
                </label>
              </div>

              {/* 已选择的文件预览 */}
              {files.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {files.map((file, index) => (
                    <div key={index} className="relative aspect-square bg-[#23272f] rounded-lg overflow-hidden">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`preview-${index}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => setFiles(files.filter((_, i) => i !== index))}
                        className="absolute top-1 right-1 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center text-white"
                      >
                        <XIcon size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={handleSubmit}
              disabled={files.length === 0 || submitting}
              className={`w-full py-4 rounded-xl font-semibold transition-all ${
                files.length === 0 || submitting
                  ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                  : 'bg-gray-900 text-white active:bg-gray-800'
              }`}
            >
              {submitting ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>提交中...</span>
                </div>
              ) : (
                '提交任务'
              )}
            </button>
          </div>
        )}
      </div>
    </div>
    </ResponsiveLayout>
  );
}
