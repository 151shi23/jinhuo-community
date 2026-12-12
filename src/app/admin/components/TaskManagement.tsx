'use client';

import { useEffect, useState } from 'react';

interface Task {
  id: number;
  title: string;
  description: string;
  reward: number;
  reward_points?: number; // 保留向后兼容
  ai_prompt: string;
  is_active: boolean;
  created_at: string;
}

interface TaskSubmission {
  id: number;
  task_id: number;
  task_title: string;
  user_id: number;
  user_email: string;
  images: string[];
  status: string;
  ai_review_result: string;
  ai_review_reason: string;
  reviewed_at: string;
  reviewed_by: string;
  created_at: string;
  failure_count?: number;
  is_banned?: boolean;
}

interface TaskManagementProps {
  user: { id: number; email: string } | null;
}

export default function TaskManagement({ user }: TaskManagementProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
  const [activeTab, setActiveTab] = useState<'tasks' | 'submissions'>('tasks');
  const [loading, setLoading] = useState(true);

  // 任务表单
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    rewardPoints: '',
    aiPrompt: ''
  });

  // 编辑任务
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // 消息提示
  const [message, setMessage] = useState({ type: '', text: '' });

  // 筛选状态
  const [filterStatus, setFilterStatus] = useState<string>('pending');

  useEffect(() => {
    fetchData();
  }, []);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const fetchData = async () => {
    try {
      await Promise.all([fetchTasks(), fetchSubmissions()]);
      setLoading(false);
    } catch (error) {
      console.error('获取数据失败:', error);
      setLoading(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const response = await fetch('/api/tasks');
      const data = await response.json();
      if (response.ok) setTasks(data.tasks);
    } catch (error) {
      console.error('获取任务列表失败:', error);
    }
  };

  const fetchSubmissions = async () => {
    try {
      const url = filterStatus
        ? `/api/tasks/submissions?status=${filterStatus}`
        : '/api/tasks/submissions';
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${user?.id}`
        }
      });
      const data = await response.json();
      if (response.ok) setSubmissions(data.submissions);
    } catch (error) {
      console.error('获取任务提交列表失败:', error);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.id}`
        },
        body: JSON.stringify({
          title: taskForm.title,
          description: taskForm.description,
          rewardPoints: parseInt(taskForm.rewardPoints),
          aiPrompt: taskForm.aiPrompt
        })
      });

      if (response.ok) {
        showMessage('success', '任务创建成功');
        setTaskForm({ title: '', description: '', rewardPoints: '', aiPrompt: '' });
        fetchTasks();
      } else {
        showMessage('error', '创建任务失败');
      }
    } catch (error) {
      console.error('创建任务失败:', error);
      showMessage('error', '创建任务失败');
    }
  };

  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    try {
      const response = await fetch('/api/tasks', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.id}`
        },
        body: JSON.stringify({
          id: editingTask.id,
          title: taskForm.title,
          description: taskForm.description,
          rewardPoints: parseInt(taskForm.rewardPoints),
          aiPrompt: taskForm.aiPrompt,
          is_active: editingTask.is_active
        })
      });

      if (response.ok) {
        showMessage('success', '任务更新成功');
        setEditingTask(null);
        setTaskForm({ title: '', description: '', rewardPoints: '', aiPrompt: '' });
        fetchTasks();
      } else {
        showMessage('error', '更新任务失败');
      }
    } catch (error) {
      console.error('更新任务失败:', error);
      showMessage('error', '更新任务失败');
    }
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setTaskForm({
      title: task.title,
      description: task.description,
      rewardPoints: (task.reward || task.reward_points || 0).toString(),
      aiPrompt: task.ai_prompt
    });
  };

  const handleToggleTask = async (task: Task) => {
    try {
      const response = await fetch('/api/tasks', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.id}`
        },
        body: JSON.stringify({
          id: task.id,
          is_active: !task.is_active
        })
      });

      if (response.ok) {
        showMessage('success', task.is_active ? '任务已停用' : '任务已启用');
        fetchTasks();
      } else {
        showMessage('error', '操作失败');
      }
    } catch (error) {
      console.error('切换任务状态失败:', error);
      showMessage('error', '操作失败');
    }
  };

  const handleDeleteTask = async (id: number) => {
    if (!confirm('确定要删除这个任务吗？')) return;

    try {
      const response = await fetch(`/api/tasks?id=${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${user?.id}`
        }
      });

      if (response.ok) {
        showMessage('success', '任务删除成功');
        fetchTasks();
      } else {
        showMessage('error', '删除任务失败');
      }
    } catch (error) {
      console.error('删除任务失败:', error);
      showMessage('error', '删除任务失败');
    }
  };

  const handleApproveSubmission = async (submissionId: number) => {
    if (!confirm('确定要通过这个提交吗？')) return;

    try {
      const response = await fetch(`/api/tasks/submissions/${submissionId}/approve`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.id}`
        }
      });

      if (response.ok) {
        showMessage('success', '审核通过，奖励已发放');
        fetchSubmissions();
      } else {
        const data = await response.json();
        showMessage('error', data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      showMessage('error', '网络错误，审核失败');
    }
  };

  const handleRejectSubmission = async (submissionId: number) => {
    const reason = prompt('请输入拒绝理由：');
    if (!reason || !reason.trim()) return;

    try {
      const response = await fetch(`/api/tasks/submissions/${submissionId}/reject`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.id}`
        },
        body: JSON.stringify({ reason })
      });

      if (response.ok) {
        showMessage('success', '审核已拒绝');
        fetchSubmissions();
      } else {
        const data = await response.json();
        showMessage('error', data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      showMessage('error', '网络错误，审核失败');
    }
  };

  const handleResetFailures = async (submissionId: number) => {
    // 查找对应的提交记录
    const submission = submissions.find(s => s.id === submissionId);
    if (!submission) return;

    const confirmMessage = submission.is_banned
      ? '确定要恢复该用户的任务权限吗？'
      : '确定要重置该用户的失败次数吗？';

    if (!confirm(confirmMessage)) return;

    try {
      const response = await fetch(`/api/tasks/submissions/${submissionId}/reset-failures`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.id}`
        }
      });

      if (response.ok) {
        const successMessage = submission.is_banned
          ? '用户任务权限已恢复'
          : '失败次数已重置';
        showMessage('success', successMessage);
        fetchSubmissions();
      } else {
        showMessage('error', '操作失败');
      }
    } catch (error) {
      console.error('重置失败:', error);
      showMessage('error', '操作失败');
    }
  };

  const getImageUrl = async (key: string): Promise<string> => {
    try {
      const response = await fetch('/api/storage/sign-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.url || '';
      }
      return '';
    } catch (error) {
      console.error('生成图片URL失败:', error);
      return '';
    }
  };

  if (loading) {
    return <div className="text-[#9ca3af]">加载中...</div>;
  }

  return (
    <div>
      {/* 消息提示 */}
      {message.text && (
        <div
          className={`mb-6 rounded-lg p-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-500/10 text-green-300'
              : 'bg-red-500/10 text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* 子标签页导航 */}
      <div className="border-b border-[#2d323c] mb-6">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'tasks'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-[#9ca3af] hover:border-[#2d323c] hover:text-[#e5e7eb]'
            }`}
          >
            任务列表
          </button>
          <button
            onClick={() => setActiveTab('submissions')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'submissions'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-[#9ca3af] hover:border-[#2d323c] hover:text-[#e5e7eb]'
            }`}
          >
            任务提交审核
          </button>
        </nav>
      </div>

      {/* 任务列表 */}
      {activeTab === 'tasks' && (
        <div>
          <div className="lg-card rounded-xl p-6 mb-6">
            <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">
              {editingTask ? '编辑任务' : '创建新任务'}
            </h2>
            <form onSubmit={editingTask ? handleUpdateTask : handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">任务标题</label>
                <input
                  type="text"
                  required
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">任务描述</label>
                <textarea
                  value={taskForm.description}
                  onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  rows={3}
                  required
                  className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">奖励贡献点</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={taskForm.rewardPoints}
                  onChange={(e) => setTaskForm({ ...taskForm, rewardPoints: e.target.value })}
                  className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#e5e7eb] mb-1">AI审核提示词（隐藏）</label>
                <textarea
                  value={taskForm.aiPrompt}
                  onChange={(e) => setTaskForm({ ...taskForm, aiPrompt: e.target.value })}
                  rows={4}
                  required
                  placeholder="例如：在群里帮助别人解决技术问题"
                  className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-[#9ca3af]">此提示词用于AI审核用户提交的截图，对用户不可见</p>
              </div>
              <div className="flex space-x-3">
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {editingTask ? '更新任务' : '创建任务'}
                </button>
                {editingTask && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(null);
                      setTaskForm({ title: '', description: '', rewardPoints: '', aiPrompt: '' });
                    }}
                    className="px-6 py-2 bg-[#2d323c] text-[#e5e7eb] rounded-lg hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-500"
                  >
                    取消
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg-card rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#0f1117]">
                  <tr>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">任务标题</th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">描述</th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">奖励</th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">状态</th>
                    <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {tasks.map((task) => (
                    <tr key={task.id}>
                      <td className="px-4 sm:px-6 py-3 sm:py-4 text-sm text-[#f9fafb]">{task.title}</td>
                      <td className="px-4 sm:px-6 py-3 sm:py-4 text-sm text-[#9ca3af] max-w-xs truncate">{task.description}</td>
                      <td className="px-4 sm:px-6 py-3 sm:py-4 text-sm text-[#f9fafb]">{(task.reward_points || task.reward || 0).toString().replace('NaN', '0')} 点</td>
                      <td className="px-4 sm:px-6 py-3 sm:py-4">
                        <span className={`px-2 py-1 text-xs rounded ${
                          task.is_active
                            ? 'bg-green-500/15 text-green-300'
                            : 'bg-[#23272f] text-[#e5e7eb]'
                        }`}>
                          {task.is_active ? '启用' : '停用'}
                        </span>
                      </td>
                      <td className="px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm space-x-1 sm:space-x-2">
                        <button
                          onClick={() => handleToggleTask(task)}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          {task.is_active ? '停用' : '启用'}
                        </button>
                        <button
                          onClick={() => handleEditTask(task)}
                          className="text-blue-400 hover:text-blue-300"
                        >
                          编辑
                        </button>
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="text-red-400 hover:text-red-300"
                        >
                          删除
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 任务提交审核 */}
      {activeTab === 'submissions' && (
        <div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">筛选状态</label>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
              }}
              className="px-3 py-2 border border-[#2d323c] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="pending">待审核</option>
              <option value="approved">已通过</option>
              <option value="rejected">已拒绝</option>
              <option value="">全部</option>
            </select>
            <button
              onClick={fetchSubmissions}
              className="ml-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
            >
              刷新
            </button>
          </div>

          <div className="space-y-6">
            {submissions.map((submission) => (
              <div key={submission.id} className="lg-card rounded-xl p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[#f9fafb]">{submission.task_title}</h3>
                    <p className="text-sm text-[#9ca3af]">
                      提交者: {submission.user_email} | 时间: {new Date(submission.created_at).toLocaleString('zh-CN')}
                    </p>
                    {(submission.failure_count !== undefined && submission.failure_count > 0) && (
                      <p className="text-sm mt-1">
                        失败次数: <span className="font-semibold">{submission.failure_count}/3</span>
                        {submission.is_banned && <span className="ml-2 px-2 py-0.5 bg-red-500/15 text-red-300 rounded text-xs">已禁用</span>}
                      </p>
                    )}
                  </div>
                  <span className={`px-3 py-1 text-sm rounded ${
                    submission.status === 'approved'
                      ? 'bg-green-500/15 text-green-300'
                      : submission.status === 'rejected'
                      ? 'bg-red-500/15 text-red-300'
                      : 'bg-yellow-500/15 text-yellow-300'
                  }`}>
                    {submission.status === 'approved' && '已通过'}
                    {submission.status === 'rejected' && '已拒绝'}
                    {submission.status === 'pending' && '待审核'}
                  </span>
                </div>

                {submission.images && submission.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    {submission.images.map((imageKey, idx) => (
                      <ImagePreview key={idx} imageKey={imageKey} />
                    ))}
                  </div>
                )}

                {submission.ai_review_reason && (
                  <div className={`mb-4 p-3 rounded text-sm ${
                    submission.status === 'rejected'
                      ? 'bg-red-500/10 text-red-300'
                      : 'bg-blue-500/10 text-blue-300'
                  }`}>
                    <strong>审核结果：</strong>{submission.ai_review_reason}
                    {submission.reviewed_by === 'ai' && '（AI审核）'}
                    {submission.reviewed_by === 'manual' && '（人工审核）'}
                    {submission.reviewed_by === 'ai_undetermined' && '（AI无法判断，转人工）'}
                  </div>
                )}

                {submission.status === 'pending' && (
                  <div className="flex space-x-3">
                    <button
                      onClick={() => handleApproveSubmission(submission.id)}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      通过
                    </button>
                    <button
                      onClick={() => handleRejectSubmission(submission.id)}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                      拒绝
                    </button>
                  </div>
                )}

                {/* 显示重置/恢复权限按钮（仅当用户有失败次数时） */}
                {submission.failure_count && submission.failure_count > 0 && (
                  <div className="mt-2">
                    {submission.is_banned ? (
                      <button
                        onClick={() => handleResetFailures(submission.id)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        恢复权限
                      </button>
                    ) : (
                      <button
                        onClick={() => handleResetFailures(submission.id)}
                        className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm"
                      >
                        重置失败次数
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ImagePreview({ imageKey }: { imageKey: string }) {
  const [imageUrl, setImageUrl] = useState<string>('');

  useEffect(() => {
    generateUrl();
  }, [imageKey]);

  const generateUrl = async () => {
    try {
      const response = await fetch('/api/storage/sign-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key: imageKey }),
      });

      if (response.ok) {
        const data = await response.json();
        setImageUrl(data.url);
      }
    } catch (error) {
      console.error('生成图片URL失败:', error);
    }
  };

  return (
    <div className="aspect-square bg-[#23272f] rounded-lg overflow-hidden">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt="提交截图"
          className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
          onClick={() => window.open(imageUrl, '_blank')}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[#6b7280] text-sm">
          加载中...
        </div>
      )}
    </div>
  );
}
