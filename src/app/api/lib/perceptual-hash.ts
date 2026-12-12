import sharp from 'sharp';

/**
 * 计算图片的感知哈希（pHash）
 * @param buffer 图片Buffer
 * @returns 64位的感知哈希值（二进制字符串）
 */
export async function calculatePerceptualHash(buffer: Buffer): Promise<string> {
  try {
    // 将图片调整为 32x32 像素（pHash 通常使用 32x32）
    const { data, info } = await sharp(buffer)
      .resize(32, 32, { fit: 'fill' })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    // 转换为灰度值数组
    const grayscale: number[] = [];
    for (let i = 0; i < data.length; i += info.channels) {
      grayscale.push(data[i]);
    }

    // 计算 DCT（离散余弦变换）- 使用简化版本
    const dct = calculateDCT(grayscale, 32);

    // 使用左上角的 8x8 区域（低频部分）
    const dctLowFreq: number[] = [];
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        dctLowFreq.push(dct[i * 32 + j]);
      }
    }

    // 计算平均值（忽略第一个 DC 系数）
    const mean = dctLowFreq.slice(1).reduce((a, b) => a + b, 0) / (dctLowFreq.length - 1);

    // 生成哈希：每个系数大于平均值为 1，否则为 0
    let hash = '';
    for (let i = 1; i < dctLowFreq.length; i++) {
      hash += dctLowFreq[i] >= mean ? '1' : '0';
    }

    return hash; // 返回 63 位的二进制字符串
  } catch (error) {
    console.error('计算感知哈希失败:', error);
    throw error;
  }
}

/**
 * 计算 DCT（离散余弦变换）
 * @param data 输入数组
 * @param size 数组大小（必须是平方数，如 1024 = 32*32）
 * @returns DCT 结果数组
 */
function calculateDCT(data: number[], size: number): number[] {
  const result: number[] = new Array(data.length);
  const N = size;

  for (let u = 0; u < N; u++) {
    for (let v = 0; v < N; v++) {
      let sum = 0;
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          sum += data[i * N + j] *
            Math.cos((Math.PI * u * (2 * i + 1)) / (2 * N)) *
            Math.cos((Math.PI * v * (2 * j + 1)) / (2 * N));
        }
      }

      const cu = u === 0 ? 1 / Math.sqrt(2) : 1;
      const cv = v === 0 ? 1 / Math.sqrt(2) : 1;

      result[u * N + v] = 0.25 * cu * cv * sum;
    }
  }

  return result;
}

/**
 * 计算汉明距离（两个二进制字符串的不同位数）
 * @param hash1 第一个哈希值
 * @param hash2 第二个哈希值
 * @returns 汉明距离（0-63）
 */
export function calculateHammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) {
    throw new Error('哈希值长度不同');
  }

  let distance = 0;
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] !== hash2[i]) {
      distance++;
    }
  }

  return distance;
}

/**
 * 判断两个图片是否相似
 * @param hash1 第一个哈希值
 * @param hash2 第二个哈希值
 * @param threshold 相似度阈值（汉明距离），默认为 10
 * @returns 是否相似
 */
export function isSimilarImage(hash1: string, hash2: string, threshold: number = 10): boolean {
  const distance = calculateHammingDistance(hash1, hash2);
  return distance <= threshold;
}
