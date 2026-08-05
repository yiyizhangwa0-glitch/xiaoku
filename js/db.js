/* ============================================
   ✨ 我的知识库 - 数据库层 (IndexedDB)
   ============================================ */

const DB_NAME = 'MyKnowledgeBase';
const DB_VERSION = 4;

let db = null;

// 初始化数据库
function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const database = event.target.result;

      // 分类表
      if (!database.objectStoreNames.contains('categories')) {
        const catStore = database.createObjectStore('categories', { keyPath: 'id' });
        catStore.createIndex('name', 'name', { unique: false });
      }

      // PDF文档表
      if (!database.objectStoreNames.contains('pdfs')) {
        const pdfStore = database.createObjectStore('pdfs', { keyPath: 'id' });
        pdfStore.createIndex('categoryId', 'categoryId', { unique: false });
        pdfStore.createIndex('createdAt', 'createdAt', { unique: false });
        pdfStore.createIndex('title', 'title', { unique: false });
      }

      // 笔记/随笔表
      if (!database.objectStoreNames.contains('notes')) {
        const noteStore = database.createObjectStore('notes', { keyPath: 'id' });
        noteStore.createIndex('type', 'type', { unique: false });
        noteStore.createIndex('createdAt', 'createdAt', { unique: false });
        noteStore.createIndex('title', 'title', { unique: false });
      }

      // 备忘录表
      if (!database.objectStoreNames.contains('memos')) {
        const memoStore = database.createObjectStore('memos', { keyPath: 'id' });
        memoStore.createIndex('done', 'done', { unique: false });
        memoStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // 待办清单表
      if (!database.objectStoreNames.contains('todos')) {
        const todoStore = database.createObjectStore('todos', { keyPath: 'id' });
        todoStore.createIndex('done', 'done', { unique: false });
        todoStore.createIndex('createdAt', 'createdAt', { unique: false });
        todoStore.createIndex('dueDate', 'dueDate', { unique: false });
      }

      // 日记表（晨间日记/感恩日记/情感收集箱/复盘库）
      if (!database.objectStoreNames.contains('journals')) {
        const journalStore = database.createObjectStore('journals', { keyPath: 'id' });
        journalStore.createIndex('module', 'module', { unique: false });
        journalStore.createIndex('date', 'date', { unique: false });
        journalStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // 生活攻略（碎片TIPS收集）表
      if (!database.objectStoreNames.contains('tips')) {
        const tipStore = database.createObjectStore('tips', { keyPath: 'id' });
        tipStore.createIndex('bigCategory', 'bigCategory', { unique: false });
        tipStore.createIndex('category', 'category', { unique: false });
        tipStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // 小秘密（加密存储）表
      if (!database.objectStoreNames.contains('secrets')) {
        const secretStore = database.createObjectStore('secrets', { keyPath: 'id' });
        secretStore.createIndex('createdAt', 'createdAt', { unique: false });
        secretStore.createIndex('type', 'type', { unique: false });
      }
    };
  });
}

// ===== 通用操作 =====
function dbOperation(storeName, mode, callback) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const result = callback(store);
    if (result instanceof IDBRequest) {
      result.onsuccess = () => resolve(result.result);
      result.onerror = () => reject(result.error);
    } else {
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
    }
  });
}

// 生成唯一ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// ===== 分类操作 =====
const CategoryDB = {
  getAll() {
    return dbOperation('categories', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('categories', 'readonly', store => store.get(id));
  },
  add(category) {
    category.id = category.id || generateId();
    category.createdAt = category.createdAt || Date.now();
    return dbOperation('categories', 'readwrite', store => store.add(category));
  },
  update(category) {
    return dbOperation('categories', 'readwrite', store => store.put(category));
  },
  delete(id) {
    return dbOperation('categories', 'readwrite', store => store.delete(id));
  },
  getCount() {
    return dbOperation('categories', 'readonly', store => store.count());
  }
};

// ===== PDF操作 =====
const PdfDB = {
  getAll() {
    return dbOperation('pdfs', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('pdfs', 'readonly', store => store.get(id));
  },
  getByCategory(categoryId) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('pdfs', 'readonly');
      const store = tx.objectStore('pdfs');
      const index = store.index('categoryId');
      const request = index.getAll(categoryId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  getRecent(limit = 5) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('pdfs', 'readonly');
      const store = tx.objectStore('pdfs');
      const index = store.index('createdAt');
      const request = index.openCursor(null, 'prev');
      const results = [];
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },
  add(pdfData) {
    pdfData.id = pdfData.id || generateId();
    pdfData.createdAt = pdfData.createdAt || Date.now();
    return dbOperation('pdfs', 'readwrite', store => store.add(pdfData));
  },
  update(pdfData) {
    return dbOperation('pdfs', 'readwrite', store => store.put(pdfData));
  },
  delete(id) {
    return dbOperation('pdfs', 'readwrite', store => store.delete(id));
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('pdfs', 'readonly');
      const store = tx.objectStore('pdfs');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(pdf =>
          (pdf.title && pdf.title.toLowerCase().includes(q)) ||
          (pdf.tags && pdf.tags.some(t => t.toLowerCase().includes(q))) ||
          (pdf.note && pdf.note.toLowerCase().includes(q))
        );
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('pdfs', 'readonly', store => store.count());
  }
};

// ===== 笔记操作 =====
const NoteDB = {
  getAll() {
    return dbOperation('notes', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('notes', 'readonly', store => store.get(id));
  },
  getByType(type) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('notes', 'readonly');
      const store = tx.objectStore('notes');
      const index = store.index('type');
      const request = index.getAll(type);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  getRecent(limit = 5) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('notes', 'readonly');
      const store = tx.objectStore('notes');
      const index = store.index('createdAt');
      const request = index.openCursor(null, 'prev');
      const results = [];
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },
  add(noteData) {
    noteData.id = noteData.id || generateId();
    noteData.createdAt = noteData.createdAt || Date.now();
    noteData.updatedAt = Date.now();
    return dbOperation('notes', 'readwrite', store => store.add(noteData));
  },
  update(noteData) {
    noteData.updatedAt = Date.now();
    return dbOperation('notes', 'readwrite', store => store.put(noteData));
  },
  delete(id) {
    return dbOperation('notes', 'readwrite', store => store.delete(id));
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('notes', 'readonly');
      const store = tx.objectStore('notes');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(note =>
          (note.title && note.title.toLowerCase().includes(q)) ||
          (note.content && note.content.toLowerCase().includes(q)) ||
          (note.source && note.source.toLowerCase().includes(q)) ||
          (note.summary && note.summary.toLowerCase().includes(q)) ||
          (note.quotes && note.quotes.toLowerCase().includes(q)) ||
          (note.tags && note.tags.some(t => t.toLowerCase().includes(q))) ||
          (note.platform && note.platform.toLowerCase().includes(q)) ||
          (note.copyTags && note.copyTags.toLowerCase().includes(q))
        );
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('notes', 'readonly', store => store.count());
  }
};

// ===== 备忘录操作 =====
const MemoDB = {
  getAll() {
    return dbOperation('memos', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('memos', 'readonly', store => store.get(id));
  },
  add(memoData) {
    memoData.id = memoData.id || generateId();
    memoData.createdAt = memoData.createdAt || Date.now();
    memoData.done = memoData.done || false;
    return dbOperation('memos', 'readwrite', store => store.add(memoData));
  },
  update(memoData) {
    return dbOperation('memos', 'readwrite', store => store.put(memoData));
  },
  delete(id) {
    return dbOperation('memos', 'readwrite', store => store.delete(id));
  },
  toggleDone(id) {
    return this.get(id).then(memo => {
      memo.done = !memo.done;
      return this.update(memo);
    });
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('memos', 'readonly');
      const store = tx.objectStore('memos');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(memo =>
          memo.text && memo.text.toLowerCase().includes(q)
        );
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('memos', 'readonly', store => store.count());
  }
};

// ===== 待办清单操作 =====
const TodoDB = {
  getAll() {
    return dbOperation('todos', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('todos', 'readonly', store => store.get(id));
  },
  getByDone(done) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('todos', 'readonly');
      const store = tx.objectStore('todos');
      const index = store.index('done');
      const request = index.getAll(done);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  add(todoData) {
    todoData.id = todoData.id || generateId();
    todoData.createdAt = todoData.createdAt || Date.now();
    todoData.done = todoData.done || false;
    return dbOperation('todos', 'readwrite', store => store.add(todoData));
  },
  update(todoData) {
    return dbOperation('todos', 'readwrite', store => store.put(todoData));
  },
  delete(id) {
    return dbOperation('todos', 'readwrite', store => store.delete(id));
  },
  toggleDone(id) {
    return this.get(id).then(todo => {
      todo.done = !todo.done;
      return this.update(todo);
    });
  },
  getCount() {
    return dbOperation('todos', 'readonly', store => store.count());
  }
};

// ===== 日记操作 =====
const JournalDB = {
  getAll() {
    return dbOperation('journals', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('journals', 'readonly', store => store.get(id));
  },
  getByModule(module) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('journals', 'readonly');
      const store = tx.objectStore('journals');
      const index = store.index('module');
      const request = index.getAll(module);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  getRecent(limit = 5) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('journals', 'readonly');
      const store = tx.objectStore('journals');
      const index = store.index('createdAt');
      const request = index.openCursor(null, 'prev');
      const results = [];
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },
  add(journalData) {
    journalData.id = journalData.id || generateId();
    journalData.createdAt = journalData.createdAt || Date.now();
    journalData.updatedAt = Date.now();
    return dbOperation('journals', 'readwrite', store => store.add(journalData));
  },
  update(journalData) {
    journalData.updatedAt = Date.now();
    return dbOperation('journals', 'readwrite', store => store.put(journalData));
  },
  delete(id) {
    return dbOperation('journals', 'readwrite', store => store.delete(id));
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('journals', 'readonly');
      const store = tx.objectStore('journals');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(j =>
          (j.title && j.title.toLowerCase().includes(q)) ||
          (j.content && stripHtml(j.content).toLowerCase().includes(q)) ||
          (j.tags && j.tags.some(t => t.toLowerCase().includes(q)))
        );
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('journals', 'readonly', store => store.count());
  }
};

// ===== 生活攻略（碎片 TIPS 收集）操作 =====
const TipsDB = {
  getAll() {
    return dbOperation('tips', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('tips', 'readonly', store => store.get(id));
  },
  getByBigCategory(bigCat) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tips', 'readonly');
      const store = tx.objectStore('tips');
      const index = store.index('bigCategory');
      const request = index.getAll(bigCat);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  getByCategory(category) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tips', 'readonly');
      const store = tx.objectStore('tips');
      const index = store.index('category');
      const request = index.getAll(category);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },
  getRecent(limit = 8) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('tips', 'readonly');
      const store = tx.objectStore('tips');
      const index = store.index('createdAt');
      const request = index.openCursor(null, 'prev');
      const results = [];
      request.onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },
  add(tipData) {
    tipData.id = tipData.id || generateId();
    tipData.createdAt = tipData.createdAt || Date.now();
    return dbOperation('tips', 'readwrite', store => store.add(tipData));
  },
  update(tipData) {
    return dbOperation('tips', 'readwrite', store => store.put(tipData));
  },
  delete(id) {
    return dbOperation('tips', 'readwrite', store => store.delete(id));
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('tips', 'readonly');
      const store = tx.objectStore('tips');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(t =>
          (t.title && t.title.toLowerCase().includes(q)) ||
          (t.content && stripHtml(t.content).toLowerCase().includes(q)) ||
          (t.tags && t.tags.some(tag => tag.toLowerCase().includes(q))) ||
          (t.category && t.category.toLowerCase().includes(q))
        );
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('tips', 'readonly', store => store.count());
  }
};

// ===== 小秘密（加密）操作 =====
const SecretDB = {
  getAll() {
    return dbOperation('secrets', 'readonly', store => store.getAll());
  },
  get(id) {
    return dbOperation('secrets', 'readonly', store => store.get(id));
  },
  add(secretData) {
    secretData.id = secretData.id || generateId();
    secretData.createdAt = secretData.createdAt || Date.now();
    secretData.updatedAt = secretData.updatedAt || Date.now();
    return dbOperation('secrets', 'readwrite', store => store.add(secretData));
  },
  update(secretData) {
    secretData.updatedAt = Date.now();
    return dbOperation('secrets', 'readwrite', store => store.put(secretData));
  },
  delete(id) {
    return dbOperation('secrets', 'readwrite', store => store.delete(id));
  },
  search(query) {
    return new Promise((resolve, reject) => {
      const q = query.toLowerCase();
      const tx = db.transaction('secrets', 'readonly');
      const store = tx.objectStore('secrets');
      const request = store.getAll();
      request.onsuccess = () => {
        const all = request.result;
        const filtered = all.filter(s => s.title && s.title.toLowerCase().includes(q));
        resolve(filtered);
      };
      request.onerror = () => reject(request.error);
    });
  },
  getCount() {
    return dbOperation('secrets', 'readonly', store => store.count());
  }
};

// ===== 设置存储（localStorage）=====
const SettingsDB = {
  get(key, defaultValue = null) {
    try {
      const data = localStorage.getItem(`kb_${key}`);
      return data ? JSON.parse(data) : defaultValue;
    } catch { return defaultValue; }
  },
  set(key, value) {
    localStorage.setItem(`kb_${key}`, JSON.stringify(value));
  },
  remove(key) {
    localStorage.removeItem(`kb_${key}`);
  }
};
