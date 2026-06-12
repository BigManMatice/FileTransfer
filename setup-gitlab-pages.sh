#!/bin/bash

# ============================================================
# FILE TRANSFER APP - GITLAB PAGES SETUP SCRIPT
# ============================================================

set -e  # Exit on error

echo "╔════════════════════════════════════════════════════╗"
echo "║  File Transfer App - GitLab Pages Setup            ║"
echo "║  This script automates the entire setup process   ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""

# Check prerequisites
echo "🔍 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js not found. Install from https://nodejs.org"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "❌ npm not found. Install Node.js"
    exit 1
fi

if ! command -v git &> /dev/null; then
    echo "❌ Git not found. Install from https://git-scm.com"
    exit 1
fi

echo "✓ Node.js $(node -v)"
echo "✓ npm $(npm -v)"
echo "✓ Git $(git -v | cut -d' ' -f3)"
echo ""

# Get user input
echo "📝 Configuration:"
echo ""
read -p "GitLab username: " GITLAB_USER
read -p "Project name (e.g., file-transfer): " PROJECT_NAME
read -p "Heroku app name: " HEROKU_APP_NAME

PROJECT_PATH="$GITLAB_USER/$PROJECT_NAME"
PAGES_URL="https://$GITLAB_USER.gitlab.io/$PROJECT_NAME"
GITLAB_URL="https://gitlab.com/$PROJECT_PATH"

echo ""
echo "Configuration Summary:"
echo "  GitLab Project: $GITLAB_URL"
echo "  GitLab Pages URL: $PAGES_URL"
echo "  Heroku App: $HEROKU_APP_NAME"
echo ""
read -p "Continue? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    exit 1
fi

# Step 1: Frontend Setup
echo ""
echo "📦 Setting up frontend..."

if [ -d "frontend" ]; then
    echo "  ℹ Frontend directory already exists, skipping creation"
else
    echo "  Creating React app..."
    npx create-react-app frontend
fi

cd frontend

# Update package.json
echo "  Updating package.json..."
TEMP_JSON=$(mktemp)
jq ".homepage = \"$PAGES_URL/\"" package.json > "$TEMP_JSON"
mv "$TEMP_JSON" package.json

# Add environment variable
echo "  Creating .env..."
cat > .env << EOF
REACT_APP_SERVER_URL=https://$HEROKU_APP_NAME.herokuapp.com
EOF

# Copy optimized component
if [ -f "../file-transfer-frontend-gitlab.jsx" ]; then
    echo "  Copying frontend component..."
    cp ../file-transfer-frontend-gitlab.jsx src/App.js
fi

# Install and build
echo "  Building frontend..."
npm ci > /dev/null 2>&1
npm run build > /dev/null 2>&1

echo "✓ Frontend ready: $PAGES_URL"
cd ..

# Step 2: Backend Setup
echo ""
echo "📦 Setting up backend..."

if [ -d "backend" ]; then
    echo "  ℹ Backend directory already exists, skipping creation"
else
    mkdir -p backend
fi

cd backend

# Copy files
echo "  Copying backend files..."
[ -f "../file-transfer-server-heroku.js" ] && cp ../file-transfer-server-heroku.js file-transfer-server.js
[ -f "../package.json" ] && cp ../package.json . && npm install > /dev/null 2>&1
[ -f "../Procfile" ] && cp ../Procfile .

# Create .env
echo "  Creating .env..."
cat > .env << EOF
PORT=3001
NODE_ENV=production
CORS_ORIGIN=$PAGES_URL
STORAGE_TYPE=local
EOF

echo "✓ Backend ready: https://$HEROKU_APP_NAME.herokuapp.com"
cd ..

# Step 3: GitLab CI/CD
echo ""
echo "⚙️  Setting up CI/CD..."

if [ -f ".gitlab-ci.yml" ]; then
    echo "  .gitlab-ci.yml already exists"
else
    if [ -f "gitlab-ci.yml" ]; then
        cp gitlab-ci.yml .gitlab-ci.yml
    else
        echo "  ⚠️  gitlab-ci.yml not found, please copy it manually"
    fi
fi

# Step 4: Git Setup
echo ""
echo "🔗 Setting up Git..."

if [ ! -d ".git" ]; then
    echo "  Initializing repository..."
    git init
    git remote add origin "$GITLAB_URL.git" || true
else
    echo "  Repository already initialized"
fi

# Create .gitignore
echo "  Creating .gitignore..."
cat > .gitignore << 'EOF'
# Dependencies
node_modules/
package-lock.json
yarn.lock

# Frontend
frontend/build/
frontend/.env.local
frontend/.env.test.local
frontend/.env.production.local

# Backend
backend/node_modules/
backend/.env
backend/uploads/
backend/chunks/
backend/files.json

# IDE
.vscode/
.idea/
*.swp
*.swo
*~

# OS
.DS_Store
Thumbs.db

# Logs
*.log
npm-debug.log*
EOF

# Step 5: Create README
echo "  Creating README..."
cat > README.md << EOF
# File Transfer Application

Transfer large files (1GB+) between different networks.

## Architecture

- **Frontend**: GitLab Pages - $PAGES_URL
- **Backend**: Heroku - https://$HEROKU_APP_NAME.herokuapp.com

## Quick Start

\`\`\`bash
# Build frontend
cd frontend && npm run build && cd ..

# Run backend locally
cd backend && npm run dev
\`\`\`

## Deployment

Push to main branch to auto-deploy:
\`\`\`bash
git push origin main
\`\`\`

## Configuration

### GitLab Variables (Settings → CI/CD → Variables)
- HEROKU_API_TOKEN: \`heroku auth:token\`
- HEROKU_APP_NAME: $HEROKU_APP_NAME

### Heroku Config
\`\`\`bash
heroku config:set NODE_ENV=production
heroku config:set CORS_ORIGIN=$PAGES_URL
\`\`\`

## Features

✨ Server-based file transfers  
🔄 Automatic chunking (1MB chunks)  
📊 Real-time progress tracking  
🔗 24-hour share links  
📱 Mobile-responsive  

## Documentation

- [GitLab Pages Deployment](./GITLAB-PAGES-DEPLOYMENT.md)
- [API Documentation](./SETUP.md)

---

Live at: $PAGES_URL
EOF

# Step 6: Git commit
echo ""
echo "📤 Committing to Git..."

git add .
git config user.email "setup@localhost" 2>/dev/null || true
git config user.name "Setup Script" 2>/dev/null || true
git commit -m "Initial commit: File transfer app for GitLab Pages" || true

# Step 7: Instructions
echo ""
echo "╔════════════════════════════════════════════════════╗"
echo "║  Setup Complete! 🎉                               ║"
echo "╚════════════════════════════════════════════════════╝"
echo ""
echo "📋 Next Steps:"
echo ""
echo "1️⃣  Push to GitLab:"
echo "   git branch -M main"
echo "   git push -u origin main"
echo ""
echo "2️⃣  Configure GitLab Variables:"
echo "   Go to: https://gitlab.com/$PROJECT_PATH/-/settings/ci_cd"
echo "   Click 'Expand' under Variables"
echo "   Add HEROKU_API_TOKEN: \$(heroku auth:token)"
echo "   Add HEROKU_APP_NAME: $HEROKU_APP_NAME"
echo ""
echo "3️⃣  Configure Heroku:"
echo "   https://dashboard.heroku.com/apps/$HEROKU_APP_NAME"
echo "   Settings → Config Vars → Add:"
echo "   NODE_ENV = production"
echo "   CORS_ORIGIN = $PAGES_URL"
echo ""
echo "4️⃣  Monitor Deployment:"
echo "   https://gitlab.com/$PROJECT_PATH/-/pipelines"
echo ""
echo "🚀 Your app will be live at:"
echo "   Frontend: $PAGES_URL"
echo "   Backend:  https://$HEROKU_APP_NAME.herokuapp.com"
echo ""
echo "💡 Pro Tips:"
echo "   • View backend logs: heroku logs -a $HEROKU_APP_NAME --tail"
echo "   • Check health: curl https://$HEROKU_APP_NAME.herokuapp.com/health"
echo "   • Restart backend: heroku restart -a $HEROKU_APP_NAME"
echo ""
echo "Need help? Check the documentation:"
echo "   cat GITLAB-PAGES-DEPLOYMENT.md"
echo "   cat GITLAB-QUICKSTART.md"
echo ""
