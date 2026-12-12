#!/bin/bash
set -Eeuo pipefail

start_service() {
    cd "${COZE_WORKSPACE_PATH}"
    echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for deploy..."
    echo "Workspace: ${COZE_WORKSPACE_PATH}"
    echo "Node version: $(node --version)"
    echo "pnpm version: $(pnpm --version)"

    # 设置端口环境变量，确保 Next.js 使用正确的端口
    export PORT=${DEPLOY_RUN_PORT:-5000}
    export HOSTNAME="0.0.0.0"

    # 加载生产环境配置文件（优先级最高）
    if [ -f .env.production ]; then
        echo "Loading environment variables from .env.production file..."
        export $(grep -v '^#' .env.production | xargs)
        echo "Production environment variables loaded."
    elif [ -f .env ]; then
        echo "Loading environment variables from .env file..."
        export $(grep -v '^#' .env | xargs)
        echo "Environment variables loaded."
    else
        echo "Warning: No environment configuration file found."
        echo "Expected files: .env.production or .env"
        echo "Please configure environment variables in the deployment platform."
    fi

    # 打印SMTP配置状态（不显示敏感信息）
    echo "SMTP Configuration Status:"
    echo "  SMTP_HOST: ${SMTP_HOST:-未设置}"
    echo "  SMTP_PORT: ${SMTP_PORT:-未设置}"
    echo "  SMTP_USER: ${SMTP_USER:-未设置}"
    echo "  SMTP_PASS: ${SMTP_PASS:+已设置}"
    echo "  SMTP_FROM: ${SMTP_FROM:-未设置}"

    echo "Starting Next.js + WebSocket server on port ${PORT}..."
    pnpm run start:mc
}

echo "Starting HTTP service on port ${DEPLOY_RUN_PORT} for deploy..."
start_service
