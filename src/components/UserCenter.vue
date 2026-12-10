<template>
  <div class="user-center" :class="{ expanded: !store.sidebarCollapsed }">
    <!-- 收起态：仅显示头像 -->
    <div v-if="store.sidebarCollapsed" class="uc-avatar-mini" @click="openSettings" title="打开设置">
      <div class="uc-avatar" :style="avatarStyle">{{ initials }}</div>
    </div>

    <!-- 展开态：清爽用户栏，点击打开居中设置弹窗 -->
    <div v-else class="uc-bar" @click="openSettings" title="打开设置中心">
      <div class="uc-avatar" :style="avatarStyle">{{ initials }}</div>
      <div class="uc-info">
        <span class="uc-name">{{ userName || '未设置昵称' }}</span>
        <span class="uc-meta">{{ fileStats }}</span>
      </div>
      <svg class="uc-gear" width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
      </svg>
    </div>

    <!-- 原生 <dialog closedby="any"> 居中分组设置弹窗 -->
    <dialog
      ref="settingsDialogRef"
      class="settings-dialog"
      closedby="any"
      aria-labelledby="settings-dialog-title"
      @close="isDialogOpen = false"
      @click="onBackdropClick"
    >
      <div class="sd-shell">
        <!-- 左侧 Tab 导航 -->
        <aside class="sd-nav">
          <div class="sd-nav-header">
            <h2 id="settings-dialog-title" class="sd-title">设置</h2>
          </div>
          <button
            v-for="tab in tabs"
            :key="tab.key"
            type="button"
            class="sd-nav-item"
            :class="{ active: activeTab === tab.key }"
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </aside>

        <!-- 右侧内容区 -->
        <section class="sd-body">
          <div class="sd-body-top">
            <span class="sd-tab-heading">{{ currentTabLabel }}</span>
            <button type="button" class="sd-close-btn" aria-label="关闭设置" @click="closeSettings">✕</button>
          </div>

          <div class="sd-scroll">
            <!-- Tab 1: 常规与外观 -->
            <template v-if="activeTab === 'general'">
              <div class="sd-group">
                <div class="sd-label">个人信息</div>
                <div class="sd-row">
                  <div class="uc-avatar" :style="avatarStyle">{{ initials }}</div>
                  <input
                    class="sd-input"
                    v-model="userName"
                    placeholder="输入你的昵称"
                    @blur="saveUserName"
                    @keydown.enter="$event.target.blur()"
                  />
                </div>
              </div>

              <div class="sd-group">
                <div class="sd-label">知识库概览</div>
                <div class="uc-stats">
                  <div class="uc-stat">
                    <span class="stat-num">{{ stats.categories }}</span>
                    <span class="stat-label">分类</span>
                  </div>
                  <div class="uc-stat">
                    <span class="stat-num">{{ stats.files }}</span>
                    <span class="stat-label">文件</span>
                  </div>
                  <div class="uc-stat">
                    <span class="stat-num">{{ stats.locked }}</span>
                    <span class="stat-label">已加密</span>
                  </div>
                </div>
              </div>

              <div class="sd-group">
                <div class="sd-label">字体大小</div>
                <div class="uc-btn-group">
                  <button type="button" class="uc-toggle-btn" :class="{ active: fontSize === 'xsmall' }" @click="setFontSize('xsmall')">极小</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: fontSize === 'small' }" @click="setFontSize('small')">小</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: fontSize === 'medium' }" @click="setFontSize('medium')">中</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: fontSize === 'large' }" @click="setFontSize('large')">大</button>
                </div>
              </div>

              <div class="sd-group">
                <div class="sd-label">主题模式</div>
                <div class="uc-btn-group">
                  <button type="button" class="uc-toggle-btn" :class="{ active: theme === 'light' }" @click="setTheme('light')">默认暖白</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: theme === 'dark' }" @click="setTheme('dark')">夜间暗色</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: theme === 'eye-care' }" @click="setTheme('eye-care')">护眼淡绿</button>
                  <button type="button" class="uc-toggle-btn" :class="{ active: theme === 'sakura' }" @click="setTheme('sakura')">樱花淡粉</button>
                </div>
              </div>
            </template>

            <!-- Tab 2: 存储与备份 -->
            <template v-else-if="activeTab === 'storage'">
              <div class="sd-group">
                <div class="sd-label">数据与媒体存储位置</div>
                <div class="sd-path-card">
                  <div class="sd-path-text" :title="storageInfo.dataDir">
                    {{ storageInfo.dataDir || '加载中...' }}
                  </div>
                  <div class="sd-path-meta">
                    <span>笔记文件：{{ formatBytes(storageInfo.dataFileSize) }}</span>
                    <span>内置媒体：{{ storageInfo.mediaCount }} 个（{{ formatBytes(storageInfo.mediaSize) }}）</span>
                  </div>
                </div>
                <div class="sd-btn-row">
                  <button
                    type="button"
                    class="sd-btn primary"
                    :disabled="isMigrating || !isDesktop"
                    @click="handleChangeStorageDir"
                  >
                    {{ isMigrating ? '正在迁移文件...' : '更改存储文件夹（自动剪切迁移）' }}
                  </button>
                  <button type="button" class="sd-btn" :disabled="!isDesktop" @click="handleOpenStorageDir">
                    打开目录
                  </button>
                </div>
                <p class="sd-hint">
                  笔记数据与内置媒体保存在此目录；更改文件夹后会自动将旧数据与媒体剪切迁移过去。
                </p>
              </div>

              <div class="sd-group">
                <div class="sd-label">图片 / 视频导入方式</div>
                <div class="uc-btn-group">
                  <button
                    type="button"
                    class="uc-toggle-btn"
                    :class="{ active: mediaStorageMode === 'image-copy-video-ref' }"
                    @click="changeMediaMode('image-copy-video-ref')"
                  >
                    图复制 · 视频引用
                  </button>
                  <button
                    type="button"
                    class="uc-toggle-btn"
                    :class="{ active: mediaStorageMode === 'copy-all' }"
                    @click="changeMediaMode('copy-all')"
                  >
                    全部复制
                  </button>
                  <button
                    type="button"
                    class="uc-toggle-btn"
                    :class="{ active: mediaStorageMode === 'ref-only' }"
                    @click="changeMediaMode('ref-only')"
                  >
                    优先引用原路径
                  </button>
                </div>
                <p class="sd-hint">{{ mediaModeHint }}</p>
              </div>

              <div class="sd-group">
                <div class="sd-label">备份与导入</div>
                <div class="sd-btn-row">
                  <button type="button" class="sd-btn" @click="handleExportAll">导出全部数据 (JSON)</button>
                  <button type="button" class="sd-btn" @click="triggerImportJson">导入备份 (JSON)</button>
                </div>
                <input ref="importInputRef" type="file" accept=".json" hidden @change="handleImportJsonFile" />
              </div>

              <div class="sd-group sd-danger-zone">
                <div class="sd-label">危险操作</div>
                <button type="button" class="sd-btn danger" @click="handleReset">恢复默认数据</button>
                <p class="sd-hint">将清空磁盘上的笔记数据文件并恢复初始示例，建议先导出 JSON 备份。</p>
              </div>
            </template>

            <!-- Tab 3: 安全与密码 -->
            <template v-else-if="activeTab === 'security'">
              <div class="sd-group">
                <div class="sd-label">全局密码锁</div>
                <div class="sd-btn-row">
                  <button type="button" class="sd-btn primary" @click="handleSetPassword">
                    {{ hasGlobalPw ? '更换密码' : '设置密码' }}
                  </button>
                  <button v-if="hasGlobalPw" type="button" class="sd-btn danger" @click="handleDeletePassword">
                    删除密码
                  </button>
                </div>
                <p class="sd-hint" v-if="hasGlobalPw">已设置全局密码，当前保护 {{ lockedCount }} 个密码文件。</p>
                <p class="sd-hint" v-else>未设置密码，点击密码分类下的文件前建议先设置全局密码。</p>
              </div>

              <div class="sd-group" v-if="hasGlobalPw">
                <div class="sd-label">解锁后免密时长</div>
                <div class="uc-lock-row">
                  <input class="uc-lock-input" type="number" v-model.number="autoLockValue" min="1" />
                  <div class="uc-btn-group" style="width: 120px;">
                    <button type="button" class="uc-toggle-btn" :class="{ active: autoLockUnit === 'hour' }" @click="setAutoLockUnit('hour')">小时</button>
                    <button type="button" class="uc-toggle-btn" :class="{ active: autoLockUnit === 'day' }" @click="setAutoLockUnit('day')">天</button>
                  </div>
                </div>
                <p class="sd-hint">解锁一次后在此时间内无需重复验证，默认 4 小时。</p>
              </div>
            </template>

            <!-- Tab 4: 快捷键与关于 -->
            <template v-else-if="activeTab === 'about'">
              <div class="sd-group">
                <div class="sd-label">常用快捷键</div>
                <div class="uc-shortcuts">
                  <div class="uc-shortcut"><span>新建文件</span><span class="sc-key">Ctrl + N</span></div>
                  <div class="uc-shortcut"><span>切换侧栏</span><span class="sc-key">Ctrl + B</span></div>
                  <div class="uc-shortcut"><span>聚焦搜索</span><span class="sc-key">Ctrl + /</span></div>
                  <div class="uc-shortcut"><span>新建内容块</span><span class="sc-key">Ctrl + ⇧ + N</span></div>
                  <div class="uc-shortcut"><span>粘贴截图为媒体</span><span class="sc-key">Ctrl + V</span></div>
                  <div class="uc-shortcut"><span>关闭弹窗</span><span class="sc-key">Esc</span></div>
                </div>
              </div>

              <div class="sd-group">
                <div class="sd-label">关于 Quill</div>
                <div class="uc-about">
                  <span class="uc-version">Quill v{{ appVersion }}</span>
                  <span class="uc-desc">轻量笔记工具 · Tauri 2 + Vue 3</span>
                  <span class="uc-author">作者：Sky白木</span>
                  <a href="javascript:void(0)" @click="openGithub" class="uc-github">https://github.com/Skybaimu/quill</a>
                  <span class="uc-email">skybaimu@gmail.com</span>
                </div>
              </div>
            </template>
          </div>
        </section>
      </div>
    </dialog>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { open as openExternal } from '@tauri-apps/plugin-shell'
import pkg from '../../package.json'
import {
  store,
  hasGlobalPassword,
  removeGlobalPassword,
  showToast,
  setAutoLockDuration,
  exportAllAsJson,
  importFromJson,
  downloadFile,
  readFileAsText,
  flushSave,
  remapMediaDirPrefix
} from '../stores/useStore.js'
import {
  isTauriEnv,
  getStorageInfo,
  changeStorageDir,
  openStorageDir,
  resetPersistedData
} from '../utils/storage.js'
import { getMediaStorageMode, setMediaStorageMode } from '../utils/media.js'

const appVersion = pkg.version
const isDesktop = isTauriEnv()

const tabs = [
  { key: 'general', label: '常规与外观' },
  { key: 'storage', label: '存储与备份' },
  { key: 'security', label: '安全与密码' },
  { key: 'about', label: '快捷键与关于' }
]

const settingsDialogRef = ref(null)
const importInputRef = ref(null)
const isDialogOpen = ref(false)
const activeTab = ref('general')
const isMigrating = ref(false)

const storageInfo = ref({
  dataDir: '',
  defaultDir: '',
  isCustom: false,
  dataFileSize: 0,
  mediaCount: 0,
  mediaSize: 0
})

const userName = ref(localStorage.getItem('quill-username') || '')
const fontSize = ref(localStorage.getItem('quill-fontsize') || 'medium')
const theme = ref(localStorage.getItem('quill-theme') || 'light')
const autoLockValue = ref(Number(localStorage.getItem('quill-autolock-val')) || 4)
const autoLockUnit = ref(localStorage.getItem('quill-autolock-unit') || 'hour')
const mediaStorageMode = ref(getMediaStorageMode())

const mediaModeHint = computed(() => {
  if (mediaStorageMode.value === 'copy-all') {
    return '全部复制（最安全）：图片和视频都会复制一份到笔记存储目录，原文件删除或微信清缓存也不会丢失。'
  }
  if (mediaStorageMode.value === 'ref-only') {
    return '优先引用（最省空间）：有原路径的图片和视频都直接引用原地址；仅拿不到路径的截图会自动复制到存储目录。'
  }
  return '推荐默认：图片自动复制一份到存储目录（防微信清缓存/删原图丢失）；大视频优先引用原路径省空间（拿不到路径时自动复制）。'
})

function changeMediaMode(mode) {
  mediaStorageMode.value = mode
  setMediaStorageMode(mode)
  showToast('已更新媒体导入策略')
}

const currentTabLabel = computed(() => tabs.find((t) => t.key === activeTab.value)?.label || '设置')

onMounted(() => {
  applyAutoLock()
})

watch(
  fontSize,
  (val) => {
    const map = { xsmall: '11px', small: '13px', medium: '15px', large: '17px' }
    document.documentElement.style.setProperty('--app-font-size', map[val] || '15px')
    localStorage.setItem('quill-fontsize', val)
  },
  { immediate: true }
)

watch(
  theme,
  (val) => {
    if (val === 'light') {
      document.documentElement.removeAttribute('data-theme')
    } else {
      document.documentElement.setAttribute('data-theme', val)
    }
    localStorage.setItem('quill-theme', val)
  },
  { immediate: true }
)

function setFontSize(size) {
  fontSize.value = size
}

function setTheme(mode) {
  theme.value = mode
}

function setAutoLockUnit(unit) {
  autoLockUnit.value = unit
  applyAutoLock()
}

function applyAutoLock() {
  const val = autoLockValue.value
  if (!val || val < 1) return
  localStorage.setItem('quill-autolock-val', String(val))
  localStorage.setItem('quill-autolock-unit', autoLockUnit.value)
  const ms = autoLockUnit.value === 'day' ? val * 24 * 60 * 60 * 1000 : val * 60 * 60 * 1000
  setAutoLockDuration(ms)
}

watch(autoLockValue, () => applyAutoLock())

async function refreshStorageInfo() {
  try {
    storageInfo.value = await getStorageInfo()
  } catch (e) {
    console.warn('[Settings] 获取存储信息失败:', e)
  }
}

async function openSettings() {
  isDialogOpen.value = true
  await nextTick()
  if (settingsDialogRef.value && !settingsDialogRef.value.open) {
    settingsDialogRef.value.showModal()
  }
  refreshStorageInfo()
}

function closeSettings() {
  if (settingsDialogRef.value?.open) {
    settingsDialogRef.value.close()
  }
  isDialogOpen.value = false
}

// Fallback for runtimes without closedby="any"
function onBackdropClick(event) {
  if ('closedBy' in HTMLDialogElement.prototype) return
  const dlg = settingsDialogRef.value
  if (!dlg || event.target !== dlg) return
  const rect = dlg.getBoundingClientRect()
  const inside =
    rect.top <= event.clientY &&
    event.clientY <= rect.top + rect.height &&
    rect.left <= event.clientX &&
    event.clientX <= rect.left + rect.width
  if (!inside) dlg.close()
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function handleChangeStorageDir() {
  if (!isDesktop || isMigrating.value) return
  try {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const selected = await open({
      directory: true,
      multiple: false,
      title: '选择新的笔记与媒体存储文件夹'
    })
    if (!selected || typeof selected !== 'string') return

    const oldDir = storageInfo.value.dataDir
    if (oldDir && oldDir.toLowerCase() === selected.toLowerCase()) {
      showToast('所选文件夹与当前存储位置相同')
      return
    }

    isMigrating.value = true
    // 先把内存中最新修改刷盘，防止遗漏
    await flushSave()
    const res = await changeStorageDir(selected)
    remapMediaDirPrefix(oldDir, res.newDir)
    await flushSave()
    await refreshStorageInfo()
    showToast(
      res.movedMediaCount > 0
        ? `迁移完成！已剪切 ${res.movedMediaCount} 个媒体文件到新目录`
        : '存储位置已更新并完成数据迁移'
    )
  } catch (err) {
    console.error('[Settings] 迁移存储目录失败:', err)
    showToast('迁移失败：' + (err?.message || String(err)))
  } finally {
    isMigrating.value = false
  }
}

async function handleOpenStorageDir() {
  try {
    await openStorageDir()
  } catch (err) {
    showToast('打开目录失败：' + (err?.message || String(err)))
  }
}

async function handleExportAll() {
  const json = exportAllAsJson()
  const dateStr = new Date().toISOString().slice(0, 10)
  await downloadFile(json, `quill-backup-${dateStr}.json`, 'application/json')
}

function triggerImportJson() {
  importInputRef.value?.click()
}

async function handleImportJsonFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    const text = await readFileAsText(file)
    const replace = confirm('导入模式选择：\n点击【确定】合并导入（保留现有文件）\n点击【取消】取消导入')
    if (!replace) return
    importFromJson(text, 'merge')
    await refreshStorageInfo()
  } catch (err) {
    showToast('读取导入文件失败')
  }
}

const initials = computed(() => {
  if (!userName.value) return '?'
  return userName.value.charAt(0).toUpperCase()
})

const avatarStyle = computed(() => {
  const colors = ['#c45d3a', '#4a8c6f', '#5b7bb5', '#8b6fad', '#c4884a', '#5a9ea0']
  const idx = userName.value ? userName.value.charCodeAt(0) % colors.length : 0
  return { background: colors[idx] }
})

const stats = computed(() => {
  let files = 0
  let locked = 0
  for (const catId in store.files) {
    const arr = store.files[catId] || []
    files += arr.length
    if (catId === 'c2') locked += arr.length
  }
  return { categories: store.categories.length, files, locked }
})

const hasGlobalPw = computed(() => hasGlobalPassword())
const lockedCount = computed(() => stats.value.locked)
const fileStats = computed(() => `${stats.value.files} 个文件`)

function saveUserName() {
  localStorage.setItem('quill-username', userName.value)
}

function handleSetPassword() {
  closeSettings()
  if (hasGlobalPw.value) {
    store.lockFileId = '__global__'
    store.lockMode = 'unlock'
    store.lockCallback = () => {
      setTimeout(() => {
        store.lockFileId = '__global__'
        store.lockMode = 'setup'
        store.lockCallback = () => showToast('全局密码已成功更新')
        store.lockVisible = true
      }, 250)
    }
    store.lockVisible = true
  } else {
    store.lockFileId = '__global__'
    store.lockMode = 'setup'
    store.lockCallback = () => showToast('全局密码设置成功')
    store.lockVisible = true
  }
}

function handleDeletePassword() {
  closeSettings()
  store.lockFileId = '__global__'
  store.lockMode = 'unlock'
  store.lockCallback = () => {
    removeGlobalPassword()
    showToast('已删除全局密码，所有文件已解锁')
  }
  store.lockVisible = true
}

function openGithub() {
  if (isDesktop) {
    openExternal('https://github.com/Skybaimu/quill')
  } else {
    window.open('https://github.com/Skybaimu/quill', '_blank')
  }
}

function handleReset() {
  if (!confirm('确定要恢复默认数据吗？\n所有分类、文件和密码将被清除，无法恢复。')) return
  if (hasGlobalPw.value) {
    closeSettings()
    store.lockFileId = '__global__'
    store.lockMode = 'unlock'
    store.lockCallback = () => executeReset()
    store.lockVisible = true
  } else {
    executeReset()
  }
}

async function executeReset() {
  await resetPersistedData()
  localStorage.removeItem('quill-username')
  localStorage.removeItem('quill-fontsize')
  localStorage.removeItem('quill-theme')
  location.reload()
}
</script>

<style scoped>
.user-center {
  flex-shrink: 0;
  border-top: 1px solid var(--border-light);
  position: relative;
  width: 100%;
}

.uc-avatar-mini {
  display: flex;
  justify-content: center;
  padding: 12px 0;
  cursor: pointer;
}

.uc-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 14px;
  font-weight: 500;
  flex-shrink: 0;
}

.uc-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.uc-bar:hover {
  background: var(--surface-hover);
}
.uc-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.uc-name {
  font-size: 13px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.uc-meta {
  font-size: 10px;
  color: var(--text-muted);
}
.uc-gear {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: color 0.15s;
}
.uc-bar:hover .uc-gear {
  color: var(--accent);
}

/* Settings Modal Dialog */
.settings-dialog {
  margin: auto;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text-primary);
  width: min(680px, 90vw);
  height: min(500px, 82vh);
  box-shadow: var(--shadow-xl);
  overflow: hidden;
}
.settings-dialog::backdrop {
  background: rgba(20, 18, 15, 0.45);
  backdrop-filter: blur(3px);
}

.sd-shell {
  display: grid;
  grid-template-columns: 168px 1fr;
  height: 100%;
}

.sd-nav {
  background: var(--bg);
  border-right: 1px solid var(--border);
  padding: 16px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sd-nav-header {
  padding: 4px 10px 14px;
}
.sd-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
}
.sd-nav-item {
  text-align: left;
  padding: 8px 12px;
  border: none;
  border-radius: var(--radius);
  background: transparent;
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.14s;
}
.sd-nav-item:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}
.sd-nav-item.active {
  background: var(--accent-light);
  color: var(--accent);
  font-weight: 500;
}

.sd-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.sd-body-top {
  height: 52px;
  padding: 0 22px;
  border-bottom: 1px solid var(--border-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
}
.sd-tab-heading {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}
.sd-close-btn {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}
.sd-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}

.sd-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 18px 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.sd-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sd-label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.sd-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sd-input {
  flex: 1;
  background: var(--bg);
  border: 1px solid var(--border);
  padding: 7px 12px;
  border-radius: var(--radius);
  font-size: 13px;
  color: var(--text-primary);
  outline: none;
  font-family: inherit;
}
.sd-input:focus {
  border-color: var(--accent);
  background: var(--surface);
}

.sd-path-card {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 10px 12px;
}
.sd-path-text {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11.5px;
  color: var(--text-primary);
  word-break: break-all;
  line-height: 1.5;
}
.sd-path-meta {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--border-light);
  display: flex;
  gap: 16px;
  font-size: 11px;
  color: var(--text-muted);
}

.sd-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.sd-btn {
  padding: 7px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--text-secondary);
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.14s;
}
.sd-btn:hover:not(:disabled) {
  border-color: var(--text-muted);
  color: var(--text-primary);
}
.sd-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.sd-btn.primary {
  background: var(--text-primary);
  border-color: var(--text-primary);
  color: var(--bg);
}
.sd-btn.primary:hover:not(:disabled) {
  opacity: 0.88;
}
.sd-btn.danger {
  border-color: var(--danger);
  color: var(--danger);
}
.sd-btn.danger:hover {
  background: var(--danger-light);
}

.sd-hint {
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.55;
}
.sd-danger-zone {
  padding-top: 14px;
  border-top: 1px solid var(--border-light);
}

.uc-btn-group {
  display: flex;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2px;
}
.uc-toggle-btn {
  flex: 1;
  border: none;
  background: transparent;
  padding: 6px 0;
  font-size: 12px;
  color: var(--text-secondary);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.16s;
  font-family: inherit;
}
.uc-toggle-btn.active {
  background: var(--surface);
  color: var(--text-primary);
  box-shadow: var(--shadow-sm);
  font-weight: 500;
}

.uc-lock-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.uc-lock-input {
  width: 68px;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  font-family: inherit;
  font-size: 13px;
  text-align: center;
  background: var(--bg);
  color: var(--text-primary);
}
.uc-lock-input:focus {
  outline: none;
  border-color: var(--accent);
}

.uc-stats {
  display: flex;
  gap: 12px;
}
.uc-stat {
  flex: 1;
  text-align: center;
  padding: 10px 0;
  background: var(--bg);
  border: 1px solid var(--border-light);
  border-radius: var(--radius);
}
.stat-num {
  display: block;
  font-family: 'Cormorant Garamond', serif;
  font-size: 22px;
  color: var(--text-primary);
}
.stat-label {
  font-size: 11px;
  color: var(--text-muted);
}

.uc-shortcuts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.uc-shortcut {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.sc-key {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
  color: var(--text-muted);
  border: 1px solid var(--border);
}

.uc-about {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.uc-version {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.uc-desc {
  font-size: 12px;
  color: var(--text-muted);
}
.uc-author {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 6px;
}
.uc-email,
.uc-github {
  font-size: 12px;
  color: var(--accent);
  text-decoration: none;
}
.uc-github:hover {
  text-decoration: underline;
}
</style>
