<template>
  <dialog
    ref="dialogRef"
    class="media-lightbox"
    closedby="any"
    aria-labelledby="media-lightbox-title"
    @close="onDialogClose"
    @click="onBackdropClick"
  >
    <div v-if="block && currentMedia" class="lb-grid">
      <!-- 左侧：高清图片 / 视频播放区 -->
      <div class="lb-stage">
        <div class="lb-media-wrap">
          <video
            v-if="currentMedia.type === 'video'"
            :key="currentMedia.id"
            :src="resolveMediaSrc(currentMedia)"
            controls
            autoplay
            playsinline
            class="lb-media-el"
          ></video>
          <img
            v-else
            :key="currentMedia.id"
            :src="resolveMediaSrc(currentMedia)"
            :alt="currentMedia.name"
            class="lb-media-el"
          />
        </div>

        <div v-if="mediaList.length > 1" class="lb-thumbs">
          <button
            v-for="(m, idx) in mediaList"
            :key="m.id"
            type="button"
            class="lb-thumb"
            :class="{ active: idx === activeIndex }"
            :title="m.name"
            @click="activeIndex = idx"
          >
            <video v-if="m.type === 'video'" :src="resolveMediaSrc(m)" muted></video>
            <img v-else :src="resolveMediaSrc(m)" :alt="m.name" />
          </button>
        </div>
      </div>

      <!-- 右侧：路径信息 + 关联提示词编辑与复制 -->
      <div class="lb-side">
        <div class="lb-side-head">
          <h3 id="media-lightbox-title" class="lb-title">{{ block.title }}</h3>
          <button type="button" class="lb-close-btn" aria-label="关闭预览" @click="close">✕</button>
        </div>

        <div class="lb-info-box">
          <div class="lb-info-bar">
            <span>本地文件地址</span>
            <div class="lb-info-actions">
              <button type="button" class="lb-mini-btn" @click="copyPath">复制地址</button>
              <button type="button" class="lb-mini-btn" @click="handleReveal">打开目录</button>
              <button type="button" class="lb-mini-btn" @click="handleOpenExternal">系统打开</button>
            </div>
          </div>
          <div class="lb-path-code">{{ currentMedia.path || currentMedia.name }}</div>
          <div class="lb-file-foot">
            <span>{{ currentMedia.type === 'video' ? '视频' : '图片' }} · {{ currentMedia.name }}</span>
            <button type="button" class="lb-mini-btn danger" @click="handleRemoveCurrent">移除此附件</button>
          </div>
        </div>

        <div class="lb-prompt-section">
          <div class="lb-info-bar">
            <span>关联提示词（实时保存）</span>
            <span class="lb-accent-tip">复制时仅复制纯文本</span>
          </div>
          <textarea
            v-if="primaryItem"
            v-model="primaryItem.text"
            class="lb-prompt-textarea"
            placeholder="输入或粘贴提示词..."
            spellcheck="false"
            @input="onPromptInput"
          ></textarea>
        </div>

        <div class="lb-footer">
          <button type="button" class="lb-btn" @click="close">关闭</button>
          <button type="button" class="lb-btn primary" @click="copyPromptOnly">仅复制提示词</button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { findFile, store, showToast, removeMediaFromBlock } from '../stores/useStore.js'
import { resolveMediaSrc, revealMediaInFolder, openMediaExternal } from '../utils/media.js'

const props = defineProps({
  blockId: { type: String, default: null },
  initialIndex: { type: Number, default: 0 }
})

const emit = defineEmits(['close'])

const dialogRef = ref(null)
const activeIndex = ref(0)

const block = computed(() => {
  if (!props.blockId) return null
  const file = findFile(store.currentFile)
  return file?.blocks?.find((b) => b.id === props.blockId) || null
})

const mediaList = computed(() => block.value?.media || [])
const currentMedia = computed(() => mediaList.value[activeIndex.value] || mediaList.value[0] || null)
const primaryItem = computed(() => {
  if (!block.value) return null
  if (!block.value.items || !block.value.items.length) {
    block.value.items = [{ id: 'i' + Date.now(), label: '', text: '', type: 'text' }]
  }
  return block.value.items[0]
})

watch(
  () => [props.blockId, props.initialIndex],
  async ([bid, idx]) => {
    if (bid) {
      activeIndex.value = idx || 0
      await nextTick()
      if (dialogRef.value && !dialogRef.value.open) {
        dialogRef.value.showModal()
      }
    } else if (dialogRef.value?.open) {
      dialogRef.value.close()
    }
  },
  { immediate: true }
)

function close() {
  if (dialogRef.value?.open) dialogRef.value.close()
  emit('close')
}

function onDialogClose() {
  emit('close')
}

// Fallback for runtimes without closedby="any" support
function onBackdropClick(event) {
  if ('closedBy' in HTMLDialogElement.prototype) return
  const dlg = dialogRef.value
  if (!dlg || event.target !== dlg) return
  const rect = dlg.getBoundingClientRect()
  const inside =
    rect.top <= event.clientY &&
    event.clientY <= rect.top + rect.height &&
    rect.left <= event.clientX &&
    event.clientX <= rect.left + rect.width
  if (!inside) dlg.close()
}

function onPromptInput() {
  const file = findFile(store.currentFile)
  if (file) file.updatedAt = Date.now()
}

async function copyPromptOnly() {
  if (!block.value) return
  const text = (block.value.items || []).map((i) => i.text).filter(Boolean).join('\n\n')
  try {
    await navigator.clipboard.writeText(text)
    showToast('已复制提示词（纯文本）')
  } catch {
    showToast('复制失败')
  }
}

async function copyPath() {
  const path = currentMedia.value?.path || currentMedia.value?.name || ''
  if (!path) return
  try {
    await navigator.clipboard.writeText(path)
    showToast('已复制本地文件地址')
  } catch {
    showToast('复制失败')
  }
}

async function handleReveal() {
  const path = currentMedia.value?.path
  if (!path) return
  try {
    await revealMediaInFolder(path)
  } catch (e) {
    showToast(String(e))
  }
}

async function handleOpenExternal() {
  const path = currentMedia.value?.path
  if (!path) return
  try {
    await openMediaExternal(path)
  } catch (e) {
    showToast(String(e))
  }
}

function handleRemoveCurrent() {
  if (!block.value || !currentMedia.value) return
  const idToRemove = currentMedia.value.id
  removeMediaFromBlock(block.value.id, idToRemove)
  if (mediaList.value.length === 0) {
    close()
  } else if (activeIndex.value >= mediaList.value.length) {
    activeIndex.value = mediaList.value.length - 1
  }
  showToast('已从笔记移除该媒体（不会删除硬盘原文件）')
}
</script>

<style scoped>
.media-lightbox {
  margin: auto;
  padding: 0;
  border: none;
  border-radius: var(--radius-lg);
  background: var(--surface);
  color: var(--text-primary);
  width: min(1000px, 92vw);
  height: min(660px, 88vh);
  box-shadow: var(--shadow-xl);
  overflow: hidden;
}
.media-lightbox::backdrop {
  background: rgba(20, 18, 15, 0.65);
  backdrop-filter: blur(4px);
}
.lb-grid {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  height: 100%;
}
.lb-stage {
  background: #141210;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}
.lb-media-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  min-height: 0;
  overflow: hidden;
}
.lb-media-el {
  max-width: 100%;
  max-height: 100%;
  border-radius: 6px;
  object-fit: contain;
}
.lb-thumbs {
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.06);
  display: flex;
  gap: 8px;
  overflow-x: auto;
  justify-content: center;
}
.lb-thumb {
  width: 52px;
  height: 36px;
  border-radius: 4px;
  overflow: hidden;
  border: 2px solid transparent;
  opacity: 0.6;
  padding: 0;
  background: #000;
  cursor: pointer;
  flex-shrink: 0;
}
.lb-thumb.active {
  border-color: var(--accent);
  opacity: 1;
}
.lb-thumb img,
.lb-thumb video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.lb-side {
  padding: 18px 20px;
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
}
.lb-side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.lb-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 19px;
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.lb-close-btn {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
}
.lb-close-btn:hover {
  background: var(--surface-hover);
  color: var(--text-primary);
}

.lb-info-box {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 10px 12px;
}
.lb-info-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}
.lb-info-actions {
  display: flex;
  gap: 4px;
}
.lb-mini-btn {
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-family: inherit;
}
.lb-mini-btn:hover {
  background: var(--surface-hover);
  color: var(--accent);
}
.lb-mini-btn.danger:hover {
  color: var(--danger);
  background: var(--danger-light);
}
.lb-path-code {
  margin-top: 6px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  color: var(--text-primary);
  word-break: break-all;
  line-height: 1.5;
}
.lb-file-foot {
  margin-top: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--border-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
}

.lb-prompt-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 160px;
}
.lb-accent-tip {
  color: var(--accent);
}
.lb-prompt-textarea {
  flex: 1;
  width: 100%;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg);
  color: var(--text-primary);
  padding: 10px 12px;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.7;
  resize: none;
  outline: none;
}
.lb-prompt-textarea:focus {
  background: var(--surface);
  border-color: var(--accent);
}

.lb-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.lb-btn {
  padding: 6px 14px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  font-family: inherit;
}
.lb-btn:hover {
  color: var(--text-primary);
  border-color: var(--text-muted);
}
.lb-btn.primary {
  background: var(--text-primary);
  border-color: var(--text-primary);
  color: var(--bg);
}
.lb-btn.primary:hover {
  opacity: 0.9;
}
</style>
