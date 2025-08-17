import { RANDOM_BOUNDARY } from '../base/constants'
import { getArrayBuffer } from './file-helper'
import { compressImage, isImage } from './image-compressor'
import type { Config } from '../config'

export class EmoFormData {
  private body: any[]
  // Now I'm using a fixed string, it works well. So let it go.
  private readonly randomBoundary = RANDOM_BOUNDARY
  private readonly boundary: string
  private readonly endBoundary: string
  private config?: Config

  /**
   * 构造函数
   * @param config 可选的配置参数
   */
  constructor (config?: Config) {
    this.body = []
    this.boundary = '--' + this.randomBoundary
    this.endBoundary = this.boundary + '--'
    this.config = config
  }

  async add (name: string, value: string | File): Promise<void> {
    console.log('EmoFormData.add 方法被调用');
    console.log('参数 name:', name);
    console.log('参数 value 类型:', typeof value);
    if (value instanceof File) {
      console.log('文件名称:', value.name);
      console.log('文件类型:', value.type);
      console.log('是否为图片:', isImage(value));
    }
    console.log('配置信息:', this.config);
    let data = this.boundary + '\r\n';
    if (typeof value === 'string') { // add parameters
      data += 'Content-Disposition: form-data; name="' + name + '"\r\n\r\n'
      data += value + '\r\n'
      for (let i = 0; i < data.length; i++) {
        this.body.push(data.charCodeAt(i))
      }
    } else if (value instanceof File) { // add files
      // 如果是图片且启用了压缩，进行压缩
      let processedFile = value;
      console.log('压缩前文件格式:', value.type);
      console.log('配置的图片格式:', this.config?.image_format);
      if (isImage(value) && this.config?.compress_images) {
        console.log('开始压缩图片...');
        try {
          // 使用用户配置的压缩选项
          processedFile = await compressImage(value, {
            quality: this.config.compression_quality ?? 0.8,
            maxWidth: this.config.max_width ?? 1920,
            maxHeight: this.config.max_height ?? 1080,
            format: this.config.image_format ?? 'image/webp'
          });
          console.log('压缩后文件格式:', processedFile.type);
          console.log('压缩后文件名称:', processedFile.name);
        } catch (error) {
          console.error('图片压缩失败:', error);
          // 压缩失败时使用原始文件
        }
      } else {
        console.log('未进行压缩，原因:', isImage(value) ? '压缩未启用' : '非图片文件');
      }

      data += 'Content-Disposition: form-data; name="' + name + '"; filename="' + encodeURIComponent(processedFile.name) + '"\r\n'
      data += 'Content-Type: ' + processedFile.type + '\r\n\r\n'
      for (let i = 0; i < data.length; i++) {
        this.body.push(data.charCodeAt(i))
      }
      await getArrayBuffer(processedFile).then((fileBuffer) => {
        const fileArray = new Uint8Array(fileBuffer)
        this.body = this.body.concat(Array.prototype.slice.call(fileArray))
      })
      const endTag = '\r\n'
      for (let i = 0; i < endTag.length; i++) {
        this.body.push(endTag.charCodeAt(i))
      }
    }
  }

  getContentType (): string { // this is required when using real random character Boundary.
    return 'multipart/form-data; boundary=' + this.randomBoundary
  }

  getBody (): ArrayBuffer {
    const endBoundaryArray = []
    for (let i = 0; i < this.endBoundary.length; i++) { // write terminator
      endBoundaryArray.push(this.endBoundary.charCodeAt(i))
    }
    this.body = this.body.concat(endBoundaryArray)
    return new Uint8Array(this.body).buffer
  }
}
