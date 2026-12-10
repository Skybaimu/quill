<template>
  <div
    class="content-panel"
    @dragenter="onPanelDragEnter"
    @dragleave="onPanelDragLeave"
    @dragover="onPanelDragOver"
    @drop="onPanelDrop"
  >
    <!-- Header toolbar -->
    <div class="content-header">
      <div class="content-header-left">
        <button class="toggle-btn" @click="store.sidebarCollapsed = !store.sidebarCollapsed" title="切换侧栏 (Ctrl+B)">
          <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 6h16M4 12h16M4 18h16"/>
          </svg>
        </button>
        <button class="toggle-btn" v-if="store.filePanelCollapsed" @click="store.filePanelCollapsed = false" title="展开文件列表">
          <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"/>
          </svg>
        </button>
        <div class="content-breadcrumb" v-if="currentFile">
          <span class="bc-cat">{{ currentCatName }}</span>
          <span class="bc-sep">/</span>
          <span class="bc-file">{{ currentFile.name }}</span>
          <span class="bc-time" v-if="fileTime"> · {{ fileTime }}</span>
        </div>
        <div class="content-breadcrumb" v-else>选择文件</div>
        <button
          v-if="store.storageReady"
          class="save-indicator"
          :class="store.saveStatus"
          :title="saveIndicatorTitle"
          @click="handleManualSave"
        >
          <span class="save-dot"></span>
          <span>{{ saveIndicatorText }}</span>
        </button>
      </div>
      <div class="content-actions" v-if="currentFile">
        <button class="action-btn" v-if="isPwdFile && isGlobalUnlocked()" @click="lockNow" title="立即锁定">
          <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
          </svg>
          锁定
        </button>
        <button class="action-btn" v-if="currentFile.type === 'markdown' && (!isPwdFile || isGlobalUnlocked())" @click="toggleVditorOutline" title="切换大纲">
          <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 6h16M4 12h16M4 18h7"/>
          </svg>
          大纲
        </button>
        <div class="action-select-wrapper" v-if="currentFile.type === 'markdown' && (!isPwdFile || isGlobalUnlocked())">
          <select class="action-select" v-model="store.mdEditMode" title="编辑模式">
            <option value="wysiwyg">所见即所得</option>
            <option value="ir">即时渲染</option>
            <option value="sv">分屏预览</option>
          </select>
        </div>
        <template v-if="currentFile.type !== 'markdown' && currentFile.type !== 'code' && (!isPwdFile || isGlobalUnlocked())">
          <div class="view-switch" title="切换列表或画廊视图">
            <button
              type="button"
              :class="{ active: currentViewMode === 'list' }"
              @click="switchViewMode('list')"
            >
              列表
            </button>
            <button
              type="button"
              :class="{ active: currentViewMode === 'gallery' }"
              @click="switchViewMode('gallery')"
            >
              画廊
            </button>
          </div>
          <button class="action-btn" @click="handleAddBlock" title="新建内容块">
            <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
          </button>
          <button class="action-btn" @click="toggleExpandCollapseAll" :title="isAllExpanded ? '折叠全部' : '展开全部'">
            {{ isAllExpanded ? '折叠全部' : '展开全部' }}
          </button>
        </template>
        <button class="action-btn" v-if="(currentFile.type === 'code' || currentFile.type === 'markdown') && (!isPwdFile || isGlobalUnlocked())" @click="doExportFile" title="导出此文件">
          导出
        </button>
        <button class="action-btn primary" v-if="!isPwdFile || isGlobalUnlocked()" @click="doCopyAll">
          复制全部
        </button>
      </div>
    </div>

    <!-- Content body -->
      <div class="content-body" ref="contentBodyRef">
        
        <!-- Empty state -->
      <div class="empty-state" v-if="!currentFile">
        <svg width="40" height="40" fill="none" stroke="currentColor" viewBox="0 0 24 24" opacity="0.15">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1" d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
        </svg>
        <p v-if="store.currentCat === 'c2'">请选择左侧文件，或点击加号新建</p>
        <p v-else>选择或创建一个文件</p>
        <p class="empty-hint">Ctrl+N 新建文件 · Ctrl+B 切换侧栏</p>
      </div>

      <!-- Locked state -->
      <div class="locked-state" v-else-if="isPwdFile && !isGlobalUnlocked()">
        <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24" opacity="0.15">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
        </svg>
        <p>此文件已加密，内容已隐藏</p>
        <button class="action-btn primary" @click="promptUnlock" style="margin-top: 12px; font-size: 14px; padding: 8px 24px;">点击解锁</button>
      </div>

      <!-- Markdown file -->
      <template v-else-if="currentFile.type === 'markdown'">
        <div id="vditor" class="vditor-container" style="flex: 1; overflow: hidden; display: flex; flex-direction: column; width: 100%; min-height: 0;"></div>
      </template>

      <!-- Code/Log/JSON/HTML files -->
      <template v-else-if="currentFile.type === 'code'">
        <div class="code-wrapper">
          <div class="code-editor-container">
            <!-- Syntax highlighted background -->
            <pre class="code-highlight-bg"><code class="hljs" v-html="highlightedCode"></code></pre>
            
            <!-- Transparent textarea for editing -->
            <textarea
              class="code-textarea"
              :value="currentFile.content || ''"
              @input="onMdInput($event.target.value)"
              @scroll="syncCodeScroll"
              ref="codeTextareaRef"
              spellcheck="false"
            ></textarea>
          </div>
        </div>
      </template>

      <!-- Text file with blocks (列表模式 / 画廊模式) -->
      <template v-else>
        <div class="content-layout">
          <!-- 画廊视图：多图/视频提示词一页铺开，提示词默认收起 -->
          <div v-if="currentViewMode === 'gallery'" class="gallery-grid">
            <article
              v-for="block in visibleBlocks"
              :key="block.id"
              class="gallery-card"
              :class="{ 'drop-target': dragOverBlockId === block.id }"
              @dragover.prevent="onBlockDragOver(block.id, $event)"
              @dragleave="onBlockDragLeave(block.id)"
              @drop.prevent.stop="onBlockDrop(block.id, $event)"
            >
              <!-- 媒体封面 -->
              <div
                v-if="block.media && block.media.length"
                class="g-stage"
                @click="openMediaLightbox(block.id, getActiveMediaIdx(block.id))"
              >
                <video
                  v-if="getActiveMedia(block).type === 'video'"
                  :src="resolveMediaSrc(getActiveMedia(block))"
                  muted
                  loop
                  playsinline
                  @mouseenter="$event.target.play?.()"
                  @mouseleave="$event.target.pause?.()"
                ></video>
                <img
                  v-else
                  :src="resolveMediaSrc(getActiveMedia(block))"
                  :alt="getActiveMedia(block).name"
                />
                <div class="g-badges">
                  <span class="g-pill" :class="{ video: getActiveMedia(block).type === 'video' }">
                    {{ getActiveMedia(block).type === 'video' ? '▶ 视频' : '图片' }}
                  </span>
                  <span v-if="block.media.length > 1" class="g-pill">
                    {{ getActiveMediaIdx(block.id) + 1 }}/{{ block.media.length }}
                  </span>
                </div>
                <div v-if="block.media.length > 1" class="g-sub-dots" @click.stop>
                  <button
                    v-for="(sub, idx) in block.media"
                    :key="sub.id"
                    type="button"
                    class="g-sub-thumb"
                    :class="{ active: idx === getActiveMediaIdx(block.id) }"
                    :title="sub.name"
                    @click="setActiveMediaIdx(block.id, idx)"
                  >
                    <video v-if="sub.type === 'video'" :src="resolveMediaSrc(sub)" muted></video>
                    <img v-else :src="resolveMediaSrc(sub)" :alt="sub.name" />
                  </button>
                </div>
              </div>
              <div
                v-else
                class="g-stage empty-media"
                @click="handlePickMediaForBlock(block.id)"
              >
                <span>纯文本提示词</span>
                <span class="g-empty-sub">拖入图片/视频 或点击添加</span>
              </div>

              <!-- 卡片标题 + 仅复制纯提示词 -->
              <div class="g-head">
                <template v-if="renamingBlockId === block.id">
                  <input
                    class="block-title-input"
                    v-model="block.title"
                    @blur="finishBlockRename(block, $event)"
                    @keydown.enter="$event.target.blur()"
                    @keydown.escape="renamingBlockId = null"
                    @click.stop
                    ref="blockRenameRef"
                    autofocus
                    spellcheck="false"
                  />
                </template>
                <div
                  v-else
                  class="g-title"
                  :title="block.title"
                  @dblclick.stop="startBlockRename(block)"
                >
                  <span v-if="block.starred" class="block-star">★</span>
                  <span v-html="hlText(block.title)"></span>
                </div>
                <div class="block-actions">
                  <button class="block-copy-btn" @click.stop="copyBlock(block)" title="仅复制纯提示词文本">
                    复制
                  </button>
                  <button class="block-btn" @click.stop="openBlockMenu($event, block)" title="更多操作">
                    <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 5v.01M12 12v.01M12 19v.01"/>
                    </svg>
                  </button>
                </div>
              </div>

              <!-- 提示词收起/展开抽屉 -->
              <div class="g-drawer">
                <div class="g-drawer-bar" @click="toggleBlock(block)">
                  <span class="g-drawer-snippet">
                    {{ block.collapsed ? (getBlockTextPreview(block) || '点击展开编辑提示词...') : '收起提示词' }}
                  </span>
                  <span class="g-drawer-toggle">{{ block.collapsed ? '展开' : '收起' }}</span>
                </div>
                <div v-show="!block.collapsed" class="g-drawer-editor">
                  <textarea
                    v-if="block.items && block.items[0]"
                    class="g-textarea"
                    v-model="block.items[0].text"
                    placeholder="输入或 Ctrl+V 粘贴提示词 / 截图..."
                    spellcheck="false"
                    @input="handleInput(block, $event)"
                    @paste="handleMediaPaste(block.id, $event)"
                  ></textarea>
                  <div class="g-drawer-meta">
                    <button type="button" class="g-link-btn" @click="handlePickMediaForBlock(block.id)">+ 添加媒体</button>
                    <button
                      v-if="block.media && block.media.length"
                      type="button"
                      class="g-link-btn"
                      @click="copyMediaPath(getActiveMedia(block))"
                    >
                      复制地址
                    </button>
                    <button
                      v-if="block.media && block.media.length"
                      type="button"
                      class="g-link-btn"
                      @click="openMediaLightbox(block.id, getActiveMediaIdx(block.id))"
                    >
                      查看大图 ↗
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <!-- 列表视图：1:1 保持原有极速体验，有媒体时轻量呈现 -->
          <div v-else class="blocks-container">
            <div
              v-for="block in visibleBlocks"
              :key="block.id"
              class="content-block"
              :class="{ 'drop-target': dragOverBlockId === block.id }"
              :data-block-id="block.id"
              @dragover.prevent="onBlockDragOver(block.id, $event)"
              @dragleave="onBlockDragLeave(block.id)"
              @drop.prevent.stop="onBlockDrop(block.id, $event)"
            >
              <!-- Block header -->
              <div class="block-header" @click="toggleBlock(block)">
                <div class="block-toggle" :class="{ collapsed: block.collapsed }">
                  <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"/>
                  </svg>
                </div>

                <template v-if="renamingBlockId === block.id">
                  <input
                    class="block-title-input"
                    v-model="block.title"
                    @blur="finishBlockRename(block, $event)"
                    @keydown.enter="$event.target.blur()"
                    @keydown.escape="renamingBlockId = null"
                    @click.stop
                    ref="blockRenameRef"
                    autofocus
                    spellcheck="false"
                  />
                </template>
                <template v-else>
                  <div class="block-title">
                    <span v-if="block.starred" class="block-star">★</span>
                    <span v-html="hlText(block.title)"></span>
                    <span
                      v-if="block.collapsed && block.media && block.media.length"
                      class="inline-mini-media"
                      @click.stop="openMediaLightbox(block.id, 0)"
                      title="点击预览图片/视频"
                    >
                      <template v-for="m in block.media.slice(0, 3)" :key="m.id">
                        <video v-if="m.type === 'video'" class="inline-mini-thumb" :src="resolveMediaSrc(m)" muted></video>
                        <img v-else class="inline-mini-thumb" :src="resolveMediaSrc(m)" :alt="m.name" />
                      </template>
                      <span class="inline-mini-count">{{ block.media.length }}</span>
                    </span>
                    <button class="block-inline-edit-btn" @click.stop="startBlockRename(block)" title="重命名">
                      <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/>
                      </svg>
                    </button>
                  </div>
                </template>

                <div class="block-actions">
                  <button class="block-media-add-btn" @click.stop="handlePickMediaForBlock(block.id)" title="添加图片或视频">
                    + 媒体
                  </button>
                  <button class="block-copy-btn" @click.stop="copyBlock(block)" title="仅复制纯提示词文本">
                    复制
                  </button>
                  <button class="block-btn" @click.stop="openBlockMenu($event, block)" title="更多操作">
                    <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"/>
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Block content -->
              <transition name="block-expand">
                <div class="block-content" v-show="isBlockExpanded(block)">
                  <!-- 展开态的横向媒体缩略图条 -->
                  <div v-if="block.media && block.media.length" class="block-media-row">
                    <div
                      v-for="(m, idx) in block.media"
                      :key="m.id"
                      class="media-thumb-tile"
                      :title="m.path || m.name"
                      @click="openMediaLightbox(block.id, idx)"
                    >
                      <video
                        v-if="m.type === 'video'"
                        :src="resolveMediaSrc(m)"
                        muted
                        loop
                        playsinline
                        @mouseenter="$event.target.play?.()"
                        @mouseleave="$event.target.pause?.()"
                      ></video>
                      <img v-else :src="resolveMediaSrc(m)" :alt="m.name" />
                      <span class="tile-badge">{{ m.type === 'video' ? '▶ 视频' : '图片' }}</span>
                      <button
                        type="button"
                        class="tile-path-btn"
                        title="复制本地文件地址"
                        @click.stop="copyMediaPath(m)"
                      >
                        地址
                      </button>
                    </div>
                    <button
                      type="button"
                      class="add-media-inline"
                      @click="handlePickMediaForBlock(block.id)"
                    >
                      <span>＋</span>
                      <span>添加媒体</span>
                    </button>
                  </div>

                  <template v-for="item in block.items" :key="item.id">
                    <!-- Text type -->
                    <div class="block-text-wrap">
                      <div
                        v-if="editingBlockId !== block.id"
                        class="block-text-display"
                        @click="startEdit(block)"
                      >
                        <span v-if="hasQuery" v-html="hlText(item.text)"></span>
                        <span v-else>{{ item.text || '' }}</span>
                      </div>
                      <textarea
                        v-else-if="editingBlockId === block.id"
                        :key="`ta-${block.id}-${item.id}`"
                        :id="`textarea-${block.id}`"
                        class="block-textarea"
                        v-model="item.text"
                        @compositionstart="isComposing = true"
                        @compositionend="onCompositionEnd(block, $event)"
                        @input="handleInput(block, $event)"
                        @focus="autoGrow($event.target)"
                        @blur="onTextareaBlur(block.id)"
                        @paste="handleMediaPaste(block.id, $event)"
                        @keydown.esc="$event.target.blur()"
                        ref="blockTextareaRef"
                        spellcheck="false"
                      ></textarea>
                    </div>
                  </template>
                </div>
              </transition>
            </div>
          </div>

          <!-- Search no-results hint -->
          <div class="search-no-blocks" v-if="hasQuery && visibleBlocks.length === 0 && currentFile">
            <p>此文件中没有匹配的内容块</p>
          </div>
          <!-- Add block -->
          <button class="add-block-btn" @click="handleAddBlock" v-if="!hasQuery">
            <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
            添加内容块
          </button>
        </div>
      </template>
    </div>

    <!-- 拖拽图片/视频悬浮提示遮罩（仅拖文件进内容区时出现） -->
    <div v-if="isPanelDraggingMedia" class="media-drop-overlay">
      <div class="media-drop-title">松开添加图片 / 视频</div>
      <div class="media-drop-sub">拖到空白处新建提示词块 · 拖到已有块/卡片上直接追加</div>
    </div>

    <!-- 媒体灯箱弹窗 -->
    <MediaLightbox
      :block-id="lightboxBlockId"
      :initial-index="lightboxMediaIndex"
      @close="lightboxBlockId = null"
    />

    <!-- Word count -->
    <div class="word-count" v-if="currentFile">
      <span>{{ wordCount }} 字</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, nextTick, watch, onMounted, onUnmounted, shallowRef } from 'vue'
import {
  store, findFile, getCurrentCat, addBlock as storeAddBlock, deleteBlock,
  addFile as storeAddFile, selectFile as storeSelectFile,
  highlightText, blockMatchesQuery, formatTime, showToast,
  isGlobalUnlocked, lockGlobal, unlockGlobal, isPasswordFile,
  exportFileAsText, downloadFile, flushSave,
  addBlockWithMedia, addMediaToBlock, setFileViewMode
} from '../stores/useStore.js'
import MediaLightbox from './MediaLightbox.vue'
import {
  resolveMediaSrc,
  ingestHtmlMediaFiles,
  pickLocalMediaFiles,
  isMediaFileName
} from '../utils/media.js'

const saveIndicatorText = computed(() => {
  if (store.saveStatus === 'saving') return '保存中...'
  if (store.saveStatus === 'error') return '保存失败，点击重试'
  return '已保存'
})

const saveIndicatorTitle = computed(() => {
  if (store.saveStatus === 'error') return `保存失败：${store.saveError || '未知错误'}（点击重试）`
  return store.storagePath ? `本地存储路径：${store.storagePath}（点击立即保存）` : '数据已保存到本地（点击立即保存）'
})

async function handleManualSave() {
  const ok = await flushSave()
  if (ok) showToast('已保存到本地磁盘')
}

// =============================================
// 媒体附件、画廊视图、拖拽与剪贴板粘贴逻辑
// =============================================
const activeMediaIdxMap = ref({})
const lightboxBlockId = ref(null)
const lightboxMediaIndex = ref(0)
const dragOverBlockId = ref(null)
const isPanelDraggingMedia = ref(false)
let panelDragDepth = 0

const currentViewMode = computed(() => {
  return currentFile.value?.viewMode === 'gallery' ? 'gallery' : 'list'
})

function switchViewMode(mode) {
  if (!currentFile.value) return
  setFileViewMode(currentFile.value.id, mode)
}

function getActiveMediaIdx(blockId) {
  return activeMediaIdxMap.value[blockId] || 0
}

function setActiveMediaIdx(blockId, idx) {
  activeMediaIdxMap.value = { ...activeMediaIdxMap.value, [blockId]: idx }
}

function getActiveMedia(block) {
  if (!block?.media?.length) return null
  const idx = getActiveMediaIdx(block.id)
  return block.media[idx] || block.media[0]
}

function getBlockTextPreview(block) {
  return (block?.items || []).map((i) => i.text).filter(Boolean).join(' ').trim()
}

function openMediaLightbox(blockId, mediaIndex = 0) {
  lightboxBlockId.value = blockId
  lightboxMediaIndex.value = mediaIndex
}

async function copyMediaPath(mediaItem) {
  const path = mediaItem?.path || mediaItem?.name || ''
  if (!path) return
  try {
    await navigator.clipboard.writeText(path)
    showToast('已复制本地文件地址')
  } catch {
    showToast('复制失败')
  }
}

async function handlePickMediaForBlock(blockId) {
  try {
    const mediaList = await pickLocalMediaFiles()
    if (!mediaList.length) return
    addMediaToBlock(blockId, mediaList)
    const file = currentFile.value
    const blk = file?.blocks?.find((b) => b.id === blockId)
    if (blk) {
      blk.collapsed = false
      setActiveMediaIdx(blockId, Math.max(0, (blk.media?.length || 1) - 1))
    }
    showToast(`已添加 ${mediaList.length} 个媒体`)
  } catch (err) {
    console.error('[Media] 选择媒体失败:', err)
    showToast('添加媒体失败')
  }
}

async function handleMediaPaste(blockId, event) {
  const files = Array.from(event.clipboardData?.files || []).filter((f) =>
    isMediaFileName(f.name, f.type)
  )
  if (!files.length) return
  event.preventDefault()
  try {
    const mediaList = await ingestHtmlMediaFiles(files, [])
    if (mediaList.length) {
      addMediaToBlock(blockId, mediaList)
      showToast(`已粘贴 ${mediaList.length} 个媒体`)
    }
  } catch (err) {
    console.error('[Media] 粘贴媒体失败:', err)
    showToast('粘贴媒体失败')
  }
}

function canAcceptMediaDrop() {
  const f = currentFile.value
  return Boolean(f && f.type !== 'markdown' && f.type !== 'code' && (!isPwdFile.value || isGlobalUnlocked()))
}

function onPanelDragEnter(e) {
  if (!canAcceptMediaDrop() || !e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
  panelDragDepth++
  isPanelDraggingMedia.value = true
}

function onPanelDragLeave() {
  if (panelDragDepth <= 0) return
  panelDragDepth--
  if (panelDragDepth <= 0) {
    panelDragDepth = 0
    isPanelDraggingMedia.value = false
    dragOverBlockId.value = null
  }
}

function onPanelDragOver(e) {
  if (!canAcceptMediaDrop() || !e.dataTransfer?.types?.includes('Files')) return
  e.preventDefault()
}

async function onPanelDrop(e) {
  panelDragDepth = 0
  isPanelDraggingMedia.value = false
  dragOverBlockId.value = null

  if (!canAcceptMediaDrop() || !e.dataTransfer?.files?.length) return
  const droppedFiles = Array.from(e.dataTransfer.files).filter((f) =>
    isMediaFileName(f.name, f.type)
  )
  if (!droppedFiles.length) return

  e.preventDefault()
  e.stopPropagation()

  try {
    const tauriPaths = window.__QUILL_LAST_DROPPED_PATHS__ || []
    const mediaList = await ingestHtmlMediaFiles(droppedFiles, tauriPaths)
    if (!mediaList.length) return
    const baseTitle = mediaList[0].name.replace(/\.[^.]+$/, '')
    const newBlock = addBlockWithMedia(baseTitle, mediaList)
    if (newBlock) {
      showToast(`已新建提示词块（含 ${mediaList.length} 个媒体）`)
      if (currentViewMode.value === 'list') {
        await nextTick()
        startEdit(newBlock)
      }
    }
  } catch (err) {
    console.error('[Media] 拖入媒体失败:', err)
    showToast('拖入媒体失败')
  }
}

function onBlockDragOver(blockId, e) {
  if (!canAcceptMediaDrop() || !e.dataTransfer?.types?.includes('Files')) return
  dragOverBlockId.value = blockId
}

function onBlockDragLeave(blockId) {
  if (dragOverBlockId.value === blockId) {
    dragOverBlockId.value = null
  }
}

async function onBlockDrop(blockId, e) {
  panelDragDepth = 0
  isPanelDraggingMedia.value = false
  dragOverBlockId.value = null

  if (!canAcceptMediaDrop() || !e.dataTransfer?.files?.length) return
  const droppedFiles = Array.from(e.dataTransfer.files).filter((f) =>
    isMediaFileName(f.name, f.type)
  )
  if (!droppedFiles.length) return

  try {
    const tauriPaths = window.__QUILL_LAST_DROPPED_PATHS__ || []
    const mediaList = await ingestHtmlMediaFiles(droppedFiles, tauriPaths)
    if (!mediaList.length) return
    addMediaToBlock(blockId, mediaList)
    const blk = currentFile.value?.blocks?.find((b) => b.id === blockId)
    if (blk) {
      blk.collapsed = false
      setActiveMediaIdx(blockId, Math.max(0, (blk.media?.length || 1) - 1))
    }
    showToast(`已追加 ${mediaList.length} 个媒体到该块`)
  } catch (err) {
    console.error('[Media] 追加媒体失败:', err)
    showToast('追加媒体失败')
  }
}

import Vditor from 'vditor'
import 'vditor/dist/index.css'



function lockNow() {
  lockGlobal()
  showToast('已锁定')
}

function promptUnlock() {
  store.lockFileId = '__global__'
  store.lockMode = 'unlock'
  store.lockCallback = () => {
    unlockGlobal()
    // 强制触发一次更新
    const cur = store.currentFile
    store.currentFile = null
    import('vue').then(({ nextTick }) => {
      nextTick(() => { store.currentFile = cur })
    })
  }
  store.lockVisible = true
}

const contentBodyRef = ref(null)
const blockTextareaRef = ref(null)
const blockRenameRef = ref(null)
const editingBlockId = ref(null)
const renamingBlockId = ref(null)
const mdEditFlex = ref(1)
const isComposing = ref(false)

const currentFile = computed(() => {
  return store.currentFile ? findFile(store.currentFile) : null
})

const currentCatName = computed(() => {
  if (!currentFile.value) return ''
  for (const catId in store.files) {
    if (store.files[catId].some(f => f.id === currentFile.value.id)) {
      const cat = store.categories.find(c => c.id === catId)
      return cat ? cat.name : ''
    }
  }
  return ''
})

const isPwdFile = computed(() => {
  return currentFile.value ? isPasswordFile(currentFile.value.id) : false
})
const hasQuery = computed(() => store.searchQuery.trim().length > 0)

const fileTime = computed(() => formatTime(currentFile.value?.updatedAt))

const sortedBlocks = computed(() => {
  if (!currentFile.value?.blocks) return []
  return [...currentFile.value.blocks].sort((a, b) => a.order - b.order)
})

// Visible blocks: filter by search query
// 若在「全局/分类」模式下只命中了文件名而正文未命中，保留展示该文件全部块，避免空白误导
const visibleBlocks = computed(() => {
  if (!hasQuery.value) return sortedBlocks.value
  const q = store.searchQuery.trim()
  const matched = sortedBlocks.value.filter(b => blockMatchesQuery(b, q))
  if (matched.length === 0 && store.searchScope !== 'file' && currentFile.value) {
    const tokens = q.toLowerCase().split(/\s+/).filter(Boolean)
    const nameLower = (currentFile.value.name || '').toLowerCase()
    if (tokens.every(t => nameLower.includes(t))) {
      return sortedBlocks.value
    }
  }
  return matched
})

// 搜索命中块正文时自动临时展开显示高亮内容（不破坏块原本的折叠状态）
function isBlockExpanded(block) {
  if (!block.collapsed) return true
  if (!hasQuery.value) return false
  const q = store.searchQuery.trim()
  return blockMatchesQuery(block, q)
}

const isAllExpanded = computed(() => {
  if (!currentFile.value || currentFile.value.type === 'markdown') return false
  const blocks = visibleBlocks.value
  if (!blocks || blocks.length === 0) return true
  return blocks.every(b => !b.collapsed)
})

function toggleExpandCollapseAll() {
  if (isAllExpanded.value) {
    doCollapseAll()
  } else {
    doExpandAll()
  }
}

const wordCount = computed(() => {
  if (!currentFile.value) return 0
  if (currentFile.value.type === 'markdown') return (currentFile.value.content || '').length
  return (currentFile.value.blocks || []).flatMap(b => (b.items || []).map(i => i.text)).join('').length
})

// Highlight helper
function hlText(text) {
  if (!text) return ''
  if (!hasQuery.value) return text.replace(/</g, '&lt;')
  return highlightText(text.replace(/</g, '&lt;'), store.searchQuery.trim())
}

import hljs from 'highlight.js'
import { open } from '@tauri-apps/plugin-shell'
const codeTextareaRef = ref(null)

function syncCodeScroll(e) {
  const bg = e.target.previousElementSibling
  if (bg) {
    bg.scrollTop = e.target.scrollTop
    bg.scrollLeft = e.target.scrollLeft
  }
}

const highlightedCode = computed(() => {
  if (!currentFile.value || currentFile.value.type !== 'code') return ''
  // 必须在最后加一个换行符，否则如果最后一行没有回车，textarea 和 pre 的高度对不齐
  const code = (currentFile.value.content || '') + '\n'
  const ext = currentFile.value.name?.split('.').pop()?.toLowerCase() || ''
  
  // Try to detect language based on file extension
  let language = 'plaintext'
  if (['html', 'htm', 'xml'].includes(ext)) language = 'html'
  else if (['js', 'jsx'].includes(ext)) language = 'javascript'
  else if (['ts', 'tsx'].includes(ext)) language = 'typescript'
  else if (['json'].includes(ext)) language = 'json'
  else if (['css', 'scss', 'less'].includes(ext)) language = 'css'
  else if (['py'].includes(ext)) language = 'python'
  else if (['java'].includes(ext)) language = 'java'
  else if (['cpp', 'c', 'h'].includes(ext)) language = 'cpp'
  else if (['rs'].includes(ext)) language = 'rust'
  else if (['go'].includes(ext)) language = 'go'
  else if (['sh', 'bash', 'zsh'].includes(ext)) language = 'bash'
  else if (['sql'].includes(ext)) language = 'sql'
  else if (['yaml', 'yml'].includes(ext)) language = 'yaml'

  try {
    const hlLang = language === 'html' ? 'xml' : language;
    console.log(`[DEBUG Highlight] File: ${currentFile.value.name}, Ext: ${ext}, Language: ${language}, hlLang: ${hlLang}`);
    const isLangLoaded = !!hljs.getLanguage(hlLang);
    console.log(`[DEBUG Highlight] Is '${hlLang}' loaded in highlight.js? ${isLangLoaded}`);
    
    if (language !== 'plaintext' && isLangLoaded) {
      const res = hljs.highlight(code, { language: hlLang }).value;
      console.log(`[DEBUG Highlight] Highlight successful. Output length: ${res.length}`);
      return res;
    }
    // Fallback to simple escaping for unsupported languages.
    console.log(`[DEBUG Highlight] Falling back to escaping. (isPlaintext: ${language === 'plaintext'}, isLangLoaded: ${isLangLoaded})`);
    return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  } catch (e) {
    console.error('[DEBUG Highlight] Highlight error:', e)
    return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  }
})

// Block operations
function toggleBlock(block) {
  block.collapsed = !block.collapsed
  if (block.collapsed && editingBlockId.value === block.id) {
    editingBlockId.value = null
  }
}

function onTextareaBlur(blockId) {
  if (editingBlockId.value === blockId) {
    editingBlockId.value = null
  }
}

// 切换分类或文件时立即退出编辑态，防止重新切回时 textarea 退回默认 120px 高度被截断
watch(
  () => [store.currentCat, store.currentFile],
  () => {
    editingBlockId.value = null
    renamingBlockId.value = null
  }
)

function doExpandAll() {
  if (currentFile.value?.blocks) {
    currentFile.value.blocks.forEach(b => b.collapsed = false)
    showToast('已展开全部')
  }
}

function doCollapseAll() {
  if (currentFile.value?.blocks) {
    currentFile.value.blocks.forEach(b => b.collapsed = true)
    showToast('已折叠全部')
  }
}

function doCopyAll() {
  if (!currentFile.value) return
  let text = ''
  if (currentFile.value.type === 'markdown' || currentFile.value.type === 'html' || currentFile.value.type === 'code') {
    text = currentFile.value.content || ''
  } else {
    text = (currentFile.value.blocks || []).map(b =>
      `[${b.title}]\n${(b.items || []).map(i => i.text).filter(Boolean).join('\n')}`
    ).filter(s => s.length > 10).join('\n\n')
  }
  navigator.clipboard?.writeText(text).then(() => showToast('已复制全部')).catch(() => showToast('复制失败'))
}

function doExportFile() {
  if (!currentFile.value) return
  const file = currentFile.value
  const text = exportFileAsText(file.id)
  
  let ext = '.txt'
  if (file.type === 'markdown') {
    ext = '.md'
  } else if (file.type === 'code') {
    const parts = file.name.split('.')
    if (parts.length > 1) {
      ext = '.' + parts.pop()
    }
  }
  
  downloadFile(text, file.name + (file.name.endsWith(ext) ? '' : ext))
}

function copyBlock(block) {
  const text = (block.items || []).map(i => i.text).filter(Boolean).join('\n')
  if (!text) { showToast('内容为空'); return }
  navigator.clipboard?.writeText(text).then(() => showToast('已复制: ' + block.title)).catch(() => showToast('复制失败'))
}

function copyText(text, label) {
  navigator.clipboard?.writeText(text).then(() => showToast('已复制: ' + (label || ''))).catch(() => showToast('复制失败'))
}

function handleAddBlock() {
  // We use @click on the add buttons so the browser natively blurs the current textarea
  // and completely flushes any IME composition BEFORE this function even runs.
  
  if (editingBlockId.value) {
    editingBlockId.value = null
  }
  
  const block = storeAddBlock()
  if (!block) return
  
  nextTick(() => {
    editingBlockId.value = block.id
    nextTick(() => {
      const ta = document.getElementById(`textarea-${block.id}`)
      if (ta) {
        ta.focus()
        ta.style.height = '120px'
      }
    })
  })
}

function startEdit(block) {
  editingBlockId.value = block.id
  nextTick(() => {
    const ta = document.getElementById(`textarea-${block.id}`)
    if (ta) {
      ta.focus()
      ta.style.height = Math.max(120, ta.scrollHeight) + 'px'
      ta.setSelectionRange(ta.value.length, ta.value.length)
    }
  })
}

function autoGrow(el) {
  el.style.height = 'auto'
  el.style.height = Math.max(120, el.scrollHeight) + 'px'
}

function onCompositionEnd(block, e) {
  isComposing.value = false
  // 拼音组合输入完成后，手动触发一次标题更新
  updateTitleIfDefault(block, e.target.value)
}

function updateTitleIfDefault(block, text) {
  if (!block) return
  
  const val = text.trim()
  if (!val) return

  // Check if it's a default title OR if the current title is exactly the prefix of the current text
  // (which means it was auto-generated from this text previously)
  const isDefaultTitle = /^标题\s*\d+$/.test(block.title)
  const isAutoGeneratedTitle = block.title === (val.length > 40 ? val.substring(0, 40) + '...' : val) || 
                               val.startsWith(block.title.replace('...', ''))

  if (isDefaultTitle || isAutoGeneratedTitle) {
    block.title = val.length > 40 ? val.substring(0, 40) + '...' : val
  }
}

function handleInput(block, e) {
  autoGrow(e.target)
  
  // Auto-update title if it's still a default title, but skip if using IME (Chinese Pinyin)
  if (!isComposing.value) {
    updateTitleIfDefault(block, e.target.value)
  }

  if (currentFile.value) {
    currentFile.value.updatedAt = Date.now()
  }
}

function startBlockRename(block) {
  renamingBlockId.value = block.id
  nextTick(() => {
    if (blockRenameRef.value && blockRenameRef.value[0]) {
      blockRenameRef.value[0].focus()
      blockRenameRef.value[0].select()
    } else if (blockRenameRef.value) {
      blockRenameRef.value.focus()
      blockRenameRef.value.select()
    }
  })
}

function handleInlineRenameBlockEvent(e) {
  const id = e.detail.id
  if (id) {
    const file = currentFile.value
    if (file && file.blocks) {
      const block = file.blocks.find(b => b.id === id)
      if (block) startBlockRename(block)
    }
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeyDown)
  window.addEventListener('quill-inline-rename-block', handleInlineRenameBlockEvent)
})
onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('quill-inline-rename-block', handleInlineRenameBlockEvent)
})

function finishBlockRename(block, e) {
  const val = e.target.value.trim()
  if (val) block.title = val
  renamingBlockId.value = null
}

function openBlockMenu(e, block) {
  store.blockMenuX = Math.min(e.clientX || e.pageX, window.innerWidth - 180)
  store.blockMenuY = Math.min(e.clientY || e.pageY, window.innerHeight - 180)
  store.blockMenuTarget = block.id
  store.blockMenuVisible = true
}

function unlockApi(item) {
  import('../stores/useStore.js').then(({ isGlobalUnlocked, unlockGlobal }) => {
    if (isGlobalUnlocked()) {
      item._locked = false
    } else {
      store.lockFileId = '__global__'
      store.lockMode = 'unlock'
      store.lockCallback = () => { 
        unlockGlobal()
        item._locked = false 
      }
      store.lockVisible = true
    }
  })
}

// === Keyboard shortcuts ===
function handleKeyDown(e) {
  // Don't handle shortcuts when typing in input/textarea
  const tag = e.target.tagName
  const isEditing = tag === 'INPUT' || tag === 'TEXTAREA'

  // Escape: close popups
  if (e.key === 'Escape') {
    if (store.lockVisible) { store.lockVisible = false; return }
    if (store.ctxVisible) { store.ctxVisible = false; return }
    if (store.blockMenuVisible) { store.blockMenuVisible = false; return }
    if (editingBlockId.value) { editingBlockId.value = null; return }
    if (store.searchQuery) { store.searchQuery = ''; return }
    if (store.mdEditMode) { store.mdEditMode = false; return }
    return
  }

  // Ctrl+B: toggle sidebar
  if (e.ctrlKey && e.key === 'b') {
    e.preventDefault()
    store.sidebarCollapsed = !store.sidebarCollapsed
    return
  }

  // Don't handle other shortcuts while editing text
  if (isEditing) return

  // Ctrl+N: new file
  if (e.ctrlKey && e.key === 'n') {
    e.preventDefault()
    const file = storeAddFile()
    if (file) {
      nextTick(() => {
        storeSelectFile(file.id)
        nextTick(() => {
          const display = document.querySelector('.block-text-display')
          if (display) display.click()
        })
      })
    }
    return
  }

  // Ctrl+Shift+N: new block
  if (e.ctrlKey && e.shiftKey && e.key === 'N') {
    e.preventDefault()
    handleAddBlock()
    return
  }

  // Ctrl+/: focus search
  if (e.ctrlKey && e.key === '/') {
    e.preventDefault()
    store.filePanelCollapsed = false
    nextTick(() => {
      const searchInput = document.querySelector('.search-input')
      if (searchInput) searchInput.focus()
    })
    return
  }
}

// Listen for block rename trigger from BlockMenu
watch(() => store.blockMenuVisible, (v) => {
  if (!v && store.blockMenuTarget) {
    // Menu was closed
  }
})

// Expose renamingBlockId for external trigger
defineExpose({ renamingBlockId, editingBlockId })
// =================== VDITOR SAFE LOGIC ===================
const vditorInstance = shallowRef(null)
let vditorReady = false

function toggleVditorOutline() {
  const btn = document.querySelector('.vditor-toolbar [data-type="outline"]')
  if (btn) btn.click()
}

function initVditor() {
  if (currentFile.value?.type !== 'markdown') return
  
  if (vditorInstance.value) {
    try {
      vditorInstance.value.destroy()
    } catch(e) {}
    vditorInstance.value = null
  }
  
  vditorReady = false
  
  nextTick(() => {
    const el = document.getElementById('vditor')
    if (!el) return
    
    const isDark = localStorage.getItem('quill-theme') === 'dark'
    
    vditorInstance.value = new Vditor('vditor', {
      height: '100%',
      value: currentFile.value.content || '',
      mode: store.mdEditMode,
      cache: { enable: false },
      cdn: '/vditor',
      theme: isDark ? 'dark' : 'classic',
      preview: {
        theme: {
          current: isDark ? 'dark' : 'light'
        }
      },
      outline: {
        enable: false,
        position: 'left'
      },
      toolbar: [
        'headings', 'bold', 'italic', 'strike', '|',
        'line', 'quote', 'list', 'ordered-list', 'check', '|',
        'code', 'inline-code', 'link', 'table', '|',
        'undo', 'redo', '|',
        {
          name: 'more',
          toolbar: [
            'both', 'export',
            'code-theme', 'content-theme'
          ],
        },
        {
          name: 'outline',
          icon: '<svg><use xlink:href="#vditor-icon-outline"></use></svg>',
          className: 'vditor-tool-hidden'
        }
      ],
      after: () => {
        vditorReady = true
      },
      input: (val) => {
        if (currentFile.value && currentFile.value.type === 'markdown' && currentFile.value.content !== val) {
          currentFile.value.content = val
          currentFile.value.updatedAt = Date.now()
        }
      }
    })
  })
}

watch(() => currentFile.value?.id, (newId, oldId) => {
  if (newId === oldId) return
  if (currentFile.value?.type === 'markdown') {
    initVditor()
  } else if (vditorInstance.value) {
    try { vditorInstance.value.destroy() } catch(e){}
    vditorInstance.value = null
    vditorReady = false
  }
})

watch(() => store.mdEditMode, (newMode) => {
  if (currentFile.value?.type === 'markdown') {
    initVditor()
  }
})

const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    if (mutation.attributeName === 'data-theme' && vditorInstance.value && vditorReady) {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
      vditorInstance.value.setTheme(isDark ? 'dark' : 'classic', isDark ? 'dark' : 'light')
    }
  })
})

onMounted(() => {
  observer.observe(document.documentElement, { attributes: true })
  if (currentFile.value?.type === 'markdown') {
    initVditor()
  }
})

onUnmounted(() => {
  observer.disconnect()
  if (vditorInstance.value) {
    try { vditorInstance.value.destroy() } catch(e){}
    vditorInstance.value = null
    vditorReady = false
  }
})
</script>

<style scoped>
.content-panel {
  display: flex; flex-direction: column;
  background: var(--surface); overflow: hidden; min-width: 0;
}

/* Header */
.content-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 32px; border-bottom: 1px solid var(--border-light);
  min-height: 56px; flex-shrink: 0; gap: 12px;
  position: relative;
  z-index: 100;
}
.content-header-left { display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1; }
.content-breadcrumb {
  font-size: 12px; color: var(--text-muted); white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis;
}
.bc-cat { color: var(--text-muted); }
.bc-sep { margin: 0 6px; color: var(--border); }
.bc-file { color: var(--text-secondary); }
.bc-time { color: var(--text-muted); font-size: 11px; }

.toggle-btn {
  width: 28px; height: 28px; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
  border: none; background: transparent; cursor: pointer;
  color: var(--text-muted); border-radius: 6px; transition: all 0.15s;
}
.toggle-btn:hover { background: var(--surface-hover); color: var(--text-primary); }

.content-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.action-btn {
  display: flex; align-items: center; gap: 5px; padding: 6px 11px;
  border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--surface); cursor: pointer; font-family: inherit;
  font-size: 12px; color: var(--text-secondary); transition: all 0.15s; white-space: nowrap;
}
.action-btn:hover { border-color: var(--text-muted); color: var(--text-primary); }
.action-btn.primary { background: var(--text-primary); color: var(--bg); border-color: var(--text-primary); }
.action-btn.primary:hover { background: var(--text-secondary); }

/* Content body */
.content-body {
  flex: 1; overflow-y: auto; padding: 0 40px; display: flex; flex-direction: column;
}
.content-layout { width: 100%; display: flex; flex-direction: column; flex: 1; padding: 32px 0 0 0; }
.blocks-container { flex: 1; display: flex; flex-direction: column; }

/* Blocks */
.content-block {
  margin-bottom: 20px;
  animation: fadeIn 0.2s ease;
}
.content-block:first-child { margin-top: 16px; }
.block-header {
  position: sticky; top: 0px; z-index: 10;
  display: flex; align-items: center; gap: 8px; padding: 10px 0 10px 14px;
  margin-bottom: 8px; border-left: 3px solid var(--accent);
  cursor: pointer; user-select: none;
  background: var(--surface);
  transition: box-shadow 0.2s;
  box-shadow: 0 -32px 0 0 var(--surface);
}
.block-toggle {
  width: 20px; height: 20px; display: flex; align-items: center; justify-content: center;
  color: var(--text-secondary); cursor: pointer; transition: transform 0.2s, color 0.15s;
  flex-shrink: 0;
}
.block-toggle svg {
  width: 14px; height: 14px;
}
.block-toggle:hover { color: var(--accent); }
.block-toggle.collapsed { transform: rotate(-90deg); }
.block-title { font-family: 'Cormorant Garamond', serif; font-size: calc(var(--app-font-size) + 2px); font-weight: 500; color: var(--text-primary); flex: 1; display: flex; align-items: center; gap: 6px; }
.block-star { color: var(--accent); margin-right: 4px; }
.block-inline-edit-btn {
  display: flex; align-items: center; justify-content: center;
  width: 20px; height: 20px; border: none; background: transparent;
  color: var(--text-muted); cursor: pointer; border-radius: 4px;
  opacity: 0; transition: all 0.15s;
}
.block-header:hover .block-inline-edit-btn { opacity: 0.6; }
.block-inline-edit-btn:hover { opacity: 1 !important; background: var(--surface-hover); color: var(--text-primary); }
.block-title-input {
  flex: 1; border: none; background: var(--surface-hover);
  font-family: 'Cormorant Garamond', serif; font-size: 17px; font-weight: 700;
  color: var(--accent); outline: none; padding: 2px 6px; border-radius: 4px;
}
.block-actions {
  display: flex; gap: 4px; transition: opacity 0.15s;
}

.block-copy-btn {
  display: flex; align-items: center; gap: 4px; padding: 4px 12px;
  border: 1px solid var(--accent); background: var(--accent-light);
  border-radius: 6px; cursor: pointer; font-family: inherit;
  font-size: 11px; color: var(--accent); transition: all 0.15s;
  white-space: nowrap; flex-shrink: 0; font-weight: 500;
}
.block-copy-btn:hover { background: var(--accent); color: white; }

.block-btn {
  width: 26px; height: 26px;
  display: flex; align-items: center; justify-content: center;
  border: none; background: transparent; cursor: pointer;
  color: var(--text-muted); border-radius: 4px; transition: all 0.1s;
}
.block-btn:hover { background: var(--surface-hover); color: var(--text-primary); }

/* Block content transition */
.block-content {
  padding-left: 22px;
  overflow: hidden;
}
.block-expand-enter-active, .block-expand-leave-active {
  transition: all 0.25s ease;
}
.block-expand-enter-from, .block-expand-leave-to {
  opacity: 0; max-height: 0;
}
.block-expand-enter-to, .block-expand-leave-from {
  opacity: 1; max-height: 800px;
}

.block-text-wrap { margin-bottom: 8px; }
.block-text-display {
  white-space: pre-wrap; word-break: break-word;
  font-size: 14px; line-height: 1.8;
  color: var(--text-secondary); padding: 8px 0;
  min-height: 40px; cursor: text;
}
.block-text-display:empty::before {
  content: '点击编辑添加内容...';
  color: var(--text-muted); font-style: italic;
}
.block-textarea {
  width: 100%; min-height: 120px; border: none; background: transparent;
  font-family: 'DM Sans', sans-serif; font-size: 14px; line-height: 1.8;
  color: var(--text-primary); resize: none; outline: none; padding: 8px 0;
}
.block-textarea::placeholder { color: var(--text-muted); }

/* Add block */
.add-block-container {
  position: sticky;
  bottom: 0;
  padding: 16px 0;
  background: var(--surface);
  z-index: 10;
  margin-top: 16px;
}
.add-block-btn {
  display: flex; align-items: center; justify-content: center; gap: 6px;
  padding: 16px; border: none;
  border-top: 1px dashed var(--border);
  cursor: pointer; color: var(--text-muted);
  font-size: 13px; transition: all 0.15s; background: none; font-family: inherit; width: 100%;
}
.add-block-btn:hover {
  color: var(--accent);
}

/* Search highlight */
:deep(.search-hl) {
  background: #fef08a;
  color: inherit;
  padding: 1px 2px;
  border-radius: 2px;
}

/* Search no results */
.search-no-blocks {
  text-align: center; padding: 40px 0; color: var(--text-muted); font-size: 13px;
}

/* API blocks */
.api-block {
  position: relative; background: #1a1814; border-radius: var(--radius);
  padding: 14px 18px; margin: 8px 0; overflow: hidden;
}
.api-block.locked .api-inner { filter: blur(6px); user-select: none; pointer-events: none; }
.api-block.locked .api-unlock-overlay { opacity: 1; pointer-events: auto; }
.api-inner { transition: filter 0.3s; }
.api-unlock-overlay {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center;
  background: rgba(26,24,20,0.85); border-radius: var(--radius);
  opacity: 0; pointer-events: none; transition: opacity 0.2s;
}
.api-unlock-btn {
  display: flex; align-items: center; gap: 8px; padding: 10px 18px;
  background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.15);
  border-radius: var(--radius); color: #e8e5e0; cursor: pointer;
  font-family: inherit; font-size: 13px; transition: all 0.15s;
}
.api-unlock-btn:hover { background: rgba(255,255,255,0.2); }
.api-label {
  font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em;
  color: #a09890; margin-bottom: 4px;
}
.api-value {
  font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #e8e5e0;
  display: flex; align-items: center; justify-content: space-between;
}
.api-copy {
  padding: 4px 10px; background: rgba(255,255,255,0.08); border: none;
  border-radius: 4px; color: #a09890; cursor: pointer; font-size: 11px;
  transition: all 0.1s;
}
.api-copy:hover { background: var(--accent); color: white; }

/* HTML Preview */
.html-preview-pane {
  background: #fff; color: #000;
  padding: 24px;
  overflow: auto;
  position: relative;
  z-index: 1;
  /* 强行创建一个新的包含块，约束内部的 fixed 元素 */
  transform: translateZ(0);
  contain: paint layout;
}
.html-preview-pane :deep(*) {
  max-width: 100%;
}
.code-editor-pane {
  border-left: none;
}

/* Code/Log/JSON */
.code-wrapper {
  width: 100%;
  height: calc(100vh - 56px);
  display: flex;
  flex-direction: column;
  padding: 16px;
}
.code-wrapper .md-source {
  flex: 1;
  padding: 24px;
  padding-bottom: 40px; /* 和 md-content 保持一致的底部留白 */
  font-family: 'JetBrains Mono', monospace;
  font-size: 13px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg);
}

/* Markdown */
.md-wrapper {
  display: grid; grid-template-columns: 1fr; gap: 0;
  width: 100%;
  position: relative;
}
.md-wrapper.editing {
  grid-template-columns: 1fr auto 1fr; gap: 0; width: 100%;
  height: 100%; min-height: 500px;
}
.md-wrapper.has-toc:not(.editing) {
  grid-template-columns: 200px 1fr;
  align-items: start;
}

.md-toc-pane {
  border-right: 1px solid var(--border-light);
  padding: 0;
  margin-right: 16px;
  background: var(--surface);
  display: flex; flex-direction: column;
  position: sticky; top: 0; height: calc(100vh - 120px);
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

.md-toc-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 16px; flex-shrink: 0;
}
.md-toc-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.md-toc-toggle {
  background: transparent; border: none; color: var(--text-muted);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; border-radius: 4px; transition: all 0.2s;
}
.md-toc-toggle:hover {
  background: var(--surface-hover); color: var(--text-primary);
}

.md-toc-list {
  list-style: none;
  padding: 0 16px 24px 16px;
  margin: 0;
  overflow-y: auto;
  flex: 1;
}
.md-toc-list li {
  margin-bottom: 8px;
  line-height: 1.4;
}
.md-toc-list a {
  color: var(--text-secondary);
  text-decoration: none;
  font-size: 13px;
  transition: color 0.2s;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.md-toc-list a:hover {
  color: var(--accent);
}
.md-preview-pane { 
  min-width: 0; padding-right: 16px;
  height: calc(100vh - 120px); overflow-y: auto;
}
.md-edit-pane { 
  min-width: 0; padding-left: 16px;
  height: calc(100vh - 120px);
}

/* Markdown resizer */
.md-resizer {
  width: 6px; cursor: col-resize; position: relative;
  background: var(--border); border-radius: 3px;
  transition: background 0.15s; flex-shrink: 0;
}
.md-resizer:hover, .md-resizer:active {
  background: var(--accent);
}

.md-source {
  width: 100%; height: 100%; border: 1px solid var(--border);
  border-radius: var(--radius); background: var(--bg);
  font-family: 'JetBrains Mono', monospace; font-size: 13px;
  line-height: 1.7; color: var(--text-primary); resize: none;
  outline: none; padding: 16px; overflow-y: auto;
}
.md-source:focus { border-color: var(--accent); }

/* Markdown rendered */
.md-content { padding-bottom: 40px; }
.md-content :deep(h1), .md-content :deep(h2), .md-content :deep(h3),
.md-content :deep(h4), .md-content :deep(h5), .md-content :deep(h6) {
  font-family: 'Cormorant Garamond', serif; font-weight: 500;
  color: var(--text-primary); margin: 1.5em 0 0.6em;
}
.md-content :deep(h1) { font-size: 28px; border-bottom: 1px solid var(--border-light); padding-bottom: 8px; }
.md-content :deep(h2) { font-size: 22px; border-bottom: 1px solid var(--border-light); padding-bottom: 6px; }
.md-content :deep(h3) { font-size: 18px; }
.md-content :deep(p) { line-height: 1.8; margin-bottom: 1em; color: var(--text-secondary); }
.md-content :deep(a) { color: var(--accent); text-decoration: none; }
.md-content :deep(a:hover) { text-decoration: underline; }
.md-content :deep(strong) { font-weight: 600; color: var(--text-primary); }
.md-content :deep(em) { font-style: italic; }
.md-content :deep(code) {
  font-family: 'JetBrains Mono', monospace; font-size: 13px;
  background: var(--surface-hover); padding: 2px 6px; border-radius: 4px;
  color: var(--text-primary);
}
.md-content :deep(pre) {
  margin: 1.2em 0;
  border-radius: 8px;
  overflow: hidden;
}
.md-content :deep(pre code) {
  font-family: 'JetBrains Mono', monospace;
  font-size: 13px;
  line-height: 1.6;
}
.md-content :deep(ul), .md-content :deep(ol) { padding-left: 1.5em; margin-bottom: 1em; color: var(--text-secondary); }
.md-content :deep(li) { margin-bottom: 0.4em; line-height: 1.7; }
.md-content :deep(li:has(> input[type="checkbox"])) { list-style: none; margin-left: -1.5em; display: flex; align-items: flex-start; }
.md-content :deep(li > p) { margin-bottom: 0.2em; }
.md-content :deep(blockquote) {
  border-left: 3px solid var(--accent);
  margin: 1em 0; color: var(--text-muted); font-style: italic;
  background: var(--surface-hover); padding: 12px 16px; border-radius: 0 8px 8px 0;
}
.md-content :deep(.markdown-alert) {
  padding: 8px 16px;
  margin-bottom: 16px;
  color: inherit;
  border-left: .25em solid var(--accent);
  background-color: var(--surface-hover);
  border-radius: 0 8px 8px 0;
}
.md-content :deep(.markdown-alert-title) {
  display: flex;
  font-weight: 600;
  align-items: center;
  line-height: 1;
  margin-bottom: 8px;
}
.md-content :deep(.markdown-alert.markdown-alert-note) { border-left-color: #0969da; }
.md-content :deep(.markdown-alert.markdown-alert-note .markdown-alert-title) { color: #0969da; }
.md-content :deep(.markdown-alert.markdown-alert-tip) { border-left-color: #1a7f37; }
.md-content :deep(.markdown-alert.markdown-alert-tip .markdown-alert-title) { color: #1a7f37; }
.md-content :deep(.markdown-alert.markdown-alert-important) { border-left-color: #8250df; }
.md-content :deep(.markdown-alert.markdown-alert-important .markdown-alert-title) { color: #8250df; }
.md-content :deep(.markdown-alert.markdown-alert-warning) { border-left-color: #bf8700; }
.md-content :deep(.markdown-alert.markdown-alert-warning .markdown-alert-title) { color: #bf8700; }
.md-content :deep(.markdown-alert.markdown-alert-caution) { border-left-color: #cf222e; }
.md-content :deep(.markdown-alert.markdown-alert-caution .markdown-alert-title) { color: #cf222e; }
.md-content :deep(hr) {
  border: 0; border-top: 1px solid var(--border-light); margin: 2em 0;
}
.md-content :deep(table) {
  width: 100%; border-collapse: collapse; margin: 1.5em 0;
  font-size: 14px;
}
.md-content :deep(th), .md-content :deep(td) {
  border: 1px solid var(--border); padding: 10px 14px; text-align: left;
}
.md-content :deep(th) {
  background: var(--surface-hover); font-weight: 600; color: var(--text-primary);
}
.md-content :deep(tr:nth-child(even)) { background: var(--surface-hover); }
.md-content :deep(img) {
  max-width: 100%; height: auto; border-radius: 8px; margin: 1em 0;
}
.md-content :deep(input[type="checkbox"]) {
  margin-right: 8px; margin-top: 4px; accent-color: var(--accent); cursor: pointer;
}

/* Empty state & Locked state */
.empty-state, .locked-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  height: 100%; min-height: 300px; color: var(--text-muted); text-align: center; gap: 14px;
}
.empty-state p, .locked-state p { font-size: 14px; }
.empty-hint { font-size: 12px; opacity: 0.6; }

/* Word count */
.word-count {
  position: fixed; bottom: 16px; right: 24px; font-size: 11px;
  color: var(--text-muted); background: var(--surface);
  padding: 4px 10px; border-radius: 20px; border: 1px solid var(--border-light);
  z-index: 100;
}
/* Vditor deep overrides */
:deep(.vditor) {
  border: none !important;
}
:deep(.vditor-toolbar) {
  background-color: var(--surface) !important;
  border-bottom: 1px solid var(--border-light) !important;
}
:deep(.vditor-toolbar__item) {
  color: var(--text-secondary) !important;
}
:deep(.vditor-toolbar__item:hover) {
  background-color: var(--surface-hover) !important;
}
:deep(.vditor-content) {
  background-color: transparent !important;
}
:deep(.vditor-tool-hidden) {
  display: none !important;
}
:deep(.vditor-toolbar__divider) {
  border-left: 1px solid var(--border) !important;
}
:deep(.vditor-ir pre.vditor-reset),
:deep(.vditor-sv) {
  background-color: transparent !important;
}
:deep(.vditor-reset) {
  color: var(--text-primary) !important;
  font-family: 'DM Sans', sans-serif !important;
  font-size: 14px !important;
  line-height: 1.8 !important;
  padding-bottom: 80px !important; /* Prevent truncation at bottom */
  padding-left: 60px !important;
  padding-right: 60px !important;
  max-width: 100% !important;
  width: 100% !important;
  box-sizing: border-box !important;
}
:deep(.vditor-reset p) {
  margin-bottom: 1em !important;
}
:deep(.vditor-outline) {
  border: none !important;
  background-color: var(--surface) !important;
}
:deep(.vditor--fullscreen) {
  z-index: 10000 !important; /* Fallback: if triggered via shortcut, ensure it covers the app header so exit is clickable */
}

/* Action Select Dropdown */
.action-select-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}
.select-icon {
  position: absolute;
  left: 8px;
  color: var(--text-secondary);
  pointer-events: none;
}
.action-select {
  appearance: none;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 5px 28px 5px 26px;
  font-family: inherit;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
  outline: none;
}
.action-select:hover {
  border-color: var(--text-muted);
  color: var(--text-primary);
}
.action-select-wrapper::after {
  content: '';
  position: absolute;
  right: 10px;
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 4px solid var(--text-secondary);
  pointer-events: none;
}

/* Save Status Indicator */
.save-indicator {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  margin-left: 6px;
  border-radius: 99px;
  border: 1px solid transparent;
  background: transparent;
  font-size: 11px;
  color: var(--text-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}
.save-indicator:hover {
  background: var(--surface-hover, rgba(0, 0, 0, 0.04));
  color: var(--text-secondary);
}
.save-indicator .save-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4a8c6f;
}
.save-indicator.saving .save-dot {
  background: #d4943a;
}
.save-indicator.error {
  color: #c44a3a;
  background: #fdf0ef;
  border-color: #f3cbc6;
}
.save-indicator.error .save-dot {
  background: #c44a3a;
}

/* View Mode Switch */
.view-switch {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 2px;
  background: var(--bg);
}
.view-switch button {
  padding: 3px 9px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-family: inherit;
  font-size: 11.5px;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.14s;
}
.view-switch button.active {
  background: var(--surface);
  color: var(--text-primary);
  font-weight: 500;
  box-shadow: var(--shadow-sm);
}

/* Drop highlight */
.content-block.drop-target {
  background: var(--accent-light);
  box-shadow: 0 0 0 1.5px var(--accent);
  border-radius: 6px;
}

/* List view inline mini media */
.inline-mini-media {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
  flex-shrink: 0;
}
.inline-mini-thumb {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  object-fit: cover;
  border: 1px solid var(--border);
  background: #1a1814;
  display: block;
}
.inline-mini-count {
  font-family: 'DM Sans', sans-serif;
  font-size: 11px;
  color: var(--text-muted);
  margin-left: 2px;
}
.block-media-add-btn {
  padding: 4px 8px;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 6px;
  font-size: 11px;
  color: var(--text-muted);
  cursor: pointer;
  opacity: 0;
  transition: all 0.14s;
  font-family: inherit;
  white-space: nowrap;
}
.block-header:hover .block-media-add-btn {
  opacity: 1;
}
.block-media-add-btn:hover {
  background: var(--surface-hover);
  color: var(--accent);
}

/* List view expanded media strip */
.block-media-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 6px 0 10px;
  align-items: center;
}
.media-thumb-tile {
  position: relative;
  width: 116px;
  height: 76px;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #1a1814;
  cursor: pointer;
  transition: transform 0.14s, border-color 0.14s;
}
.media-thumb-tile:hover {
  transform: translateY(-1px);
  border-color: var(--accent);
}
.media-thumb-tile img,
.media-thumb-tile video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.tile-badge {
  position: absolute;
  bottom: 4px;
  left: 4px;
  background: rgba(20, 18, 16, 0.72);
  color: #fff;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  backdrop-filter: blur(4px);
}
.tile-path-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  border: none;
  background: rgba(20, 18, 16, 0.72);
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.14s;
}
.media-thumb-tile:hover .tile-path-btn {
  opacity: 1;
}
.add-media-inline {
  height: 76px;
  padding: 0 12px;
  border: 1px dashed var(--border);
  border-radius: 6px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11.5px;
  font-family: inherit;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  transition: all 0.14s;
}
.add-media-inline:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-light);
}

/* Gallery View */
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(256px, 1fr));
  gap: 16px;
  align-items: start;
  margin-bottom: 16px;
}
.gallery-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.gallery-card:hover {
  border-color: var(--text-muted);
  box-shadow: var(--shadow-md);
}
.gallery-card.drop-target {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-light);
}
.g-stage {
  position: relative;
  aspect-ratio: 16 / 10;
  background: #1a1814;
  cursor: pointer;
  overflow: hidden;
}
.g-stage img,
.g-stage video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.g-stage.empty-media {
  background: var(--bg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  font-size: 12px;
  gap: 4px;
  border-bottom: 1px solid var(--border-light);
}
.g-empty-sub {
  font-size: 11px;
  opacity: 0.75;
}
.g-badges {
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  justify-content: space-between;
  pointer-events: none;
}
.g-pill {
  background: rgba(26, 24, 20, 0.7);
  backdrop-filter: blur(6px);
  color: #fff;
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 99px;
}
.g-pill.video {
  background: rgba(196, 93, 58, 0.88);
}
.g-sub-dots {
  position: absolute;
  bottom: 7px;
  left: 8px;
  display: flex;
  gap: 4px;
}
.g-sub-thumb {
  width: 28px;
  height: 20px;
  border-radius: 4px;
  overflow: hidden;
  border: 1.5px solid rgba(255, 255, 255, 0.5);
  opacity: 0.8;
  padding: 0;
  background: #000;
  cursor: pointer;
}
.g-sub-thumb.active {
  border-color: #fff;
  opacity: 1;
}
.g-sub-thumb img,
.g-sub-thumb video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.g-head {
  padding: 10px 12px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.g-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.g-drawer {
  border-top: 1px solid var(--border-light);
  background: var(--bg);
}
.g-drawer-bar {
  padding: 7px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-muted);
  cursor: pointer;
  user-select: none;
}
.g-drawer-bar:hover {
  color: var(--text-primary);
}
.g-drawer-snippet {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.g-drawer-toggle {
  color: var(--accent);
  flex-shrink: 0;
}
.g-drawer-editor {
  padding: 0 12px 10px;
}
.g-textarea {
  width: 100%;
  min-height: 76px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text-primary);
  padding: 7px 9px;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
}
.g-textarea:focus {
  border-color: var(--accent);
}
.g-drawer-meta {
  margin-top: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.g-link-btn {
  border: none;
  background: transparent;
  font-family: inherit;
  font-size: 11px;
  color: var(--text-secondary);
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}
.g-link-btn:hover {
  background: var(--surface-hover);
  color: var(--accent);
}

/* Global Media Drop Overlay */
.media-drop-overlay {
  position: absolute;
  inset: 16px;
  background: rgba(250, 249, 247, 0.9);
  backdrop-filter: blur(4px);
  border: 1.5px dashed var(--accent);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--accent);
  z-index: 60;
  pointer-events: none;
}
.media-drop-title {
  font-size: 15px;
  font-weight: 500;
}
.media-drop-sub {
  font-size: 12px;
  color: var(--text-secondary);
}

</style>
