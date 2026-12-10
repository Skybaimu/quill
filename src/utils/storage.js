/**
 * storage.js — 可靠本地持久化存储层
 *
 * 1. Tauri 桌面端：通过 Rust 原生命令原子写入 app_data_dir/quill-data.json（带 .bak 备份），
 *    彻底摆脱 WebView localStorage 5MB 配额限制。
 * 2. 浏览器预览端：自动降级为 IndexedDB（无 5MB 限制）。
 * 3. 首次启动若磁盘/IDB 尚无数据，自动从旧版 localStorage('quill-data') 无缝迁移。
 */

const LEGACY_LS_KEY = 'quill-data'
const IDB_NAME = 'quill-storage'
const IDB_STORE = 'kv'
const IDB_KEY = 'quill-data'

export function isTauriEnv() {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__)
}

// ---------- IndexedDB 封装（非 Tauri 浏览器环境使用） ----------
function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbGet(key) {
  const db = await openIdb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).get(key)
    req.onsuccess = () => resolve(req.result ?? null)
    req.onerror = () => reject(req.error)
  })
}

async function idbSet(key, value) {
  const db = await openIdb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ---------- 读取旧版 localStorage ----------
function readLegacyLocalStorage() {
  try {
    const raw = localStorage.getItem(LEGACY_LS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.categories && parsed.files) {
      return { raw, parsed }
    }
  } catch (e) {
    console.warn('[Storage] 读取旧 localStorage 失败:', e)
  }
  return null
}

// ---------- 对外 API ----------
export async function getStoragePath() {
  if (isTauriEnv()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      return await invoke('get_data_file_path')
    } catch (e) {
      console.warn('[Storage] 获取数据文件路径失败:', e)
      return ''
    }
  }
  return 'IndexedDB (浏览器本地存储)'
}

/**
 * 读取持久化数据。若目标存储为空且旧 localStorage 有数据，自动无缝迁移。
 * @returns {Promise<{ data: object | null, migrated: boolean, path: string }>}
 */
export async function loadPersistedData() {
  const path = await getStoragePath()

  if (isTauriEnv()) {
    const { invoke } = await import('@tauri-apps/api/core')
    const rawFromDisk = await invoke('load_store_data')
    if (rawFromDisk) {
      try {
        const parsed = JSON.parse(rawFromDisk)
        if (parsed && parsed.categories && parsed.files) {
          return { data: parsed, migrated: false, path }
        }
      } catch (e) {
        console.error('[Storage] 解析磁盘 JSON 失败:', e)
      }
    }

    // 磁盘尚无有效数据：检查旧版 localStorage 并自动迁移
    const legacy = readLegacyLocalStorage()
    if (legacy) {
      await invoke('save_store_data', { content: legacy.raw })
      return { data: legacy.parsed, migrated: true, path }
    }
    return { data: null, migrated: false, path }
  }

  // 浏览器环境：IndexedDB
  try {
    const rawFromIdb = await idbGet(IDB_KEY)
    if (rawFromIdb) {
      const parsed = typeof rawFromIdb === 'string' ? JSON.parse(rawFromIdb) : rawFromIdb
      if (parsed && parsed.categories && parsed.files) {
        return { data: parsed, migrated: false, path }
      }
    }
    const legacy = readLegacyLocalStorage()
    if (legacy) {
      await idbSet(IDB_KEY, legacy.raw)
      return { data: legacy.parsed, migrated: true, path }
    }
  } catch (e) {
    console.error('[Storage] IndexedDB 读取失败:', e)
    const legacy = readLegacyLocalStorage()
    if (legacy) return { data: legacy.parsed, migrated: false, path: 'localStorage (降级)' }
  }

  return { data: null, migrated: false, path }
}

// 串行写入队列，确保并发保存不会乱序覆盖
let isWriting = false
let pendingContent = null
let pendingResolvers = []

async function writeOnce(content) {
  if (isTauriEnv()) {
    const { invoke } = await import('@tauri-apps/api/core')
    return await invoke('save_store_data', { content })
  }
  await idbSet(IDB_KEY, content)
  return 'IndexedDB'
}

export function savePersistedData(dataObj) {
  const content = JSON.stringify(dataObj)
  return new Promise((resolve, reject) => {
    pendingContent = content
    pendingResolvers.push({ resolve, reject })
    if (!isWriting) {
      drainWriteQueue()
    }
  })
}

async function drainWriteQueue() {
  isWriting = true
  while (pendingContent !== null) {
    const contentToWrite = pendingContent
    const resolvers = pendingResolvers
    pendingContent = null
    pendingResolvers = []

    try {
      const result = await writeOnce(contentToWrite)
      resolvers.forEach((r) => r.resolve(result))
    } catch (err) {
      resolvers.forEach((r) => r.reject(err))
    }
  }
  isWriting = false
}

export async function getStorageInfo() {
  if (isTauriEnv()) {
    const { invoke } = await import('@tauri-apps/api/core')
    return await invoke('get_storage_info')
  }
  return {
    dataDir: 'IndexedDB (浏览器本地存储)',
    defaultDir: 'IndexedDB',
    isCustom: false,
    dataFileSize: 0,
    mediaCount: 0,
    mediaSize: 0
  }
}

export async function changeStorageDir(newDir) {
  if (!isTauriEnv()) {
    throw new Error('仅桌面端支持更改本地存储文件夹')
  }
  const { invoke } = await import('@tauri-apps/api/core')
  return await invoke('change_storage_dir', { newDir })
}

export async function openStorageDir() {
  if (!isTauriEnv()) return
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('open_storage_dir')
}

export async function resetPersistedData() {
  localStorage.removeItem(LEGACY_LS_KEY)
  if (isTauriEnv()) {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('reset_store_data')
    return
  }
  try {
    const db = await openIdb()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      tx.objectStore(IDB_STORE).delete(IDB_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch (e) {
    console.warn('[Storage] 清理 IndexedDB 失败:', e)
  }
}
