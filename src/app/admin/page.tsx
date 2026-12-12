'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import TaskManagement from './components/TaskManagement';
import CaptchaModal from '@/components/captcha-modal';
import ThemeProvider from '@/components/theme-provider';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import dynamic from 'next/dynamic';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 动态导入 MDEditor 以避免服务端渲染问题
const MDEditor = dynamic(
  () => import('@uiw/react-md-editor').then((mod) => mod.default),
  { ssr: false }
);

interface User {
  id: number;
  email: string;
  contribution_points?: number;
  fire_coins?: number;
  ban_status?: string;
  ban_reason?: string;
}

interface Product {
  id: number;
  name: string;
  description: string;
  points: number;
  price?: string; // 保留向后兼容
  image_url: string;
  stock: number;
}

interface Order {
  id: number;
  user_id: number;
  user_email: string;
  product_name: string;
  product_price: string;
  points_used: number;
  status: string;
  remark: string;
  created_at: string;
  processed_at: string;
}

interface News {
  id: number;
  title: string;
  content: string;
  content_type: string;
  image_keys: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface Comment {
  id: number;
  news_id: number;
  user_id: number;
  content: string;
  status: string;
  ai_review_result: string;
  ai_review_reason: string;
  created_at: string;
  email: string;
}

interface Violation {
  id: number;
  news_id: number;
  user_id: number;
  comment_content: string;
  violation_reason: string;
  created_at: string;
  email: string;
}

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activeTab, setActiveTab] = useState<'products' | 'users' | 'orders' | 'news' | 'comments' | 'leaderboard' | 'tasks' | 'notifications' | 'terminal' | 'popups' | 'fire-coins' | 'oauth-apps' | 'announcements'>('products');
  const [loading, setLoading] = useState(true);

  // 终端相关状态
  const [terminalOutput, setTerminalOutput] = useState<string[]>(['=== 管理员终端 ===', '输入 /help 查看帮助', '']);
  const [terminalInput, setTerminalInput] = useState('');
  const terminalRef = useRef<HTMLDivElement>(null);

  // 商品表单
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    price: '',
    image_key: '',
    stock: ''
  });

  // 图片上传状态
  const [uploading, setUploading] = useState(false);
  const [previewImage, setPreviewImage] = useState('');
  const [imageKey, setImageKey] = useState('');

  // 贡献点表单
  const [contributionForm, setContributionForm] = useState({
    userId: '',
    points: '',
  });

  // 封禁管理表单
  const [banManagement, setBanManagement] = useState({
    userId: null as number | null,
    userEmail: '',
    isOpen: false,
    reason: ''
  });

  // 订单备注表单
  const [orderRemark, setOrderRemark] = useState('');

  // 库存管理表单
  const [stockManagement, setStockManagement] = useState({
    productId: null as number | null,
    stock: '',
    isOpen: false
  });

  // 验证码弹窗
  const [showCaptcha, setShowCaptcha] = useState(false);

  // 移动端菜单
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 检测移动端
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 新闻表单
  const [newsForm, setNewsForm] = useState({
    title: '',
    content: '',
    content_type: 'markdown',
    image_keys: [] as string[]
  });

  // 新闻图片上传
  const [newsUploading, setNewsUploading] = useState(false);
  const [newsPreviewImages, setNewsPreviewImages] = useState<string[]>([]);

  // 任务失败记录管理
  const [taskFailures, setTaskFailures] = useState<any[]>([]);
  const [taskFailureModal, setTaskFailureModal] = useState({
    isOpen: false,
    userId: null as number | null,
    userEmail: '',
  });

  // 通知设置
  const [notificationSettings, setNotificationSettings] = useState<any[]>([]);
  const [myNotificationSettings, setMyNotificationSettings] = useState({
    order_notifications: true,
    task_review_notifications: true,
  });

  // 弹窗管理
  const [popups, setPopups] = useState<any[]>([]);
  const [popupForm, setPopupForm] = useState({
    id: null as number | null,
    title: '',
    content: '',
    content_type: 'text',
    type: 'info',
    is_active: true,
    show_once: false,
    start_time: '',
    end_time: '',
    priority: 0,
  });

  // 🔥币管理
  const [fireCoinsForm, setFireCoinsForm] = useState({
    userId: '',
    amount: '',
    reason: '',
  });
  const [fireCoinsHistory, setFireCoinsHistory] = useState<any[]>([]);
  const [selectedUserFireCoins, setSelectedUserFireCoins] = useState<{ id: number; email: string; fireCoins: number } | null>(null);

  // 消息提示
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }

      const userData = JSON.parse(userStr);
      if (!ADMIN_EMAILS.includes(userData.email)) {
        router.push('/store');
        return;
      }

      setUser(userData);
      await Promise.all([fetchProducts(), fetchUsers(), fetchOrders(), fetchNews(), fetchComments(), fetchPopups()]);
      setLoading(false);
    };

    initPage();
  }, [router]);

  // 当切换到通知设置标签页时，获取通知设置
  useEffect(() => {
    if (activeTab === 'notifications' && user) {
      fetchNotificationSettings();
    }
  }, [activeTab, user]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), 3000);
  };

  const fetchProducts = async () => {
    try {
      const response = await fetch('/api/products');
      const data = await response.json();
      if (response.ok) setProducts(data.products);
    } catch (error) {
      console.error('获取商品列表失败:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users');
      const data = await response.json();
      console.log('获取用户列表响应:', { status: response.status, ok: response.ok, data });
      if (response.ok) {
        setUsers(data.users);
      } else {
        console.error('获取用户列表失败:', data);
      }
    } catch (error) {
      console.error('获取用户列表失败:', error);
    }
  };

  const fetchPopups = async () => {
    try {
      const response = await fetch('/api/popups');
      const data = await response.json();
      if (response.ok) setPopups(data.popups);
    } catch (error) {
      console.error('获取弹窗列表失败:', error);
    }
  };

  const fetchOrders = async () => {
    try {
      const response = await fetch('/api/orders?status=pending');
      const data = await response.json();
      if (response.ok) setOrders(data.orders);
    } catch (error) {
      console.error('获取订单列表失败:', error);
    }
  };

  const fetchNews = async () => {
    try {
      const response = await fetch('/api/news');
      const data = await response.json();
      if (response.ok) setNews(data.news);
    } catch (error) {
      console.error('获取新闻列表失败:', error);
    }
  };

  const fetchComments = async () => {
    try {
      const response = await fetch('/api/comments');
      const data = await response.json();
      if (response.ok) setComments(data.comments);
    } catch (error) {
      console.error('获取评论列表失败:', error);
    }
  };

  const fetchNotificationSettings = async () => {
    try {
      const authHeader = localStorage.getItem('user');
      if (!authHeader) return;

      const userData = JSON.parse(authHeader);
      const userId = userData.id;

      const response = await fetch('/api/admin/notification-settings', {
        headers: {
          'Authorization': `Bearer ${userId}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setNotificationSettings(data.settings);
        // 设置当前用户的通知设置
        const mySettings = data.settings.find((s: any) => s.email === user?.email);
        if (mySettings) {
          setMyNotificationSettings({
            order_notifications: mySettings.order_notifications,
            task_review_notifications: mySettings.task_review_notifications,
          });
        }
      }
    } catch (error) {
      console.error('获取通知设置失败:', error);
    }
  };

  const handleUpdateNotificationSettings = async () => {
    try {
      const authHeader = localStorage.getItem('user');
      if (!authHeader) return;

      const userData = JSON.parse(authHeader);
      const userId = userData.id;

      const response = await fetch('/api/admin/notification-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userId}`,
        },
        body: JSON.stringify({
          orderNotifications: myNotificationSettings.order_notifications,
          taskReviewNotifications: myNotificationSettings.task_review_notifications,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        showMessage('success', '通知设置更新成功');
        await fetchNotificationSettings();
      } else {
        showMessage('error', data.error || '通知设置更新失败');
      }
    } catch (error) {
      console.error('更新通知设置失败:', error);
      showMessage('error', '通知设置更新失败');
    }
  };

  const handleToggleNotification = async (setting: any, type: 'order' | 'task_review') => {
    try {
      const authHeader = localStorage.getItem('user');
      if (!authHeader) return;

      const userData = JSON.parse(authHeader);
      const userId = userData.id;

      const currentStatus = type === 'order' ? setting.order_notifications : setting.task_review_notifications;
      const newStatus = !currentStatus;

      // 准备请求体，如果是默认设置（user_id 为 null），需要传递 email
      const requestBody: any = {
        type,
        enabled: newStatus,
      };
      if (!setting.user_id) {
        requestBody.email = setting.email;
      }

      const response = await fetch(`/api/admin/notification-settings/${setting.user_id || 'null'}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userId}`,
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      if (response.ok) {
        const settingType = type === 'order' ? '订单审批通知' : '任务审核通知';
        showMessage('success', `${settingType}状态更新成功`);
        await fetchNotificationSettings();
      } else {
        showMessage('error', data.error || '切换通知状态失败');
      }
    } catch (error) {
      console.error('切换通知状态失败:', error);
      showMessage('error', '切换通知状态失败');
    }
  };

  // 终端命令处理
  const handleTerminalCommand = async () => {
    const command = terminalInput.trim();
    if (!command) return;

    // 添加命令到输出
    const newOutput = [...terminalOutput, `&gt; ${command}`];
    setTerminalOutput(newOutput);
    setTerminalInput('');

    try {
      const authHeader = localStorage.getItem('user');
      if (!authHeader) {
        setTerminalOutput([...newOutput, '错误: 未登录', '']);
        return;
      }

      const userData = JSON.parse(authHeader);
      const response = await fetch('/api/admin/terminal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userData.id}`,
        },
        body: JSON.stringify({ command }),
      });

      const data = await response.json();
      if (data.output === 'CLEAR_TERMINAL') {
        setTerminalOutput(['=== 管理员终端 ===', '输入 /help 查看帮助', '']);
      } else if (response.ok) {
        // 按换行符分割输出，确保多行正确显示
        const outputLines = data.output.split('\n');
        setTerminalOutput([...newOutput, ...outputLines, '']);

        // 检测是否需要弹出验证码
        if (data.showCaptcha) {
          setShowCaptcha(true);
        }
      } else {
        // 按换行符分割错误信息
        const errorLines = (data.error || '').split('\n');
        setTerminalOutput([...newOutput, `错误: ${errorLines[0]}`, ...errorLines.slice(1), '']);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '执行命令失败';
      // 按换行符分割错误信息
      const errorLines = errorMessage.split('\n');
      setTerminalOutput([...newOutput, `错误: ${errorLines[0]}`, ...errorLines.slice(1), '']);
    }
  };

  const handleTerminalKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTerminalCommand();
    }
  };

  // 自动滚动到底部
  useEffect(() => {
    if (activeTab === 'terminal' && terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminalOutput, activeTab]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => setPreviewImage(reader.result as string);
    reader.readAsDataURL(file);

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (response.ok) {
        setImageKey(data.fileKey);
        setProductForm({ ...productForm, image_key: data.fileKey });
        showMessage('success', '图片上传成功');
      } else {
        showMessage('error', data.error || '图片上传失败');
        setPreviewImage('');
      }
    } catch (error) {
      console.error('图片上传失败:', error);
      showMessage('error', '图片上传失败');
      setPreviewImage('');
    } finally {
      setUploading(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description,
          points: parseFloat(productForm.price),
          image_key: productForm.image_key || null,
          stock: parseInt(productForm.stock) || 0
        })
      });

      const data = await response.json();

      if (response.ok) {
        showMessage('success', '商品添加成功');
        setProductForm({ name: '', description: '', price: '', image_key: '', stock: '' });
        setPreviewImage('');
        setImageKey('');
        fetchProducts();
      } else {
        showMessage('error', data.error || '添加商品失败');
      }
    } catch (error) {
      console.error('添加商品失败:', error);
      showMessage('error', '添加商品失败');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('确定要删除这个商品吗？')) return;

    try {
      const response = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('success', '商品删除成功');
        fetchProducts();
      } else {
        showMessage('error', '删除商品失败');
      }
    } catch (error) {
      console.error('删除商品失败:', error);
      showMessage('error', '删除商品失败');
    }
  };

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockManagement.productId) return;

    const stock = parseInt(stockManagement.stock);
    if (isNaN(stock) || stock < 0) {
      showMessage('error', '请输入有效的库存数量');
      return;
    }

    try {
      const response = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: stockManagement.productId,
          stock: stock
        })
      });

      if (response.ok) {
        showMessage('success', '库存更新成功');
        setStockManagement({ productId: null, stock: '', isOpen: false });
        fetchProducts();
      } else {
        showMessage('error', '库存更新失败');
      }
    } catch (error) {
      console.error('更新库存失败:', error);
      showMessage('error', '库存更新失败');
    }
  };

  const openStockModal = (productId: number, currentStock: number) => {
    setStockManagement({
      productId,
      stock: String(currentStock),
      isOpen: true
    });
  };

  const closeStockModal = () => {
    setStockManagement({ productId: null, stock: '', isOpen: false });
  };

  const handleAddContribution = async (e: React.FormEvent) => {
    e.preventDefault();

    // 验证输入
    const userId = parseInt(contributionForm.userId);
    const points = parseInt(contributionForm.points);

    if (!userId || isNaN(userId)) {
      showMessage('error', '请输入有效的用户ID');
      return;
    }

    if (points === undefined || points === null || isNaN(points) || points === 0) {
      showMessage('error', '请输入有效的贡献点数量（不能为0）');
      return;
    }

    const isAdding = points > 0;
    const reason = isAdding ? '管理员手动增加' : '管理员手动扣除';

    try {
      // 添加超时控制
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30秒超时

      const response = await fetch('/api/users/add-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          points,
          reason,
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // 尝试解析 JSON，如果失败则使用默认值
      let data;
      try {
        data = await response.json();
      } catch (parseError) {
        console.error('解析响应 JSON 失败:', parseError);
        data = { message: '响应解析失败' };
      }

      console.log('贡献点操作响应:', { status: response.status, ok: response.ok, data });

      // 检查响应是否成功（状态码 200-299）
      if (response.status >= 200 && response.status < 300) {
        showMessage('success', data.message || '贡献点操作成功');
        setContributionForm({ userId: '', points: '' });
        // 刷新用户列表
        fetchUsers();
      } else {
        console.error('贡献点操作失败:', { status: response.status, data });
        showMessage('error', data.error || data.details || data.message || '贡献点操作失败');
      }
    } catch (error) {
      console.error('贡献点操作失败:', error);
      if (error instanceof Error && error.name === 'AbortError') {
        showMessage('error', '请求超时，请重试');
      } else {
        showMessage('error', '贡献点操作失败，请检查网络连接');
      }
    }
  };

  const handleApproveOrder = async (orderId: number) => {
    if (!confirm('确定要通过这个订单吗？')) return;

    try {
      const response = await fetch(`/api/orders/${orderId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remark: orderRemark }),
      });

      if (response.ok) {
        showMessage('success', '订单审批通过');
        setOrderRemark('');
        fetchOrders();
      } else {
        showMessage('error', '审批失败');
      }
    } catch (error) {
      console.error('审批订单失败:', error);
      showMessage('error', '审批失败');
    }
  };

  const handleRejectOrder = async (orderId: number) => {
    if (!confirm('确定要拒绝这个订单吗？贡献点将退回给用户。')) return;

    try {
      const response = await fetch(`/api/orders/${orderId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ remark: orderRemark }),
      });

      if (response.ok) {
        showMessage('success', '订单已拒绝，贡献点已退回');
        setOrderRemark('');
        fetchOrders();
      } else {
        showMessage('error', '拒绝失败');
      }
    } catch (error) {
      console.error('拒绝订单失败:', error);
      showMessage('error', '拒绝失败');
    }
  };

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newsForm.title,
          content: newsForm.content,
          content_type: newsForm.content_type,
          image_keys: newsForm.image_keys,
        }),
      });

      if (response.ok) {
        showMessage('success', '新闻创建成功');
        setNewsForm({ title: '', content: '', content_type: 'markdown', image_keys: [] });
        setNewsPreviewImages([]);
        fetchNews();
      } else {
        showMessage('error', '创建新闻失败');
      }
    } catch (error) {
      console.error('创建新闻失败:', error);
      showMessage('error', '创建新闻失败');
    }
  };

  const handleToggleNews = async (id: number, isActive: boolean) => {
    try {
      const response = await fetch('/api/news', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          is_active: !isActive,
        }),
      });

      if (response.ok) {
        showMessage('success', isActive ? '新闻已禁用' : '新闻已启用');
        fetchNews();
      } else {
        showMessage('error', '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      showMessage('error', '操作失败');
    }
  };

  const handleDeleteNews = async (id: number) => {
    if (!confirm('确定要删除这条新闻吗？')) return;

    try {
      const response = await fetch(`/api/news?id=${id}`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('success', '新闻删除成功');
        fetchNews();
      } else {
        showMessage('error', '删除失败');
      }
    } catch (error) {
      console.error('删除新闻失败:', error);
      showMessage('error', '删除失败');
    }
  };

  // 弹窗管理函数
  const handleCreatePopup = async () => {
    if (!popupForm.title || !popupForm.content) {
      showMessage('error', '标题和内容不能为空');
      return;
    }

    try {
      const response = await fetch('/api/popups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...popupForm,
          userId: user?.id,
        }),
      });

      if (response.ok) {
        showMessage('success', '弹窗创建成功');
        setPopupForm({
          id: null,
          title: '',
          content: '',
          content_type: 'text',
          type: 'info',
          is_active: true,
          show_once: false,
          start_time: '',
          end_time: '',
          priority: 0,
        });
        fetchPopups();
      } else {
        showMessage('error', '创建失败');
      }
    } catch (error) {
      console.error('创建弹窗失败:', error);
      showMessage('error', '创建失败');
    }
  };

  const handleUpdatePopup = async () => {
    if (!popupForm.id || !popupForm.title || !popupForm.content) {
      showMessage('error', '标题和内容不能为空');
      return;
    }

    try {
      const response = await fetch(`/api/popups/${popupForm.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: popupForm.title,
          content: popupForm.content,
          content_type: popupForm.content_type,
          type: popupForm.type,
          is_active: popupForm.is_active,
          show_once: popupForm.show_once,
          start_time: popupForm.start_time,
          end_time: popupForm.end_time,
          priority: popupForm.priority,
        }),
      });

      if (response.ok) {
        showMessage('success', '弹窗更新成功');
        setPopupForm({
          id: null,
          title: '',
          content: '',
          content_type: 'text',
          type: 'info',
          is_active: true,
          show_once: false,
          start_time: '',
          end_time: '',
          priority: 0,
        });
        fetchPopups();
      } else {
        showMessage('error', '更新失败');
      }
    } catch (error) {
      console.error('更新弹窗失败:', error);
      showMessage('error', '更新失败');
    }
  };

  const handleDeletePopup = async (id: number) => {
    if (!confirm('确定要删除这个弹窗吗？')) return;

    try {
      const response = await fetch(`/api/popups?id=${id}`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('success', '弹窗删除成功');
        fetchPopups();
      } else {
        showMessage('error', '删除失败');
      }
    } catch (error) {
      console.error('删除弹窗失败:', error);
      showMessage('error', '删除失败');
    }
  };

  const handleEditPopup = (popup: any) => {
    setPopupForm({
      id: popup.id,
      title: popup.title,
      content: popup.content,
      content_type: popup.content_type,
      type: popup.type,
      is_active: popup.is_active,
      show_once: popup.show_once,
      start_time: popup.start_time ? popup.start_time.slice(0, 16) : '',
      end_time: popup.end_time ? popup.end_time.slice(0, 16) : '',
      priority: popup.priority,
    });
  };

  const handleNewsImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查图片数量限制（最多10张）
    if (newsForm.image_keys.length >= 10) {
      showMessage('error', '最多只能上传10张图片');
      return;
    }

    setNewsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload-news-image', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        const newImageKeys = [...newsForm.image_keys, data.fileKey];
        const newPreviewImages = [...newsPreviewImages, data.signedUrl];

        setNewsForm({ ...newsForm, image_keys: newImageKeys });
        setNewsPreviewImages(newPreviewImages);
        showMessage('success', '图片上传成功');
      } else {
        showMessage('error', '图片上传失败');
      }
    } catch (error) {
      console.error('图片上传失败:', error);
      showMessage('error', '图片上传失败');
    } finally {
      setNewsUploading(false);
    }
  };

  const removeNewsImage = (index: number) => {
    const newImageKeys = newsForm.image_keys.filter((_, i) => i !== index);
    const newPreviewImages = newsPreviewImages.filter((_, i) => i !== index);
    setNewsForm({ ...newsForm, image_keys: newImageKeys });
    setNewsPreviewImages(newPreviewImages);
  };

  const handleDeleteComment = async (id: number) => {
    if (!confirm('确定要删除这条评论吗？')) return;

    try {
      const response = await fetch(`/api/comments?id=${id}`, { method: 'DELETE' });
      if (response.ok) {
        showMessage('success', '评论删除成功');
        fetchComments();
      } else {
        showMessage('error', '删除失败');
      }
    } catch (error) {
      console.error('删除评论失败:', error);
      showMessage('error', '删除失败');
    }
  };

  const handleBanUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!banManagement.userId) return;

    if (!banManagement.reason.trim()) {
      showMessage('error', '封禁理由不能为空');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/users/${banManagement.userId}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reason: banManagement.reason }),
      });

      if (response.ok) {
        showMessage('success', '用户已封禁，对方将在30秒内被自动踢出登录');
        setBanManagement({ userId: null, userEmail: '', isOpen: false, reason: '' });
        fetchUsers();
      } else {
        const data = await response.json();
        showMessage('error', data.error || '封禁失败');
      }
    } catch (error) {
      console.error('封禁用户失败:', error);
      showMessage('error', '封禁失败');
    }
  };

  const handleUnbanUser = async (userId: number, userEmail: string) => {
    if (!confirm(`确定要解封用户 ${userEmail} 吗？`)) return;

    try {
      const response = await fetch(`/api/users/${userId}/unban`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.id}`
        },
      });

      if (response.ok) {
        showMessage('success', '用户已解封');
        fetchUsers();
      } else {
        const data = await response.json();
        showMessage('error', data.error || '解封失败');
      }
    } catch (error) {
      console.error('解封用户失败:', error);
      showMessage('error', '解封失败');
    }
  };

  // 🔥币管理相关函数
  const handleAdjustFireCoins = async (e: React.FormEvent) => {
    e.preventDefault();
    const userId = parseInt(fireCoinsForm.userId);
    const amount = parseInt(fireCoinsForm.amount);

    if (!userId || isNaN(amount) || amount === 0) {
      showMessage('error', '请输入有效的用户ID和金额');
      return;
    }

    try {
      const response = await fetch('/api/admin/users/fire-coins', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          amount,
          reason: fireCoinsForm.reason || '管理员调整',
          adminEmail: user?.email,
        }),
      });

      const data = await response.json();
      if (data.success) {
        showMessage('success', data.message);
        setFireCoinsForm({ userId: '', amount: '', reason: '' });
        fetchUsers();
        if (selectedUserFireCoins?.id === userId) {
          setSelectedUserFireCoins({
            ...selectedUserFireCoins,
            fireCoins: data.newBalance,
          });
          fetchFireCoinsHistory(userId);
        }
      } else {
        showMessage('error', data.error || '操作失败');
      }
    } catch (error) {
      console.error('调整🔥币失败:', error);
      showMessage('error', '操作失败');
    }
  };

  const fetchFireCoinsHistory = async (userId: number) => {
    try {
      const response = await fetch(`/api/admin/users/fire-coins?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        setSelectedUserFireCoins({
          id: data.user.id,
          email: data.user.email,
          fireCoins: data.user.fireCoins,
        });
        setFireCoinsHistory(data.history || []);
      } else {
        showMessage('error', data.error || '获取交易历史失败');
      }
    } catch (error) {
      console.error('获取交易历史失败:', error);
      showMessage('error', '获取交易历史失败');
    }
  };

  const openBanModal = (userId: number, userEmail: string) => {
    setBanManagement({
      userId,
      userEmail,
      isOpen: true,
      reason: ''
    });
  };

  const closeBanModal = () => {
    setBanManagement({ userId: null, userEmail: '', isOpen: false, reason: '' });
  };

  const handleResetLeaderboard = async () => {
    if (!confirm('确定要重置排行榜吗？\n此操作将清除所有贡献点历史记录，且不可恢复！')) return;

    if (!confirm('再次确认：确定要重置排行榜吗？')) return;

    try {
      const response = await fetch('/api/reset-leaderboard', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${user?.id}` }
      });

      if (response.ok) {
        showMessage('success', '排行榜已重置');
      } else {
        showMessage('error', '重置失败');
      }
    } catch (error) {
      console.error('重置排行榜失败:', error);
      showMessage('error', '重置失败');
    }
  };

  const handleViewTaskFailures = async (userId: number, userEmail: string) => {
    try {
      const response = await fetch('/api/user-task-failures', {
        headers: { 'Authorization': `Bearer ${user?.id}` }
      });
      const data = await response.json();
      if (response.ok) {
        // 过滤出该用户的失败记录
        const userFailures = data.failures.filter((f: any) => f.user_id === userId);
        setTaskFailures(userFailures);
        setTaskFailureModal({ isOpen: true, userId, userEmail });
      } else {
        showMessage('error', '获取任务失败记录失败');
      }
    } catch (error) {
      console.error('获取任务失败记录失败:', error);
      showMessage('error', '获取任务失败记录失败');
    }
  };

  const handleResetTaskFailure = async (userId: number, taskId: number, taskTitle: string) => {
    const confirmMessage = taskFailures.find((f: any) =>
      f.user_id === userId && f.task_id === taskId
    )?.is_banned
      ? `确定要恢复用户提交任务"${taskTitle}"的权限吗？`
      : `确定要重置用户在任务"${taskTitle}"的失败次数吗？`;

    if (!confirm(confirmMessage)) return;

    try {
      const response = await fetch('/api/user-task-failures', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user?.id}`
        },
        body: JSON.stringify({ userId, taskId }),
      });

      if (response.ok) {
        showMessage('success', '操作成功');
        // 刷新失败记录
        handleViewTaskFailures(userId, taskFailureModal.userEmail);
      } else {
        const data = await response.json();
        showMessage('error', data.error || '操作失败');
      }
    } catch (error) {
      console.error('重置失败次数失败:', error);
      showMessage('error', '操作失败');
    }
  };

  const closeTaskFailureModal = () => {
    setTaskFailureModal({ isOpen: false, userId: null, userEmail: '' });
    setTaskFailures([]);
  };

  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });

  // 在客户端初始化主题配置
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ backgroundColor: themeConfig.isActive ? themeConfig.colors.background : '#F9FAFB' }}
      >
        <div className="text-[#9ca3af]">加载中...</div>
      </div>
    );
  }

  // 安全检查：未登录或非管理员用户不能访问
  if (!user || !ADMIN_EMAILS.includes(user.email)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="text-red-400 text-xl font-bold mb-4">访问被拒绝</div>
          <div className="text-[#9ca3af] mb-4">您没有权限访问此页面</div>
          <button
            onClick={() => router.push('/home')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <ThemeProvider showCountdown={true}>
      <div>
        {/* 顶部导航栏 */}
        <nav
          className={`sticky top-0 z-50 lg-topbar ${themeConfig.isActive ? 'lg-accent-tint' : ''}`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <h1
                  className={`text-lg sm:text-xl font-bold ${
                    themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'
                  }`}
                >
                  {themeConfig.isActive ? '🏮 管理员后台' : '管理员后台'}
                </h1>
            </div>

            {/* 桌面端导航 */}
            <div className="hidden md:flex items-center space-x-4">
              <span className="text-sm text-[#9ca3af]">{user?.email}</span>
              <button
                onClick={() => router.push('/store')}
                className="px-3 py-2 text-sm font-medium text-purple-400 bg-purple-500/10 border border-purple-500/25 rounded-lg hover:bg-purple-500/15 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                切换到用户商城
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="px-3 py-2 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117] focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                排行榜
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem('user');
                  router.push('/home');
                }}
                className="px-3 py-2 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117] focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                退出登录
              </button>
            </div>

            {/* 移动端菜单按钮 */}
            <div className="flex items-center md:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg hover:bg-[#23272f]"
              >
                <svg className="w-6 h-6 text-[#9ca3af]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* 移动端菜单 */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#2d323c] bg-[#181b22] pb-4 px-4 pt-2">
            <div className="space-y-2">
              <div className="text-xs text-[#9ca3af] px-4 py-2">
                {user?.email}
              </div>
              <button
                onClick={() => router.push('/store')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-purple-400 bg-purple-500/10 border border-purple-500/25 rounded-lg hover:bg-purple-500/15"
              >
                切换到用户商城
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="w-full text-left px-4 py-3 text-sm font-medium text-[#e5e7eb] bg-[#181b22] border border-[#2d323c] rounded-lg hover:bg-[#0f1117]"
              >
                排行榜
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem('user');
                  router.push('/home');
                }}
                className="w-full text-left px-4 py-3 text-sm font-medium text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg hover:bg-red-500/15"
              >
                退出登录
              </button>
            </div>
          </div>
        )}
      </nav>

      {/* 主要内容区域 */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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

        {/* 标签页导航 */}
        <div className="border-b border-[#2d323c] mb-4 sm:mb-6">
          <nav className="-mb-px flex overflow-x-auto space-x-4 sm:space-x-8 scrollbar-hide">
            {['products', 'announcements', 'users', 'orders', 'news', 'comments', 'leaderboard', 'tasks', 'popups', 'notifications', 'fire-coins', 'oauth-apps', ...(user?.email === 'superadmin@example.com' ? ['terminal'] : [])].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`py-3 sm:py-4 px-1 border-b-2 font-medium text-xs sm:text-sm whitespace-nowrap flex-shrink-0 ${
                  activeTab === tab
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-[#9ca3af] hover:border-[#2d323c] hover:text-[#e5e7eb]'
                }`}
              >
                {tab === 'products' && '商品管理'}
                {tab === 'announcements' && '📢 公告管理'}
                {tab === 'users' && '用户管理'}
                {tab === 'orders' && '订单审批'}
                {tab === 'news' && '新闻管理'}
                {tab === 'comments' && '评论管理'}
                {tab === 'leaderboard' && '排行榜管理'}
                {tab === 'tasks' && '任务管理'}
                {tab === 'popups' && '弹窗管理'}
                {tab === 'notifications' && '通知设置'}
                {tab === 'fire-coins' && '🔥币管理'}
                {tab === 'oauth-apps' && '🔑 第三方应用'}
                {tab === 'terminal' && '⚡ 终端'}
              </button>
            ))}
          </nav>
        </div>

        {/* 商品管理 */}
        {activeTab === 'products' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">添加商品</h2>
              <form onSubmit={handleAddProduct} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">商品名称</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">商品描述</label>
                  <textarea
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    rows={3}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#e5e7eb] mb-1">价格（贡献点）</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                      className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#e5e7eb] mb-1">库存</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={productForm.stock}
                      onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                      className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">商品图片</label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={handleImageUpload}
                    disabled={uploading}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  {uploading && <p className="text-sm text-[#9ca3af] mt-1">上传中...</p>}
                  {previewImage && (
                    <img src={previewImage} alt="预览" className="w-32 h-32 object-cover mt-2 rounded" />
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  添加商品
                </button>
              </form>
            </div>

            <div className="lg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2d323c]">
                <h2 className="text-lg font-semibold text-[#f9fafb]">商品列表</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {products.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[#9ca3af]">暂无商品</p>
                  </div>
                ) : (
                  products.map((product) => (
                    <div key={product.id} className="px-6 py-4 flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        {product.image_url && (
                          <div className="w-24 aspect-video overflow-hidden rounded">
                            <img
                              src={product.image_url}
                              alt={product.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div>
                          <h3 className="font-semibold text-[#f9fafb]">{product.name}</h3>
                          <p className="text-sm text-[#9ca3af]">价格: {(product.points || parseFloat(product.price || '0') || 0).toString().replace('NaN', '0')} 点 | 库存: {product.stock}</p>
                          {product.description && <p className="text-sm text-[#9ca3af] line-clamp-1">{product.description}</p>}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => openStockModal(product.id, product.stock)}
                          className="px-3 py-1 text-sm text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded hover:bg-blue-500/15"
                        >
                          管理库存
                        </button>
                        <button
                          onClick={() => handleDeleteProduct(product.id)}
                          className="px-3 py-1 text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded hover:bg-red-500/15"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 库存管理模态框 */}
            {stockManagement.isOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="lg-modal w-full max-w-md">
                  <h3 className="text-lg font-semibold text-[#f9fafb] mb-4">管理库存</h3>
                  <form onSubmit={handleUpdateStock} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[#e5e7eb] mb-1">库存数量</label>
                      <input
                        type="number"
                        required
                        min="0"
                        value={stockManagement.stock}
                        onChange={(e) => setStockManagement({ ...stockManagement, stock: e.target.value })}
                        className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      <p className="text-xs text-[#9ca3af] mt-1">输入新的库存数量</p>
                    </div>
                    <div className="flex space-x-3">
                      <button
                        type="button"
                        onClick={closeStockModal}
                        className="flex-1 px-4 py-2 bg-[#2d323c] text-[#e5e7eb] rounded-lg font-medium hover:bg-gray-300"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
                      >
                        更新
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 用户管理 */}
        {activeTab === 'users' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">贡献点管理</h2>
              <form onSubmit={handleAddContribution} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">用户ID</label>
                  <input
                    type="number"
                    required
                    value={contributionForm.userId}
                    onChange={(e) => setContributionForm({ ...contributionForm, userId: e.target.value })}
                    placeholder="请输入用户ID或从下方列表选择"
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  {contributionForm.userId && (
                    <p className="mt-1 text-sm text-[#9ca3af]">选中用户ID: {contributionForm.userId}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">贡献点数量</label>
                  <input
                    type="number"
                    required
                    value={contributionForm.points}
                    onChange={(e) => setContributionForm({ ...contributionForm, points: e.target.value })}
                    placeholder="正数增加贡献点，负数扣除贡献点"
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">输入正数增加贡献点，输入负数扣除贡献点</p>
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  {contributionForm.points && parseInt(contributionForm.points) < 0 ? '扣除贡献点' : '增加贡献点'}
                </button>
              </form>
            </div>

            <div className="lg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2d323c]">
                <h2 className="text-lg font-semibold text-[#f9fafb]">用户列表</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {users.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[#9ca3af]">暂无用户</p>
                  </div>
                ) : (
                  users.map((u) => (
                    <div key={u.id} className="px-6 py-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-[#f9fafb]">{u.email}</h3>
                            {u.ban_status === 'banned' ? (
                              <span className="px-2 py-0.5 text-xs font-medium bg-red-500/15 text-red-300 rounded-full">已封禁</span>
                            ) : (
                              <span className="px-2 py-0.5 text-xs font-medium bg-green-500/15 text-green-300 rounded-full">正常</span>
                            )}
                          </div>
                          <p className="text-sm text-[#9ca3af]">ID: {u.id}</p>
                          {u.ban_status === 'banned' && u.ban_reason && (
                            <p className="text-sm text-red-400 mt-1">封禁理由: {u.ban_reason}</p>
                          )}
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <span className="text-lg font-bold text-blue-400">{(u.contribution_points || 0).toString().replace('NaN', '0')}</span>
                            <span className="text-sm text-[#9ca3af] ml-1">贡献点</span>
                          </div>
                          <div className="text-right">
                            <span className="text-lg font-bold text-orange-400">{(u.fire_coins || 0).toString().replace('NaN', '0')}</span>
                            <span className="text-sm text-[#9ca3af] ml-1">🔥币</span>
                          </div>
                          <button
                            onClick={() => setContributionForm({ ...contributionForm, userId: String(u.id) })}
                            className="px-3 py-1 text-sm text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded hover:bg-blue-500/15"
                          >
                            选择
                          </button>
                          <button
                            onClick={() => handleViewTaskFailures(u.id, u.email)}
                            className="px-3 py-1 text-sm text-purple-400 bg-purple-500/10 border border-purple-500/25 rounded hover:bg-purple-500/15"
                          >
                            任务失败记录
                          </button>
                          {u.ban_status !== 'banned' ? (
                            <button
                              onClick={() => openBanModal(u.id, u.email)}
                              className="px-3 py-1 text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded hover:bg-red-500/15"
                            >
                              封禁
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUnbanUser(u.id, u.email)}
                              className="px-3 py-1 text-sm text-green-400 bg-green-500/10 border border-green-500/25 rounded hover:bg-green-500/15"
                            >
                              解封
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 封禁模态框 */}
            {banManagement.isOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="lg-modal w-full max-w-md">
                  <h3 className="text-lg font-semibold text-[#f9fafb] mb-4">封禁用户</h3>
                  <p className="text-sm text-[#9ca3af] mb-4">
                    确定要封禁用户 <span className="font-semibold text-[#f9fafb]">{banManagement.userEmail}</span> 吗？
                  </p>
                  <form onSubmit={handleBanUser} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-[#e5e7eb] mb-1">封禁理由 *</label>
                      <textarea
                        required
                        rows={3}
                        value={banManagement.reason}
                        onChange={(e) => setBanManagement({ ...banManagement, reason: e.target.value })}
                        placeholder="请输入封禁理由"
                        className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      <p className="text-xs text-[#9ca3af] mt-1">封禁后用户将无法登录商城</p>
                    </div>
                    <div className="flex space-x-3">
                      <button
                        type="button"
                        onClick={closeBanModal}
                        className="flex-1 px-4 py-2 bg-[#2d323c] text-[#e5e7eb] rounded-lg font-medium hover:bg-gray-300"
                      >
                        取消
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700"
                      >
                        确认封禁
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* 任务失败记录模态框 */}
            {taskFailureModal.isOpen && (
              <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                <div className="lg-modal w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[#f9fafb]">
                      任务失败记录 - {taskFailureModal.userEmail}
                    </h3>
                    <button
                      onClick={closeTaskFailureModal}
                      className="text-[#6b7280] hover:text-[#9ca3af]"
                    >
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  {taskFailures.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center">
                      <p className="text-[#9ca3af]">该用户暂无任务失败记录</p>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto">
                      <div className="space-y-3">
                        {taskFailures.map((failure) => (
                          <div key={failure.id} className="p-4 border border-[#2d323c] rounded-lg">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1">
                                <h4 className="font-medium text-[#f9fafb]">{failure.task_title}</h4>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-sm text-[#9ca3af]">失败次数: {failure.failure_count}</span>
                                  {failure.is_banned ? (
                                    <span className="px-2 py-0.5 text-xs font-medium bg-red-500/15 text-red-300 rounded-full">
                                      已禁止提交
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 text-xs font-medium bg-yellow-500/15 text-yellow-300 rounded-full">
                                      提交中
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#6b7280] mt-1">
                                  最后失败时间: {new Date(failure.last_failure_at).toLocaleString('zh-CN')}
                                </p>
                              </div>
                              <button
                                onClick={() =>
                                  handleResetTaskFailure(
                                    taskFailureModal.userId!,
                                    failure.task_id,
                                    failure.task_title
                                  )
                                }
                                className="px-3 py-1 text-sm text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded hover:bg-blue-500/15"
                              >
                                {failure.is_banned ? '恢复权限' : '重置次数'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-4 border-t border-[#2d323c]">
                    <button
                      onClick={closeTaskFailureModal}
                      className="w-full px-4 py-2 lg-input text-[#e5e7eb] rounded-lg font-medium hover:bg-gray-300"
                    >
                      关闭
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 订单审批 */}
        {activeTab === 'orders' && (
          <div className="lg-card rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#2d323c]">
              <h2 className="text-lg font-semibold text-[#f9fafb]">待审批订单</h2>
            </div>
            <div className="divide-y divide-gray-200">
              {orders.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-[#9ca3af]">暂无待审批订单</p>
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order.id} className="px-6 py-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-[#f9fafb]">{order.product_name}</h3>
                        <p className="text-sm text-[#9ca3af]">用户: {order.user_email}</p>
                        <p className="text-sm text-[#9ca3af]">消耗贡献点: {order.points_used}</p>
                        <p className="text-sm text-[#9ca3af]">下单时间: {new Date(order.created_at).toLocaleString('zh-CN')}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <input
                        type="text"
                        placeholder="备注（可选）"
                        value={orderRemark}
                        onChange={(e) => setOrderRemark(e.target.value)}
                        className="flex-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      />
                      <button
                        onClick={() => handleApproveOrder(order.id)}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700"
                      >
                        通过
                      </button>
                      <button
                        onClick={() => handleRejectOrder(order.id)}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700"
                      >
                        拒绝
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 新闻管理 */}
        {activeTab === 'news' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">发布新闻</h2>
              <form onSubmit={handleAddNews} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">新闻标题</label>
                  <input
                    type="text"
                    required
                    value={newsForm.title}
                    onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">新闻内容 (支持 Markdown)</label>
                  <div data-color-mode="light" className="w-full overflow-x-auto">
                    <MDEditor
                      value={newsForm.content}
                      onChange={(val) => setNewsForm({ ...newsForm, content: val || '' })}
                      height={isMobile ? 300 : 400}
                      preview="live"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    新闻图片 <span className="text-[#9ca3af] font-normal">({newsForm.image_keys.length}/10)</span>
                  </label>
                  <div className="border-2 border-dashed border-[#2d323c] rounded-lg p-6">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleNewsImageUpload}
                      disabled={newsUploading || newsForm.image_keys.length >= 10}
                      className="block w-full text-sm text-[#9ca3af] file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-500/10 file:text-blue-300 hover:file:bg-blue-500/15"
                    />
                    {newsUploading && <p className="mt-2 text-sm text-[#9ca3af]">上传中...</p>}
                    {!newsUploading && newsForm.image_keys.length >= 10 && (
                      <p className="mt-2 text-sm text-orange-400">已达到最大图片数量（10张）</p>
                    )}
                  </div>
                  {newsPreviewImages.length > 0 && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                      {newsPreviewImages.map((url, index) => (
                        <div key={index} className="relative">
                          <img
                            src={url}
                            alt={`预览 ${index + 1}`}
                            className="w-full h-32 object-cover rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => removeNewsImage(index)}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center hover:bg-red-600"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                  disabled={newsUploading}
                >
                  发布新闻
                </button>
              </form>
            </div>

            <div className="lg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2d323c]">
                <h2 className="text-lg font-semibold text-[#f9fafb]">新闻列表</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {news.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[#9ca3af]">暂无新闻</p>
                  </div>
                ) : (
                  news.map((item) => (
                    <div key={item.id} className="px-6 py-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-[#f9fafb]">{item.title}</h3>
                            {item.is_active ? (
                              <span className="px-2 py-0.5 text-xs font-medium bg-green-500/15 text-green-300 rounded-full">已启用</span>
                            ) : (
                              <span className="px-2 py-0.5 text-xs font-medium bg-[#23272f] text-[#e5e7eb] rounded-full">已禁用</span>
                            )}
                          </div>
                          <p className="text-sm text-[#9ca3af] mb-2 line-clamp-2">{item.content}</p>
                          {item.image_keys && item.image_keys.length > 0 && (
                            <div className="flex gap-2 mb-2">
                              {item.image_keys.slice(0, 3).map((key, index) => (
                                <img
                                  key={index}
                                  src={`/api/image-preview?fileKey=${key}`}
                                  alt={`图片 ${index + 1}`}
                                  className="w-16 h-16 object-cover rounded"
                                />
                              ))}
                              {item.image_keys.length > 3 && (
                                <span className="text-xs text-[#9ca3af] self-center">+{item.image_keys.length - 3}</span>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-[#6b7280]">发布时间: {new Date(item.created_at).toLocaleString('zh-CN')}</p>
                        </div>
                        <div className="flex space-x-2 ml-4">
                          <button
                            onClick={() => handleToggleNews(item.id, item.is_active)}
                            className="px-3 py-1 text-sm bg-blue-500/10 text-blue-400 border border-blue-500/25 rounded hover:bg-blue-500/15"
                          >
                            {item.is_active ? '禁用' : '启用'}
                          </button>
                          <button
                            onClick={() => handleDeleteNews(item.id)}
                            className="px-3 py-1 text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded hover:bg-red-500/15"
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 评论管理 */}
        {activeTab === 'comments' && (
          <div>
            <div className="lg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2d323c] flex justify-between items-center">
                <h2 className="text-lg font-semibold text-[#f9fafb]">评论列表</h2>
                <button
                  onClick={fetchComments}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                >
                  刷新
                </button>
              </div>
              <div className="divide-y divide-gray-200">
                {comments.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[#9ca3af]">暂无评论</p>
                  </div>
                ) : (
                  comments.map((comment) => (
                    <div key={comment.id} className="px-6 py-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-[#f9fafb]">{comment.email}</span>
                            <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                              comment.status === 'approved'
                                ? 'bg-green-500/15 text-green-300'
                                : 'bg-yellow-500/15 text-yellow-300'
                            }`}>
                              {comment.status === 'approved' ? '已通过' : '待审核'}
                            </span>
                            <span className="px-2 py-0.5 text-xs font-medium bg-blue-500/15 text-blue-300 rounded-full">
                              {comment.ai_review_result}
                            </span>
                          </div>
                          <p className="text-sm text-[#9ca3af] mb-2">{comment.content}</p>
                          {comment.ai_review_reason && (
                            <p className="text-xs text-[#9ca3af]">审核原因: {comment.ai_review_reason}</p>
                          )}
                          <p className="text-xs text-[#6b7280]">发布时间: {new Date(comment.created_at).toLocaleString('zh-CN')}</p>
                        </div>
                        <div className="ml-4">
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="px-3 py-1 text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded hover:bg-red-500/15"
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 排行榜管理 */}
        {activeTab === 'leaderboard' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">排行榜管理</h2>
              <div className="space-y-4">
                <div className="p-4 bg-blue-500/10 border border-blue-500/25 rounded-lg">
                  <h3 className="font-medium text-blue-200 mb-2">重置排行榜</h3>
                  <p className="text-sm text-blue-300 mb-4">
                    此操作将清除所有贡献点历史记录（point_histories表），排行榜将重新开始统计。
                    <br />
                    <strong>注意：此操作不可恢复！</strong>
                  </p>
                  <button
                    onClick={handleResetLeaderboard}
                    className="px-4 py-2 text-sm font-medium text-red-300 bg-red-500/10 border border-red-500/25 rounded-lg hover:bg-red-500/15 transition-colors"
                  >
                    重置排行榜
                  </button>
                </div>

                <div className="p-4 lg-input rounded-lg">
                  <h3 className="font-medium text-[#f9fafb] mb-2">排行榜说明</h3>
                  <ul className="text-sm text-[#9ca3af] space-y-2">
                    <li>• 管理员可以通过用户商城的排行榜功能选择显示/隐藏管理员</li>
                    <li>• 隐藏管理员后，普通用户将自动递补到榜单中</li>
                    <li>• 排行榜仅作为展示功能，不再发放奖励</li>
                    <li>• 贡献点历史记录用于排行榜统计，重置将清空这些记录</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 任务管理 */}
        {activeTab === 'tasks' && <TaskManagement user={user} />}

        {/* 通知设置 */}
        {activeTab === 'notifications' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">我的通知设置</h2>
              <p className="text-sm text-[#9ca3af] mb-4">
                配置您希望接收的通知类型。当有新的订单需要审批或任务需要人工审核时，系统将发送邮件通知。
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-[#0f1117] rounded-lg">
                  <div>
                    <h3 className="font-medium text-[#f9fafb]">订单审批通知</h3>
                    <p className="text-sm text-[#9ca3af]">当有新的订单需要审批时接收邮件通知</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={myNotificationSettings.order_notifications}
                      onChange={(e) => setMyNotificationSettings({
                        ...myNotificationSettings,
                        order_notifications: e.target.checked
                      })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-[#2d323c] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#181b22] after:border-[#2d323c] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-[#0f1117] rounded-lg">
                  <div>
                    <h3 className="font-medium text-[#f9fafb]">任务审核通知</h3>
                    <p className="text-sm text-[#9ca3af]">当有任务提交需要人工审核时接收邮件通知</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={myNotificationSettings.task_review_notifications}
                      onChange={(e) => setMyNotificationSettings({
                        ...myNotificationSettings,
                        task_review_notifications: e.target.checked
                      })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-[#2d323c] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#181b22] after:border-[#2d323c] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    onClick={handleUpdateNotificationSettings}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700"
                  >
                    保存设置
                  </button>
                </div>
              </div>
            </div>

            <div className="lg-card rounded-xl p-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">所有管理员通知状态</h2>
              <p className="text-sm text-[#9ca3af] mb-4">
                查看所有管理员的通知设置状态。每位管理员可以自主配置接收哪些通知。
              </p>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-[#0f1117]">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase tracking-wider">
                        管理员邮箱
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase tracking-wider">
                        订单审批通知
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase tracking-wider">
                        任务审核通知
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase tracking-wider">
                        最后更新
                      </th>
                    </tr>
                  </thead>
                  <tbody className="lg-card divide-y divide-[rgba(255,255,255,0.05)]">
                    {notificationSettings.map((setting, index) => (
                      <tr key={index} className={setting.email === user?.email ? 'bg-blue-500/10' : ''}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <span className="text-sm font-medium text-[#f9fafb]">
                              {setting.email}
                              {setting.email === user?.email && (
                                <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-blue-500/15 text-blue-300 rounded-full">
                                  我
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleNotification(setting, 'order')}
                            className="flex items-center gap-2"
                          >
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={setting.order_notifications}
                                onChange={() => handleToggleNotification(setting, 'order')}
                                className="sr-only peer"
                              />
                              <div className="w-11 h-6 bg-[#2d323c] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#181b22] after:border-[#2d323c] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                            <span className="text-sm text-[#9ca3af]">
                              {setting.order_notifications ? '开启' : '关闭'}
                            </span>
                          </button>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button
                            onClick={() => handleToggleNotification(setting, 'task_review')}
                            className="flex items-center gap-2"
                          >
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={setting.task_review_notifications}
                                onChange={() => handleToggleNotification(setting, 'task_review')}
                                className="sr-only peer"
                              />
                              <div className="w-11 h-6 bg-[#2d323c] peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#181b22] after:border-[#2d323c] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </label>
                            <span className="text-sm text-[#9ca3af]">
                              {setting.task_review_notifications ? '开启' : '关闭'}
                            </span>
                          </button>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#9ca3af]">
                          {setting.updated_at ? new Date(setting.updated_at).toLocaleString('zh-CN') : '未设置'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 弹窗管理 */}
        {activeTab === 'popups' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">
                {popupForm.id ? '编辑弹窗' : '创建弹窗'}
              </h2>
              <form onSubmit={(e) => { e.preventDefault(); popupForm.id ? handleUpdatePopup() : handleCreatePopup(); }} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">弹窗标题</label>
                  <input
                    type="text"
                    value={popupForm.title}
                    onChange={(e) => setPopupForm({ ...popupForm, title: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="请输入弹窗标题"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">内容类型</label>
                  <select
                    value={popupForm.content_type}
                    onChange={(e) => setPopupForm({ ...popupForm, content_type: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="text">纯文本</option>
                    <option value="html">HTML</option>
                    <option value="markdown">Markdown</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">弹窗内容</label>
                  <textarea
                    value={popupForm.content}
                    onChange={(e) => setPopupForm({ ...popupForm, content: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 min-h-[200px]"
                    placeholder="请输入弹窗内容"
                    required
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">
                    支持文本、HTML 或 Markdown 格式
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">弹窗类型</label>
                  <select
                    value={popupForm.type}
                    onChange={(e) => setPopupForm({ ...popupForm, type: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="info">信息</option>
                    <option value="warning">警告</option>
                    <option value="success">成功</option>
                    <option value="error">错误</option>
                    <option value="custom">自定义</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={popupForm.is_active}
                        onChange={(e) => setPopupForm({ ...popupForm, is_active: e.target.checked })}
                        className="rounded border-[#2d323c] text-blue-400 focus:ring-blue-500"
                      />
                      <span className="text-sm text-[#e5e7eb]">启用</span>
                    </label>
                  </div>

                  <div>
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={popupForm.show_once}
                        onChange={(e) => setPopupForm({ ...popupForm, show_once: e.target.checked })}
                        className="rounded border-[#2d323c] text-blue-400 focus:ring-blue-500"
                      />
                      <span className="text-sm text-[#e5e7eb]">只显示一次</span>
                    </label>
                    <p className="text-xs text-[#9ca3af] mt-1">勾选后，每个用户只会看到一次此弹窗</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#e5e7eb] mb-1">开始时间</label>
                    <input
                      type="datetime-local"
                      value={popupForm.start_time}
                      onChange={(e) => setPopupForm({ ...popupForm, start_time: e.target.value })}
                      className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-[#9ca3af] mt-1">留空表示立即开始</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#e5e7eb] mb-1">结束时间</label>
                    <input
                      type="datetime-local"
                      value={popupForm.end_time}
                      onChange={(e) => setPopupForm({ ...popupForm, end_time: e.target.value })}
                      className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    <p className="text-xs text-[#9ca3af] mt-1">留空表示永不过期</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">优先级</label>
                  <input
                    type="number"
                    value={popupForm.priority}
                    onChange={(e) => setPopupForm({ ...popupForm, priority: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="0"
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">数字越大优先级越高</p>
                </div>

                <div className="flex gap-3">
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    {popupForm.id ? '更新' : '创建'}
                  </button>
                  {popupForm.id && (
                    <button
                      type="button"
                      onClick={() => setPopupForm({
                        id: null,
                        title: '',
                        content: '',
                        content_type: 'text',
                        type: 'info',
                        is_active: true,
                        show_once: false,
                        start_time: '',
                        end_time: '',
                        priority: 0,
                      })}
                      className="px-4 py-2 bg-[#2d323c] text-[#e5e7eb] rounded-lg hover:bg-gray-300 transition-colors"
                    >
                      取消编辑
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* 弹窗列表 */}
            <div className="lg-card rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#2d323c]">
                <h2 className="text-lg font-semibold text-[#f9fafb]">弹窗列表</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#0f1117]">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">标题</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">类型</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">状态</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">显示时间</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">优先级</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">创建时间</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-[#9ca3af] uppercase">操作</th>
                    </tr>
                  </thead>
                  <tbody className="lg-card divide-y divide-[rgba(255,255,255,0.05)]">
                    {popups.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-8 text-center text-[#9ca3af]">
                          暂无弹窗
                        </td>
                      </tr>
                    ) : (
                      popups.map((popup: any) => (
                        <tr key={popup.id}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-[#f9fafb]">
                            {popup.title}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              popup.type === 'info' ? 'bg-blue-500/15 text-blue-300' :
                              popup.type === 'warning' ? 'bg-yellow-500/15 text-yellow-300' :
                              popup.type === 'success' ? 'bg-green-500/15 text-green-300' :
                              popup.type === 'error' ? 'bg-red-500/15 text-red-300' :
                              'bg-purple-500/15 text-purple-300'
                            }`}>
                              {popup.type}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="flex items-center space-x-2">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                popup.is_active ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'
                              }`}>
                                {popup.is_active ? '启用' : '禁用'}
                              </span>
                              {popup.show_once && (
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-500/15 text-blue-300">
                                  只显示一次
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-[#9ca3af]">
                            {popup.start_time ? new Date(popup.start_time).toLocaleDateString('zh-CN') : '立即'}
                            {' - '}
                            {popup.end_time ? new Date(popup.end_time).toLocaleDateString('zh-CN') : '永久'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-[#9ca3af]">
                            {popup.priority}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-[#9ca3af]">
                            {new Date(popup.created_at).toLocaleDateString('zh-CN')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleEditPopup(popup)}
                                className="text-blue-400 hover:text-blue-200"
                              >
                                编辑
                              </button>
                              <button
                                onClick={() => handleDeletePopup(popup.id)}
                                className="text-red-400 hover:text-red-200"
                              >
                                删除
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 🔥币管理 */}
        {activeTab === 'fire-coins' && (
          <div>
            <div className="lg-card rounded-xl p-6 mb-6">
              <h2 className="text-lg font-semibold text-[#f9fafb] mb-4">🔥币调整</h2>
              <form onSubmit={handleAdjustFireCoins} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">用户ID</label>
                  <input
                    type="number"
                    required
                    value={fireCoinsForm.userId}
                    onChange={(e) => setFireCoinsForm({ ...fireCoinsForm, userId: e.target.value })}
                    placeholder="请输入用户ID或从下方列表选择"
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  />
                  {fireCoinsForm.userId && (
                    <p className="mt-1 text-sm text-[#9ca3af]">选中用户ID: {fireCoinsForm.userId}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">🔥币数量</label>
                  <input
                    type="number"
                    required
                    value={fireCoinsForm.amount}
                    onChange={(e) => setFireCoinsForm({ ...fireCoinsForm, amount: e.target.value })}
                    placeholder="正数增加🔥币，负数扣除🔥币"
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">输入正数增加🔥币，输入负数扣除🔥币</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">调整原因</label>
                  <textarea
                    value={fireCoinsForm.reason}
                    onChange={(e) => setFireCoinsForm({ ...fireCoinsForm, reason: e.target.value })}
                    placeholder="请输入调整原因（可选）"
                    rows={2}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <button
                  type="submit"
                  className={`w-full py-2 px-4 rounded-lg font-medium transition-colors ${
                    fireCoinsForm.amount && parseInt(fireCoinsForm.amount) < 0
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-orange-600 text-white hover:bg-orange-700'
                  }`}
                >
                  {fireCoinsForm.amount && parseInt(fireCoinsForm.amount) < 0 ? '扣除🔥币' : '增加🔥币'}
                </button>
              </form>
            </div>

            <div className="lg-card rounded-xl overflow-hidden mb-6">
              <div className="px-6 py-4 border-b border-[#2d323c]">
                <h2 className="text-lg font-semibold text-[#f9fafb]">用户🔥币列表</h2>
              </div>
              <div className="divide-y divide-gray-200">
                {users.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[#9ca3af]">暂无用户</p>
                  </div>
                ) : (
                  users.map((u) => (
                    <div key={u.id} className="px-6 py-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-[#f9fafb]">{u.email}</h3>
                            {u.ban_status === 'banned' ? (
                              <span className="px-2 py-0.5 text-xs font-medium bg-red-500/15 text-red-300 rounded-full">已封禁</span>
                            ) : (
                              <span className="px-2 py-0.5 text-xs font-medium bg-green-500/15 text-green-300 rounded-full">正常</span>
                            )}
                          </div>
                          <p className="text-sm text-[#9ca3af]">ID: {u.id}</p>
                        </div>
                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <span className="text-lg font-bold text-orange-400">{(u.fire_coins || 0).toString().replace('NaN', '0')}</span>
                            <span className="text-sm text-[#9ca3af] ml-1">🔥币</span>
                          </div>
                          <button
                            onClick={() => setFireCoinsForm({ ...fireCoinsForm, userId: String(u.id) })}
                            className="px-3 py-1 text-sm text-orange-400 bg-orange-500/10 border border-orange-500/25 rounded hover:bg-orange-500/15"
                          >
                            选择
                          </button>
                          <button
                            onClick={() => fetchFireCoinsHistory(u.id)}
                            className="px-3 py-1 text-sm text-blue-400 bg-blue-500/10 border border-blue-500/25 rounded hover:bg-blue-500/15"
                          >
                            查看历史
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 交易历史 */}
            {selectedUserFireCoins && (
              <div className="lg-card rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#2d323c] flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-[#f9fafb]">交易历史</h2>
                    <p className="text-sm text-[#9ca3af] mt-1">
                      用户: {selectedUserFireCoins.email} | 当前余额: <span className="font-bold text-orange-400">{selectedUserFireCoins.fireCoins}🔥币</span>
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedUserFireCoins(null)}
                    className="px-3 py-1 text-sm text-[#9ca3af] bg-[#23272f] border border-[#2d323c] rounded hover:bg-[#2d323c]"
                  >
                    关闭
                  </button>
                </div>
                <div className="divide-y divide-gray-200">
                  {fireCoinsHistory.length === 0 ? (
                    <div className="text-center py-12">
                      <p className="text-[#9ca3af]">暂无交易记录</p>
                    </div>
                  ) : (
                    fireCoinsHistory.map((record) => (
                      <div key={record.id} className="px-6 py-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-medium text-[#f9fafb]">{record.reason}</p>
                            <p className="text-xs text-[#9ca3af] mt-1">{record.createdAt}</p>
                          </div>
                          <span className={`font-semibold ${
                            record.points > 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {record.points > 0 ? '+' : ''}{record.points}🔥币
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 终端 - 仅超级管理员可见 */}
        {activeTab === 'oauth-apps' && (
          <div className="lg-card rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-[#f9fafb]">🔑 第三方应用管理</h2>
                <p className="text-xs text-[#9ca3af] mt-1">注册和管理可接入系统的第三方应用</p>
              </div>
              <button
                onClick={() => router.push('/admin/oauth-apps')}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
              >
                进入管理页面
              </button>
            </div>
            <div className="p-8 text-center text-[#6b7280]">
              <div className="text-4xl mb-3">🔗</div>
              <p className="text-sm">点击上方按钮进入完整的 OAuth 应用管理页面</p>
            </div>
          </div>
        )}

        {/* 终端 - 仅超级管理员可见 */}
        {activeTab === 'terminal' && user?.email === 'superadmin@example.com' && (
          <div className="bg-gray-900 rounded-xl p-4 sm:p-6 h-[600px] flex flex-col">
            <div className="text-green-400 font-mono text-sm sm:text-base mb-2">
              ╔════════════════════════════════════════╗
              ║     管理员终端 - 超级管理员专用          ║
              ╚════════════════════════════════════════╝
            </div>
            <div
              ref={terminalRef}
              className="flex-1 overflow-y-auto font-mono text-xs sm:text-sm p-2 sm:p-3 bg-black rounded-lg mb-4"
            >
              {terminalOutput.map((line, index) => (
                <div key={index} className="mb-1">
                  {line.startsWith('&gt;') ? (
                    <span className="text-green-400">{line}</span>
                  ) : line.startsWith('错误:') ? (
                    <span className="text-red-400">{line}</span>
                  ) : line.startsWith('✓') ? (
                    <span className="text-yellow-400">{line}</span>
                  ) : line.startsWith('===') ? (
                    <span className="text-cyan-400">{line}</span>
                  ) : line === '' ? (
                    <span>&nbsp;</span>
                  ) : (
                    <span className="text-[#6b7280]">{line}</span>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-green-400 font-mono text-sm">&gt;</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                onKeyPress={handleTerminalKeyPress}
                placeholder="输入命令... (输入 /help 查看帮助)"
                className="flex-1 bg-gray-800 text-green-400 font-mono text-sm px-3 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
                autoFocus
              />
              <button
                onClick={handleTerminalCommand}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                执行
              </button>
              <button
                onClick={() => setTerminalOutput(['=== 管理员终端 ===', '输入 /help 查看帮助', ''])}
                className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                清屏
              </button>
            </div>
          </div>
        )}

        {/* 验证码弹窗 */}

        {/* 公告管理 Tab */}
        {activeTab === 'announcements' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#f9fafb]">📢 公告管理</h3>
              <a
                href="/admin/announcements/new"
                className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 text-sm font-medium"
              >
                + 发布公告
              </a>
            </div>
            <p className="text-sm text-[#9ca3af]">
              管理社区官方公告。置顶公告将在首页弹窗展示给所有用户。
            </p>
            <div className="lg-card rounded-lg border border-[rgba(255,255,255,0.07)]">
              <iframe
                src="/admin/announcements"
                className="w-full border-0"
                style={{ minHeight: '600px' }}
                title="公告管理"
              />
            </div>
          </div>
        )}

        <CaptchaModal
          isOpen={showCaptcha}
          onClose={() => setShowCaptcha(false)}
          onSuccess={() => {
            setShowCaptcha(false);
            setTerminalOutput([...terminalOutput, '✓ 验证码验证通过', '']);
          }}
          onFail={() => {
            setShowCaptcha(false);
            setTerminalOutput([...terminalOutput, '✗ 验证码验证失败', '']);
          }}
        />
      </main>
      </div>
    </ThemeProvider>
  );
}
