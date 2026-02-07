// 이미지 압축 유틸리티

/**
 * base64 이미지를 압축하여 용량을 줄입니다.
 * @param base64 - 원본 base64 이미지
 * @param maxWidth - 최대 너비 (기본 800px)
 * @param quality - 압축 품질 0-1 (기본 0.6)
 * @returns 압축된 base64 이미지
 */
export async function compressImage(
  base64: string,
  maxWidth: number = 800,
  quality: number = 0.6
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"
    
    img.onload = () => {
      try {
        // 원본 크기 계산
        let { width, height } = img
        
        // 최대 너비보다 크면 리사이즈
        if (width > maxWidth) {
          height = (height * maxWidth) / width
          width = maxWidth
        }
        
        // Canvas에 그리기
        const canvas = document.createElement("canvas")
        canvas.width = width
        canvas.height = height
        
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(base64) // 실패 시 원본 반환
          return
        }
        
        ctx.drawImage(img, 0, 0, width, height)
        
        // JPEG로 압축 (더 작은 용량)
        const compressed = canvas.toDataURL("image/jpeg", quality)
        
        // 압축된 크기가 원본보다 크면 원본 반환
        if (compressed.length >= base64.length) {
          resolve(base64)
          return
        }
        
        resolve(compressed)
      } catch (error) {
        console.error("[v0] Image compression error:", error)
        resolve(base64) // 에러 시 원본 반환
      }
    }
    
    img.onerror = () => {
      console.error("[v0] Image load error")
      resolve(base64) // 에러 시 원본 반환
    }
    
    img.src = base64
  })
}

/**
 * 여러 이미지를 압축합니다.
 */
export async function compressImages(
  images: string[],
  maxWidth: number = 800,
  quality: number = 0.6
): Promise<string[]> {
  return Promise.all(images.map((img) => compressImage(img, maxWidth, quality)))
}

/**
 * File을 압축된 base64로 변환합니다.
 */
export async function fileToCompressedBase64(
  file: File,
  maxWidth: number = 800,
  quality: number = 0.6
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = async (e) => {
      const base64 = e.target?.result as string
      if (!base64) {
        reject(new Error("Failed to read file"))
        return
      }
      
      try {
        const compressed = await compressImage(base64, maxWidth, quality)
        resolve(compressed)
      } catch (error) {
        resolve(base64) // 압축 실패 시 원본 반환
      }
    }
    
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}
