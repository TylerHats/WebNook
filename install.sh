#!/bin/bash
# WebNook Local Installer Script
set -e

echo "===================================================="
echo "    🚀 Installing WebNook Social Platform"
echo "===================================================="

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js (v22 LTS or newer) and retry."
    exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
    echo "❌ Node.js $(node -v) is too old. WebNook requires Node.js v22 LTS or newer."
    exit 1
elif [ "$NODE_MAJOR" -lt 22 ]; then
    echo "⚠️  Node.js $(node -v) is end-of-life. WebNook now targets Node.js v22 LTS or newer; please upgrade."
fi

echo "📦 Installing root, backend, and frontend dependencies..."
NODE_ENV=development npm install --no-audit --no-fund --no-package-lock
NODE_ENV=development npm run setup

echo "🔨 Building frontend static assets and backend TypeScript..."
npm run build

echo "✨ Initializing data directory..."
mkdir -p backend/data backend/uploads

echo "===================================================="
echo " ✅ Installation Complete!"
echo " To start WebNook locally, run:"
echo "   npm start"
echo " Or run in development mode:"
echo "   npm run dev"
echo " Access WebNook at http://localhost:4000"
echo "===================================================="
