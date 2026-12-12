#!/bin/bash
set -Eeuo pipefail

cd "${COZE_WORKSPACE_PATH}"

echo "Installing dependencies..."
# 优先按 pnpm-lock.yaml 精确安装（跳过依赖解析，规避 npmmirror 镜像元数据滞后：
# 镜像缺失部分新版本传递依赖，全量重新解析会报 ERR_PNPM_NO_MATCHING_VERSION）
if [ -f pnpm-lock.yaml ]; then
  pnpm install --frozen-lockfile
else
  echo "pnpm-lock.yaml not found, falling back to full resolution..."
  pnpm install
fi

echo "Building the project..."
pnpm run build

echo "Build completed successfully!"
