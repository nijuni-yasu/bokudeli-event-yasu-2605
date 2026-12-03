<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import {
  mdiCircle,
  mdiFormatBold,
  mdiFormatHeader3,
  mdiFormatItalic,
  mdiFormatListBulleted,
  mdiFormatListNumbered,
  mdiFormatStrikethroughVariant,
  mdiFormatUnderline,
  mdiImagePlusOutline,
  mdiLinkVariant,
  mdiRedo,
  mdiUndo,
} from '@mdi/js'
import { hasRemoteImage, normalizePastedRichTextHtml } from '@shokujii/base/utils/normalizePastedRichTextHtml'
import { normalizeLinkUrl } from '@shokujii/base/utils/normalizeLinkUrl'
import {
  buildEventDescExtensions,
  insertUploadedImages,
  EVENT_DESC_IMAGE_MIME_TYPES,
  type EventDescImageInsertTarget,
  type EventDescImageUploader,
} from '@shokujii/base/utils/eventDescEditorExtensions'

/**
 * イベントの開催内容（event_desc）用リッチテキストエディタ（#2507）。
 * 書式はツールバーで付けられる範囲に限る。過去に TinyMCE で保存した HTML も読み込める。
 */
const props = withDefaults(
  defineProps<{
    readonly?: boolean
    error?: boolean
    uploadImage: EventDescImageUploader
  }>(),
  { readonly: false, error: false },
)

const model = defineModel<string>({ required: true })

const { t: $t } = useI18n()

/** 赤の文字色。黒（本文色 #2E263DB3）を選んだときは色指定を外して本文色に戻す */
const RED_COLOR = '#FF4C51'

/** 画像アップロード中か。親はこれを見て保存ボタンを止める（アップロード前の保存で画像が抜けるのを防ぐ） */
const uploading = defineModel<boolean>('uploading', { default: false })
const uploadError = ref('')

const insertImages = async (target: EventDescImageInsertTarget, files: File[], pos?: number): Promise<void> => {
  if (props.readonly) return
  uploadError.value = ''
  uploading.value = true
  try {
    await insertUploadedImages(target, files, props.uploadImage, pos)
  } catch (error) {
    console.error('Image upload failed:', error)
    uploadError.value =
      error instanceof Error && error.message !== '' ? error.message : $t('event_desc_editor.image_upload_failed')
  } finally {
    uploading.value = false
  }
}

const editor = useEditor({
  content: model.value ?? '',
  editable: !props.readonly,
  extensions: buildEventDescExtensions({
    onDrop: (currentEditor, files, pos) => {
      void insertImages(currentEditor, files, pos)
    },
    onPaste: (currentEditor, files, pasteContent) => {
      // HTML に http(s) の画像があれば HTML 側を使う（二重挿入を避ける）。
      // data: / blob: の画像はスキーマで落ちるため、そのときはファイルをアップロードする
      if (pasteContent != null && hasRemoteImage(pasteContent)) return
      void insertImages(currentEditor, files)
    },
  }),
  editorProps: {
    transformPastedHTML: (html) => normalizePastedRichTextHtml(html),
  },
  onUpdate: ({ editor: current }) => {
    model.value = current.getHTML()
  },
})

watch(model, (value) => {
  const current = editor.value
  if (current == null) return
  if ((value ?? '') === current.getHTML()) return
  current.commands.setContent(value ?? '', { emitUpdate: false })
})

watch(
  () => props.readonly,
  (readonly) => {
    editor.value?.setEditable(!readonly)
  },
)

const isActive = (name: string, attrs?: Record<string, unknown>) => editor.value?.isActive(name, attrs) ?? false
// エディタの状態はトランザクションごとに再描画で読むため、computed でキャッシュしない
const canUndo = () => editor.value?.can().undo() ?? false
const canRedo = () => editor.value?.can().redo() ?? false

const fileInput = ref<HTMLInputElement | null>(null)

const onImageButton = () => {
  fileInput.value?.click()
}

const onFileSelected = async (e: Event): Promise<void> => {
  const input = e.target
  if (!(input instanceof HTMLInputElement)) return
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (editor.value == null || files.length === 0) return
  await insertImages(editor.value, files)
}

const linkDialog = ref(false)
const linkUrl = ref('')
const linkError = ref('')

const openLinkDialog = () => {
  const href = editor.value?.getAttributes('link').href
  linkUrl.value = typeof href === 'string' ? href : ''
  linkError.value = ''
  linkDialog.value = true
}

const applyLink = () => {
  const current = editor.value
  if (current == null) return
  const href = normalizeLinkUrl(linkUrl.value)
  if (href == null) {
    linkError.value = $t('event_desc_editor.link_invalid')
    return
  }
  if (current.state.selection.empty && !current.isActive('link')) {
    current
      .chain()
      .focus()
      .insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] })
      .run()
  } else {
    current.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }
  linkDialog.value = false
}

const removeLink = () => {
  editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
  linkDialog.value = false
}
</script>

<template>
  <div class="event-desc-editor" :class="{ 'event-desc-editor--error': props.error }">
    <div
      v-if="!props.readonly && editor"
      class="event-desc-editor__toolbar"
      role="toolbar"
      :aria-label="$t('event_desc_editor.toolbar_label')"
    >
      <v-btn
        icon
        size="small"
        variant="text"
        :disabled="!canUndo()"
        :title="$t('event_desc_editor.undo')"
        :aria-label="$t('event_desc_editor.undo')"
        @click="editor.chain().focus().undo().run()"
      >
        <v-icon :icon="mdiUndo" />
      </v-btn>
      <v-btn
        icon
        size="small"
        variant="text"
        :disabled="!canRedo()"
        :title="$t('event_desc_editor.redo')"
        :aria-label="$t('event_desc_editor.redo')"
        @click="editor.chain().focus().redo().run()"
      >
        <v-icon :icon="mdiRedo" />
      </v-btn>
      <span class="event-desc-editor__divider" />
      <v-btn
        icon
        size="small"
        variant="text"
        :loading="uploading"
        :title="$t('event_desc_editor.image')"
        :aria-label="$t('event_desc_editor.image')"
        @click="onImageButton"
      >
        <v-icon :icon="mdiImagePlusOutline" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('link') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.link')"
        :aria-label="$t('event_desc_editor.link')"
        @click="openLinkDialog"
      >
        <v-icon :icon="mdiLinkVariant" />
      </v-btn>
      <span class="event-desc-editor__divider" />
      <v-btn
        icon
        size="small"
        :variant="isActive('heading', { level: 3 }) ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.heading')"
        :aria-label="$t('event_desc_editor.heading')"
        :aria-pressed="isActive('heading', { level: 3 })"
        @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"
      >
        <v-icon :icon="mdiFormatHeader3" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('bold') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.bold')"
        :aria-label="$t('event_desc_editor.bold')"
        :aria-pressed="isActive('bold')"
        @click="editor.chain().focus().toggleBold().run()"
      >
        <v-icon :icon="mdiFormatBold" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('italic') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.italic')"
        :aria-label="$t('event_desc_editor.italic')"
        :aria-pressed="isActive('italic')"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        <v-icon :icon="mdiFormatItalic" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('underline') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.underline')"
        :aria-label="$t('event_desc_editor.underline')"
        :aria-pressed="isActive('underline')"
        @click="editor.chain().focus().toggleUnderline().run()"
      >
        <v-icon :icon="mdiFormatUnderline" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('strike') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.strike')"
        :aria-label="$t('event_desc_editor.strike')"
        :aria-pressed="isActive('strike')"
        @click="editor.chain().focus().toggleStrike().run()"
      >
        <v-icon :icon="mdiFormatStrikethroughVariant" />
      </v-btn>
      <v-btn
        icon
        size="small"
        variant="text"
        :title="$t('event_desc_editor.color_default')"
        :aria-label="$t('event_desc_editor.color_default')"
        @click="editor.chain().focus().unsetColor().run()"
      >
        <v-icon :icon="mdiCircle" color="#2E263DB3" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('textStyle', { color: RED_COLOR }) ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.color_red')"
        :aria-label="$t('event_desc_editor.color_red')"
        @click="editor.chain().focus().setColor(RED_COLOR).run()"
      >
        <v-icon :icon="mdiCircle" :color="RED_COLOR" />
      </v-btn>
      <span class="event-desc-editor__divider" />
      <v-btn
        icon
        size="small"
        :variant="isActive('bulletList') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.bullet_list')"
        :aria-label="$t('event_desc_editor.bullet_list')"
        :aria-pressed="isActive('bulletList')"
        @click="editor.chain().focus().toggleBulletList().run()"
      >
        <v-icon :icon="mdiFormatListBulleted" />
      </v-btn>
      <v-btn
        icon
        size="small"
        :variant="isActive('orderedList') ? 'tonal' : 'text'"
        :title="$t('event_desc_editor.ordered_list')"
        :aria-label="$t('event_desc_editor.ordered_list')"
        :aria-pressed="isActive('orderedList')"
        @click="editor.chain().focus().toggleOrderedList().run()"
      >
        <v-icon :icon="mdiFormatListNumbered" />
      </v-btn>
      <input
        ref="fileInput"
        type="file"
        :accept="EVENT_DESC_IMAGE_MIME_TYPES.join(',')"
        hidden
        @change="onFileSelected"
      />
    </div>
    <v-progress-linear v-if="uploading" indeterminate color="primary" height="2" />
    <div v-if="uploading" class="event-desc-editor__status text-caption px-3 pt-1">
      {{ $t('event_desc_editor.image_uploading') }}
    </div>
    <div v-if="uploadError !== ''" class="event-desc-editor__status text-caption text-error px-3 pt-1" role="alert">
      {{ uploadError }}
    </div>
    <editor-content :editor="editor" class="event-desc-editor__content" />

    <v-dialog v-model="linkDialog" max-width="480">
      <v-card>
        <v-card-title>{{ $t('event_desc_editor.link_dialog_title') }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model="linkUrl"
            :label="$t('event_desc_editor.link_url_label')"
            :error-messages="linkError"
            placeholder="https://"
            autofocus
            @keydown.enter.prevent="applyLink"
          />
        </v-card-text>
        <v-card-actions>
          <v-btn v-if="isActive('link')" color="error" variant="text" @click="removeLink">
            {{ $t('event_desc_editor.link_remove') }}
          </v-btn>
          <v-spacer />
          <v-btn variant="text" @click="linkDialog = false">{{ $t('cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="applyLink">{{ $t('ok') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<style scoped>
.event-desc-editor {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
  overflow: hidden;
}

.event-desc-editor--error {
  border-color: rgb(var(--v-theme-error));
}

.event-desc-editor__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 4px 6px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.event-desc-editor__divider {
  width: 1px;
  height: 20px;
  margin: 0 4px;
  background: rgba(var(--v-border-color), var(--v-border-opacity));
}

/* 表示側（RichTextViewer / 旧 TinyMCE content_style）と見た目を揃える */
.event-desc-editor__content :deep(.ProseMirror) {
  min-height: 400px;
  max-height: 800px;
  overflow-y: auto;
  padding: 8px 16px;
  outline: none;
  color: #2e263db3;
  font-family:
    'Inter',
    sans-serif,
    -apple-system,
    blinkmacsystemfont,
    'Segoe UI',
    roboto,
    'Helvetica Neue',
    arial,
    sans-serif,
    'Apple Color Emoji',
    'Segoe UI Emoji',
    'Segoe UI Symbol';
}

.event-desc-editor__content :deep(.ProseMirror h1),
.event-desc-editor__content :deep(.ProseMirror h2),
.event-desc-editor__content :deep(.ProseMirror h3),
.event-desc-editor__content :deep(.ProseMirror h4),
.event-desc-editor__content :deep(.ProseMirror h5),
.event-desc-editor__content :deep(.ProseMirror h6) {
  margin-top: 24px;
  margin-bottom: 8px;
}

.event-desc-editor__content :deep(.ProseMirror p),
.event-desc-editor__content :deep(.ProseMirror ul),
.event-desc-editor__content :deep(.ProseMirror ol) {
  line-height: 2;
  margin-top: 8px;
  margin-bottom: 8px;
}

.event-desc-editor__content :deep(.ProseMirror ul),
.event-desc-editor__content :deep(.ProseMirror ol) {
  padding-left: 24px;
}

.event-desc-editor__content :deep(.ProseMirror a) {
  color: #1ac662;
  text-decoration: none;
}

.event-desc-editor__content :deep(.ProseMirror img) {
  max-width: 100%;
  height: auto;
}

/* 画像のリサイズ（Tiptap ResizableNodeView: container > wrapper > img + handle） */
.event-desc-editor__content :deep(.ProseMirror [data-resize-container]),
.event-desc-editor__content :deep(.ProseMirror [data-resize-wrapper]) {
  max-width: 100%;
}

/* 枠より大きい幅を指定した画像を枠に収めたとき、縦横比を崩さない（height は JS が px で直書きする） */
.event-desc-editor__content :deep(.ProseMirror [data-resize-wrapper] img) {
  height: auto !important;
}

.event-desc-editor__content :deep(.ProseMirror .ProseMirror-selectednode img),
.event-desc-editor__content :deep(.ProseMirror img.ProseMirror-selectednode) {
  outline: 2px solid rgb(var(--v-theme-primary));
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-handle]) {
  z-index: 1;
  width: 12px;
  height: 12px;
  border: 2px solid rgb(var(--v-theme-surface));
  border-radius: 2px;
  background: rgb(var(--v-theme-primary));
  opacity: 0;
  transition: opacity 0.15s;
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-container]:hover [data-resize-handle]),
.event-desc-editor__content :deep(.ProseMirror .ProseMirror-selectednode [data-resize-handle]) {
  opacity: 1;
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-handle='top-left']) {
  cursor: nwse-resize;
  transform: translate(-50%, -50%);
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-handle='top-right']) {
  cursor: nesw-resize;
  transform: translate(50%, -50%);
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-handle='bottom-left']) {
  cursor: nesw-resize;
  transform: translate(-50%, 50%);
}

.event-desc-editor__content :deep(.ProseMirror [data-resize-handle='bottom-right']) {
  cursor: nwse-resize;
  transform: translate(50%, 50%);
}
</style>
