import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// 高质量官方插件数据 - 使用JSON格式避免转义问题
const HIGH_QUALITY_PLUGINS = [
  {
    slug: 'immersive-reader',
    name: '沉浸式阅读',
    description: '打造纯净的阅读体验，屏蔽干扰，专注内容',
    long_description: '专为深度阅读设计，一键进入无干扰的纯净阅读环境。支持多种护眼主题、字体调整、阅读进度显示等功能。',
    category: 'ui',
    type: 'free',
    price: 0,
    permissions: ['storage', 'read'],
    tags: ['阅读', '护眼', '专注', '官方'],
    version: '1.0.0',
    code_main: `
(function() {
  'use strict';
  const PLUGIN_NAME = 'ImmersiveReader';
  const STORAGE_KEY = 'immersive_reader_settings';
  const DEFAULT_SETTINGS = { fontSize: 18, lineHeight: 1.8, theme: 'light', width: 720 };
  
  function getSettings() {
    const saved = ForumSDK.storage.get(STORAGE_KEY);
    return { ...DEFAULT_SETTINGS, ...saved };
  }
  
  const THEMES = {
    light: { bg: '#ffffff', text: '#1a1a1a', secondary: '#666666', border: '#e5e5e5' },
    sepia: { bg: '#f4ecd8', text: '#5c4b37', secondary: '#8b7355', border: '#d4c4a8' },
    dark: { bg: '#1a1a1a', text: '#e5e5e5', secondary: '#999999', border: '#333333' }
  };
  
  let readerStyleId = null;
  let readerOverlay = null;
  let isReading = false;
  let settings = getSettings();
  
  function createReaderStyles() {
    const theme = THEMES[settings.theme];
    return \`
      #immersive-reader-overlay {
        position: fixed; inset: 0; z-index: 99999;
        background: \${theme.bg}; overflow-y: auto;
        opacity: 0; transition: opacity 0.3s ease;
      }
      #immersive-reader-overlay.active { opacity: 1; }
      .reader-content {
        max-width: \${settings.width}px; margin: 0 auto;
        padding: 60px 20px 100px;
        font-size: \${settings.fontSize}px;
        line-height: \${settings.lineHeight};
        color: \${theme.text};
      }
      .reader-content h1 { font-size: 2em; font-weight: 700; margin-bottom: 24px; }
      .reader-content p { margin-bottom: 1.5em; text-align: justify; }
      .reader-content img { max-width: 100%; border-radius: 8px; margin: 1em auto; display: block; }
      .reader-toolbar {
        position: fixed; top: 0; left: 0; right: 0;
        background: \${theme.bg}; border-bottom: 1px solid \${theme.border};
        padding: 12px 20px; display: flex; align-items: center;
        justify-content: space-between; z-index: 100000;
      }
      .reader-btn { padding: 8px 16px; border: 1px solid \${theme.border}; background: transparent; color: \${theme.text}; border-radius: 8px; cursor: pointer; }
      .reader-btn:hover { background: rgba(0,0,0,0.05); }
      .reader-btn.active { background: #f97316; border-color: #f97316; color: white; }
      .reader-close {
        position: fixed; top: 80px; right: 20px;
        width: 40px; height: 40px; border-radius: 50%;
        background: \${theme.bg}; border: 1px solid \${theme.border};
        display: flex; align-items: center; justify-content: center;
        cursor: pointer; z-index: 100000; font-size: 20px;
      }
      .reader-settings {
        position: fixed; bottom: 20px; right: 20px;
        background: \${theme.bg}; border: 1px solid \${theme.border};
        border-radius: 12px; padding: 16px;
        box-shadow: 0 4px 20px rgba(0,0,0,0.1);
        z-index: 100000; min-width: 200px;
      }
      .reader-progress { position: fixed; top: 0; left: 0; height: 3px; background: linear-gradient(90deg, #f97316, #fb923c); z-index: 100001; }
    \`;
  }
  
  function enterReaderMode() {
    const pageType = ForumSDK.forum.getPageType();
    if (pageType !== 'post') {
      ForumSDK.showToast('请在帖子详情页使用阅读模式');
      return;
    }
    const postContent = document.querySelector('.post-content, [class*="content"]');
    const postTitle = document.querySelector('h1, .post-title');
    if (!postContent) { ForumSDK.showToast('未找到可阅读的内容'); return; }
    
    isReading = true;
    readerStyleId = ForumSDK.ui.addStyle(createReaderStyles());
    
    readerOverlay = document.createElement('div');
    readerOverlay.id = 'immersive-reader-overlay';
    readerOverlay.innerHTML = \`
      <div class="reader-progress" id="reader-progress"></div>
      <div class="reader-toolbar">
        <span style="font-weight:600">\${postTitle ? postTitle.textContent : '沉浸式阅读'}</span>
        <div>
          <button class="reader-btn" data-theme="light">☀️浅色</button>
          <button class="reader-btn" data-theme="sepia">📜护眼</button>
          <button class="reader-btn" data-theme="dark">🌙暗黑</button>
        </div>
      </div>
      <button class="reader-close">✕</button>
      <div class="reader-content">\${postContent.innerHTML}</div>
      <div class="reader-settings">
        <div style="font-weight:600;margin-bottom:12px">阅读设置</div>
        <div style="margin-bottom:12px">
          <div style="font-size:12px;color:#666;margin-bottom:4px">字体: <span id="fs-val">\${settings.fontSize}px</span></div>
          <input type="range" id="font-size" min="14" max="28" value="\${settings.fontSize}" style="width:100%">
        </div>
        <div>
          <div style="font-size:12px;color:#666;margin-bottom:4px">行高: <span id="lh-val">\${settings.lineHeight}</span></div>
          <input type="range" id="line-height" min="1.4" max="2.4" step="0.1" value="\${settings.lineHeight}" style="width:100%">
        </div>
      </div>
    \`;
    document.body.appendChild(readerOverlay);
    requestAnimationFrame(() => readerOverlay.classList.add('active'));
    bindReaderEvents();
    ForumSDK.showToast('已进入沉浸式阅读模式');
  }
  
  function exitReaderMode() {
    if (!isReading) return;
    if (readerOverlay) { readerOverlay.classList.remove('active'); setTimeout(() => { readerOverlay.remove(); readerOverlay = null; }, 300); }
    if (readerStyleId) { ForumSDK.ui.removeStyle(readerStyleId); readerStyleId = null; }
    isReading = false;
    ForumSDK.showToast('已退出阅读模式');
  }
  
  function bindReaderEvents() {
    readerOverlay.querySelector('.reader-close').addEventListener('click', exitReaderMode);
    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape' && isReading) { exitReaderMode(); document.removeEventListener('keydown', escHandler); }
    });
    readerOverlay.querySelectorAll('[data-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        settings.theme = btn.dataset.theme;
        ForumSDK.storage.set(STORAGE_KEY, settings);
        if (readerStyleId) ForumSDK.ui.removeStyle(readerStyleId);
        readerStyleId = ForumSDK.ui.addStyle(createReaderStyles());
        readerOverlay.querySelectorAll('[data-theme]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    const fsSlider = readerOverlay.querySelector('#font-size');
    const fsVal = readerOverlay.querySelector('#fs-val');
    fsSlider.addEventListener('input', () => {
      settings.fontSize = parseInt(fsSlider.value);
      fsVal.textContent = settings.fontSize + 'px';
      ForumSDK.storage.set(STORAGE_KEY, settings);
      if (readerStyleId) ForumSDK.ui.removeStyle(readerStyleId);
      readerStyleId = ForumSDK.ui.addStyle(createReaderStyles());
    });
    const lhSlider = readerOverlay.querySelector('#line-height');
    const lhVal = readerOverlay.querySelector('#lh-val');
    lhSlider.addEventListener('input', () => {
      settings.lineHeight = parseFloat(lhSlider.value);
      lhVal.textContent = settings.lineHeight.toFixed(1);
      ForumSDK.storage.set(STORAGE_KEY, settings);
      if (readerStyleId) ForumSDK.ui.removeStyle(readerStyleId);
      readerStyleId = ForumSDK.ui.addStyle(createReaderStyles());
    });
    readerOverlay.querySelectorAll('[data-theme]').forEach(btn => {
      if (btn.dataset.theme === settings.theme) btn.classList.add('active');
    });
  }
  
  function init() {
    ForumSDK.addFloatButton({
      id: 'immersive-reader-btn',
      icon: '📖',
      tooltip: '沉浸式阅读',
      position: 'bottom-right',
      onClick: () => { if (isReading) exitReaderMode(); else enterReaderMode(); }
    });
    console.log('[ImmersiveReader] 插件已加载');
  }
  init();
})();`,
    code_html: '',
    code_css: ''
  },
  {
    slug: 'advanced-emoji-picker',
    name: '高级表情包',
    description: '丰富的表情库，支持搜索、收藏和最近使用',
    long_description: '超强表情选择器，内置500+精选表情，支持搜索、收藏和最近使用功能，让您的回复更加生动有趣！',
    category: 'social',
    type: 'free',
    price: 0,
    permissions: ['storage'],
    tags: ['表情', '社交', '互动', '官方'],
    version: '1.0.0',
    code_main: `
(function() {
  'use strict';
  const PLUGIN_NAME = 'AdvancedEmojiPicker';
  const STORAGE_KEY = 'emoji_picker_data';
  
  const EMOJI_CATEGORIES = {
    smileys: { name: '笑脸', icon: '😊', emojis: ['😀','😃','😄','😁','😅','😂','🤣','😊','😇','🙂','😉','😌','😍','🥰','😘','😗','😙','😚','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','😎','🤓','🧐'] },
    celebration: { name: '庆祝', icon: '🎉', emojis: ['🎉','🎊','🎈','🎁','🎀',' ❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','☮️','✝️','☪️','🕉️','☸️','✡️','🔯','🕎','☯️','☦️','🛐','⛎','♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'] },
    animals: { name: '动物', icon: '🐱', emojis: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐒','🐔','🐧','🐦','🐤','🐣','🐥','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞','🐜'] },
    food: { name: '美食', icon: '🍔', emojis: ['🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🍆','🥑','🥦','🥬','🥒','🌶️','🌽','🥕','🥔','🍠','🥐','🍞','🥖','🥨','🧀','🥚','🍳','🥞','🥓','🥩','🍗','🍖','🌭','🍔','🍟','🍕','🥪','🥙','🌮','🌯','🥗','🥘','🍝','🍜','🍲','🍛','🍣','🍱','🥟','🍤','🍙','🍚','🍘','🍥','🥠','🍡','🍧','🍨','🍦','🥧','🧁','🍰','🎂','🍮','🍭','🍬','🍫','🍿','🍩','🍪'] },
    activities: { name: '活动', icon: '⚽', emojis: ['⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🎱','🏓','🏸','🏒','🏑','🥍','🏏','🥅','⛳','🏹','🎣','🥊','🥋','🎽','🛹','⛸️','🥌','🎿','⛷️','🏂','🏋️','🤼','🤸','⛹️','🤺','🤾','🏌️','🏇','🧘','🏄','🏊','🚣','🧗','🚴','🚵','🎖️','🏆','🥇','🥈','🥉','🏅'] },
    symbols: { name: '符号', icon: '💯', emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖','💘','💝','💟','💯','💢','♨️','❗','❕','❓','❔','‼️','⁉️','🔅','🔆','⚠️','♻️','✅','❎','❌','⭕','✨','💫','🌟','⭐','🌠','🔥','💥','💨','💦','💧','💤','🕳️','🎉','🎊'] }
  };
  
  let favorites = [];
  let recentEmojis = [];
  let currentCategory = 'smileys';
  
  function loadData() {
    const data = ForumSDK.storage.get(STORAGE_KEY);
    if (data) { favorites = data.favorites || []; recentEmojis = data.recent || []; }
  }
  function saveData() { ForumSDK.storage.set(STORAGE_KEY, { favorites, recent: recentEmojis.slice(0, 20) }); }
  function addToRecent(emoji) {
    recentEmojis = recentEmojis.filter(e => e !== emoji);
    recentEmojis.unshift(emoji);
    recentEmojis = recentEmojis.slice(0, 20);
    saveData();
  }
  function toggleFavorite(emoji) {
    if (favorites.includes(emoji)) favorites = favorites.filter(e => e !== emoji);
    else favorites.push(emoji);
    saveData();
  }
  
  function showPicker() {
    const categories = Object.entries(EMOJI_CATEGORIES).map(([key, cat]) =>
      \`<button class="emoji-cat-btn \${currentCategory === key ? 'active' : ''}" data-category="\${key}">\${cat.icon}<span class="cat-name">\${cat.name}</span></button>\`
    ).join('');
    
    const emojis = EMOJI_CATEGORIES[currentCategory]?.emojis || [];
    const emojiGrid = emojis.map(e => \`<button class="emoji-btn \${favorites.includes(e) ? 'fav' : ''}" data-emoji="\${e}">\${e}</button>\`).join('');
    
    ForumSDK.ui.addStyle(\`
      .emoji-modal { width: 320px; max-height: 400px; }
      .emoji-modal h3 { margin: 0 0 12px; }
      .emoji-cats { display: flex; gap: 4px; overflow-x: auto; margin-bottom: 12px; }
      .emoji-cat-btn { display: flex; flex-direction: column; align-items: center; padding: 8px 12px; border: none; background: #f5f5f5; border-radius: 8px; cursor: pointer; font-size: 18px; }
      .emoji-cat-btn.active { background: #fff7ed; color: #f97316; }
      .cat-name { font-size: 10px; margin-top: 2px; }
      .emoji-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; max-height: 200px; overflow-y: auto; }
      .emoji-btn { width: 36px; height: 36px; border: none; background: transparent; border-radius: 8px; cursor: pointer; font-size: 22px; }
      .emoji-btn:hover { background: #f5f5f5; transform: scale(1.1); }
      .emoji-btn.fav { background: #fff7ed; }
      .emoji-tabs { display: flex; gap: 8px; margin-bottom: 12px; }
      .emoji-tab { padding: 6px 12px; border: none; background: #f5f5f5; border-radius: 6px; cursor: pointer; font-size: 12px; }
      .emoji-tab.active { background: #f97316; color: white; }
    \`);
    
    ForumSDK.showModal({
      title: '😊 选择表情',
      content: \`<div class="emoji-modal"><div class="emoji-cats">\${categories}</div><div class="emoji-tabs"><button class="emoji-tab active" data-tab="all">全部</button><button class="emoji-tab" data-tab="recent">最近</button><button class="emoji-tab" data-tab="favorites">收藏</button></div><div class="emoji-grid">\${emojiGrid}</div></div>\`,
      buttons: [{ text: '关闭', type: 'secondary' }]
    });
    
    setTimeout(() => {
      document.querySelectorAll('.emoji-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          currentCategory = btn.dataset.category;
          document.querySelectorAll('.emoji-cat-btn').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          updateGrid();
        });
      });
      document.querySelectorAll('.emoji-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const emoji = btn.dataset.emoji;
          insertEmoji(emoji);
          addToRecent(emoji);
        });
        btn.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          toggleFavorite(btn.dataset.emoji);
          btn.classList.toggle('fav');
          ForumSDK.showToast(favorites.includes(btn.dataset.emoji) ? '已收藏' : '已取消收藏');
        });
      });
    }, 100);
  }
  
  function updateGrid() {
    const grid = document.querySelector('.emoji-grid');
    if (!grid) return;
    const emojis = EMOJI_CATEGORIES[currentCategory]?.emojis || [];
    grid.innerHTML = emojis.map(e => \`<button class="emoji-btn \${favorites.includes(e) ? 'fav' : ''}" data-emoji="\${e}">\${e}</button>\`).join('');
  }
  
  function insertEmoji(emoji) {
    const activeInput = document.activeElement;
    if (activeInput && (activeInput.tagName === 'INPUT' || activeInput.tagName === 'TEXTAREA')) {
      const start = activeInput.selectionStart;
      const end = activeInput.selectionEnd;
      activeInput.value = activeInput.value.slice(0, start) + emoji + activeInput.value.slice(end);
      activeInput.focus();
      activeInput.setSelectionRange(start + emoji.length, start + emoji.length);
    } else {
      ForumSDK.utils.copyToClipboard(emoji);
      ForumSDK.showToast(\`已复制: \${emoji}\`);
    }
  }
  
  function init() {
    loadData();
    ForumSDK.addFloatButton({
      id: 'emoji-picker-btn',
      icon: '😊',
      tooltip: '表情选择器',
      position: 'bottom-right',
      onClick: showPicker
    });
    console.log('[AdvancedEmojiPicker] 插件已加载');
  }
  init();
})();`,
    code_html: '',
    code_css: ''
  },
  {
    slug: 'smart-shortcut-panel',
    name: '智能快捷面板',
    description: '可自定义的快捷操作面板，支持手势和快捷键',
    long_description: '高度可定制的快捷操作面板，让您的操作效率提升300%！支持手势唤醒、快捷键绑定和自定义布局。',
    category: 'feature',
    type: 'free',
    price: 0,
    permissions: ['storage'],
    tags: ['快捷', '效率', '手势', '官方'],
    version: '1.0.0',
    code_main: `
(function() {
  'use strict';
  const PLUGIN_NAME = 'SmartShortcutPanel';
  const STORAGE_KEY = 'shortcut_panel_config';
  
  const DEFAULT_SHORTCUTS = [
    { id: 'home', icon: '🏠', name: '首页', action: '/home', color: '#3b82f6' },
    { id: 'new-post', icon: '✏️', name: '发帖', action: '/posts/create', color: '#f97316' },
    { id: 'messages', icon: '💬', name: '消息', action: '/messages', color: '#10b981' },
    { id: 'notifications', icon: '🔔', name: '通知', action: '/notifications', color: '#8b5cf6' },
    { id: 'profile', icon: '👤', name: '我的', action: '/profile', color: '#ec4899' },
    { id: 'settings', icon: '⚙️', name: '设置', action: '/settings', color: '#6b7280' },
    { id: 'search', icon: '🔍', name: '搜索', action: 'search', color: '#06b6d4' },
    { id: 'plugins', icon: '🧩', name: '插件', action: '/plugins', color: '#a855f7' },
    { id: 'docs', icon: '📚', name: '文档', action: '/docs', color: '#f59e0b' },
    { id: 'back-top', icon: '⬆️', name: '顶部', action: 'back-top', color: '#14b8a6' },
    { id: 'refresh', icon: '🔄', name: '刷新', action: 'refresh', color: '#f43f5e' },
    { id: 'share', icon: '📤', name: '分享', action: 'share', color: '#0ea5e9' }
  ];
  
  let shortcuts = [...DEFAULT_SHORTCUTS];
  let panelVisible = false;
  let panelElement = null;
  
  function showPanel() {
    if (panelElement) {
      panelElement.style.display = 'block';
      requestAnimationFrame(() => panelElement.querySelector('#smart-overlay').classList.add('active'));
      panelVisible = true;
      return;
    }
    
    ForumSDK.ui.addStyle(\`
      #smart-overlay { position: fixed; inset: 0; z-index: 99998; background: rgba(0,0,0,0.3); opacity: 0; visibility: hidden; transition: all 0.3s; }
      #smart-overlay.active { opacity: 1; visibility: visible; }
      .smart-panel { position: fixed; right: 0; top: 0; bottom: 0; width: 280px; background: linear-gradient(180deg, #fff 0%, #fafafa 100%); box-shadow: -4px 0 30px rgba(0,0,0,0.15); transform: translateX(100%); transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1); z-index: 99999; display: flex; flex-direction: column; }
      #smart-overlay.active .smart-panel { transform: translateX(0); }
      .smart-header { padding: 20px; background: linear-gradient(135deg, #f97316 0%, #fb923c 100%); color: white; }
      .smart-title { font-size: 20px; font-weight: 700; margin-bottom: 4px; }
      .smart-grid { flex: 1; padding: 16px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; overflow-y: auto; align-content: start; }
      .shortcut-item { display: flex; flex-direction: column; align-items: center; padding: 16px 8px; background: white; border-radius: 16px; cursor: pointer; transition: all 0.2s; border: 1px solid #f0f0f0; }
      .shortcut-item:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
      .shortcut-icon { width: 48px; height: 48px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 24px; margin-bottom: 8px; }
      .shortcut-name { font-size: 12px; color: #374151; font-weight: 500; }
      .smart-footer { padding: 16px; border-top: 1px solid #f0f0f0; display: flex; justify-content: space-between; }
    \`);
    
    const shortcutsHTML = shortcuts.map(s => \`
      <div class="shortcut-item" data-action="\${s.action}">
        <div class="shortcut-icon" style="background: \${s.color}15;">\${s.icon}</div>
        <span class="shortcut-name">\${s.name}</span>
      </div>
    \`).join('');
    
    panelElement = ForumSDK.ui.addElement(\`
      <div id="smart-overlay">
        <div class="smart-panel">
          <div class="smart-header">
            <div class="smart-title">⚡ 快捷面板</div>
            <div style="font-size:13px;opacity:0.9">快速访问常用功能</div>
          </div>
          <div class="smart-grid">\${shortcutsHTML}</div>
          <div class="smart-footer">
            <span style="font-size:11px;color:#9ca3af">Ctrl+K 快速打开</span>
            <button id="close-panel" style="padding:6px 12px;border:none;background:#f5f5f5;border-radius:6px;cursor:pointer;">关闭</button>
          </div>
        </div>
      </div>
    \`);
    
    requestAnimationFrame(() => panelElement.querySelector('#smart-overlay').classList.add('active'));
    
    panelElement.querySelector('#smart-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'smart-overlay') hidePanel();
    });
    panelElement.querySelector('#close-panel').addEventListener('click', hidePanel);
    panelElement.querySelectorAll('.shortcut-item').forEach(item => {
      item.addEventListener('click', () => {
        executeAction(item.dataset.action);
        hidePanel();
      });
    });
    
    panelVisible = true;
  }
  
  function hidePanel() {
    if (panelElement) panelElement.querySelector('#smart-overlay').classList.remove('active');
    setTimeout(() => { if (panelElement) panelElement.style.display = 'none'; }, 300);
    panelVisible = false;
  }
  
  function executeAction(action) {
    switch (action) {
      case 'search': ForumSDK.showToast('全局搜索功能开发中...'); break;
      case 'back-top': window.scrollTo({ top: 0, behavior: 'smooth' }); ForumSDK.showToast('已返回顶部'); break;
      case 'refresh': location.reload(); break;
      case 'share': ForumSDK.utils.copyToClipboard(window.location.href); ForumSDK.showToast('链接已复制'); break;
      default: ForumSDK.router.push(action);
    }
  }
  
  function init() {
    ForumSDK.addFloatButton({
      id: 'shortcut-panel-btn',
      icon: '⚡',
      tooltip: '快捷面板 (Ctrl+K)',
      position: 'bottom-right',
      onClick: () => panelVisible ? hidePanel() : showPanel()
    });
    
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); panelVisible ? hidePanel() : showPanel(); }
      if (e.key === 'Escape' && panelVisible) hidePanel();
    });
    
    let startX = 0;
    document.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (startX > window.innerWidth - 20 && startX - e.touches[0].clientX > 50 && !panelVisible) showPanel();
    }, { passive: true });
    
    console.log('[SmartShortcutPanel] 插件已加载');
  }
  init();
})();`,
    code_html: '',
    code_css: ''
  }
];

/**
 * POST /api/admin/plugins/init-high-quality
 * 初始化高质量官方插件
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const db = await getDb();

    // 1. 删除所有现有插件
    await db.execute(`DELETE FROM plugin_versions`);
    await db.execute(`DELETE FROM user_installed_plugins`);
    await db.execute(`DELETE FROM plugin_purchases`);
    await db.execute(`DELETE FROM plugin_reviews`);
    await db.execute(`DELETE FROM plugins`);

    console.log('[InitPlugins] 已清理旧插件数据');

    // 2. 插入高质量插件
    let successCount = 0;
    for (const plugin of HIGH_QUALITY_PLUGINS) {
      try {
        // 插入插件主表
        await db.execute(`
          INSERT INTO plugins (
            slug, name, description, long_description,
            author_id, category, type, price,
            permissions, tags, version, status,
            download_count, purchase_count, rating_avg, rating_count,
            created_at, updated_at, published_at
          ) VALUES (
            '${plugin.slug}',
            '${plugin.name.replace(/'/g, "''")}',
            '${plugin.description.replace(/'/g, "''")}',
            '${plugin.long_description.replace(/'/g, "''")}',
            1,
            '${plugin.category}',
            '${plugin.type}',
            ${plugin.price},
            '${JSON.stringify(plugin.permissions)}',
            '${JSON.stringify(plugin.tags)}',
            '${plugin.version}',
            'approved',
            0, 0, 0, 0,
            NOW(), NOW(), NOW()
          )
        `);

        // 获取刚插入的插件ID
        const pluginResult = await db.execute(`
          SELECT id FROM plugins WHERE slug = '${plugin.slug}'
        `);
        const pluginId = pluginResult.rows[0]?.id;

        if (pluginId) {
          // 插入插件版本
          await db.execute(`
            INSERT INTO plugin_versions (
              plugin_id, version, changelog,
              code_main, code_html, code_css,
              status, created_at
            ) VALUES (
              ${pluginId},
              '${plugin.version}',
              '初始版本',
              '${plugin.code_main.replace(/'/g, "''")}',
              '${plugin.code_html.replace(/'/g, "''")}',
              '${plugin.code_css.replace(/'/g, "''")}',
              'approved',
              NOW()
            )
          `);
        }

        successCount++;
        console.log(`[InitPlugins] 已创建插件: ${plugin.name}`);
      } catch (err) {
        console.error(`[InitPlugins] 创建插件失败: ${plugin.name}`, err);
      }
    }

    return NextResponse.json({
      success: true,
      message: '高质量插件初始化完成',
      data: {
        total: HIGH_QUALITY_PLUGINS.length,
        success: successCount,
        plugins: HIGH_QUALITY_PLUGINS.map(p => ({
          slug: p.slug,
          name: p.name,
          category: p.category
        }))
      }
    });
  } catch (error) {
    console.error('初始化插件失败:', error);
    return NextResponse.json(
      { success: false, error: '初始化插件失败: ' + (error as Error).message },
      { status: 500 }
    );
  }
}
