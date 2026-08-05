/* ============================================
   ✨ 我的知识库 - 主应用逻辑
   ============================================ */

// ===== 全局状态 =====
const AppState = {
  currentPage: 'dashboard',
  currentNoteId: null,
  selectedCategoryEmoji: '📂',
  selectedCategoryColor: '#fce7f3',
  notesFilter: 'all',
  pdfFilterCategory: '',
  todosFilter: 'all',
  todoTypeFilter: 'all',
  tipsFilter: 'all',
  editingTipId: null,
  tipImages: [],
  selectedTipBigCat: 'food',
  categoryBigFilter: null,
  pdfHighlights: [],
  pdfDoc: null,
  pdfScale: 1,
  pdfPageEls: [],
  pdfCurrentPage: 1,
  currentPdfBlobUrl: null,
  secretKey: null,
  secretUnlocked: false,
  currentSecretId: null,
  journalView: 'hub',
  journalModule: 'morning',
  editingJournalId: null,
  selectedJournalMood: '😊',
  editingCategoryId: null,
  editingTodoId: null,
  autoSaveTimer: null,
};

// 日记模块定义
const JOURNAL_MODULES = {
  morning:   { key: 'morning',   name: '晨间日记',   emoji: '☀️', color: '#fef3c7', desc: '每天睁眼的第一份清醒' },
  gratitude: { key: 'gratitude', name: '感恩日记',   emoji: '💖', color: '#fce7f3', desc: '记录值得感谢的小事' },
  emotion:   { key: 'emotion',   name: '情感收集箱', emoji: '🎭', color: '#e9d5ff', desc: '收藏生命里的每一种心情' },
  review:    { key: 'review',    name: '复盘库',     emoji: '🔄', color: '#dbeafe', desc: '回顾过去，迭代更好的自己' },
};
const JOURNAL_MOODS = ['😊','😌','🥰','😎','🤔','😢','😡','😴','🌟','😇'];

// ===== 初始化 =====
document.addEventListener('DOMContentLoaded', async () => {
  try {
    await initDB();
    await initDefaultCategories();
    applySavedSettings();
    bindEvents();
    renderAll();
    hideSplash();
  } catch (err) {
    console.error('初始化失败:', err);
    const splash = document.getElementById('splash-screen');
    if (splash) {
      splash.classList.remove('fade-out');
      const sub = splash.querySelector('.splash-subtitle');
      if (sub) {
        sub.innerHTML = `⚠️ 加载出错：${escapeHtml(err.message || err)}<br><small style="opacity:0.7">请刷新页面重试（Ctrl+Shift+R）</small>`;
        sub.style.color = '#dc2626';
      }
    }
  }
});

// 全局未捕获错误显示
window.addEventListener('error', (e) => {
  console.error('运行时错误:', e.error || e.message);
});

// 隐藏启动画面
function hideSplash() {
  setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    const app = document.getElementById('app');
    if (splash) {
      splash.classList.add('fade-out');
      setTimeout(() => splash.remove(), 500);
    }
    app.classList.remove('hidden');
  }, 800);
}

// ===== 默认分类数据 =====
async function initDefaultCategories() {
  const existing = await CategoryDB.getAll();
  if (existing.length === 0) {
    const defaults = [
      { name: '家常菜谱', emoji: '🍲', color: '#fce7f3', bigCategory: 'food' },
      { name: '护肤心得', emoji: '🧴', color: '#fbcfe8', bigCategory: 'beauty' },
      { name: '收纳技巧', emoji: '📦', color: '#e9d5ff', bigCategory: 'home' },
      { name: '省钱妙招', emoji: '🪙', color: '#fef3c7', bigCategory: 'money' },
      { name: '养生习惯', emoji: '🍵', color: '#d1fae5', bigCategory: 'health' },
      { name: '出行攻略', emoji: '🧳', color: '#dbeafe', bigCategory: 'travel' },
      { name: '效率工具', emoji: '⚡', color: '#e0f2fe', bigCategory: 'tech' },
      { name: '萌宠日常', emoji: '🐾', color: '#fed7aa', bigCategory: 'pet' },
    ];
    for (const cat of defaults) {
      await CategoryDB.add(cat);
    }
  }
}

// ===== 应用保存的设置 =====
function applySavedSettings() {
  // 主题
  const theme = SettingsDB.get('theme', 'light');
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('.theme-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });

  // 字体：使用内置打包的「方正少儿_GBK」（默认即生效，无需设置）
  // 字号
  const fontSize = SettingsDB.get('fontSize', 16);
  document.documentElement.style.setProperty('--font-size-base', `${fontSize}px`);
  const fontSlider = document.getElementById('font-size-slider');
  const fontVal = document.getElementById('font-size-val');
  if (fontSlider) fontSlider.value = fontSize;
  if (fontVal) fontVal.textContent = `${fontSize}px`;

  // Notion设置
  const notionKey = SettingsDB.get('notionApiKey', '');
  const notionDb = SettingsDB.get('notionDbId', '');
  const notionTodoDb = SettingsDB.get('notionTodoDbId', '');
  const notionCopyDb = SettingsDB.get('notionCopyDbId', '');
  const notionProxy = SettingsDB.get('notionProxy', '');
  const keyInput = document.getElementById('notion-api-key');
  const dbInput = document.getElementById('notion-db-id');
  const todoDbInput = document.getElementById('notion-todo-db-id');
  const copyDbInput = document.getElementById('notion-copy-db-id');
  const proxyInput = document.getElementById('notion-proxy');
  if (keyInput) keyInput.value = notionKey;
  if (dbInput) dbInput.value = notionDb;
  if (todoDbInput) todoDbInput.value = notionTodoDb;
  if (copyDbInput) copyDbInput.value = notionCopyDb;
  if (proxyInput) proxyInput.value = notionProxy;

  // 日记模块 Notion 数据库 ID
  ['morning','gratitude','emotion','review'].forEach(mod => {
    const el = document.getElementById(`notion-journal-${mod}`);
    if (el) el.value = SettingsDB.get(`notionJournalDbId_${mod}`, '');
  });

  // 视图模式（手机 / 电脑）
  const view = SettingsDB.get('viewMode', 'auto');
  applyViewMode(view);

  // 个人资料（头像 / 昵称）
  applyProfileUI();
}

// ===== 视图模式切换 =====
function applyViewMode(mode) {
  const container = document.getElementById('app');
  let resolved = mode;
  if (mode === 'auto') {
    resolved = window.innerWidth < 768 ? 'phone' : 'desktop';
  }
  container.setAttribute('data-view', resolved);
  const btn = document.getElementById('view-toggle');
  if (btn) btn.textContent = resolved === 'phone' ? '🖥️' : '📱';
  AppState.viewMode = resolved;
}

function toggleViewMode() {
  const current = AppState.viewMode === 'phone' ? 'desktop' : 'phone';
  applyViewMode(current);
  SettingsDB.set('viewMode', current);
  showToast(current === 'phone' ? '📱 已切换到手机视图' : '🖥️ 已切换到电脑视图');
}

// ===== 绑定事件 =====
function bindEvents() {
  // 菜单切换
  document.getElementById('menu-toggle')?.addEventListener('click', toggleSidebar);
  document.getElementById('sidebar-overlay')?.addEventListener('click', toggleSidebar);

  // 搜索
  document.getElementById('search-btn')?.addEventListener('click', toggleSearch);
  document.getElementById('search-close')?.addEventListener('click', toggleSearch);
  document.getElementById('search-input')?.addEventListener('input', debounce(handleSearch, 300));

  // 主题切换
  document.getElementById('theme-toggle')?.addEventListener('click', cycleTheme);

  // 视图模式切换
  document.getElementById('view-toggle')?.addEventListener('click', toggleViewMode);

  // 页面导航（侧边栏 + 底部栏）
  document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(el.dataset.page);
      closeSidebar();
    });
  });

  // 分类管理
  document.getElementById('add-category-btn')?.addEventListener('click', openCategoryModal);
  document.getElementById('save-category-btn')?.addEventListener('click', saveCategory);

  // Emoji选择器
  document.querySelectorAll('#emoji-picker span').forEach(span => {
    span.addEventListener('click', () => {
      document.querySelectorAll('#emoji-picker span').forEach(s => s.classList.remove('selected'));
      span.classList.add('selected');
      AppState.selectedCategoryEmoji = span.dataset.emoji;
    });
  });

  // 颜色选择器
  document.querySelectorAll('#color-picker span').forEach(span => {
    span.addEventListener('click', () => {
      document.querySelectorAll('#color-picker span').forEach(s => s.classList.remove('selected'));
      span.classList.add('selected');
      AppState.selectedCategoryColor = span.dataset.color;
    });
  });

  // PDF操作
  document.getElementById('upload-pdf-btn')?.addEventListener('click', openUploadModal);
  document.getElementById('confirm-upload-btn')?.addEventListener('click', handlePdfUpload);
  document.getElementById('pdf-filter-category')?.addEventListener('change', (e) => {
    AppState.pdfFilterCategory = e.target.value;
    renderPdfList();
  });
  setupDropZone();

  // 笔记操作
  document.getElementById('new-note-btn')?.addEventListener('click', () => openNoteEditor());
  document.getElementById('sync-notes-from-notion-list-btn')?.addEventListener('click', syncNotesFromNotion);
  document.getElementById('sync-copy-from-notion-list-btn')?.addEventListener('click', syncCopyFromNotion);
  document.getElementById('save-note-btn')?.addEventListener('click', saveCurrentNote);
  document.getElementById('sync-to-notion-btn')?.addEventListener('click', syncCurrentNoteToNotion);

  // 编辑器工具栏
  document.querySelectorAll('.toolbar-btn[data-cmd]').forEach(btn => {
    btn.addEventListener('click', () => execToolbarCommand(btn));
  });
  document.getElementById('insert-image-btn')?.addEventListener('click', () => {
    document.getElementById('note-image-input').click();
  });
  document.getElementById('note-image-input')?.addEventListener('change', handleNoteImageInsert);
  document.getElementById('note-type-select')?.addEventListener('change', e => updateNoteFieldsVisibility(e.target.value));

  // 笔记筛选（限定在笔记筛选栏，避免影响待办/攻略）
  document.querySelectorAll('#notes-filter-bar .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.notesFilter = chip.dataset.filter;
      renderNotesList();
    });
  });

  // 备忘录
  document.getElementById('new-memo-btn')?.addEventListener('click', () => addMemo());
  document.getElementById('quick-memo-add')?.addEventListener('click', handleQuickMemo);
  document.getElementById('quick-memo-input')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleQuickMemo();
  });

  // Notion设置
  document.getElementById('test-notion-btn')?.addEventListener('click', testNotionConnection);
  document.getElementById('save-notion-btn')?.addEventListener('click', saveNotionSettings);
  document.getElementById('sync-all-notes-btn')?.addEventListener('click', syncAllNotesToNotion);
  document.getElementById('sync-all-pdfs-btn')?.addEventListener('click', syncAllPdfsToNotion);
  // 内置 Notion 诊断工具
  document.getElementById('diag-test-btn')?.addEventListener('click', diagTestToken);
  document.getElementById('diag-list-btn')?.addEventListener('click', diagListDatabases);

  // 待办清单
  document.getElementById('new-todo-btn')?.addEventListener('click', () => openTodoModal());
  document.getElementById('save-todo-btn')?.addEventListener('click', saveTodo);
  document.getElementById('sync-todos-notion-btn')?.addEventListener('click', syncTodosFromNotion);
  document.getElementById('sync-notes-from-notion-btn')?.addEventListener('click', syncNotesFromNotion);
  document.getElementById('sync-copy-from-notion-btn')?.addEventListener('click', syncCopyFromNotion);
  document.querySelectorAll('#todos-filter-bar .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#todos-filter-bar .filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.todosFilter = chip.dataset.filter;
      renderTodosList();
    });
  });

  // 日记系统
  document.getElementById('new-journal-btn')?.addEventListener('click', () => openJournalEditor());
  document.getElementById('new-journal-entry-btn')?.addEventListener('click', () => openJournalEditor(AppState.journalModule));
  document.getElementById('journal-back-btn')?.addEventListener('click', () => { AppState.journalView = 'hub'; renderJournals(); });
  document.getElementById('save-journal-btn')?.addEventListener('click', saveJournalEntry);
  document.getElementById('sync-journal-entry-btn')?.addEventListener('click', syncCurrentJournalToNotion);
  document.getElementById('sync-journal-notion-btn')?.addEventListener('click', syncJournalFromNotion);
  document.getElementById('journal-mood-picker')?.addEventListener('click', (e) => {
    const span = e.target.closest('span[data-mood]');
    if (!span) return;
    document.querySelectorAll('#journal-mood-picker span').forEach(s => s.classList.remove('selected'));
    span.classList.add('selected');
    AppState.selectedJournalMood = span.dataset.mood;
  });

  // 日记编辑器自动保存
  const jEditor = document.getElementById('journal-editor');
  if (jEditor) {
    jEditor.addEventListener('input', () => {
      clearTimeout(AppState.autoSaveTimer);
      updateJournalEditorStatus('编辑中...');
      AppState.autoSaveTimer = setTimeout(() => autoSaveJournal(), 2000);
    });
  }

  // 设置 - 主题
  document.querySelectorAll('.theme-opt').forEach(btn => {
    btn.addEventListener('click', () => setTheme(btn.dataset.theme));
  });

  // 设置 - 字号
  document.getElementById('font-size-slider')?.addEventListener('input', (e) => setFontSize(parseInt(e.target.value)));

  // 数据管理
  document.getElementById('export-data-btn')?.addEventListener('click', exportAllData);
  document.getElementById('import-data-btn')?.addEventListener('click', () => document.getElementById('import-file-input').click());
  document.getElementById('import-file-input')?.addEventListener('change', importAllData);
  document.getElementById('clear-data-btn')?.addEventListener('click', confirmClearData);

  // 编辑器自动保存
  const editor = document.getElementById('note-editor');
  if (editor) {
    editor.addEventListener('input', () => {
      clearTimeout(AppState.autoSaveTimer);
      updateEditorStatus('编辑中...');
      AppState.autoSaveTimer = setTimeout(() => autoSaveNote(), 2000);
    });
  }

  // 弹窗关闭
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.closest('.modal').classList.add('hidden');
      }
    });
  });

  // 待办类型筛选
  document.querySelectorAll('#todos-type-filter-bar .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#todos-type-filter-bar .filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.todoTypeFilter = chip.dataset.type;
      renderTodosList();
    });
  });

  // 生活攻略
  document.getElementById('new-tip-btn')?.addEventListener('click', () => openTipEditor());
  document.getElementById('save-tip-btn')?.addEventListener('click', saveTip);
  document.getElementById('tip-add-image-btn')?.addEventListener('click', () => document.getElementById('tip-image-input').click());
  document.getElementById('tip-image-input')?.addEventListener('change', handleTipImages);
  document.querySelectorAll('#tips-filter-bar .filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#tips-filter-bar .filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.tipsFilter = chip.dataset.big || 'all';
      renderTips();
    });
  });

  // 头像昵称
  document.getElementById('profile-open-btn')?.addEventListener('click', openProfileModal);
  document.getElementById('avatar-upload-btn')?.addEventListener('click', () => document.getElementById('avatar-input').click());
  document.getElementById('avatar-input')?.addEventListener('change', handleAvatarUpload);
  document.getElementById('save-profile-btn')?.addEventListener('click', saveProfile);
  document.getElementById('open-profile-from-settings')?.addEventListener('click', openProfileModal);

  // PDF 收入攻略
  document.getElementById('viewer-collect-tip')?.addEventListener('click', collectFromCurrentPdf);

  // PDF 高亮面板
  document.getElementById('viewer-highlight-toggle')?.addEventListener('click', toggleHighlightPanel);
  document.getElementById('save-highlight-btn')?.addEventListener('click', saveHighlight);
  document.getElementById('collect-all-highlights-btn')?.addEventListener('click', collectAllHighlights);

  // PDF 阅读器工具栏
  document.getElementById('pdf-prev-page')?.addEventListener('click', () => pdfGoToPage(AppState.pdfCurrentPage - 1));
  document.getElementById('pdf-next-page')?.addEventListener('click', () => pdfGoToPage(AppState.pdfCurrentPage + 1));
  document.getElementById('pdf-zoom-in')?.addEventListener('click', () => pdfZoom(1.2));
  document.getElementById('pdf-zoom-out')?.addEventListener('click', () => pdfZoom(1 / 1.2));
  document.getElementById('pdf-fullscreen')?.addEventListener('click', togglePdfFullscreen);
  document.getElementById('viewer-download')?.addEventListener('click', downloadCurrentPdf);

  // 小秘密
  document.getElementById('secret-unlock-btn')?.addEventListener('click', unlockSecrets);
  document.getElementById('secret-pass-input')?.addEventListener('keypress', e => { if (e.key === 'Enter') unlockSecrets(); });
  document.getElementById('new-secret-btn')?.addEventListener('click', openSecretModal);
  document.getElementById('save-secret-btn')?.addEventListener('click', saveSecret);
  document.getElementById('lock-secret-btn')?.addEventListener('click', lockSecrets);
  document.getElementById('secret-type-select')?.addEventListener('change', e => toggleSecretTypeFields(e.target.value));
  document.getElementById('secret-image-input')?.addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    fileToDataUrl(f).then(d => {
      document.getElementById('secret-image-preview').innerHTML = '<img src="' + d + '" style="max-width:100%;border-radius:12px">';
    });
  });

  // 音乐盒已移除
}

// ===== 导航 =====
function navigateTo(page) {
  AppState.currentPage = page;

  // 更新页面显示
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const targetPage = document.getElementById(`page-${page}`);
  if (targetPage) targetPage.classList.add('active');

  // 更新侧边栏激活状态
  document.querySelectorAll('.sidebar .nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  // 更新底部导航激活状态
  document.querySelectorAll('.bottom-nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });

  // 滚动到顶部
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // 页面特定渲染
  switch (page) {
    case 'dashboard': renderDashboard(); break;
    case 'categories': renderCategories(); break;
    case 'pdfs': renderPdfList(); break;
    case 'notes': renderNotesList(); break;
    case 'memos': renderMemosList(); break;
    case 'todos': renderTodosList(); break;
    case 'journals': renderJournals(); break;
    case 'tips': renderTips(); break;
    case 'secrets': prepareSecretsPage(); break;
  }
}

// ===== 侧边栏 =====
function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
}

// ===== 搜索面板 =====
function toggleSearch() {
  const panel = document.getElementById('search-panel');
  const isOpen = panel.classList.toggle('open');
  if (isOpen) {
    panel.classList.remove('hidden');       // 去掉 !important 的隐藏
    setTimeout(() => document.getElementById('search-input').focus(), 300);
  } else {
    panel.classList.add('hidden');
    document.getElementById('search-input').value = '';
    document.getElementById('search-results').innerHTML = '';
  }
}
async function handleSearch() {
  const query = document.getElementById('search-input').value.trim();
  const resultsContainer = document.getElementById('search-results');

  if (!query || query.length < 1) {
    resultsContainer.innerHTML = '<p style="padding:16px;color:var(--text-muted);text-align:center">输入关键词开始搜索...</p>';
    return;
  }

  const [pdfResults, noteResults, memoResults, journalResults, tipsResults] = await Promise.all([
    PdfDB.search(query),
    NoteDB.search(query),
    MemoDB.search(query),
    JournalDB.search(query),
    TipsDB.search(query)
  ]);

  let html = '';

  if (pdfResults.length > 0) {
    html += `<div class="search-section"><h4>📄 PDF 文档 (${pdfResults.length})</h4>`;
    pdfResults.forEach(pdf => {
      html += `
        <div class="search-result-item" onclick="viewPdf('${pdf.id}')">
          <span class="result-type-badge badge-pdf">PDF</span>
          <div><strong>${escapeHtml(pdf.title)}</strong></div>
        </div>`;
    });
    html += '</div>';
  }

  if (noteResults.length > 0) {
    html += `<div class="search-section"><h4>📝 笔记 (${noteResults.length})</h4>`;
    noteResults.forEach(note => {
      html += `
        <div class="search-result-item" onclick="openNoteEditor('${note.id}')">
          <span class="result-type-badge badge-note">笔记</span>
          <div><strong>${escapeHtml(note.title || '无标题')}</strong></div>
        </div>`;
    });
    html += '</div>';
  }

  if (journalResults.length > 0) {
    html += `<div class="search-section"><h4>📔 日记 (${journalResults.length})</h4>`;
    journalResults.forEach(j => {
      const mod = JOURNAL_MODULES[j.module];
      html += `
        <div class="search-result-item" onclick="navigateTo('journals');openJournalEditor(null,'${j.id}')">
          <span class="result-type-badge badge-journal">${mod ? mod.emoji : '📔'}</span>
          <div><strong>${escapeHtml(j.title || '无标题')}</strong></div>
        </div>`;
    });
    html += '</div>';
  }

  if (memoResults.length > 0) {
    html += `<div class="search-section"><h4>📌 备忘 (${memoResults.length})</h4>`;
    memoResults.forEach(memo => {
      html += `
        <div class="search-result-item">
          <span class="result-type-badge badge-memo">备忘</span>
          <div>${escapeHtml(memo.text)}</div>
        </div>`;
    });
    html += '</div>';
  }

  if (tipsResults.length > 0) {
    html += `<div class="search-section"><h4>💡 生活攻略 (${tipsResults.length})</h4>`;
    tipsResults.forEach(t => {
      const big = BIG_CATEGORIES.find(b => b.key === t.bigCategory);
      html += `
        <div class="search-result-item" onclick="navigateTo('tips');openTipEditor('${t.id}')">
          <span class="result-type-badge badge-tip">${big ? big.emoji : '💡'}</span>
          <div><strong>${escapeHtml(t.title || '无标题')}</strong></div>
        </div>`;
    });
    html += '</div>';
  }

  if (!html) {
    html = '<p style="padding:24px;color:var(--text-muted);text-align:center">没有找到相关内容 🌸</p>';
  }

  resultsContainer.innerHTML = html;
}

// ===== 主题系统 =====
const themes = ['light', 'dark', 'pink', 'lavender', 'sunny', 'blush', 'peach', 'mint', 'sky', 'candy'];
let currentThemeIndex = 0;

// ===== 八大分类（生活攻略 & 分类索引）=====
const BIG_CATEGORIES = [
  { key: 'food',   emoji: '🍳', name: '美食料理', color: '#fce7f3', desc: '食谱 · 探店 · 厨房技巧' },
  { key: 'beauty', emoji: '💄', name: '美妆穿搭', color: '#fbcfe8', desc: '护肤 · 彩妆 · 穿搭灵感' },
  { key: 'home',   emoji: '🏠', name: '居家收纳', color: '#e9d5ff', desc: '收纳 · 清洁 · 家居好物' },
  { key: 'money',  emoji: '💰', name: '省钱理财', color: '#fef3c7', desc: '省钱 · 记账 · 理财小知识' },
  { key: 'health', emoji: '🌿', name: '健康养生', color: '#d1fae5', desc: '养生 · 运动 · 作息' },
  { key: 'travel', emoji: '✈️', name: '旅行出行', color: '#dbeafe', desc: '攻略 · 行李 · 住宿' },
  { key: 'tech',   emoji: '📱', name: '数码效率', color: '#e0f2fe', desc: 'App · 工具 · 效率技巧' },
  { key: 'pet',    emoji: '🐱', name: '萌宠生活', color: '#fed7aa', desc: '养宠 · 萌物 · 日常' },
];

// 待办类型
const TODO_TYPES = {
  life:  { label: '🌸 生活', color: '#f9a8d4' },
  study: { label: '📚 学习', color: '#c084fc' },
  work:  { label: '💼 工作', color: '#60a5fa' },
};

function cycleTheme() {
  currentThemeIndex = (currentThemeIndex + 1) % themes.length;
  setTheme(themes[currentThemeIndex]);
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  SettingsDB.set('theme', theme);
  document.querySelectorAll('.theme-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
  currentThemeIndex = themes.indexOf(theme);

  // 更新图标
  const btn = document.getElementById('theme-toggle');
  const icons = { light: '🌙', dark: '☀️', pink: '🌸', lavender: '💜', sunny: '🌻', blush: '🌷', peach: '🍑', mint: '🍃', sky: '🌊', candy: '🍬' };
  if (btn) btn.textContent = icons[theme] || '🎨';
}

// 字号调整（保持阅读舒适度，字体本身已由内置字体决定）
function setFontSize(size) {
  document.documentElement.style.setProperty('--font-size-base', `${size}px`);
  const val = document.getElementById('font-size-val');
  if (val) val.textContent = `${size}px`;
  SettingsDB.set('fontSize', size);
}

// ===== 渲染函数 =====
function renderAll() {
  renderDashboard();
  renderCategories();
  populateCategorySelects();
}

async function renderDashboard() {
  // 统计数字
  const [pdfCount, noteCount, memoCount, todoCount, journalCount, tipsCount] = await Promise.all([
    PdfDB.getCount(),
    NoteDB.getCount(),
    MemoDB.getCount(),
    TodoDB.getCount(),
    JournalDB.getCount(),
    TipsDB.getCount()
  ]);

  animateNumber('stat-pdfs', pdfCount);
  animateNumber('stat-notes', noteCount);
  animateNumber('stat-memos', memoCount);
  animateNumber('stat-todos', todoCount >= 0 ? todoCount : 0);
  animateNumber('stat-journals', journalCount >= 0 ? journalCount : 0);
  animateNumber('stat-tips', tipsCount >= 0 ? tipsCount : 0);

  // 最近PDF
  const recentPdfs = await PdfDB.getRecent(5);
  const pdfContainer = document.getElementById('recent-pdfs');
  if (recentPdfs.length === 0) {
    pdfContainer.innerHTML = '<p style="color:var(--text-muted);font-size:var(--font-size-sm);padding:8px">还没有PDF，去上传吧～ 📄</p>';
  } else {
    pdfContainer.innerHTML = recentPdfs.map(pdf => `
      <a class="recent-item" onclick="viewPdf('${pdf.id}');return false;">
        <span class="recent-item-icon">📄</span>
        <div class="recent-item-info">
          <div class="recent-item-title">${escapeHtml(pdf.title)}</div>
          <div class="recent-item-meta">${formatDate(pdf.createdAt)}</div>
        </div>
      </a>
    `).join('');
  }

  // 最新笔记
  const recentNotes = await NoteDB.getRecent(5);
  const notesContainer = document.getElementById('recent-notes');
  if (recentNotes.length === 0) {
    notesContainer.innerHTML = '<p style="color:var(--text-muted);font-size:var(--font-size-sm);padding:8px">还没有笔记，开始书写吧～ ✍️</p>';
  } else {
    notesContainer.innerHTML = recentNotes.map(note => {
      const preview = stripHtml(note.content || '').substring(0, 60);
      const typeLabels = { essay: '随笔', inspiration: '灵感', diary: '日记', article: '文章', reading: '读书笔记', copy: '文案' };
      return `
        <a class="recent-item" onclick="openNoteEditor('${note.id}');return false;">
          <span class="recent-item-icon">${note.type === 'inspiration' ? '💡' : note.type === 'diary' ? '📔' : '📝'}</span>
          <div class="recent-item-info">
            <div class="recent-item-title">${escapeHtml(note.title || '无标题')}</div>
            <div class="recent-item-meta">${typeLabels[note.type] || '随笔'} · ${preview}...</div>
          </div>
        </a>
      `;
    }).join('');
  }

  // 最近备忘
  const allMemos = await MemoDB.getAll();
  const recentMemos = allMemos.slice(0, 5);
  const memosContainer = document.getElementById('recent-memos');
  if (recentMemos.length === 0) {
    memosContainer.innerHTML = '<p style="color:var(--text-muted);font-size:var(--font-size-sm);padding:12px;text-align:center">暂无备忘录 📌</p>';
  } else {
    memosContainer.innerHTML = recentMemos.map(memo => `
      <div class="memo-card" onclick="toggleMemoDone('${memo.id}')">
        <div class="memo-checkbox ${memo.done ? 'checked' : ''}">${memo.done ? '✓' : ''}</div>
        <div class="memo-content">
          <div class="memo-text ${memo.done ? 'done' : ''}">${escapeHtml(memo.text)}</div>
          <div class="memo-time">${formatDate(memo.createdAt)}</div>
        </div>
      </div>
    `).join('');
  }

  // 问候语
  updateGreeting();
}

function updateGreeting() {
  const hour = new Date().getHours();
  let greeting = '';
  if (hour < 6) greeting = '夜深了，注意休息哦～ 🌙';
  else if (hour < 9) greeting = '早安！新的一天，元气满满！☀️';
  else if (hour < 12) greeting = '上午好！今天也要加油哦～ 🌸';
  else if (hour < 14) greeting = '中午好！记得吃午饭呀～ 🍱';
  else if (hour < 18) greeting = '下午好！继续加油！💪';
  else if (hour < 22) greeting = '晚上好！放松一下吧～ 🌆';
  else greeting = '夜深了，早点休息哦～ ⭐';

  const el = document.getElementById('greeting-text');
  if (el) el.textContent = greeting;
}

async function renderCategories() {
  // 八大分类索引
  const bigGrid = document.getElementById('category-big-grid');
  if (bigGrid) {
    bigGrid.innerHTML = BIG_CATEGORIES.map(b => `
      <div class="big-cat-card ${AppState.categoryBigFilter === b.key ? 'active' : ''}" style="background:${b.color}" data-key="${b.key}">
        <span class="big-cat-emoji">${b.emoji}</span>
        <div class="big-cat-name">${b.name}</div>
        <div class="big-cat-desc">${b.desc}</div>
      </div>
    `).join('');
    bigGrid.querySelectorAll('.big-cat-card').forEach(card => {
      card.addEventListener('click', () => selectBigCategory(card.dataset.key));
    });
  }

  // 小分类（可按大分类过滤）
  const categories = await CategoryDB.getAll();
  const container = document.getElementById('category-list');
  const filter = AppState.categoryBigFilter;
  const filtered = filter ? categories.filter(c => (c.bigCategory || '') === filter) : categories;

  if (categories.length === 0) {
    container.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:32px;color:var(--text-muted)">还没有小分类，点击上方按钮创建吧～</p>';
    return;
  }

  const list = filtered.length ? filtered : categories;
  container.innerHTML = list.map(cat => `
    <div class="category-card" style="background:${cat.color}" data-id="${cat.id}">
      <div class="category-actions">
        <button class="cat-action-btn" onclick="event.stopPropagation();deleteCategory('${cat.id}')" title="删除">✕</button>
      </div>
      <span class="category-emoji">${cat.emoji}</span>
      <div class="category-name">${escapeHtml(cat.name)}</div>
      <div class="category-count">${cat.bigCategory ? (BIG_CATEGORIES.find(b => b.key === cat.bigCategory) || {}).name || '未归类' : '未归类'}</div>
    </div>
  `).join('');

  // 统计每个分类下的PDF数量
  const pdfCounts = {};
  const allPdfs = await PdfDB.getAll();
  allPdfs.forEach(pdf => {
    if (pdf.categoryId) {
      pdfCounts[pdf.categoryId] = (pdfCounts[pdf.categoryId] || 0) + 1;
    }
  });
  container.querySelectorAll('.category-card').forEach(card => {
    const id = card.dataset.id;
    const countEl = card.querySelector('.category-count');
    if (countEl && pdfCounts[id]) {
      countEl.textContent = `${pdfCounts[id]} 个PDF · ${(BIG_CATEGORIES.find(b => b.key === (categories.find(c=>c.id===id)||{}).bigCategory) || {}).name || '未归类'}`;
    }
  });
}

// 点击八大分类 → 显示该分类的小分类 + 模块快捷入口
function selectBigCategory(key) {
  AppState.categoryBigFilter = key;
  const big = BIG_CATEGORIES.find(b => b.key === key);
  const wrap = document.getElementById('category-sub-wrap');
  const crumb = document.getElementById('category-breadcrumb');
  const links = document.getElementById('category-module-links');
  if (wrap) wrap.classList.remove('hidden');
  if (crumb) crumb.innerHTML = `📂 八大分类 › <b>${big.emoji} ${big.name}</b>`;
  if (links) {
    links.innerHTML = `
      <button class="btn btn-outline btn-sm" onclick="navigateTo('tips');AppState.tipsFilter='${key}';renderTips();">💡 看生活攻略</button>
      <button class="btn btn-outline btn-sm" onclick="navigateTo('pdfs')">📄 看 PDF</button>
      <button class="btn btn-outline btn-sm" onclick="navigateTo('notes')">📝 看笔记</button>
    `;
  }
  renderCategories();
}

async function populateCategorySelects() {
  const categories = await CategoryDB.getAll();
  const options = '<option value="">未分类</option>' +
    categories.map(c => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('');

  document.querySelectorAll('#pdf-category, #note-category-select').forEach(select => {
    if (select) select.innerHTML = options;
  });

  const filterOptions = '<option value="">全部分类</option>' +
    categories.map(c => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('');

  const filterSelect = document.getElementById('pdf-filter-category');
  if (filterSelect) filterSelect.innerHTML = filterOptions;
}

// ===== 分类CRUD =====
function openCategoryModal(id = null) {
  AppState.editingCategoryId = id;
  const modal = document.getElementById('category-modal');
  modal.classList.remove('hidden');

  // 重置选择器
  document.querySelectorAll('#emoji-picker span, #color-picker span').forEach(s => s.classList.remove('selected'));
  AppState.selectedCategoryEmoji = '📂';
  AppState.selectedCategoryColor = '#fce7f3';

  if (id) {
    CategoryDB.get(id).then(cat => {
      document.getElementById('cat-name').value = cat.name;
      AppState.selectedCategoryEmoji = cat.emoji;
      AppState.selectedCategoryColor = cat.color;

      const emojiEl = document.querySelector(`#emoji-picker span[data-emoji="${cat.emoji}"]`);
      if (emojiEl) emojiEl.classList.add('selected');

      const colorEl = document.querySelector(`#color-picker span[data-color="${cat.color}"]`);
      if (colorEl) colorEl.classList.add('selected');
    });
  } else {
    document.getElementById('cat-name').value = '';
  }
}

function closeCategoryModal() {
  document.getElementById('category-modal').classList.add('hidden');
}

async function saveCategory() {
  const name = document.getElementById('cat-name').value.trim();
  if (!name) { showToast('请输入分类名称'); return; }

  const data = {
    id: AppState.editingCategoryId || undefined,
    name,
    emoji: AppState.selectedCategoryEmoji,
    color: AppState.selectedCategoryColor,
  };

  if (AppState.editingCategoryId) {
    const existing = await CategoryDB.get(AppState.editingCategoryId);
    Object.assign(existing, data);
    await CategoryDB.update(existing);
    showToast('✅ 分类已更新');
  } else {
    await CategoryDB.add(data);
    showToast('✅ 分类已创建');
  }

  closeCategoryModal();
  renderCategories();
  populateCategorySelects();
}

async function deleteCategory(id) {
  if (!confirm('确定删除这个分类吗？里面的内容不会被删除。')) return;
  await CategoryDB.delete(id);
  showToast('🗑️ 分类已删除');
  renderCategories();
  populateCategorySelects();
}

// ===== PDF管理 =====
function openUploadModal() {
  document.getElementById('upload-modal').classList.remove('hidden');
  document.getElementById('pdf-title').value = '';
  document.getElementById('pdf-tags').value = '';
  document.getElementById('pdf-note').value = '';
  document.getElementById('drop-zone').classList.remove('dragover');
}

function closeUploadModal() {
  document.getElementById('upload-modal').classList.add('hidden');
}

function setupDropZone() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('pdf-file-input');

  dropZone?.addEventListener('click', () => fileInput.click());

  dropZone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });

  dropZone?.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });

  dropZone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0 && files[0].type === 'application/pdf') {
      fileInput.files = files;
      document.getElementById('pdf-title').value = files[0].name.replace(/\.pdf$/i, '');
    } else {
      showToast('请拖入PDF文件');
    }
  });
}

async function handlePdfUpload() {
  const fileInput = document.getElementById('pdf-file-input');
  const file = fileInput.files[0];

  if (!file) { showToast('请先选择PDF文件'); return; }
  if (file.type !== 'application/pdf') { showToast('只支持PDF格式'); return; }

  const title = document.getElementById('pdf-title').value.trim() || file.name.replace(/\.pdf$/i, '');
  const categoryId = document.getElementById('pdf-category').value;
  const tagsStr = document.getElementById('pdf-tags').value.trim();
  const note = document.getElementById('pdf-note').value.trim();

  // 读取文件为base64
  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const base64 = btoa(binary);

  const pdfData = {
    title,
    fileName: file.name,
    fileSize: file.size,
    mimeType: 'application/pdf',
    data: base64,
    categoryId: categoryId || null,
    tags: tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : [],
    note: note || '',
  };

  await PdfDB.add(pdfData);
  showToast('✅ PDF上传成功！');
  closeUploadModal();
  renderPdfList();
  renderDashboard();
}

async function renderPdfList() {
  let pdfs;
  if (AppState.pdfFilterCategory) {
    pdfs = await PdfDB.getByCategory(AppState.pdfFilterCategory);
  } else {
    pdfs = await PdfDB.getAll();
  }

  const container = document.getElementById('pdf-list');
  const categories = await CategoryDB.getAll();
  const catMap = {};
  categories.forEach(c => catMap[c.id] = c);

  if (pdfs.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:48px 20px;color:var(--text-muted)">
        <div style="font-size:48px;margin-bottom:12px">📭</div>
        <p>还没有PDF文档</p>
        <p style="font-size:var(--font-size-xs);margin-top:4px">点击「上传 PDF」添加你的知识文档吧～</p>
      </div>`;
    return;
  }

  container.innerHTML = pdfs.map((pdf, idx) => {
    const cat = pdf.categoryId ? catMap[pdf.categoryId] : null;
    // 每张卡片不同的可爱渐变色
    const cuteGradients = [
      'linear-gradient(135deg, #fce7f3, #e9d5ff)',
      'linear-gradient(135deg, #fef3c7, #fce7f3)',
      'linear-gradient(135deg, #d1fae5, #dbeafe)',
      'linear-gradient(135deg, #e0f2fe, #ede9fe)',
      'linear-gradient(135deg, #fed7aa, #fecaca)',
      'linear-gradient(135deg, #c7d2fe, #fbcfe8)',
    ];
    const bg = cuteGradients[idx % cuteGradients.length];
    const cuteEmojis = ['\u{1F4D6}', '\u{1F4D5}', '\u{1F4D7}', '\u{1F4D8}', '\u{1F4D9}', '\u{1F4D3}'];
    const emoji = cuteEmojis[idx % cuteEmojis.length];
    return `
      <div class="pdf-card" onclick="viewPdf('${pdf.id}')">
        <div class="pdf-card-menu">
          <button class="pdf-menu-btn" onclick="event.stopPropagation();deletePdf('${pdf.id}')" title="删除">🗑️</button>
        </div>
        <div class="pdf-preview" style="background:${bg}">
          <span class="pdf-preview-icon">${emoji}</span>
        </div>
        <div class="pdf-info">
          <div class="pdf-title">${escapeHtml(pdf.title)}</div>
          ${cat ? `<span class="pdf-category-tag">${cat.emoji} ${cat.name}</span>` : ''}
          <div class="pdf-date">${formatDate(pdf.createdAt)} · ${formatFileSize(pdf.fileSize)}</div>
        </div>
      </div>
    `;
  }).join('');
}

function base64ToUint8Array(base64) {
  const bin = atob(base64);
  const len = bin.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function viewPdf(id) {
  AppState.currentPdfId = id;
  PdfDB.get(id).then(async (pdf) => {
    const modal = document.getElementById('pdf-viewer-modal');
    modal.classList.remove('hidden');
    document.getElementById('viewer-title').textContent = pdf.title;

    // 重置高亮面板
    AppState.pdfHighlights = [];
    document.getElementById('pdf-highlight-panel').classList.add('hidden');
    document.getElementById('highlight-list').innerHTML = '';
    document.getElementById('highlight-text-input').value = '';
    document.getElementById('highlight-count').textContent = '0 条';

    const scroll = document.getElementById('pdf-scroll');
    scroll.scrollTop = 0;
    const pages = document.getElementById('pdf-pages');
    pages.innerHTML = '<div class="pdf-loading">🌸 正在渲染 PDF…</div>';

    const bytes = base64ToUint8Array(pdf.data);
    try {
      const pdfjsLib = window.pdfjsLib;
      if (!pdfjsLib) throw new Error('PDF 引擎未加载');
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js';
      const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
      const pdfDoc = await loadingTask.promise;
      AppState.pdfDoc = pdfDoc;
      AppState.pdfPageEls = [];
      AppState.pdfCurrentPage = 1;
      const cw = scroll.clientWidth || (window.innerWidth - 40);
      const fitScale = await computePdfFitScale(pdfDoc, cw);
      AppState.pdfScale = fitScale;
      document.getElementById('pdf-total-pages').textContent = pdfDoc.numPages + ' 页';
      document.getElementById('pdf-zoom-level').textContent = Math.round(fitScale * 100) + '%';
      await renderAllPdfPages(fitScale);
      setupPdfScrollSpy();
    } catch (e) {
      console.error(e);
      pages.innerHTML = '<div class="pdf-error">😢 PDF 渲染失败：' + (e && e.message ? e.message : e) + '<br>可点下方下载后用其他应用打开。</div>';
      showToast('PDF 渲染失败，可尝试下载');
    }

    // 显示元信息
    const meta = document.getElementById('pdf-meta');
    const catPromise = pdf.categoryId ? CategoryDB.get(pdf.categoryId) : Promise.resolve(null);
    catPromise.then(cat => {
      meta.innerHTML = `
        <strong>文件名：</strong>${escapeHtml(pdf.fileName)}<br>
        <strong>大小：</strong>${formatFileSize(pdf.fileSize)}<br>
        <strong>上传时间：</strong>${formatDate(pdf.createdAt)}<br>
        ${cat ? `<strong>分类：</strong>${cat.emoji} ${cat.name}<br>` : ''}
        ${pdf.tags && pdf.tags.length ? `<strong>标签：</strong>${pdf.tags.join(', ')}<br>` : ''}
        ${pdf.note ? `<strong>备注：</strong>${escapeHtml(pdf.note)}` : ''}
      `;
    });

    // 供下载使用
    AppState.currentPdfBlobUrl = URL.createObjectURL(new Blob([bytes], { type: pdf.mimeType }));
  });
}

function computePdfFitScale(pdfDoc, containerWidth) {
  return pdfDoc.getPage(1).then(page => {
    const vw = page.getViewport({ scale: 1 }).width;
    let scale = (containerWidth - 28) / vw;
    scale = Math.min(Math.max(scale, 0.4), 3);
    return scale;
  });
}

async function renderAllPdfPages(scale) {
  const pages = document.getElementById('pdf-pages');
  pages.innerHTML = '';
  AppState.pdfPageEls = [];
  const pdfjsLib = window.pdfjsLib;
  const pdfDoc = AppState.pdfDoc;
  if (!pdfDoc) return;
  const dpr = window.devicePixelRatio || 1;
  const indicator = document.getElementById('pdf-page-indicator');
  for (let i = 1; i <= pdfDoc.numPages; i++) {
    const page = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale });
    const pageDiv = document.createElement('div');
    pageDiv.className = 'pdf-page';
    pageDiv.dataset.page = i;
    pageDiv.style.width = Math.floor(viewport.width) + 'px';
    pageDiv.style.height = Math.floor(viewport.height) + 'px';

    const canvas = document.createElement('canvas');
    canvas.className = 'pdf-page-canvas';
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = Math.floor(viewport.width) + 'px';
    canvas.style.height = Math.floor(viewport.height) + 'px';
    const ctx = canvas.getContext('2d');
    const renderTask = page.render({ canvasContext: ctx, viewport, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
    pageDiv.appendChild(canvas);

    // 文字层（用于选中复制）
    const textLayerDiv = document.createElement('div');
    textLayerDiv.className = 'textLayer';
    textLayerDiv.style.setProperty('--scale-factor', scale);
    pageDiv.appendChild(textLayerDiv);

    pages.appendChild(pageDiv);
    AppState.pdfPageEls.push(pageDiv);

    await renderTask.promise;
    try {
      if (pdfjsLib.TextLayer) {
        const textContent = await page.getTextContent();
        const textLayer = new pdfjsLib.TextLayer({ textContentSource: textContent, container: textLayerDiv, viewport });
        await textLayer.render();
      }
    } catch (te) { console.warn('文字层渲染失败（不影响查看）', te); }

    if (indicator) indicator.textContent = i + ' / ' + pdfDoc.numPages;
  }
  if (indicator) indicator.textContent = '1 / ' + pdfDoc.numPages;
}

function pdfGoToPage(num) {
  const els = AppState.pdfPageEls;
  if (!els || els.length === 0) return;
  num = Math.min(Math.max(num, 1), els.length);
  AppState.pdfCurrentPage = num;
  els[num - 1].scrollIntoView({ behavior: 'smooth', block: 'start' });
  document.getElementById('pdf-page-indicator').textContent = num + ' / ' + els.length;
}

function pdfZoom(factor) {
  if (!AppState.pdfDoc) return;
  let scale = AppState.pdfScale * factor;
  scale = Math.min(Math.max(scale, 0.3), 4);
  AppState.pdfScale = scale;
  document.getElementById('pdf-zoom-level').textContent = Math.round(scale * 100) + '%';
  renderAllPdfPages(scale);
}

function setupPdfScrollSpy() {
  const scroll = document.getElementById('pdf-scroll');
  if (!scroll) return;
  scroll.onscroll = () => {
    const els = AppState.pdfPageEls;
    if (!els || els.length === 0) return;
    const mid = scroll.scrollTop + scroll.clientHeight * 0.4;
    let current = 1;
    for (let i = 0; i < els.length; i++) {
      if (els[i].offsetTop <= mid) current = i + 1; else break;
    }
    AppState.pdfCurrentPage = current;
    document.getElementById('pdf-page-indicator').textContent = current + ' / ' + els.length;
  };
}

function togglePdfFullscreen() {
  const wrap = document.getElementById('pdf-viewer-wrap');
  if (!wrap) return;
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (wrap.requestFullscreen) {
    wrap.requestFullscreen().catch(() => {});
    wrap.classList.add('pdf-immersive');
  } else {
    wrap.classList.toggle('pdf-immersive');
  }
}

function downloadCurrentPdf() {
  const url = AppState.currentPdfBlobUrl;
  if (!url) { showToast('暂无可下载的文件'); return; }
  const a = document.createElement('a');
  a.href = url;
  a.download = (document.getElementById('viewer-title').textContent || 'document') + '.pdf';
  a.click();
}

function closePdfViewer() {
  const modal = document.getElementById('pdf-viewer-modal');
  modal.classList.add('hidden');
  const pages = document.getElementById('pdf-pages');
  if (pages) pages.innerHTML = '';
  if (AppState.currentPdfBlobUrl) { URL.revokeObjectURL(AppState.currentPdfBlobUrl); AppState.currentPdfBlobUrl = null; }
  AppState.pdfDoc = null;
  AppState.pdfPageEls = [];
  const wrap = document.getElementById('pdf-viewer-wrap');
  if (wrap) wrap.classList.remove('pdf-immersive');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

async function deletePdf(id) {
  if (!confirm('确定删除这个PDF吗？')) return;
  await PdfDB.delete(id);
  showToast('🗑️ PDF已删除');
  renderPdfList();
  renderDashboard();
}

// ===== 笔记/随笔管理 =====
function openNoteEditor(id = null) {
  const modal = document.getElementById('note-editor-modal');
  modal.classList.remove('hidden');

  const editor = document.getElementById('note-editor');
  const titleInput = document.getElementById('note-title-input');

  if (id) {
    NoteDB.get(id).then(note => {
      AppState.currentNoteId = id;
      titleInput.value = note.title || '';
      editor.innerHTML = note.content || '';
      const type = note.type || 'essay';
      document.getElementById('note-type-select').value = type;
      document.getElementById('note-category-select').value = note.categoryId || '';
      document.getElementById('note-tags-input').value = (note.tags || []).join(', ');
      document.getElementById('note-source-input').value = note.source || '';
      document.getElementById('note-summary-input').value = note.summary || '';
      document.getElementById('note-quotes-input').value = note.quotes || '';
      document.getElementById('note-platform-input').value = note.platform || '';
      document.getElementById('note-copy-tags-input').value = note.copyTags || '';
      updateNoteFieldsVisibility(type);
      updateEditorStatus('已保存');
    });
  } else {
    AppState.currentNoteId = null;
    titleInput.value = '';
    editor.innerHTML = '';
    document.getElementById('note-type-select').value = 'essay';
    document.getElementById('note-category-select').value = '';
    document.getElementById('note-tags-input').value = '';
    document.getElementById('note-source-input').value = '';
    document.getElementById('note-summary-input').value = '';
    document.getElementById('note-quotes-input').value = '';
    document.getElementById('note-platform-input').value = '';
    document.getElementById('note-copy-tags-input').value = '';
    updateNoteFieldsVisibility('essay');
    editor.focus();
    updateEditorStatus('新笔记');
  }
}

function updateNoteFieldsVisibility(type) {
  const isArticle = type === 'article';
  const isReading = type === 'reading';
  const isCopy = type === 'copy';
  document.querySelector('.note-field-article')?.classList.toggle('hidden', !isArticle);
  document.querySelector('.note-field-reading')?.classList.toggle('hidden', !isReading);
  document.querySelector('.note-field-copy')?.classList.toggle('hidden', !isCopy);
}

function collectNoteFields(note) {
  note.title = document.getElementById('note-title-input').value.trim();
  note.content = document.getElementById('note-editor').innerHTML;
  const type = document.getElementById('note-type-select').value;
  note.type = type;
  note.categoryId = document.getElementById('note-category-select').value;
  note.tags = document.getElementById('note-tags-input').value.trim()
    .split(',').map(t => t.trim()).filter(Boolean);
  if (type === 'article') note.source = document.getElementById('note-source-input').value.trim();
  if (type === 'reading') {
    note.summary = document.getElementById('note-summary-input').value.trim();
    note.quotes = document.getElementById('note-quotes-input').value.trim();
  }
  if (type === 'copy') {
    note.platform = document.getElementById('note-platform-input').value;
    note.copyTags = document.getElementById('note-copy-tags-input').value.trim();
  }
}

function closeNoteEditor() {
  document.getElementById('note-editor-modal').classList.add('hidden');
  AppState.currentNoteId = null;
}

function updateEditorStatus(text) {
  const el = document.getElementById('editor-status');
  if (el) el.textContent = text;
}

async function autoSaveNote() {
  if (!AppState.currentNoteId) return;
  const note = await NoteDB.get(AppState.currentNoteId);
  if (note) {
    collectNoteFields(note);
    await NoteDB.update(note);
    updateEditorStatus('已自动保存 ✓');
  }
}

async function saveCurrentNote() {
  const noteData = {
    id: AppState.currentNoteId || undefined,
    title: '无标题',
    content: '',
    type: 'essay',
    categoryId: null,
    tags: [],
  };
  collectNoteFields(noteData);

  if (AppState.currentNoteId) {
    await NoteDB.update(noteData);
    showToast('✅ 笔记已更新');
  } else {
    const newId = await NoteDB.add(noteData);
    AppState.currentNoteId = newId;
    showToast('✅ 笔记已保存');
  }

  updateEditorStatus('已保存 ✓');
  renderNotesList();
  renderDashboard();
}

function execToolbarCommand(btn) {
  const cmd = btn.dataset.cmd;
  const val = btn.dataset.value || null;
  document.execCommand(cmd, false, val);
  document.getElementById('note-editor').focus();
}

function handleNoteImageInsert(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = `<img src="${ev.target.result}" alt="图片" />`;
    document.execCommand('insertHTML', false, img);
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

async function renderNotesList() {
  let notes;
  if (AppState.notesFilter === 'all') {
    notes = await NoteDB.getAll();
  } else {
    notes = await NoteDB.getByType(AppState.notesFilter);
  }

  // 按更新时间倒序
  notes.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));

  const container = document.getElementById('notes-list');
  const typeLabels = { essay: '笔记', inspiration: '灵感', diary: '日记', article: '文章', reading: '读书笔记', copy: '文案' };
  const typeClasses = { essay: 'type-essay', inspiration: 'type-inspiration', diary: 'type-diary', article: 'type-article', reading: 'type-reading', copy: 'type-copy' };

  if (notes.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:48px 20px;color:var(--text-muted)">
        <div style="font-size:48px;margin-bottom:12px">📝</div>
        <p>还没有笔记</p>
        <p style="font-size:var(--font-size-xs);margin-top:4px">点击「写新随笔」开始记录吧～</p>
      </div>`;
    return;
  }

  container.innerHTML = notes.map(note => {
    const preview = stripHtml(note.content || '').substring(0, 120);
    let extra = '';
    if (note.type === 'article' && note.source) extra = `<div class="note-card-extra">📎 出处：${escapeHtml(note.source)}</div>`;
    if (note.type === 'reading') {
      const q = (note.quotes || '').split('\n').filter(Boolean)[0];
      if (note.summary) extra += `<div class="note-card-extra">📖 ${escapeHtml(note.summary.substring(0, 60))}</div>`;
      else if (q) extra += `<div class="note-card-extra">✨ ${escapeHtml(q.substring(0, 60))}</div>`;
    }
    if (note.type === 'copy') {
      const pf = note.platform ? `📱 ${note.platform}` : '';
      const ct = note.copyTags ? `🏷️ ${escapeHtml(note.copyTags)}` : '';
      if (pf || ct) extra += `<div class="note-card-extra">${pf}${pf && ct ? ' · ' : ''}${ct}</div>`;
    }
    return `
      <div class="note-card" onclick="openNoteEditor('${note.id}')">
        <div class="note-card-header">
          <span class="note-card-title">${escapeHtml(note.title || '无标题')}</span>
          <span class="note-card-type ${typeClasses[note.type] || 'type-essay'}">${typeLabels[note.type] || '随笔'}</span>
        </div>
        <div class="note-card-preview">${preview || '空笔记...'}</div>
        ${extra}
        <div class="note-card-footer">
          <span>📅 ${formatDate(note.updatedAt || note.createdAt)}</span>
          ${(note.tags || []).slice(0, 3).map(t => `<span class="note-tag">${t}</span>`).join('')}
          ${note.type === 'copy' ? `<button class="note-copy-btn" onclick="event.stopPropagation(); copyNoteContent('${note.id}')">📋 复制</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ===== 备忘录管理 =====
async function addMemo(text = '') {
  if (!text) {
    text = prompt('写下你的备忘：');
    if (!text || !text.trim()) return;
  }

  await MemoDB.add({ text: text.trim() });
  showToast('✅ 备忘已添加');
  renderMemosList();
  renderDashboard();
}

async function handleQuickMemo() {
  const input = document.getElementById('quick-memo-input');
  const text = input.value.trim();
  if (!text) return;

  await MemoDB.add({ text });
  input.value = '';
  showToast('✅ 已记录');
  renderMemosList();
  renderDashboard();
}

async function toggleMemoDone(id) {
  await MemoDB.toggleDone(id);
  renderMemosList();
  renderDashboard();
}

async function renderMemosList() {
  const memos = await MemoDB.getAll();
  // 未完成的排前面
  memos.sort((a, b) => a.done - b.done || b.createdAt - a.createdAt);

  const container = document.getElementById('memos-list');

  if (memos.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:32px;color:var(--text-muted)">
        <p>还没有备忘 📌</p>
        <p style="font-size:var(--font-size-xs);margin-top:6px">这里是你的「收集箱」：随手记，再一键转入生活攻略或待办～</p>
      </div>`;
    return;
  }

  container.innerHTML = memos.map(memo => `
    <div class="memo-card ${memo.done ? 'done-card' : ''}">
      <div class="memo-main" onclick="toggleMemoDone('${memo.id}')">
        <div class="memo-checkbox ${memo.done ? 'checked' : ''}">${memo.done ? '✓' : ''}</div>
        <div class="memo-content">
          <div class="memo-text ${memo.done ? 'done' : ''}">${escapeHtml(memo.text)}</div>
          <div class="memo-time">${formatDate(memo.createdAt)}</div>
        </div>
      </div>
      <div class="memo-actions">
        <button class="memo-action" onclick="event.stopPropagation();convertMemoToTip('${memo.id}')" title="转入生活攻略">💡</button>
        <button class="memo-action" onclick="event.stopPropagation();convertMemoToTodo('${memo.id}')" title="转为待办">✅</button>
        <button class="memo-action" onclick="event.stopPropagation();deleteMemo('${memo.id}')" title="删除">🗑️</button>
      </div>
    </div>
  `).join('');
}

async function deleteMemo(id) {
  if (!confirm('确定删除这条备忘吗？')) return;
  await MemoDB.delete(id);
  showToast('🗑️ 备忘已删除');
  renderMemosList();
  renderDashboard();
}

// 备忘 → 生活攻略（作为 inbox 流出）
async function convertMemoToTip(id) {
  const memo = await MemoDB.get(id);
  if (!memo) return;
  openTipEditor(null, { title: memo.text, content: '', source: 'memo' });
  showToast('已带入「生活攻略」编辑器，补充后保存即可 💡');
}

// 备忘 → 待办
async function convertMemoToTodo(id) {
  const memo = await MemoDB.get(id);
  if (!memo) return;
  openTodoModal(null, memo.text);
  showToast('已带入待办编辑器，保存即转为待办 ✅');
}

// ===== 待办清单管理 =====
function openTodoModal(id = null, presetTitle = '') {
  AppState.editingTodoId = id;
  const modal = document.getElementById('todo-modal');
  modal.classList.remove('hidden');
  document.getElementById('todo-modal-title').textContent = id ? '编辑待办' : '新建待办';
  document.getElementById('todo-title').value = presetTitle || '';
  document.getElementById('todo-due').value = '';
  document.getElementById('todo-priority').value = 'medium';
  document.getElementById('todo-type').value = 'life';
  document.getElementById('todo-note').value = '';

  if (id) {
    TodoDB.get(id).then(todo => {
      document.getElementById('todo-title').value = todo.title || '';
      document.getElementById('todo-due').value = todo.dueDate || '';
      document.getElementById('todo-priority').value = todo.priority || 'medium';
      document.getElementById('todo-type').value = todo.type || 'life';
      document.getElementById('todo-note').value = todo.note || '';
    });
  }
  setTimeout(() => document.getElementById('todo-title').focus(), 100);
}

function closeTodoModal() {
  document.getElementById('todo-modal').classList.add('hidden');
  AppState.editingTodoId = null;
}

async function saveTodo() {
  const title = document.getElementById('todo-title').value.trim();
  if (!title) { showToast('请输入待办内容'); return; }

  const todoData = {
    id: AppState.editingTodoId || undefined,
    title,
    type: document.getElementById('todo-type').value || 'life',
    priority: document.getElementById('todo-priority').value,
    dueDate: document.getElementById('todo-due').value || null,
    note: document.getElementById('todo-note').value.trim(),
    done: false,
  };

  if (AppState.editingTodoId) {
    const existing = await TodoDB.get(AppState.editingTodoId);
    todoData.done = existing.done;
    await TodoDB.update(todoData);
    showToast('✅ 待办已更新');
  } else {
    await TodoDB.add(todoData);
    showToast('✅ 待办已添加');
  }
  closeTodoModal();
  renderTodosList();
  renderDashboard();
}

async function renderTodosList() {
  const all = await TodoDB.getAll();
  let todos = all;
  if (AppState.todosFilter === 'active') todos = all.filter(t => !t.done);
  else if (AppState.todosFilter === 'done') todos = all.filter(t => t.done);
  const typeFilter = AppState.todoTypeFilter || 'all';
  if (typeFilter !== 'all') todos = todos.filter(t => (t.type || 'life') === typeFilter);

  todos.sort((a, b) => {
    if (a.done !== b.done) return a.done - b.done;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return b.createdAt - a.createdAt;
  });

  const container = document.getElementById('todos-list');
  const prioLabels = { high: '高', medium: '中', low: '低' };
  const today = new Date().toISOString().slice(0, 10);

  if (todos.length === 0) {
    container.innerHTML = `
      <div class="todo-empty">
        <div style="font-size:48px;margin-bottom:12px">✅</div>
        <p>还没有待办</p>
        <p style="font-size:var(--font-size-xs);margin-top:4px">点击「+ 新建待办」开始规划你的小目标～</p>
      </div>`;
    return;
  }

  container.innerHTML = todos.map(todo => {
    const overdue = todo.dueDate && !todo.done && todo.dueDate < today;
    return `
      <div class="todo-card priority-${todo.priority}">
        <button class="todo-checkbox ${todo.done ? 'checked' : ''}" onclick="toggleTodoDone('${todo.id}')">${todo.done ? '✓' : ''}</button>
        <div class="todo-content">
          <div class="todo-title ${todo.done ? 'done' : ''}">${escapeHtml(todo.title)}</div>
          <div class="todo-meta">
            <span class="todo-type-badge" style="background:${(TODO_TYPES[todo.type||'life']||TODO_TYPES.life).color}22;color:${(TODO_TYPES[todo.type||'life']||TODO_TYPES.life).color}">${(TODO_TYPES[todo.type||'life']||TODO_TYPES.life).label}</span>
            <span class="todo-priority-badge prio-${todo.priority}">${prioLabels[todo.priority] || '中'}优先级</span>
            ${todo.dueDate ? `<span class="todo-due ${overdue ? 'overdue' : ''}">📅 ${todo.dueDate}${overdue ? ' ⚠️逾期' : ''}</span>` : ''}
            ${todo.note ? `<span>📝 ${escapeHtml(todo.note)}</span>` : ''}
          </div>
        </div>
        <button class="todo-delete" onclick="deleteTodo('${todo.id}')" title="删除">🗑️</button>
      </div>
    `;
  }).join('');
}

async function toggleTodoDone(id) {
  await TodoDB.toggleDone(id);
  renderTodosList();
  renderDashboard();
}

async function deleteTodo(id) {
  if (!confirm('确定删除这个待办吗？')) return;
  await TodoDB.delete(id);
  showToast('🗑️ 待办已删除');
  renderTodosList();
  renderDashboard();
}

// ===== 日记系统 =====
function renderJournals() {
  const hub = document.getElementById('journal-hub');
  const detail = document.getElementById('journal-detail');
  if (AppState.journalView === 'hub') {
    hub.classList.remove('hidden');
    detail.classList.add('hidden');
    renderJournalModules();
  } else {
    hub.classList.add('hidden');
    detail.classList.remove('hidden');
    renderJournalDetail();
  }
}

async function renderJournalModules() {
  const container = document.getElementById('journal-modules');
  const counts = {};
  for (const mod of Object.keys(JOURNAL_MODULES)) {
    const list = await JournalDB.getByModule(mod);
    counts[mod] = list.length;
  }
  container.innerHTML = Object.values(JOURNAL_MODULES).map(m => `
    <div class="journal-module-card" style="--mod-color:${m.color}" onclick="enterJournalModule('${m.key}')">
      <div class="jm-emoji">${m.emoji}</div>
      <div class="jm-info">
        <div class="jm-name">${m.name}</div>
        <div class="jm-desc">${m.desc}</div>
      </div>
      <div class="jm-count">${counts[m.key]}<span>篇</span></div>
      <div class="jm-arrow">›</div>
    </div>
  `).join('');
}

function enterJournalModule(module) {
  AppState.journalModule = module;
  AppState.journalView = 'detail';
  renderJournals();
}

async function renderJournalDetail() {
  const mod = JOURNAL_MODULES[AppState.journalModule];
  document.getElementById('journal-detail-title').textContent = `${mod.emoji} ${mod.name}`;
  const entries = await JournalDB.getByModule(AppState.journalModule);
  entries.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);

  const container = document.getElementById('journal-entries');
  if (entries.length === 0) {
    container.innerHTML = `
      <div class="journal-empty">
        <div style="font-size:48px;margin-bottom:12px">${mod.emoji}</div>
        <p>还没有${mod.name}记录</p>
        <p style="font-size:var(--font-size-xs);margin-top:4px">点击「+ 新建」写下第一篇吧～</p>
      </div>`;
    return;
  }

  container.innerHTML = entries.map(e => `
    <div class="journal-entry-card">
      <div class="je-mood">${e.mood || '🌟'}</div>
      <div class="je-body" onclick="openJournalEditor(null, '${e.id}')">
        <div class="je-top">
          <span class="je-date">📅 ${e.date || '未标注'}</span>
          ${e.tags && e.tags.length ? `<span class="je-tags">${e.tags.map(t => '#' + escapeHtml(t)).join(' ')}</span>` : ''}
        </div>
        <div class="je-title">${escapeHtml(e.title || '无标题')}</div>
        <div class="je-preview">${escapeHtml(stripHtml(e.content || '').substring(0, 80))}${stripHtml(e.content || '').length > 80 ? '...' : ''}</div>
      </div>
      <button class="je-delete" onclick="deleteJournalEntry('${e.id}')" title="删除">🗑️</button>
    </div>
  `).join('');
}

function openJournalEditor(module = null, id = null) {
  AppState.editingJournalId = id;
  const modal = document.getElementById('journal-editor-modal');
  modal.classList.remove('hidden');

  const today = new Date().toISOString().slice(0, 10);
  document.getElementById('journal-title-input').value = '';
  document.getElementById('journal-date').value = today;
  document.getElementById('journal-editor').innerHTML = '';
  document.getElementById('journal-tags-input').value = '';
  AppState.selectedJournalMood = '😊';

  if (module) AppState.journalModule = module;
  document.getElementById('journal-module-select').value = AppState.journalModule;

  if (id) {
    JournalDB.get(id).then(e => {
      AppState.journalModule = e.module || AppState.journalModule;
      document.getElementById('journal-module-select').value = AppState.journalModule;
      document.getElementById('journal-title-input').value = e.title || '';
      document.getElementById('journal-date').value = e.date || today;
      document.getElementById('journal-editor').innerHTML = e.content || '';
      document.getElementById('journal-tags-input').value = (e.tags || []).join(', ');
      AppState.selectedJournalMood = e.mood || '😊';
    });
  }

  // 重置心情选择
  document.querySelectorAll('#journal-mood-picker span').forEach(s => {
    s.classList.toggle('selected', s.dataset.mood === AppState.selectedJournalMood);
  });
  setTimeout(() => document.getElementById('journal-title-input').focus(), 100);
}

function closeJournalEditor() {
  document.getElementById('journal-editor-modal').classList.add('hidden');
  AppState.editingJournalId = null;
}

function updateJournalEditorStatus(text) {
  const el = document.getElementById('journal-editor-status');
  if (el) el.textContent = text;
}

async function autoSaveJournal() {
  await saveJournalEntry(true);
}

async function saveJournalEntry(silent = false) {
  const title = document.getElementById('journal-title-input').value.trim();
  const date = document.getElementById('journal-date').value || new Date().toISOString().slice(0, 10);
  const content = document.getElementById('journal-editor').innerHTML;
  const tagsRaw = document.getElementById('journal-tags-input').value.trim();
  const module = document.getElementById('journal-module-select').value;
  const tags = tagsRaw ? tagsRaw.split(/[,，]/).map(t => t.trim()).filter(Boolean) : [];

  if (!title && !stripHtml(content).trim()) {
    if (!silent) showToast('写点什么再保存吧～');
    return;
  }

  const data = {
    id: AppState.editingJournalId || undefined,
    module,
    title,
    date,
    content,
    mood: AppState.selectedJournalMood,
    tags,
  };

  if (AppState.editingJournalId) {
    await JournalDB.update(data);
    if (!silent) { showToast('✅ 日记已更新'); closeJournalEditor(); }
  } else {
    await JournalDB.add(data);
    if (!silent) { showToast('✅ 日记已保存'); closeJournalEditor(); }
  }
  if (!silent) { renderJournals(); renderDashboard(); }
  else { updateJournalEditorStatus('已保存'); }
}

async function deleteJournalEntry(id) {
  if (!confirm('确定删除这篇日记吗？')) return;
  await JournalDB.delete(id);
  showToast('🗑️ 已删除');
  renderJournals();
  renderDashboard();
}

async function syncCurrentJournalToNotion() {
  if (!AppState.editingJournalId) { showToast('没有正在编辑的日记'); return; }
  const apiKey = SettingsDB.get('notionApiKey', '');
  if (!apiKey) { showToast('请先配置 Notion API Key'); navigateTo('notion'); return; }
  const entry = await JournalDB.get(AppState.editingJournalId);
  try {
    await pushJournalToNotion(entry);
    showToast('✅ 已同步到 Notion！');
  } catch (e) {
    showToast(`❌ 同步失败：${e.message}`);
  }
}

// 从 Notion 拉取当前模块的日记
async function syncJournalFromNotion() {
  const mod = AppState.journalModule;
  const apiKey = SettingsDB.get('notionApiKey', '');
  const dbId = SettingsDB.get(`notionJournalDbId_${mod}`, '');
  if (!apiKey) { showToast('请先在 🔗 Notion 同步 页面填写 API Key'); navigateTo('notion'); return; }
  if (!dbId) { showToast(`请先填写「${JOURNAL_MODULES[mod].name}」的数据库 ID`); navigateTo('notion'); return; }

  showToast('⏳ 正在从 Notion 拉取...');
  try {
    const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}`);
    if (!dbRes.ok) {
      const err = await dbRes.json().catch(() => ({}));
      showToast(`❌ 数据库读取失败：${err.message || dbRes.status}`);
      return;
    }
    const dbInfo = await dbRes.json();
    const props = dbInfo.properties || {};
    const titleKey = Object.keys(props).find(k => props[k].type === 'title') || 'Name';
    const dateKey = Object.keys(props).find(k => props[k].type === 'date');
    const richKey = Object.keys(props).find(k => props[k].type === 'rich_text');

    let pages = [];
    let startCursor = undefined;
    do {
      const qRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST',
        body: JSON.stringify(startCursor ? { start_cursor: startCursor } : {})
      });
      const qData = await qRes.json();
      if (!qRes.ok) throw new Error(qData.message || 'query failed');
      pages = pages.concat(qData.results || []);
      startCursor = qData.has_more ? qData.next_cursor : undefined;
    } while (startCursor);

    let added = 0, updated = 0;
    for (const page of pages) {
      const titleArr = page.properties?.[titleKey]?.title || [];
      const title = titleArr.map(t => t.plain_text).join('') || '(无标题)';
      let content = '';
      if (richKey) {
        const rt = page.properties?.[richKey]?.rich_text || [];
        content = rt.map(t => t.plain_text).join('');
      }
      const date = page.properties?.[dateKey]?.date?.start || new Date().toISOString().slice(0, 10);

      const existing = (await JournalDB.getAll()).find(j => j.notionId === page.id);
      if (existing) {
        existing.title = title; existing.content = content; existing.date = date; existing.module = mod;
        await JournalDB.update(existing); updated++;
      } else {
        await JournalDB.add({ module: mod, title, content, date, mood: '🌟', tags: [], notionId: page.id });
        added++;
      }
    }
    showToast(`✅ 已从 Notion 同步：新增 ${added}，更新 ${updated}`);
    renderJournalDetail();
    renderDashboard();
  } catch (err) {
    showToast(`❌ 同步失败：${err.message}`);
  }
}

// 把本地一篇日记推送到 Notion（自动识别数据库属性）
async function pushJournalToNotion(entry) {
  const mod = entry.module;
  const dbId = SettingsDB.get(`notionJournalDbId_${mod}`, '');
  if (!dbId) throw new Error('未配置该模块的数据库ID');

  const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}`);
  if (!dbRes.ok) throw new Error('数据库读取失败');
  const props = (await dbRes.json()).properties || {};
  const titleKey = Object.keys(props).find(k => props[k].type === 'title') || 'Name';
  const dateKey = Object.keys(props).find(k => props[k].type === 'date');
  const richKey = Object.keys(props).find(k => props[k].type === 'rich_text');

  const properties = {
    [titleKey]: { title: [{ text: { content: entry.title || '(无标题)' } }] }
  };
  if (dateKey) properties[dateKey] = { date: { start: entry.date } };
  if (richKey) properties[richKey] = { rich_text: [{ text: { content: (stripHtml(entry.content) || '').substring(0, 1900) } }] };

  const res = await notionFetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    body: JSON.stringify({ parent: { database_id: dbId }, properties })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'push failed');
  }
  return await res.json();
}

// ===== Notion集成 =====
// 统一的 Notion 请求封装：本地走同源代理，云端自动走公共 CORS 代理
async function notionFetch(url, options = {}) {
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (isLocal) {
    // 本地：通过本地服务器代理转发，服务器侧无 CORS 限制
    const proxyOptions = {
      method: options.method || 'GET',
      headers: {
        'x-notion-token': `Bearer ${SettingsDB.get('notionApiKey', '')}`,
        'Content-Type': 'application/json'
      }
    };
    if (options.body) proxyOptions.body = options.body;
    return fetch('/notion-proxy/' + url, proxyOptions);
  }
  // 云端：优先用自定义代理 → 否则自动用公共代理（解决 GitHub Pages 等 CORS 限制）
  const customProxy = SettingsDB.get('notionProxy', '');
  // 公共 CORS 代理列表（自动轮换，某个挂了会尝试下一个）
  const PUBLIC_PROXIES = [
    'https://corsproxy.io/?',
  ];
  const proxy = customProxy || PUBLIC_PROXIES[0];
  // corsproxy.io 用法：直接把目标 URL 放在 ? 后面
  const isCorsProxyIo = proxy.includes('corsproxy.io');
  const finalUrl = isCorsProxyIo ? `${proxy}${encodeURIComponent(url)}` : `${proxy.replace(/\/$/, '')}/${url}`;
  const headers = Object.assign({
    'Authorization': `Bearer ${SettingsDB.get('notionApiKey', '')}`,
    'Notion-Version': '2022-06-28',
    'Content-Type': 'application/json'
  }, options.headers || {});
  return fetch(finalUrl, Object.assign({ headers }, options));
}

async function testNotionConnection() {
  const apiKey = document.getElementById('notion-api-key').value.trim();
  const statusEl = document.getElementById('notion-status');

  if (!apiKey) {
    statusEl.className = 'notion-status status-error';
    statusEl.textContent = '❌ 请先输入 API Key';
    return;
  }

  // 测试前自动保存，避免「粘贴了但没保存」导致同步用空 token
  saveNotionSettings();

  statusEl.className = 'notion-status status-pending';
  statusEl.textContent = '⏳ 测试连接中...';

  try {
    const response = await notionFetch('https://api.notion.com/v1/users/me');
    if (response.ok) {
      const data = await response.json();
      statusEl.className = 'notion-status status-success';
      statusEl.textContent = `✅ 连接成功！用户: ${data.name}`;
    } else {
      let msg = `HTTP ${response.status}`;
      try { const err = await response.json(); msg = err.message || msg; } catch (e) {}
      statusEl.className = 'notion-status status-error';
      statusEl.textContent = `❌ ${msg}`;
    }
  } catch (err) {
    statusEl.className = 'notion-status status-error';
    statusEl.innerHTML = `❌ 网络/CORS 错误：${escapeHtml(err.message)}<br>
      <small style="opacity:0.8">多半是当前托管环境拦截了对 api.notion.com 的请求。请在电脑本地用静态服务器打开本应用，或填写上方的「CORS 代理地址」。</small>`;
  }
}

// ===== 内置 Notion 诊断工具（角落实用面板）=====
async function diagTestToken() {
  const out = document.getElementById('diag-output');
  const apiKey = document.getElementById('notion-api-key').value.trim();
  if (!apiKey) { out.textContent = '请先在上方输入 API Key 并保存'; return; }
  // 确保 token 已落库，诊断走 notionFetch 读的是 SettingsDB
  SettingsDB.set('notionApiKey', apiKey);
  out.textContent = '测试中...';
  try {
    const res = await notionFetch('https://api.notion.com/v1/users/me');
    const text = await res.text();
    out.textContent = 'HTTP ' + res.status + '\n\n' + text;
  } catch (e) {
    out.textContent = '❌ 请求失败: ' + e.message;
  }
}

async function diagListDatabases() {
  const out = document.getElementById('diag-output');
  const list = document.getElementById('diag-dblist');
  const apiKey = document.getElementById('notion-api-key').value.trim();
  if (!apiKey) { out.textContent = '请先在上方输入 API Key 并保存'; return; }
  SettingsDB.set('notionApiKey', apiKey);
  out.textContent = '正在列出数据库...';
  try {
    const res = await notionFetch('https://api.notion.com/v1/search', {
      method: 'POST',
      body: JSON.stringify({ filter: { property: 'object', value: 'database' }, page_size: 100 })
    });
    const text = await res.text();
    out.textContent = 'HTTP ' + res.status + '\n\n' + text;
    let data;
    try { data = JSON.parse(text); } catch (e) { list.innerHTML = '<p style="color:#dc2626">返回内容无法解析</p>'; return; }
    if (!data.results || data.results.length === 0) {
      list.innerHTML = '<p style="color:#dc2626;font-weight:600">⚠️ 没有找到任何数据库。你的集成可能没被「连接」到任何数据库（见卡片底部提示）。</p>';
      return;
    }
    list.innerHTML = data.results.map((db, i) => {
      const title = (db.title && db.title.map(t => t.plain_text).join('')) || '(无标题)';
      const id = db.id;
      return `<div class="diag-db">
        <div class="diag-db-name"><b>${escapeHtml(title)}</b> <span style="opacity:.55">(${db.object})</span></div>
        <div class="diag-db-id">ID: <code>${id}</code></div>
        <button class="btn btn-outline btn-sm" onclick="copyDiagId('${id}')">复制此 ID</button>
      </div>`;
    }).join('');
  } catch (e) {
    list.innerHTML = '<p style="color:#dc2626">列出失败: ' + escapeHtml(e.message) + '</p>';
  }
}

function copyDiagId(id) {
  const done = () => showToast('✅ 已复制数据库 ID');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(id).then(done).catch(() => fallbackCopy(id, done));
  } else {
    fallbackCopy(id, done);
  }
}

function fallbackCopy(text, cb) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
  cb && cb();
}

function saveNotionSettings() {
  const apiKey = document.getElementById('notion-api-key').value.trim();
  const dbId = document.getElementById('notion-db-id').value.trim();
  const todoDbId = document.getElementById('notion-todo-db-id').value.trim();
  const copyDbId = document.getElementById('notion-copy-db-id').value.trim();
  const proxy = document.getElementById('notion-proxy').value.trim();

  SettingsDB.set('notionApiKey', apiKey);
  SettingsDB.set('notionDbId', dbId);
  SettingsDB.set('notionTodoDbId', todoDbId);
  SettingsDB.set('notionCopyDbId', copyDbId);
  SettingsDB.set('notionProxy', proxy);

  // 日记模块数据库 ID
  ['morning','gratitude','emotion','review'].forEach(mod => {
    const el = document.getElementById(`notion-journal-${mod}`);
    if (el) SettingsDB.set(`notionJournalDbId_${mod}`, el.value.trim());
  });

  showToast('✅ Notion设置已保存');
}

async function syncCurrentNoteToNotion() {
  if (!AppState.currentNoteId) { showToast('没有正在编辑的笔记'); return; }
  const apiKey = SettingsDB.get('notionApiKey', '');
  if (!apiKey) { showToast('请先配置 Notion API Key'); navigateTo('notion'); return; }

  const note = await NoteDB.get(AppState.currentNoteId);
  await pushToNotion({
    type: 'note',
    title: note.title,
    content: stripHtml(note.content),
    tags: note.tags,
    typeLabel: note.type,
    platform: note.type === 'copy' ? (note.platform || '') : '',
    copyTags: note.type === 'copy' ? (note.copyTags || []) : []
  });
  showToast('✅ 已同步到 Notion！');
}

async function syncAllNotesToNotion() {
  const apiKey = SettingsDB.get('notionApiKey', '');
  if (!apiKey) { showToast('请先配置 Notion API Key'); return; }

  const notes = await NoteDB.getAll();
  let count = 0;
  for (const note of notes) {
    try {
      await pushToNotion({
        type: 'note',
        title: note.title,
        content: stripHtml(note.content),
        tags: note.tags,
        typeLabel: note.type,
        platform: note.type === 'copy' ? (note.platform || '') : '',
        copyTags: note.type === 'copy' ? (note.copyTags || []) : []
      });
      count++;
    } catch (e) { console.error('同步失败:', note.id, e); }
  }
  showToast(`✅ 已同步 ${count}/${notes.length} 条笔记到 Notion`);
}

async function syncAllPdfsToNotion() {
  const apiKey = SettingsDB.get('notionApiKey', '');
  if (!apiKey) { showToast('请先配置 Notion API Key'); return; }

  const pdfs = await PdfDB.getAll();
  let count = 0;
  for (const pdf of pdfs) {
    try {
      await pushToNotion({
        type: 'pdf',
        title: pdf.title,
        content: `[PDF文档] ${pdf.fileName}\n大小: ${formatFileSize(pdf.fileSize)}\n${pdf.note || ''}`,
        tags: pdf.tags,
        typeLabel: 'PDF'
      });
      count++;
    } catch (e) { console.error('同步失败:', pdf.id, e); }
  }
  showToast(`✅ 已同步 ${count}/${pdfs.length} 个PDF条目到 Notion`);
}

// ===== Notion 待办同步 =====
// 从 Notion 待办数据库拉取，建立与本地一致的待办清单
async function syncTodosFromNotion() {
  const apiKey = SettingsDB.get('notionApiKey', '');
  let todoDbId = SettingsDB.get('notionTodoDbId', '');

  if (!apiKey) { showToast('请先在 🔗 Notion 同步 页面填写 API Key'); navigateTo('notion'); return; }
  if (!todoDbId) { showToast('请先填写「待办数据库 ID」'); navigateTo('notion'); return; }

  showToast('⏳ 正在从 Notion 拉取待办...');
  try {
    // 先获取数据库结构，自动识别属性
    const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${todoDbId}`);
    if (!dbRes.ok) {
      const err = await dbRes.json().catch(() => ({}));
      showToast(`❌ 待办数据库读取失败：${err.message || dbRes.status}`);
      return;
    }
    const dbInfo = await dbRes.json();
    const props = dbInfo.properties || {};
    const titleKey = Object.keys(props).find(k => props[k].type === 'title') || 'Name';
    const statusKey = Object.keys(props).find(k =>
      props[k].type === 'checkbox' || props[k].type === 'select' || props[k].type === 'status'
    );
    const dateKey = Object.keys(props).find(k => props[k].type === 'date');

    // 分页查询该数据库所有条目
    let todos = [];
    let startCursor = undefined;
    do {
      const qRes = await notionFetch(`https://api.notion.com/v1/databases/${todoDbId}/query`, {
        method: 'POST',
        body: JSON.stringify(startCursor ? { start_cursor: startCursor } : {})
      });
      const qData = await qRes.json();
      if (!qRes.ok) { throw new Error(qData.message || 'query failed'); }
      todos = todos.concat(qData.results || []);
      startCursor = qData.has_more ? qData.next_cursor : undefined;
    } while (startCursor);

    let added = 0, updated = 0;
    for (const page of todos) {
      const titleArr = page.properties?.[titleKey]?.title || [];
      const title = titleArr.map(t => t.plain_text).join('') || '(无标题)';
      let done = false;
      const sp = page.properties?.[statusKey];
      if (sp?.type === 'checkbox') done = !!sp.checkbox;
      else if (sp?.type === 'select') done = sp.select?.name === 'Done' || sp.select?.name === '完成' || sp.select?.name === '已完成';
      else if (sp?.type === 'status') done = sp.status?.name === 'Done' || sp.status?.name === '完成' || sp.status?.name === '已完成';
      const dueDate = page.properties?.[dateKey]?.date?.start || null;

      const existing = (await TodoDB.getAll()).find(t => t.notionId === page.id);
      if (existing) {
        existing.title = title; existing.done = done; existing.dueDate = dueDate;
        await TodoDB.update(existing); updated++;
      } else {
        await TodoDB.add({ title, done, dueDate, priority: 'medium', note: '', notionId: page.id });
        added++;
      }
    }
    showToast(`✅ 已从 Notion 同步待办：新增 ${added}，更新 ${updated}`);
    renderTodosList();
    renderDashboard();
  } catch (err) {
    showToast(`❌ 同步失败：${err.message}`);
  }
}

// 把本地某条待办推送到 Notion（创建新页面，自动识别属性名）
async function pushTodoToNotion(todo) {
  const todoDbId = SettingsDB.get('notionTodoDbId', '');
  if (!todoDbId) throw new Error('未配置待办数据库ID');

  const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${todoDbId}`);
  if (!dbRes.ok) throw new Error('待办数据库读取失败');
  const props = (await dbRes.json()).properties || {};
  const titleKey = Object.keys(props).find(k => props[k].type === 'title') || 'Name';
  const cbKey = Object.keys(props).find(k => props[k].type === 'checkbox') || 'Done';

  const res = await notionFetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    body: JSON.stringify({
      parent: { database_id: todoDbId },
      properties: {
        [titleKey]: { title: [{ text: { content: todo.title } }] },
        [cbKey]: { checkbox: !!todo.done }
      }
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'push failed');
  }
  return await res.json();
}

async function pushToNotion(data) {
  const apiKey = SettingsDB.get('notionApiKey', '');
  let dbId = SettingsDB.get('notionDbId', '');

  // 如果没有指定数据库，尝试创建或使用默认
  if (!dbId) {
    // 尝试搜索已有的数据库
    try {
      const searchRes = await notionFetch('https://api.notion.com/v1/search', {
        method: 'POST',
        body: JSON.stringify({ query: '知识库', filter: { property: 'object', value: 'database' } })
      });
      const searchData = await searchRes.json();
      if (searchData.results && searchData.results.length > 0) {
        dbId = searchData.results[0].id;
        SettingsDB.set('notionDbId', dbId);
      }
    } catch (e) { /* 继续尝试创建 */ }
  }

  if (!dbId) {
    // 创建新数据库
    const createRes = await notionFetch('https://api.notion.com/v1/databases', {
      method: 'POST',
      body: JSON.stringify({
        parent: { page_id: await getNotionRootPage() },
        title: [{ text: { content: '🌸 我的知识库' } }],
        properties: {
          '名称': { title: {} },
          '类型': { select: { options: [
            { name: '随笔', color: 'pink' },
            { name: '灵感', color: 'yellow' },
            { name: '日记', color: 'purple' },
            { name: 'PDF', color: 'red' },
            { name: '备忘', color: 'orange' }
          ]}},
          '标签': { multi_select: {} },
          '内容': { rich_text: {} },
          '发布平台': { select: { options: [
            { name: '小红书', color: 'pink' },
            { name: '朋友圈', color: 'blue' },
            { name: '抖音', color: 'default' },
            { name: '微博', color: 'orange' },
            { name: '公众号', color: 'green' },
            { name: '其他', color: 'gray' }
          ]}},
          '文案标签': { multi_select: {} },
          '同步时间': { date: {} }
        }
      })
    });
    const created = await createRes.json();
    dbId = created.id;
    SettingsDB.set('notionDbId', dbId);
  }

  // 确保老库也有文案专用属性（发布平台 / 文案标签），缺则自动补全一次
  await ensureNoteDbExtraProps(dbId);

  // 写入页面
  const pageProps = {
    '名称': { title: [{ text: { content: data.title.substring(0, 200) } }] },
    '类型': { select: { name: data.typeLabel || '随笔' } },
    '标签': { multi_select: (data.tags || []).slice(0, 5).map(t => ({ name: t })) },
    '同步时间': { date: { start: new Date().toISOString() } },
    '内容': { rich_text: [{ text: { content: (data.content || '').substring(0, 1900) } }] }
  };
  if (data.platform) pageProps['发布平台'] = { select: { name: data.platform } };
  if (data.copyTags && data.copyTags.length) pageProps['文案标签'] = { multi_select: data.copyTags.slice(0, 10).map(t => ({ name: t })) };

  const pageData = {
    parent: { database_id: dbId },
    properties: pageProps
  };

  const res = await notionFetch('https://api.notion.com/v1/pages', {
    method: 'POST',
    body: JSON.stringify(pageData)
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message || 'Notion API error');
  }
  return await res.json();
}

// 确保 Notion 笔记库存在「发布平台」「文案标签」两个文案专属属性（兼容旧库，只补一次）
async function ensureNoteDbExtraProps(dbId) {
  if (ensureNoteDbExtraProps._done) return;
  try {
    const res = await notionFetch(`https://api.notion.com/v1/databases/${dbId}`);
    if (!res.ok) return;
    const info = await res.json();
    const props = info.properties || {};
    const patch = {};
    if (!props['发布平台']) {
      patch['发布平台'] = { select: { options: [
        { name: '小红书', color: 'pink' },
        { name: '朋友圈', color: 'blue' },
        { name: '抖音', color: 'default' },
        { name: '微博', color: 'orange' },
        { name: '公众号', color: 'green' },
        { name: '其他', color: 'gray' }
      ]}};
    }
    if (!props['文案标签']) patch['文案标签'] = { multi_select: {} };
    if (Object.keys(patch).length) {
      await notionFetch(`https://api.notion.com/v1/databases/${dbId}`, {
        method: 'PATCH',
        body: JSON.stringify({ properties: patch })
      });
    }
    ensureNoteDbExtraProps._done = true;
  } catch (e) { /* 忽略，下次同步再尝试补全 */ }
}

async function getNotionRootPage() {
  try {
    const res = await notionFetch('https://api.notion.com/v1/search', {
      method: 'POST',
      body: JSON.stringify({ query: '', page_size: 1, filter: { value: 'page', property: 'object' } })
    });
    const data = await res.json();
    return data.results[0]?.id || '';
  } catch { return ''; }
}

// 把 Notion 的「类型」select 值（可能是英文 key 或中文名）映射回本地 type
function mapNotionTypeToLocal(t) {
  const m = {
    'essay': 'essay', '随笔': 'essay',
    'inspiration': 'inspiration', '灵感': 'inspiration',
    'diary': 'diary', '日记': 'diary',
    'article': 'article', '文章': 'article',
    'reading': 'reading', '读书笔记': 'reading',
    'copy': 'copy', '文案': 'copy',
    'pdf': 'pdf', 'PDF': 'pdf'
  };
  return m[t] || 'essay';
}

// 从 Notion 笔记库拉取全部笔记（含文案），按 notionId 去重存入本地
async function syncNotesFromNotion() {
  const apiKey = SettingsDB.get('notionApiKey', '');
  const dbId = SettingsDB.get('notionDbId', '');
  if (!apiKey) { showToast('请先在 🔗 Notion 同步 页面填写 API Key'); navigateTo('notion'); return; }
  if (!dbId) {
    showToast('请先填写「笔记数据库 ID」，或先在设置页点「同步所有随笔到 Notion」以创建库');
    navigateTo('notion'); return;
  }

  showToast('⏳ 正在从 Notion 拉取笔记...');
  try {
    const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}`);
    if (!dbRes.ok) {
      const err = await dbRes.json().catch(() => ({}));
      showToast(`❌ 数据库读取失败：${err.message || dbRes.status}`);
      return;
    }
    const dbInfo = await dbRes.json();
    const props = dbInfo.properties || {};
    const titleKey = Object.keys(props).find(k => props[k].type === 'title') || '名称';
    const typeKey = Object.keys(props).find(k => props[k].type === 'select');
    const tagsKey = Object.keys(props).find(k => props[k].type === 'multi_select' && k !== '文案标签');
    const contentKey = Object.keys(props).find(k => props[k].type === 'rich_text' && k !== '文案标签');
    const platformKey = props['发布平台'] ? '发布平台' : null;
    const copyTagsKey = props['文案标签'] ? '文案标签' : null;

    let pages = [], startCursor = undefined;
    do {
      const qRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST',
        body: JSON.stringify(startCursor ? { start_cursor: startCursor } : {})
      });
      const qData = await qRes.json();
      if (!qRes.ok) throw new Error(qData.message || 'query failed');
      pages = pages.concat(qData.results || []);
      startCursor = qData.has_more ? qData.next_cursor : undefined;
    } while (startCursor);

    const localNotes = await NoteDB.getAll();
    let added = 0, updated = 0, skippedPdf = 0;
    for (const page of pages) {
      const titleArr = page.properties?.[titleKey]?.title || [];
      const title = titleArr.map(t => t.plain_text).join('') || '(无标题)';
      const type = mapNotionTypeToLocal(page.properties?.[typeKey]?.select?.name || 'essay');
      if (type === 'pdf') { skippedPdf++; continue; }
      const tags = (tagsKey ? (page.properties?.[tagsKey]?.multi_select || []) : []).map(t => t.name).filter(Boolean);
      const platform = platformKey ? (page.properties?.[platformKey]?.select?.name || '') : '';
      const copyTags = copyTagsKey ? (page.properties?.[copyTagsKey]?.multi_select || []).map(t => t.name).filter(Boolean) : [];
      let content = '';
      if (contentKey) content = (page.properties?.[contentKey]?.rich_text || []).map(t => t.plain_text).join('');

      const existing = localNotes.find(n => n.notionId === page.id);
      if (existing) {
        existing.title = title;
        existing.type = type;
        existing.tags = tags;
        existing.platform = type === 'copy' ? platform : '';
        existing.copyTags = type === 'copy' ? copyTags : [];
        if (content) existing.content = content;
        existing.notionId = page.id;
        await NoteDB.update(existing); updated++;
      } else {
        await NoteDB.add({
          title, type, content: content || '',
          tags, category: '',
          platform: type === 'copy' ? platform : '',
          copyTags: type === 'copy' ? copyTags : [],
          source: '', summary: '', quotes: '',
          notionId: page.id
        });
        added++;
      }
    }
    let msg = `✅ 已从 Notion 同步笔记：新增 ${added}，更新 ${updated}`;
    if (skippedPdf) msg += `（PDF 类 ${skippedPdf} 条已在小库以 PDF 模块管理，已跳过）`;
    showToast(msg);
    if (typeof renderNotesList === 'function') renderNotesList();
    if (typeof renderDashboard === 'function') renderDashboard();
  } catch (err) {
    showToast(`❌ 同步失败：${err.message}`);
  }
}

// 从独立的「文案数据库」一键拉取文案到小库（每条强制 type=copy）
async function syncCopyFromNotion() {
  const apiKey = SettingsDB.get('notionApiKey', '');
  const dbId = SettingsDB.get('notionCopyDbId', '');
  if (!apiKey) { showToast('请先在 🔗 Notion 同步 页面填写 API Key'); navigateTo('notion'); return; }
  if (!dbId) { showToast('请先在 🔗 Notion 同步 页面填写「📋 文案数据库 ID」'); navigateTo('notion'); return; }

  showToast('⏳ 正在从 Notion 拉取文案...');
  try {
    const dbRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}`);
    if (!dbRes.ok) {
      const err = await dbRes.json().catch(() => ({}));
      showToast(`❌ 文案数据库读取失败：${err.message || dbRes.status}`);
      return;
    }
    const dbInfo = await dbRes.json();
    const props = dbInfo.properties || {};
    const titleKey = Object.keys(props).find(k => props[k].type === 'title') || '名称';
    const contentKey = Object.keys(props).find(k => props[k].type === 'rich_text') || null;
    const platformKey = props['发布平台'] ? '发布平台'
      : (Object.keys(props).find(k => props[k].type === 'select') || null);
    const copyTagsKey = props['文案标签'] ? '文案标签'
      : (Object.keys(props).find(k => props[k].type === 'multi_select') || null);

    let pages = [], startCursor = undefined;
    do {
      const qRes = await notionFetch(`https://api.notion.com/v1/databases/${dbId}/query`, {
        method: 'POST',
        body: JSON.stringify(startCursor ? { start_cursor: startCursor } : {})
      });
      const qData = await qRes.json();
      if (!qRes.ok) throw new Error(qData.message || 'query failed');
      pages = pages.concat(qData.results || []);
      startCursor = qData.has_more ? qData.next_cursor : undefined;
    } while (startCursor);

    const localNotes = await NoteDB.getAll();
    let added = 0, updated = 0;
    for (const page of pages) {
      const titleArr = page.properties?.[titleKey]?.title || [];
      const title = titleArr.map(t => t.plain_text).join('') || '(无标题)';
      const platform = platformKey ? (page.properties?.[platformKey]?.select?.name || '') : '';
      const copyTags = copyTagsKey ? (page.properties?.[copyTagsKey]?.multi_select || []).map(t => t.name).filter(Boolean) : [];
      let content = '';
      if (contentKey) content = (page.properties?.[contentKey]?.rich_text || []).map(t => t.plain_text).join('');

      const existing = localNotes.find(n => n.notionId === page.id);
      if (existing) {
        existing.title = title;
        existing.type = 'copy';
        existing.platform = platform;
        existing.copyTags = copyTags;
        if (content) existing.content = content;
        existing.notionId = page.id;
        await NoteDB.update(existing); updated++;
      } else {
        await NoteDB.add({
          title, type: 'copy', content: content || '',
          tags: [], category: '',
          platform, copyTags,
          source: '', summary: '', quotes: '',
          notionId: page.id
        });
        added++;
      }
    }
    showToast(`✅ 已从 Notion 拉取文案：新增 ${added}，更新 ${updated}`);
    if (typeof renderNotesList === 'function') renderNotesList();
    if (typeof renderDashboard === 'function') renderDashboard();
  } catch (err) {
    showToast(`❌ 同步失败：${err.message}`);
  }
}

// ===== 数据导入导出 =====
async function exportAllData() {
  const [categories, pdfs, notes, memos, journals] = await Promise.all([
    CategoryDB.getAll(),
    PdfDB.getAll(),
    NoteDB.getAll(),
    MemoDB.getAll(),
    JournalDB.getAll()
  ]);

  // 导出时排除PDF二进制数据以减小体积
  const exportData = {
    version: '1.0',
    exportTime: new Date().toISOString(),
    categories,
    pdfs: pdfs.map(p => ({ ...p, data: '[PDF_DATA_EXCLUDED]', _hasData: true })),
    notes,
    memos,
    journals,
    settings: {
      theme: SettingsDB.get('theme'),
      fontSize: SettingsDB.get('fontSize'),
    }
  };

  const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `knowledge-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('✅ 数据已导出（PDF文件需单独备份）');
}

async function importAllData(e) {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (data.categories) {
      for (const cat of data.categories) {
        delete cat.id;
        await CategoryDB.add(cat);
      }
    }
    if (data.notes) {
      for (const note of data.notes) {
        delete note.id;
        await NoteDB.add(note);
      }
    }
    if (data.memos) {
      for (const memo of data.memos) {
        delete memo.id;
        await MemoDB.add(memo);
      }
    }
    if (data.journals) {
      for (const j of data.journals) {
        delete j.id;
        await JournalDB.add(j);
      }
    }

    showToast(`✅ 数据导入成功！`);
    renderAll();
  } catch (err) {
    showToast('❌ 导入失败：文件格式不正确');
  }
  e.target.value = '';
}

function confirmClearData() {
  if (confirm('⚠️ 确定要清空所有数据吗？此操作不可恢复！')) {
    if (confirm('再次确认：真的要全部删除吗？建议先导出备份。')) {
      clearAllData();
    }
  }
}

async function clearAllData() {
  const tx = db.transaction(['categories', 'pdfs', 'notes', 'memos', 'journals', 'secrets'], 'readwrite');
  tx.objectStore('categories').clear();
  tx.objectStore('pdfs').clear();
  tx.objectStore('notes').clear();
  tx.objectStore('memos').clear();
  tx.objectStore('journals').clear();

  await new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });

  showToast('🗑️ 所有数据已清空');
  await initDefaultCategories();
  renderAll();
}

// ===== 工具函数 =====
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 2500);
}

function escapeHtml(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function stripHtml(html) {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || div.innerText || '';
}

function formatDate(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;

  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
}

function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${bytes.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function animateNumber(elementId, target) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  const duration = 500;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (target - start) * eased);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

// ===== 生活攻略（碎片 TIPS 收集） =====
function renderTipsFilterBar() {
  const bar = document.getElementById('tips-filter-bar');
  if (!bar) return;
  const chips = [{ key: 'all', emoji: '🗂️', name: '全部' }].concat(
    BIG_CATEGORIES.map(b => ({ key: b.key, emoji: b.emoji, name: b.name }))
  );
  bar.innerHTML = chips.map(c => `
    <button class="filter-chip ${AppState.tipsFilter === c.key ? 'active' : ''}" data-big="${c.key}">${c.emoji} ${c.name}</button>
  `).join('');
  bar.querySelectorAll('.filter-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#tips-filter-bar .filter-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.tipsFilter = chip.dataset.big;
      renderTips();
    });
  });
}

async function renderTips() {
  await renderTipsFilterBar();
  let tips;
  if (AppState.tipsFilter && AppState.tipsFilter !== 'all') {
    tips = await TipsDB.getByBigCategory(AppState.tipsFilter);
  } else {
    tips = await TipsDB.getAll();
  }
  tips.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  const container = document.getElementById('tips-list');
  if (tips.length === 0) {
    container.innerHTML = `
      <div class="tip-empty">
        <div style="font-size:48px;margin-bottom:12px">💡</div>
        <p>还没有攻略</p>
        <p style="font-size:var(--font-size-xs);margin-top:4px">刷到好用的小技巧，点「+ 收一条」存进来吧～</p>
      </div>`;
    return;
  }

  container.innerHTML = tips.map(t => {
    const big = BIG_CATEGORIES.find(b => b.key === t.bigCategory) || { emoji: '💡', name: '未分类', color: '#fce7f3' };
    const imgs = (t.images || []).slice(0, 3).map(src => `<img src="${src}" class="tip-thumb" alt="攻略图片">`).join('');
    const tags = (t.tags || []).map(tag => `<span class="tip-tag">#${escapeHtml(tag)}</span>`).join('');
    const preview = (t.content ? stripHtml(t.content) : '').substring(0, 140);
    return `
      <div class="tip-card" style="--tip-color:${big.color}">
        <div class="tip-card-head">
          <span class="tip-cat-badge">${big.emoji} ${big.name}</span>
          ${t.category ? `<span class="tip-subcat">${escapeHtml(t.category)}</span>` : ''}
        </div>
        <div class="tip-card-title">${escapeHtml(t.title || '无标题')}</div>
        ${imgs ? `<div class="tip-card-imgs">${imgs}</div>` : ''}
        ${preview ? `<div class="tip-card-content">${escapeHtml(preview)}</div>` : ''}
        <div class="tip-card-footer">
          <span class="tip-date">${formatDate(t.createdAt)}</span>
          <div class="tip-tags">${tags}</div>
          <div class="tip-card-actions">
            <button class="tip-action" onclick="openTipEditor('${t.id}')" title="编辑">✏️</button>
            <button class="tip-action" onclick="deleteTip('${t.id}')" title="删除">🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function openTipEditor(id = null, preset = null) {
  AppState.editingTipId = id;
  AppState.tipImages = [];
  const modal = document.getElementById('tip-editor-modal');
  modal.classList.remove('hidden');

  // 填充大分类下拉
  const bigSel = document.getElementById('tip-bigcat-select');
  if (bigSel && bigSel.options.length === 0) {
    bigSel.innerHTML = BIG_CATEGORIES.map(b => `<option value="${b.key}">${b.emoji} ${b.name}</option>`).join('');
  }

  document.getElementById('tip-editor-status').textContent = id ? '已保存' : '新攻略';
  document.getElementById('tip-title-input').value = '';
  document.getElementById('tip-subcat-input').value = '';
  document.getElementById('tip-tags-input').value = '';
  document.getElementById('tip-editor').innerHTML = '';
  document.getElementById('tip-image-preview').innerHTML = '';

  if (id) {
    TipsDB.get(id).then(t => {
      if (!t) return;
      document.getElementById('tip-title-input').value = t.title || '';
      if (bigSel) bigSel.value = t.bigCategory || 'food';
      document.getElementById('tip-subcat-input').value = t.category || '';
      document.getElementById('tip-tags-input').value = (t.tags || []).join(', ');
      document.getElementById('tip-editor').innerHTML = t.content || '';
      AppState.tipImages = t.images || [];
      renderTipImagePreview();
    });
  } else if (preset) {
    document.getElementById('tip-title-input').value = preset.title || '';
    document.getElementById('tip-editor').innerHTML = preset.content || '';
    if (preset.bigCategory && bigSel) bigSel.value = preset.bigCategory;
  }
  setTimeout(() => document.getElementById('tip-title-input').focus(), 100);
}

function closeTipEditor() {
  document.getElementById('tip-editor-modal').classList.add('hidden');
  AppState.editingTipId = null;
  AppState.tipImages = [];
}

function handleTipImages(e) {
  const files = Array.from(e.target.files || []);
  files.forEach(file => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      AppState.tipImages.push(ev.target.result);
      renderTipImagePreview();
    };
    reader.readAsDataURL(file);
  });
  e.target.value = '';
}

function renderTipImagePreview() {
  const prev = document.getElementById('tip-image-preview');
  if (!prev) return;
  prev.innerHTML = AppState.tipImages.map((src, i) => `
    <div class="tip-img-item">
      <img src="${src}" alt="攻略图片${i + 1}">
      <button class="tip-img-remove" type="button" onclick="removeTipImage(${i})" title="移除">✕</button>
    </div>
  `).join('');
}

function removeTipImage(index) {
  AppState.tipImages.splice(index, 1);
  renderTipImagePreview();
}

async function saveTip() {
  const title = document.getElementById('tip-title-input').value.trim();
  const bigCategory = document.getElementById('tip-bigcat-select').value || 'food';
  const category = document.getElementById('tip-subcat-input').value.trim();
  const content = document.getElementById('tip-editor').innerHTML;
  const tagsRaw = document.getElementById('tip-tags-input').value.trim();
  const tags = tagsRaw ? tagsRaw.split(/[,，]/).map(t => t.trim()).filter(Boolean) : [];

  if (!title && !stripHtml(content).trim()) {
    showToast('写点什么再保存吧～');
    return;
  }

  const data = {
    id: AppState.editingTipId || undefined,
    title: title || '无标题',
    bigCategory,
    category,
    images: AppState.tipImages,
    content,
    tags,
  };

  if (AppState.editingTipId) {
    await TipsDB.update(data);
    showToast('✅ 攻略已更新');
  } else {
    await TipsDB.add(data);
    showToast('✅ 攻略已收藏');
  }
  closeTipEditor();
  renderTips();
  renderDashboard();
}

async function deleteTip(id) {
  if (!confirm('确定删除这条攻略吗？')) return;
  await TipsDB.delete(id);
  showToast('🗑️ 攻略已删除');
  renderTips();
  renderDashboard();
}

// ===== PDF 高亮收集系统 =====
function toggleHighlightPanel() {
  const panel = document.getElementById('pdf-highlight-panel');
  const btn = document.getElementById('viewer-highlight-toggle');
  if (panel.classList.contains('hidden')) {
    panel.classList.remove('hidden');
    btn.classList.add('active');
    btn.textContent = '📝';
    renderHighlightList();
  } else {
    panel.classList.add('hidden');
    btn.classList.remove('active');
    btn.textContent = '✨';
  }
}

function saveHighlight() {
  const input = document.getElementById('highlight-text-input');
  const text = input.value.trim();
  if (!text) { showToast('请输入或粘贴要收藏的文字'); return; }
  AppState.pdfHighlights.push({
    id: Date.now().toString(36),
    text,
    createdAt: Date.now()
  });
  input.value = '';
  renderHighlightList();
  showToast('✅ 已存入高亮收藏夹');
}

function renderHighlightList() {
  const list = document.getElementById('highlight-list');
  const countEl = document.getElementById('highlight-count');
  const highlights = AppState.pdfHighlights || [];
  countEl.textContent = `${highlights.length} 条`;

  if (highlights.length === 0) {
    list.innerHTML = `<div class="highlight-empty">还没有高亮内容～<br><small>选中 PDF 文字，复制后粘贴到这里</small></div>`;
    return;
  }

  list.innerHTML = highlights.map(h => `
    <div class="highlight-item">
      <div class="highlight-text">${escapeHtml(h.text)}</div>
      <div class="highlight-item-actions">
        <button class="btn btn-outline btn-sm" onclick="convertHighlightToTip('${h.id}')">💡 → 攻略</button>
        <button class="icon-btn" onclick="removeHighlight('${h.id}')" title="删除">✕</button>
      </div>
    </div>
  `).join('');
}

function removeHighlight(id) {
  AppState.pdfHighlights = (AppState.pdfHighlights || []).filter(h => h.id !== id);
  renderHighlightList();
}

function convertHighlightToTip(id) {
  const h = (AppState.pdfHighlights || []).find(x => x.id === id);
  if (!h) return;
  openTipEditor(null, { title: h.text.substring(0, 30), content: h.text, bigCategory: 'tech' });
}

function collectAllHighlights() {
  const highlights = AppState.pdfHighlights || [];
  if (highlights.length === 0) { showToast('还没有高亮内容'); return; }
  // 把所有高亮合并为一条攻略
  const allText = highlights.map(h => `• ${h.text}`).join('\n');
  openTipEditor(null, { title: `来自 ${document.getElementById('viewer-title').textContent} 的高亮`, content: allText, bigCategory: 'tech' });
  showToast(`已将 ${highlights.length} 条高亮带入攻略编辑器 💡`);
}

// 从当前预览的 PDF 一键收入攻略
async function collectFromCurrentPdf() {
  const id = AppState.currentPdfId;
  if (!id) { showToast('没有正在预览的 PDF'); return; }
  const pdf = await PdfDB.get(id);
  if (!pdf) return;

  // 如果有高亮，优先带高亮；否则带标题和备注
  const highlights = AppState.pdfHighlights || [];
  let content = '';
  if (highlights.length > 0) {
    content = highlights.map(h => `• ${h.text}`).join('\n');
  } else {
    content = pdf.note ? escapeHtml(pdf.note).replace(/\n/g, '<br>') : '';
  }

  openTipEditor(null, {
    title: pdf.title,
    content,
    bigCategory: 'tech'
  });
  showToast(highlights.length > 0
    ? `已把 ${highlights.length} 条高亮带到攻略编辑器 💡`
    : '已带到攻略编辑器，挑重点存下来 💡');
}

// ===== 小秘密（加密存储） =====
const SECRET_SALT_KEY = 'kb_secret_salt';

function getSecretSalt() {
  let salt = SettingsDB.get(SECRET_SALT_KEY);
  if (!salt) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    salt = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    SettingsDB.set(SECRET_SALT_KEY, salt);
  }
  return salt;
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}
function b64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deriveSecretKey(passphrase, salt) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptSecretText(plainText, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder().encode(plainText);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc);
  return { iv: bufToB64(iv), ct: bufToB64(ct) };
}
async function decryptSecretText(obj, key) {
  const iv = b64ToBuf(obj.iv);
  const ct = b64ToBuf(obj.ct);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}

function secretCryptoReady() {
  if (!window.crypto || !crypto.subtle) {
    showToast('当前环境不支持加密，请用 https 或 localhost 访问');
    return false;
  }
  return true;
}

async function unlockSecrets() {
  if (!secretCryptoReady()) return;
  const pass = document.getElementById('secret-pass-input').value;
  if (!pass) { showToast('请输入主密码'); return; }
  const hasData = (await SecretDB.getCount()) > 0;
  let key;
  try {
    key = await deriveSecretKey(pass, getSecretSalt());
  } catch (e) { showToast('密码处理失败'); return; }
  if (hasData) {
    const all = await SecretDB.getAll();
    try {
      await decryptSecretText({ iv: all[0].iv, ct: all[0].ct }, key);
    } catch (e) {
      showToast('🔒 主密码不正确');
      return;
    }
  }
  AppState.secretKey = key;
  AppState.secretUnlocked = true;
  enterSecretMode();
}

function enterSecretMode() {
  document.getElementById('secret-lock-screen').classList.add('hidden');
  document.getElementById('secret-list-wrap').classList.remove('hidden');
  document.getElementById('lock-secret-btn').classList.remove('hidden');
  renderSecretsList();
}

function lockSecrets() {
  AppState.secretKey = null;
  AppState.secretUnlocked = false;
  document.getElementById('secret-lock-screen').classList.remove('hidden');
  document.getElementById('secret-list-wrap').classList.add('hidden');
  document.getElementById('lock-secret-btn').classList.add('hidden');
  document.getElementById('secret-pass-input').value = '';
  showToast('🔒 已上锁');
}

function prepareSecretsPage() {
  const lock = document.getElementById('secret-lock-screen');
  const list = document.getElementById('secret-list-wrap');
  const lockBtn = document.getElementById('lock-secret-btn');
  if (AppState.secretUnlocked) {
    enterSecretMode();
  } else {
    lock.classList.remove('hidden');
    list.classList.add('hidden');
    lockBtn.classList.add('hidden');
    setTimeout(() => document.getElementById('secret-pass-input').focus(), 200);
  }
}

async function renderSecretsList() {
  if (!AppState.secretUnlocked) return;
  const secrets = await SecretDB.getAll();
  secrets.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  const container = document.getElementById('secret-list');
  if (secrets.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">🔒 还没有小秘密，点「+ 新建秘密」藏点东西吧～</div>';
    return;
  }
  const icons = { password: '🔑', text: '📝', image: '🖼️' };
  container.innerHTML = secrets.map(s => `
    <div class="secret-card" onclick="openSecretView('${s.id}')">
      <span class="secret-card-icon">${icons[s.type] || '🔒'}</span>
      <div class="secret-card-body">
        <div class="secret-card-title">${escapeHtml(s.title || '未命名')}</div>
        <div class="secret-card-sub">${secretTypeLabel(s.type)} · ${formatDate(s.updatedAt || s.createdAt)}</div>
      </div>
      <button class="icon-btn" onclick="event.stopPropagation();deleteSecret('${s.id}')" title="删除">🗑️</button>
    </div>
  `).join('');
}

function secretTypeLabel(t) { return { password: '账号密码', text: '文字', image: '图片' }[t] || '秘密'; }

function openSecretModal() {
  if (!AppState.secretUnlocked) { showToast('请先解锁'); return; }
  AppState.currentSecretId = null;
  document.getElementById('secret-title-input').value = '';
  document.getElementById('secret-site-input').value = '';
  document.getElementById('secret-account-input').value = '';
  document.getElementById('secret-password-input').value = '';
  document.getElementById('secret-text-input').value = '';
  document.getElementById('secret-note-input').value = '';
  document.getElementById('secret-image-input').value = '';
  document.getElementById('secret-image-preview').innerHTML = '';
  document.getElementById('secret-type-select').value = 'password';
  toggleSecretTypeFields('password');
  document.getElementById('secret-modal').classList.remove('hidden');
}
function closeSecretModal() { document.getElementById('secret-modal').classList.add('hidden'); }

function toggleSecretTypeFields(type) {
  document.getElementById('secret-fields-password').classList.toggle('hidden', type !== 'password');
  document.getElementById('secret-fields-text').classList.toggle('hidden', type !== 'text');
  document.getElementById('secret-fields-image').classList.toggle('hidden', type !== 'image');
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

async function saveSecret() {
  if (!AppState.secretUnlocked || !AppState.secretKey) { showToast('请先解锁'); return; }
  if (!secretCryptoReady()) return;
  const type = document.getElementById('secret-type-select').value;
  const title = document.getElementById('secret-title-input').value.trim() || '未命名';
  const note = document.getElementById('secret-note-input').value.trim();
  let payload = {};
  if (type === 'password') {
    payload = {
      site: document.getElementById('secret-site-input').value.trim(),
      account: document.getElementById('secret-account-input').value.trim(),
      password: document.getElementById('secret-password-input').value,
    };
  } else if (type === 'text') {
    payload = { text: document.getElementById('secret-text-input').value };
  } else if (type === 'image') {
    const fileInput = document.getElementById('secret-image-input');
    if (!fileInput.files || !fileInput.files[0]) { showToast('请选择一张图片'); return; }
    payload = { image: await fileToDataUrl(fileInput.files[0]) };
  }
  const enc = await encryptSecretText(JSON.stringify(payload), AppState.secretKey);
  const secretData = {
    id: AppState.currentSecretId || undefined,
    type, title, note,
    iv: enc.iv, ct: enc.ct,
    createdAt: Date.now(), updatedAt: Date.now(),
  };
  if (AppState.currentSecretId) { await SecretDB.update(secretData); showToast('✅ 已更新'); }
  else { await SecretDB.add(secretData); showToast('✅ 已加密保存'); }
  closeSecretModal();
  renderSecretsList();
}

async function openSecretView(id) {
  if (!AppState.secretKey) { showToast('请先解锁'); return; }
  const s = await SecretDB.get(id);
  if (!s) return;
  let payload;
  try { payload = JSON.parse(await decryptSecretText({ iv: s.iv, ct: s.ct }, AppState.secretKey)); }
  catch (e) { showToast('解密失败，可能主密码不对'); return; }
  let body = '';
  if (s.type === 'password') {
    body = `
      <div class="secret-detail-row"><span>网站/平台</span><b>${escapeHtml(payload.site || '-')}</b></div>
      <div class="secret-detail-row"><span>账号</span><b>${escapeHtml(payload.account || '-')}</b></div>
      <div class="secret-detail-row"><span>密码</span><b class="secret-copy" onclick="copyText('${escapeHtml(payload.password || '')}')">${escapeHtml(payload.password || '-')} 📋</b></div>`;
  } else if (s.type === 'text') {
    body = `<div class="secret-detail-text">${escapeHtml(payload.text || '')}</div>`;
  } else if (s.type === 'image') {
    body = `<img src="${payload.image}" class="secret-detail-image" alt="秘密图片">`;
  }
  showSecretDetail(s, body);
}

function showSecretDetail(s, bodyHtml) {
  const wrap = document.getElementById('secret-detail-modal') || createSecretDetailModal();
  document.getElementById('secret-detail-title').textContent = s.title || '未命名';
  document.getElementById('secret-detail-body').innerHTML = bodyHtml + (s.note ? `<div class="secret-detail-note">📝 ${escapeHtml(s.note)}</div>` : '');
  wrap.classList.remove('hidden');
}
function createSecretDetailModal() {
  const div = document.createElement('div');
  div.id = 'secret-detail-modal';
  div.className = 'modal hidden';
  div.innerHTML = `<div class="modal-overlay"></div><div class="modal-content"><div class="editor-header"><div class="editor-actions-left"><button class="icon-btn" onclick="closeSecretDetail()" title="返回">← 返回</button></div><span class="editor-status">🔒 已解密</span></div><h3 id="secret-detail-title"></h3><div id="secret-detail-body" class="secret-detail-body"></div></div>`;
  document.getElementById('app').appendChild(div);
  return div;
}
function closeSecretDetail() { document.getElementById('secret-detail-modal')?.classList.add('hidden'); }

function copyText(t) {
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => showToast('已复制')).catch(() => {});
  else showToast(t);
}

async function copyNoteContent(id) {
  const note = await NoteDB.get(id);
  if (note) copyText(stripHtml(note.content || ''));
}

async function deleteSecret(id) {
  if (!confirm('确定删除这个小秘密吗？')) return;
  await SecretDB.delete(id);
  showToast('🗑️ 已删除');
  renderSecretsList();
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function openProfileModal() {
  const modal = document.getElementById('profile-modal');
  modal.classList.remove('hidden');
  const avatar = SettingsDB.get('avatar', '');
  AppState.tempAvatar = avatar;
  const preview = document.getElementById('profile-avatar-preview');
  if (avatar) {
    preview.src = avatar;
  } else {
    preview.src = '';
  }
}

function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    AppState.tempAvatar = ev.target.result;
    const preview = document.getElementById('profile-avatar-preview');
    preview.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  e.target.value = '';
}

function saveProfile() {
  if (AppState.tempAvatar) SettingsDB.set('avatar', AppState.tempAvatar);
  applyProfileUI();
  closeProfileModal();
  showToast('✅ 头像已保存');
}

function closeProfileModal() {
  document.getElementById('profile-modal').classList.add('hidden');
}

// 把已保存的头像应用到侧边栏 + 设置页
function applyProfileUI() {
  const avatar = SettingsDB.get('avatar', '');

  // 侧边栏头像（只保留一个 img）
  const sImg = document.getElementById('sidebar-avatar-img');
  if (sImg) {
    if (avatar) {
      sImg.src = avatar;
    } else {
      sImg.src = '';
    }
  }

  // 设置页头像
  const setImg = document.getElementById('settings-avatar');
  if (setImg) {
    if (avatar) {
      setImg.src = avatar;
    } else {
      setImg.src = '';
    }
  }
}
