import { getBase64 } from './file-helper'

/**
 * 图片压缩选项
 */
export interface CompressOptions {
  /** 压缩质量 (0-1)，默认为0.8 */
  quality?: number;
  /** 最大宽度，默认为原图宽度 */
  maxWidth?: number;
  /** 最大高度，默认为原图高度 */
  maxHeight?: number;
  /** 输出格式，默认为原图格式，可选 'image/webp', 'image/jpeg', 'image/png' 等 */
  format?: string;
}

/**
 * 压缩图片
 * @param file 原始图片文件
 * @param options 压缩选项
 * @returns 压缩后的图片文件
 */
export async function compressImage(file: File, options: CompressOptions = {}): Promise<File> {
  // 检查是否为图片
  if (!file.type.startsWith('image/')) {
    return file;
  }

  // 设置默认选项
  const quality = options.quality ?? 0.8;
  const maxWidth = options.maxWidth ?? Infinity;
  const maxHeight = options.maxHeight ?? Infinity;

  // 获取图片base64数据
  const base64 = await getBase64(file);

  // 创建图片对象
  const img = new Image();
  img.src = `data:${file.type};base64,${base64}`;

  // 等待图片加载完成
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
  });

  // 计算压缩后的尺寸
  let width = img.width;
  let height = img.height;

  if (width > maxWidth) {
    const ratio = maxWidth / width;
    width = maxWidth;
    height = height * ratio;
  }

  if (height > maxHeight) {
    const ratio = maxHeight / height;
    height = maxHeight;
    width = width * ratio;
  }

  // 创建canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  // 绘制图片
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('无法创建canvas上下文');
  }
  ctx.drawImage(img, 0, 0, width, height);

  // 设置输出格式，默认为原图格式
  const outputFormat = options.format ?? file.type;

  // 转换为Blob
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        throw new Error('图片压缩失败');
      }
    }, outputFormat, quality);
  });

  // 根据输出格式修改文件名后缀
  const getExtension = (mimeType: string) => {
    const extensions: Record<string, string> = {
      'image/webp': 'webp',
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
    };
    return extensions[mimeType] || mimeType.split('/')[1];
  };

  const extension = getExtension(outputFormat);
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const newFileName = `${baseName}.${extension}`;

  // 转换为File
  return new File([blob], newFileName, { type: outputFormat });
}

/**
 * 检查文件是否为图片
 * @param file 要检查的文件
 * @returns 是否为图片
 */
export function isImage(file: File): boolean {
  return file.type.startsWith('image/');
}