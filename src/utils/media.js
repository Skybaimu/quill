/**
 * media.js — 图片与视频附件处理工具
 * - Tauri 桌面端：优先零拷贝引用本地绝对路径，通过 convertFileSrc 流式加载；
 *   剪贴板粘贴或无路径文件自动落盘至 app_data_dir/media/。
 * - 浏览器端：降级使用 DataURL/ObjectURL 便于预览调试。
 */
import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { isTauriEnv } from './storage.js'

const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.avif', '.ico']
const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.mkv', '.m4v', '.avi']
const MEDIA_STORAGE_MODE_KEY = 'quill-media-storage-mode'

/**
 * 媒体保存策略：
 * - 'image-copy-video-ref' (默认): 图片复制到存储目录防丢失，视频优先引用原路径省空间
 * - 'copy-all': 图片和视频全部复制到存储目录（最安全）
 * - 'ref-only': 有原路径时均优先引用原路径（最省空间）
 */
export function getMediaStorageMode() {
  const saved = localStorage.getItem(MEDIA_STORAGE_MODE_KEY)
  if (saved === 'copy-all' || saved === 'ref-only' || saved === 'image-copy-video-ref') {
    return saved
  }
  return 'image-copy-video-ref'
}

export function setMediaStorageMode(mode) {
  if (mode === 'copy-all' || mode === 'ref-only' || mode === 'image-copy-video-ref') {
    localStorage.setItem(MEDIA_STORAGE_MODE_KEY, mode)
  }
}

function shouldCopyByMode(type) {
  const mode = getMediaStorageMode()
  if (mode === 'copy-all') return true
  if (mode === 'image-copy-video-ref') return type === 'image'
  return false
}

function genMediaId() {
  return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

export function getMediaTypeByName(name = '', mime = '') {
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  const lower = name.toLowerCase()
  if (IMAGE_EXTS.some((ext) => lower.endsWith(ext))) return 'image'
  if (VIDEO_EXTS.some((ext) => lower.endsWith(ext))) return 'video'
  return null
}

export function isMediaFileName(name = '', mime = '') {
  return getMediaTypeByName(name, mime) !== null
}

export function getFileNameFromPath(p = '') {
  return p.split(/[\\/]/).pop() || p
}

/** 获取可直接绑定到 <img> / <video> 的 src */
export function resolveMediaSrc(mediaItem) {
  if (!mediaItem) return ''
  if (isTauriEnv() && mediaItem.path) {
    try {
      return convertFileSrc(mediaItem.path)
    } catch {
      return mediaItem.dataUrl || ''
    }
  }
  return mediaItem.dataUrl || ''
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

/**
 * 将拖入/粘贴的 HTML5 File 列表转换为标准化 media 记录数组
 * @param {FileList | File[]} fileList
 * @param {string[]} tauriDroppedPaths - Tauri onDragDropEvent 捕获到的绝对路径列表
 */
export async function ingestHtmlMediaFiles(fileList, tauriDroppedPaths = []) {
  const results = []
  const files = Array.from(fileList || [])

  for (const file of files) {
    const type = getMediaTypeByName(file.name, file.type)
    if (!type) continue

    const name = file.name || (type === 'video' ? 'video.mp4' : 'pasted-image.png')

    if (isTauriEnv()) {
      // 1. 优先尝试获取原始本地绝对路径
      let absPath = file.path || ''
      if (!absPath && tauriDroppedPaths.length > 0) {
        const matched = tauriDroppedPaths.find(
          (p) => getFileNameFromPath(p).toLowerCase() === name.toLowerCase()
        )
        if (matched) absPath = matched
      }

      // 2. 若拿到了原始路径且当前策略要求复制，直接由 Rust 复制到存储目录 media/
      if (absPath && shouldCopyByMode(type)) {
        absPath = await invoke('copy_media_to_storage', { sourcePath: absPath })
      }

      // 3. 若无本地路径（如剪贴板粘贴截图），落盘到应用数据目录 media/ 下
      if (!absPath) {
        const buf = await file.arrayBuffer()
        const bytes = Array.from(new Uint8Array(buf))
        absPath = await invoke('save_pasted_media', { filename: name, bytes })
      }

      results.push({
        id: genMediaId(),
        type,
        name: getFileNameFromPath(absPath) || name,
        path: absPath,
        addedAt: Date.now()
      })
    } else {
      // 浏览器端预览降级
      const dataUrl =
        type === 'video' ? URL.createObjectURL(file) : await readAsDataUrl(file)
      results.push({
        id: genMediaId(),
        type,
        name,
        path: file.path || name,
        dataUrl,
        addedAt: Date.now()
      })
    }
  }

  return results
}

/** 通过系统文件选择框选取图片/视频（Tauri 端直接拿到真实本地路径） */
export async function pickLocalMediaFiles() {
  if (isTauriEnv()) {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const selected = await open({
      multiple: true,
      filters: [
        {
          name: '图片与视频',
          extensions: [
            'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'avif',
            'mp4', 'webm', 'mov', 'mkv', 'm4v'
          ]
        }
      ]
    })
    if (!selected) return []
    const paths = Array.isArray(selected) ? selected : [selected]
    const items = []
    for (const p of paths) {
      const name = getFileNameFromPath(p)
      const type = getMediaTypeByName(name)
      if (!type) continue
      let finalPath = p
      if (shouldCopyByMode(type)) {
        finalPath = await invoke('copy_media_to_storage', { sourcePath: p })
      }
      items.push({
        id: genMediaId(),
        type,
        name: getFileNameFromPath(finalPath) || name,
        path: finalPath,
        addedAt: Date.now()
      })
    }
    return items
  }

  // 浏览器端降级
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*,video/*'
    input.multiple = true
    input.onchange = async () => {
      const items = await ingestHtmlMediaFiles(input.files)
      resolve(items)
    }
    input.click()
  })
}

/** 在系统资源管理器/Finder 中定位文件 */
export async function revealMediaInFolder(path) {
  if (!path) return
  if (isTauriEnv()) {
    await invoke('reveal_in_folder', { path })
  }
}

/** 使用系统默认应用打开图片/视频 */
export async function openMediaExternal(path) {
  if (!path) return
  if (isTauriEnv()) {
    await invoke('open_media_external', { path })
  }
}
