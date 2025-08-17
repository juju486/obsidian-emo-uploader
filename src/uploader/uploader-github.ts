import type { RequestUrlParam } from 'obsidian'
import { request } from 'obsidian'
import type { GithubParms } from '../parms/parms-github'
import { CDNprovider } from '../parms/parms-github'
import { getBase64, getRandomFileName } from '../utils/file-helper'
import { EmoUploader } from '../base/emo-uploader'
import type { Config } from '../config'
import { compressImage, isImage } from '../utils/image-compressor'

export class GithubUploader extends EmoUploader {
  parms!: GithubParms
  constructor (githubParms: GithubParms, config?: Config) {
    super()
    this.parms = githubParms
    this.config = config
  }

  async upload (file: File): Promise<string> {
    let filePath = ''
    if (this.parms.random) { // use random filename
      const startSuffix = file.name.lastIndexOf('.')
      filePath = this.parms.path + getRandomFileName()
      filePath += startSuffix > 0 ? file.name.substring(startSuffix) : '' // for no suffix files
    } else {
      filePath = this.parms.path + file.name // original filename
    }

    // 如果是图片且启用了压缩，进行压缩
    let processedFile = file;
    if (isImage(file) && this.config?.compress_images) {
      try {
        processedFile = await compressImage(file, {
          quality: this.config.compression_quality ?? 0.8,
          maxWidth: this.config.max_width ?? 1920,
          maxHeight: this.config.max_height ?? 1080
        });
      } catch (error) {
        console.error('图片压缩失败:', error);
        // 压缩失败时使用原始文件
      }
    }
    const jsonBody = {
      owner: this.parms.required.owner,
      repo: this.parms.required.repo,
      branch: this.parms.required.branch,
      path: filePath,
      message: this.parms.required.message,
      content: await getBase64(processedFile)
    }
    const form = JSON.stringify(jsonBody)
    const req: RequestUrlParam = {
      url: `https://api.github.com/repos/${this.parms.required.owner}/${this.parms.required.repo}/contents/${filePath}`,
      method: 'PUT',
      headers: {
        Authorization: `token ${this.parms.required.token}`
      },
      body: form
    }

    return await new Promise((resolve, reject) => {
      request(req).then(() => {
        let markdownText: string
        console.log(this.parms.cdn)
        switch (this.parms.cdn) {
          case CDNprovider.jsdelivr:
            markdownText = `![gh](https://cdn.jsdelivr.net/gh/${this.parms.required.owner}/${this.parms.required.repo}@${this.parms.required.branch}/${filePath})`
            break
          case CDNprovider.statically:
            markdownText = `![gh](https://cdn.statically.io/gh/${this.parms.required.owner}/${this.parms.required.repo}/${this.parms.required.branch}/${filePath})`
            break
          case CDNprovider.raw:
            markdownText = `![gh](https://raw.githubusercontent.com/${this.parms.required.owner}/${this.parms.required.repo}/${this.parms.required.branch}/${filePath})`
            break
          default:
            // use raw
            markdownText = `![gh](https://raw.githubusercontent.com/${this.parms.required.owner}/${this.parms.required.repo}/${this.parms.required.branch}/${filePath})`
            break
        }
        resolve(markdownText)
      }).catch(err => {
        reject(err)
      })
    })
  }
}
