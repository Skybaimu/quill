import { reactive, computed, watch, toRaw } from 'vue'
import { logger } from '../utils/logger.js'
import { loadPersistedData, savePersistedData, isTauriEnv } from '../utils/storage.js'

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5)
}

const defaultData = {
  categories: [
    { id: 'c1', name: 'AI 提示词', icon: 'sparkle', pinned: true, order: 0 },
    { id: 'c2', name: '密码 & API Keys', icon: 'key', pinned: false, order: 1 },
    { id: 'c3', name: '想法记录', icon: 'bulb', pinned: false, order: 2 },
    { id: 'c4', name: 'Markdown', icon: 'doc', pinned: false, order: 3 }
  ],
  files: {
    c1: [
      {
        id: 'f1', name: '图像生成提示词', tag: 'Prompt', pinned: true, starred: false,
        order: 0, locked: false, type: 'text', updatedAt: Date.now(),
        blocks: [
          {
            id: 'b1', title: 'Midjourney 基础', collapsed: false, starred: false, order: 0,
            items: [
              { id: 'i1', label: '写实人像', text: 'professional portrait photography, a young woman with natural makeup, soft window light, shallow depth of field, shot on Canon EOS R5, 85mm f/1.4 --ar 3:4 --style raw --s 250', type: 'text' },
              { id: 'i2', label: '产品摄影', text: 'luxury product photography, premium skincare bottle on marble surface, dramatic side lighting, water droplets, dark moody atmosphere --ar 16:9 --style raw', type: 'text' }
            ]
          },
          {
            id: 'b2', title: 'DALL-E 3', collapsed: false, starred: false, order: 1,
            items: [
              { id: 'i3', label: '插画风格', text: 'A whimsical illustration of a cozy coffee shop interior, warm golden lighting, bookshelves lining the walls, a cat sleeping on the counter, soft watercolor style', type: 'text' }
            ]
          }
        ]
      }
    ],
    c2: [
      {
        id: 'f2', name: '服务密钥', tag: 'Secret', pinned: true, starred: false,
        order: 0, locked: true, type: 'text', updatedAt: Date.now(),
        blocks: [
          {
            id: 'b3', title: 'AI 服务', collapsed: false, starred: false, order: 0,
            items: [
              { id: 'i4', label: 'OpenAI', text: 'sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', type: 'text' },
              { id: 'i5', label: 'Anthropic', text: 'sk-ant-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', type: 'text' }
            ]
          }
        ]
      }
    ],
    c3: [
      {
        id: 'f3', name: '产品想法', tag: 'Idea', pinned: false, starred: false,
        order: 0, locked: false, type: 'text', updatedAt: Date.now(),
        blocks: [
          {
            id: 'b4', title: '核心概念', collapsed: false, starred: false, order: 0,
            items: [
              { id: 'i6', label: '目标用户', text: '独立开发者和小团队，需要快速原型和 MVP 工具。\n\n核心痛点：\n- 从想法到产品周期太长\n- 设计和开发脱节', type: 'text' }
            ]
          }
        ]
      }
    ],
    c4: [
      {
        id: 'f4', name: '欢迎使用 Quill 轻量笔记', tag: '指南', pinned: true, starred: true,
        order: 0, locked: false, type: 'markdown', updatedAt: Date.now(),
        content: `# 欢迎来到 Quill 轻量笔记 🚀

Quill 轻量笔记是一款**轻快、优雅、安全**的知识管理与灵感记录工具。

## 💡 为什么要做这个软件？

作为一个经常需要构想产品、设计 UI、甚至用 AI 生图生视频的人，我每天都要处理海量的 **AI 提示词、平台账号、API Key 和灵感碎片**。

以前，我尝试过很多工具：
- **系统自带文本文档**：新建快、无负担。但内容一旦多起来，一长串文本无法折叠，没有标题层级，找个提示词得翻半天，极其痛苦。
- **Word 等文档软件**：虽然能排版，但过于笨重卡顿，不仅慢，还不够清爽极客。
- **专业 Markdown 软件**：功能强大，但对于只是想快速记个点子或存个密码来说，又显得杀鸡用牛刀，不够便携。

**所以我做了 Quill 轻量笔记。** 我想要一个：
> 拥有清晰的大分类，点击分类就能快速建立文件。
> 文件里有充满**空间感与呼吸感**的标题和内容层级。长篇的提示词可以**一键折叠、一键复制**。
> 同时，它必须能**秒开 Markdown 文件**，默认以干净清爽的排版呈现。需要修改时，只需点击“编辑”，双栏对照，所见即所得。

总之，它必须**清爽、干净、简洁、便携，充满设计感。**

## ✨ 核心功能指引

### 1. 内容块管理（最常用）
在非 Markdown 文件中，您的内容会被自动划分为一个个“区块”。
- **折叠与展开**：点击区块左侧的小箭头，轻松收起超长文本。
- **一键复制**：每个区块右上角都有快捷复制按钮。

### 2. 沉浸式 Markdown
- **所见即所得**：默认显示渲染后的优美排版，点击右上角 \`大纲\` 可呼出悬浮目录。
- **双栏编辑**：点击 \`编辑\` 按钮，左侧预览，右侧源码，滚动时双向丝滑同步。

### 3. 文件拖拽与导入
- **外部拖入**：您可以直接将电脑上的 \`.txt\`, \`.md\`, \`.json\`, \`.log\` 文件，甚至是**整个文件夹**拖入软件窗口，它会瞬间为您创建分类并导入内容！

### 4. 隐私与安全
- **局部上锁**：在左侧分类列表右键，可对整个分类“上锁”。
- **防偷窥**：上锁分类下的文件，内容会被强制模糊处理，且拒绝被导出备份。需要验证全局密码后才可查看。

## 🎨 个性化设置

点击左下角的 **头像**，您可以体验：
- **4 种精美主题**：亮色、暗色、护眼（淡绿）、樱花（淡粉）。
- **无极缩放**：提供 4 档全局字体大小，让阅读体验最适合您的屏幕。

---

## 📬 交流与反馈

我是本软件的作者 **Sky白木**。  
如果您在使用中遇到任何问题，或者有任何新的点子和需求，欢迎随时给我发邮件：  
📧 **[skybaimu@gmail.com](mailto:skybaimu@gmail.com)**

如果觉得 Quill 轻量笔记不错，对您有帮助的话，欢迎前往 GitHub 为源码点个 **Star ⭐**，您的支持是我持续更新的最大动力！  
🔗 **[GitHub 源码地址](https://github.com/skybaimu/quill)**

> 💡 **现在就试试看吧**：点击右上角的 \`编辑\` 按钮，或者从电脑桌面上拖一个文件进来！`
      }
    ]
  },
  passwords: {}
}

// 初始先用默认数据结构占位，真正数据由 initStoreStorage() 从本地磁盘/IndexedDB 异步加载
const initialData = JSON.parse(JSON.stringify(defaultData))

const store = reactive({
  ...initialData,
  // Storage status
  storageReady: false,
  saveStatus: 'idle', // 'idle' | 'saving' | 'saved' | 'error'
  lastSavedAt: 0,
  saveError: '',
  storagePath: '',
  // UI state
  currentCat: initialData.categories[0]?.id || 'c1',
  currentFile: null,
  sidebarCollapsed: false,
  filePanelCollapsed: false,
  searchScope: 'global',
  searchQuery: '',
  mdEditMode: 'ir',
  mdTocCollapsed: true,
  // Context menu state
  ctxVisible: false,
  ctxX: 0,
  ctxY: 0,
  ctxTarget: null,
  ctxType: null, // 'file' | 'category'
  // Block context menu
  blockMenuVisible: false,
  blockMenuX: 0,
  blockMenuY: 0,
  blockMenuTarget: null,
  // Lock overlay
  lockVisible: false,
  lockMode: 'unlock', // 'unlock' | 'setup'
  lockFileId: null,
  lockCallback: null,
  // Toast
  toastVisible: false,
  toastMessage: '',
  toastTimer: null,
  // Global lock state
  globalUnlockedUntil: 0,
  autoLockDuration: 4 * 60 * 60 * 1000 // 默认 4 小时
})

export function isPasswordFile(id) {
  return store.files['c2']?.some(f => f.id === id) || false
}

export function isGlobalUnlocked() {
  return Date.now() < store.globalUnlockedUntil
}

export function unlockGlobal() {
  store.globalUnlockedUntil = Date.now() + store.autoLockDuration
}

export function setAutoLockDuration(ms) {
  store.autoLockDuration = ms
}

export function lockGlobal() {
  store.globalUnlockedUntil = 0
}

// =============================================
// 可靠持久化存储：防抖自动保存 + 关闭前强制刷盘 + 错误告警
// =============================================
let saveTimeout = null
let isHydrating = true
let hasPendingChanges = false
let initPromise = null

function buildPersistPayload() {
  return {
    categories: toRaw(store.categories),
    files: toRaw(store.files),
    passwords: toRaw(store.passwords)
  }
}

export async function flushSave() {
  if (!store.storageReady || isHydrating) return true
  if (saveTimeout) {
    clearTimeout(saveTimeout)
    saveTimeout = null
  }
  hasPendingChanges = false
  store.saveStatus = 'saving'
  store.saveError = ''

  try {
    await savePersistedData(buildPersistPayload())
    store.saveStatus = 'saved'
    store.lastSavedAt = Date.now()
    return true
  } catch (err) {
    const msg = err?.message || String(err)
    store.saveStatus = 'error'
    store.saveError = msg
    logger.error('Storage', '数据保存失败', msg)
    showToast('保存失败：' + msg)
    return false
  }
}

export function initStoreStorage() {
  if (initPromise) return initPromise

  initPromise = (async () => {
    isHydrating = true
    try {
      const { data, migrated, path } = await loadPersistedData()
      store.storagePath = path || ''

      if (data && data.categories && data.files) {
        store.categories = data.categories
        store.files = data.files
        store.passwords = data.passwords || {}

        // 修正当前选中的分类和文件
        if (!store.categories.some(c => c.id === store.currentCat)) {
          store.currentCat = store.categories[0]?.id || null
        }
        if (store.currentCat) {
          const catFiles = store.files[store.currentCat] || []
          if (!catFiles.some(f => f.id === store.currentFile)) {
            store.currentFile = catFiles[0]?.id || null
          }
        }
      }

      store.storageReady = true
      store.saveStatus = 'saved'
      store.lastSavedAt = Date.now()

      if (migrated) {
        logger.info('Storage', '已自动从 localStorage 迁移至本地文件存储', path)
        showToast('数据已自动迁移至本地磁盘存储，不再受 5MB 限制')
      }
    } catch (err) {
      logger.error('Storage', '初始化读取本地数据失败', err)
      store.storageReady = true
      store.saveStatus = 'error'
      store.saveError = err?.message || String(err)
      showToast('读取本地数据失败，请检查数据目录权限')
    } finally {
      // 等 Vue 本轮响应式更新结束后再放开自动保存，防止初始赋值触发多余写盘
      setTimeout(() => {
        isHydrating = false
      }, 0)
    }
  })()

  return initPromise
}

// 监听数据变更并防抖写入本地磁盘（500ms）
watch(() => {
  const { categories, files, passwords } = store
  return { categories, files, passwords }
}, () => {
  if (!store.storageReady || isHydrating) return
  hasPendingChanges = true
  store.saveStatus = 'saving'
  if (saveTimeout) clearTimeout(saveTimeout)
  saveTimeout = setTimeout(() => {
    flushSave()
  }, 500)
}, { deep: true })

// 窗口切后台或即将卸载时强制刷盘
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (hasPendingChanges || saveTimeout) {
      flushSave()
    }
  })

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && (hasPendingChanges || saveTimeout)) {
      flushSave()
    }
  })

  // Tauri 桌面端：关闭窗口前等待磁盘写入彻底完成后再放行（带防重入与原生退出兜底）
  if (isTauriEnv()) {
    let isClosing = false
    import('@tauri-apps/api/webviewWindow')
      .then(({ getCurrentWebviewWindow }) => {
        const win = getCurrentWebviewWindow()
        win.onCloseRequested(async (event) => {
          if (isClosing) return
          if (hasPendingChanges || saveTimeout || store.saveStatus === 'saving') {
            isClosing = true
            event.preventDefault()
            try {
              await flushSave()
            } catch (e) {
              console.error('[Storage] 关闭前刷盘异常:', e)
            }
            try {
              await win.destroy()
            } catch {
              try {
                const { invoke } = await import('@tauri-apps/api/core')
                await invoke('force_exit_app')
              } catch (err) {
                console.error('[Storage] 强制退出失败:', err)
              }
            }
          }
        })
      })
      .catch((err) => console.warn('[Storage] 注册窗口关闭保护失败:', err))
  }
}

// 模块加载时立即启动异步读取
initStoreStorage()

// Computed helpers
export function getSortedCategories() {
  return [...store.categories].sort((a, b) => {
    if (a.pinned !== b.pinned) return b.pinned ? 1 : -1
    return a.order - b.order
  })
}

export function getSortedFiles(catId) {
  const files = store.files[catId] || []
  return [...files].sort((a, b) => {
    if (a.pinned !== b.pinned) return b.pinned ? 1 : -1
    return a.order - b.order
  })
}

export function findFile(id) {
  for (const catId in store.files) {
    const f = store.files[catId].find(f => f.id === id)
    if (f) return f
  }
  return null
}

export function getCurrentCat() {
  return store.categories.find(c => c.id === store.currentCat)
}

export function getFileCount(catId) {
  return (store.files[catId] || []).length
}

export function getPreview(file, query) {
  if (!file) return ''
  if (file.type === 'markdown') {
    const c = file.content || ''
    return c.substring(0, 40).replace(/[#*`]/g, '') + (c.length > 40 ? '...' : '') || '空文件'
  }
  if (!file.blocks || !file.blocks.length) return '空文件'
  for (const b of file.blocks) {
    if (b.items && b.items.length) {
      const t = b.items[0].text || ''
      return t.substring(0, 40) + (t.length > 40 ? '...' : '')
    }
  }
  return '空文件'
}

// Escape regex special chars
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Highlight matching text in a string (支持空格分隔多关键词高亮)
export function highlightText(text, query) {
  if (!query || !text) return text
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(escapeRegex)
  if (!tokens.length) return text
  const re = new RegExp(`(${tokens.join('|')})`, 'gi')
  return text.replace(re, '<mark class="search-hl">$1</mark>')
}

// Check if a block matches the search query (支持空格分隔多关键词 AND 匹配)
export function blockMatchesQuery(block, query) {
  if (!query) return true
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  if (!tokens.length) return true

  const haystack = [
    block.title || '',
    ...(block.items || []).map((i) => `${i.label || ''} ${i.text || ''}`),
    ...(block.media || []).map((m) => m.name || '')
  ]
    .join('\n')
    .toLowerCase()

  return tokens.every((t) => haystack.includes(t))
}

// Format timestamp to relative time
export function formatTime(ts) {
  if (!ts) return ''
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hr = Math.floor(min / 60)
  if (hr < 24) return hr + ' 小时前'
  const day = Math.floor(hr / 24)
  if (day < 7) return day + ' 天前'
  const d = new Date(ts)
  return (d.getMonth() + 1) + '月' + d.getDate() + '日'
}

export function getWordCount(file) {
  if (!file) return 0
  if (file.type === 'markdown') return (file.content || '').length
  return (file.blocks || []).flatMap(b => (b.items || []).map(i => i.text)).join('').length
}

// Actions
export function selectCategory(id) {
  store.currentCat = id
  store.filePanelCollapsed = false
  store.searchQuery = ''
  
  const files = store.files[id] || []
  
  if (files.length > 0) {
    store.currentFile = files[0].id
    store.mdEditMode = 'ir'
  } else {
    store.currentFile = null
  }
}

export function selectFile(id) {
  const file = findFile(id)
  if (!file) {
    return
  }

  const isC2 = isPasswordFile(id)

  if (isC2 && isGlobalUnlocked()) {
     unlockGlobal()
  }

  store.currentFile = id
  store.mdEditMode = 'ir'
}

export function addCategory() {
  // 使用所有现有分类中最大的 order + 1，确保新分类始终排在最后
  const maxOrder = store.categories.reduce((max, c) => Math.max(max, c.order ?? 0), -1)
  const cat = {
    id: 'c' + uid(),
    name: '',
    icon: ['sparkle', 'bulb', 'doc'][Math.floor(Math.random() * 3)],
    pinned: false,
    order: maxOrder + 1
  }
  store.categories.push(cat)
  store.files[cat.id] = []
  store.currentCat = cat.id
  store.currentFile = null
  return cat
}

// Auto-assign tag based on category
function autoTag(catName) {
  if (!catName) return 'Note'
  const n = catName.toLowerCase()
  if (n.includes('提示') || n.includes('prompt')) return 'Prompt'
  if (n.includes('密码') || n.includes('key') || n.includes('secret')) return 'Secret'
  if (n.includes('想法') || n.includes('idea')) return 'Idea'
  if (n.includes('markdown') || n.includes('md')) return 'Markdown'
  return 'Note'
}

export function addFile() {
  const files = store.files[store.currentCat] || []
  const cat = getCurrentCat()
  const catName = cat ? cat.name : '未命名'
  const tag = autoTag(catName)
  const isMd = tag === 'Markdown'
  const file = {
    id: 'f' + uid(),
    name: catName + ' ' + (files.length + 1),
    tag,
    pinned: false,
    starred: false,
    order: files.length,
    locked: false,
    type: isMd ? 'markdown' : 'text',
    updatedAt: Date.now(),
    // Both markdown and code/html types use content string, while text uses blocks array.
    // By default, a new file gets the structure matching its initial type.
    ...(isMd ? { content: '' } : {
      blocks: [{
        id: 'b' + uid(),
        title: '标题 1',
        collapsed: false,
        starred: false,
        order: 0,
        items: [{ id: 'i' + uid(), label: '', text: '', type: 'text' }]
      }]
    })
  }
  files.push(file)
  store.files[store.currentCat] = files
  store.currentFile = file.id
  store.mdEditMode = 'ir'
  return file
}

export function addBlock() {
  const file = findFile(store.currentFile)
  if (!file || !file.blocks) return null
  const block = {
    id: 'b' + uid(),
    title: '标题 ' + (file.blocks.length + 1),
    collapsed: false,
    starred: false,
    order: file.blocks.length,
    media: [],
    items: [{ id: 'i' + uid(), label: '', text: '', type: 'text' }]
  }
  file.blocks.push(block)
  file.updatedAt = Date.now()
  return block
}

export function addBlockWithMedia(title, mediaList = []) {
  const file = findFile(store.currentFile)
  if (!file || !file.blocks) return null
  const block = {
    id: 'b' + uid(),
    title: title || '标题 ' + (file.blocks.length + 1),
    collapsed: false,
    starred: false,
    order: file.blocks.length,
    media: Array.isArray(mediaList) ? [...mediaList] : [],
    items: [{ id: 'i' + uid(), label: '', text: '', type: 'text' }]
  }
  file.blocks.push(block)
  file.updatedAt = Date.now()
  return block
}

export function addMediaToBlock(blockId, mediaList = []) {
  const file = findFile(store.currentFile)
  if (!file || !file.blocks || !mediaList.length) return false
  const block = file.blocks.find(b => b.id === blockId)
  if (!block) return false
  if (!Array.isArray(block.media)) block.media = []
  block.media.push(...mediaList)
  file.updatedAt = Date.now()
  return true
}

export function removeMediaFromBlock(blockId, mediaId) {
  const file = findFile(store.currentFile)
  if (!file || !file.blocks) return false
  const block = file.blocks.find(b => b.id === blockId)
  if (!block || !Array.isArray(block.media)) return false
  block.media = block.media.filter(m => m.id !== mediaId)
  file.updatedAt = Date.now()
  return true
}

export function setFileViewMode(fileId, mode) {
  const file = findFile(fileId)
  if (!file) return
  file.viewMode = mode === 'gallery' ? 'gallery' : 'list'
}

/** 更改存储文件夹迁移后，同步更新内存中指向旧 media 目录的附件路径 */
export function remapMediaDirPrefix(oldBaseDir, newBaseDir) {
  if (!oldBaseDir || !newBaseDir || oldBaseDir === newBaseDir) return
  const normOld = oldBaseDir.replace(/[\\/]+$/, '')
  const normNew = newBaseDir.replace(/[\\/]+$/, '')
  const oldMediaWin = `${normOld}\\media`
  const newMediaWin = `${normNew}\\media`
  const oldMediaPosix = `${normOld.replace(/\\/g, '/')}/media`
  const newMediaPosix = `${normNew.replace(/\\/g, '/')}/media`

  for (const catId in store.files) {
    for (const f of store.files[catId] || []) {
      for (const b of f.blocks || []) {
        for (const m of b.media || []) {
          if (!m.path) continue
          if (m.path.startsWith(oldMediaWin)) {
            m.path = newMediaWin + m.path.slice(oldMediaWin.length)
          } else if (m.path.startsWith(oldMediaPosix)) {
            m.path = newMediaPosix + m.path.slice(oldMediaPosix.length)
          }
        }
      }
    }
  }
  store.storagePath = `${normNew}\\quill-data.json`
}

export function deleteFile(fileId) {
  const arr = store.files[store.currentCat]
  if (!arr) return
  const idx = arr.findIndex(f => f.id === fileId)
  if (idx > -1) arr.splice(idx, 1)
  const rem = store.files[store.currentCat] || []
  store.currentFile = rem.length ? rem[0].id : null
}

export function deleteBlock(blockId) {
  const file = findFile(store.currentFile)
  if (!file || !file.blocks) return
  file.blocks = file.blocks.filter(b => b.id !== blockId)
  file.blocks.forEach((b, i) => b.order = i)
}

export function duplicateFile(fileId) {
  const file = findFile(fileId)
  if (!file) return
  const d = JSON.parse(JSON.stringify(file))
  d.id = 'f' + uid()
  d.name = file.name + ' (副本)'
  d.order = (store.files[store.currentCat] || []).length
  if (d.blocks) {
    d.blocks.forEach(b => {
      b.id = 'b' + uid()
      if (b.items) b.items.forEach(i => i.id = 'i' + uid())
    })
  }
  store.files[store.currentCat].push(d)
}

export function deleteCategory(catId) {
  // 默认四个分类不可删除
  const DEFAULT_CATS = new Set(['c1', 'c2', 'c3', 'c4'])
  if (DEFAULT_CATS.has(catId)) {
    showToast('默认分类不可删除')
    return false
  }
  if (store.categories.length <= 1) return false
  store.categories = store.categories.filter(c => c.id !== catId)
  delete store.files[catId]
  store.currentCat = store.categories[0].id
  const files = store.files[store.currentCat] || []
  store.currentFile = files.length ? files[0].id : null
  return true
}

// 拖拽重排：将分类从原位置取出，插入到目标位置
export function reorderCategory(srcId, targetId) {
  if (srcId === targetId) return
  const src = store.categories.find(c => c.id === srcId)
  const dst = store.categories.find(c => c.id === targetId)
  if (!src || !dst) return
  // 不允许跨 pinned 分界线拖拽
  if (src.pinned !== dst.pinned) {
    logger.warn('Store', '不可跨置顶/非置顶分界拖拽分类', { src: src.name, dst: dst.name })
    return
  }
  // 排序后执行 splice 移动
  const sorted = [...store.categories]
    .filter(c => c.pinned === src.pinned)
    .sort((a, b) => a.order - b.order)
  const fromIdx = sorted.findIndex(c => c.id === srcId)
  const toIdx = sorted.findIndex(c => c.id === targetId)
  if (fromIdx < 0 || toIdx < 0) return
  // splice: 取出 → 插入
  const [moved] = sorted.splice(fromIdx, 1)
  sorted.splice(toIdx, 0, moved)
  // 重新赋 order
  sorted.forEach((c, i) => c.order = i)
  logger.info('Store', `分类重排: "${src.name}" → 位置 ${toIdx}`)
}

// 拖拽重排：将文件从原位置取出，插入到目标位置（同一分类内）
export function reorderFile(srcId, targetId) {
  if (srcId === targetId) return
  const files = store.files[store.currentCat] || []
  const src = files.find(f => f.id === srcId)
  const dst = files.find(f => f.id === targetId)
  if (!src || !dst) return
  // 不允许跨 pinned 分界线
  if (src.pinned !== dst.pinned) {
    logger.warn('Store', '不可跨置顶/非置顶分界拖拽文件')
    return
  }
  const sorted = files
    .filter(f => f.pinned === src.pinned)
    .sort((a, b) => a.order - b.order)
  const fromIdx = sorted.findIndex(f => f.id === srcId)
  const toIdx = sorted.findIndex(f => f.id === targetId)
  if (fromIdx < 0 || toIdx < 0) return
  const [moved] = sorted.splice(fromIdx, 1)
  sorted.splice(toIdx, 0, moved)
  sorted.forEach((f, i) => f.order = i)
  logger.info('Store', `文件重排: "${src.name}" → 位置 ${toIdx}`)
}

// 跨分类拖拽文件
export function moveFileToCategory(fileId, toCatId) {
  // 在所有分类中找到文件
  let fromCatId = null
  let fileObj = null
  for (const catId in store.files) {
    const idx = store.files[catId].findIndex(f => f.id === fileId)
    if (idx > -1) {
      fromCatId = catId
      fileObj = store.files[catId][idx]
      break
    }
  }
  if (!fileObj || !fromCatId || fromCatId === toCatId) return
  // 从源分类移除
  store.files[fromCatId] = store.files[fromCatId].filter(f => f.id !== fileId)
  // 添加到目标分类末尾
  if (!store.files[toCatId]) store.files[toCatId] = []
  fileObj.order = store.files[toCatId].length
  store.files[toCatId].push(fileObj)
  // 如果当前正在查看被移走的文件，切换到源分类第一个文件
  if (store.currentFile === fileId) {
    const remaining = store.files[fromCatId] || []
    store.currentFile = remaining.length ? remaining[0].id : null
  }
  const toCat = store.categories.find(c => c.id === toCatId)
  logger.info('Store', `文件 "${fileObj.name}" 移动到分类 "${toCat?.name || toCatId}"`)
  showToast(`已移动到 "${toCat?.name || '目标分类'}"`)
}

// Export current file as JSON
export function exportFileAsJson(fileId) {
  const file = findFile(fileId)
  if (!file) return null
  return JSON.stringify(file, null, 2)
}

// Export current file as plain text
export function exportFileAsText(fileId) {
  const file = findFile(fileId)
  if (!file) return ''
  if (file.type === 'markdown' || file.type === 'html' || file.type === 'code') return file.content || ''
  return (file.blocks || []).map(b => {
    const title = `## ${b.title}`
    const items = (b.items || []).map(i => {
      if (i.label) return `### ${i.label}\n${i.text}`
      return i.text
    }).filter(Boolean).join('\n\n')
    return `${title}\n${items}`
  }).filter(s => s.length > 3).join('\n\n')
}

// Export all data as JSON
export function exportAllAsJson() {
  const { categories, files, passwords } = store
  const data = JSON.parse(JSON.stringify({ categories, files, passwords }))
  data._exportedAt = Date.now()
  data._version = 2
  return JSON.stringify(data, null, 2)
}

// Import data from JSON (merge or replace)
export function importFromJson(jsonStr, mode = 'merge') {
  try {
    const data = JSON.parse(jsonStr)
    if (!data.categories || !data.files) {
      showToast('无效的导入文件')
      return false
    }
    if (mode === 'replace') {
      store.categories = data.categories
      store.files = data.files
      store.passwords = data.passwords || {}
    } else {
      // Merge: add new categories and files
      for (const cat of data.categories) {
        if (!store.categories.find(c => c.id === cat.id)) {
          store.categories.push(cat)
        }
      }
      for (const catId in data.files) {
        if (!store.files[catId]) store.files[catId] = []
        for (const file of data.files[catId]) {
          if (!store.files[catId].find(f => f.id === file.id)) {
            store.files[catId].push(file)
          }
        }
      }
      Object.assign(store.passwords, data.passwords || {})
    }
    flushSave()
    showToast('导入成功')
    return true
  } catch (e) {
    showToast('导入失败: 文件格式错误')
    return false
  }
}

// Trigger file download
export async function downloadFile(content, filename, mimeType = 'text/plain') {
  // Tauri 环境：弹出保存对话框
  if (typeof window !== 'undefined' && (window.__TAURI_INTERNALS__ || window.__TAURI__)) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog')
      const { writeTextFile } = await import('@tauri-apps/plugin-fs')
      const ext = filename.includes('.') ? filename.split('.').pop() : 'txt'
      const filePath = await save({
        defaultPath: filename,
        filters: [{ name: 'All', extensions: [ext] }]
      })
      if (filePath) {
        await writeTextFile(filePath, content)
        showToast('已保存到: ' + filePath)
        return
      }
      return // 用户取消
    } catch (e) {
      console.error('[Tauri Export Error]', e)
      // 如果 Tauri API 失败，就继续往下走，用浏览器方式下载
    }
  }
  
  // 浏览器环境 / 或 Tauri API 调用失败的 Fallback
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 100)
  showToast('已下载到浏览器默认目录')
}

// Read file as text
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsText(file)
  })
}

// Toast
export function showToast(msg) {
  if (store.toastTimer) clearTimeout(store.toastTimer)
  store.toastMessage = msg
  store.toastVisible = true
  store.toastTimer = setTimeout(() => {
    store.toastVisible = false
  }, 2000)
}

// Global password helpers
const GLOBAL_PW_KEY = '__global__'

export function hasGlobalPassword() {
  return !!store.passwords[GLOBAL_PW_KEY]
}

export function getGlobalPasswordRecord() {
  return store.passwords[GLOBAL_PW_KEY] || null
}

export function setGlobalPassword(record) {
  store.passwords[GLOBAL_PW_KEY] = record
}

export function removeGlobalPassword() {
  delete store.passwords[GLOBAL_PW_KEY]
}

export { store, uid }
