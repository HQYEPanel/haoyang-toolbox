/** 图片类工具共用组合式函数：选图、大小校验、预览、下载与清理。 */
import { onBeforeUnmount, ref } from "vue";
import { isImageFile } from "@haoyang/image-tools";
import { loadImageFile, triggerDownload } from "./imageRuntime";

export interface UseImageToolOptions {
  /** 文件大小上限（字节） */
  limit: number;
  /** 超出上限时的错误文案 */
  tooLarge: () => string;
  /** 非图片或读取失败时的错误文案 */
  bad: () => string;
  /** 图片读取成功后的回调（用于初始化参数与首次绘制） */
  onImage?: (image: HTMLImageElement, file: File) => void | Promise<void>;
}

export function useImageTool(options: UseImageToolOptions) {
  const fileInput = ref<HTMLInputElement | null>(null);
  const image = ref<HTMLImageElement | null>(null);
  const preview = ref("");
  const blob = ref<Blob | null>(null);
  const error = ref("");
  const fileName = ref("");
  const fileSize = ref(0);

  function pick(): void {
    fileInput.value?.click();
  }

  function showBlob(next: Blob): void {
    if (preview.value) URL.revokeObjectURL(preview.value);
    blob.value = next;
    preview.value = URL.createObjectURL(next);
  }

  function clearPreview(): void {
    if (preview.value) URL.revokeObjectURL(preview.value);
    preview.value = "";
    blob.value = null;
  }

  function download(filename: string): void {
    if (!blob.value) return;
    const url = URL.createObjectURL(blob.value);
    triggerDownload(url, filename);
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function reset(): void {
    image.value = null;
    fileName.value = "";
    fileSize.value = 0;
    error.value = "";
    clearPreview();
  }

  async function onFile(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    target.value = "";
    if (!file) return;
    if (!isImageFile(file)) {
      error.value = options.bad();
      return;
    }
    if (file.size > options.limit) {
      error.value = options.tooLarge();
      return;
    }
    error.value = "";
    try {
      const loaded = await loadImageFile(file);
      image.value = loaded;
      fileName.value = file.name;
      fileSize.value = file.size;
      await options.onImage?.(loaded, file);
    } catch {
      error.value = options.bad();
    }
  }

  onBeforeUnmount(clearPreview);

  return {
    fileInput,
    image,
    preview,
    blob,
    error,
    fileName,
    fileSize,
    pick,
    showBlob,
    clearPreview,
    download,
    reset,
    onFile,
  };
}
