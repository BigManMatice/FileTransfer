# Deploy Large File Transfer App to GitLab Pages

This guide covers deploying your file transfer app with:
- **Frontend**: GitLab Pages (static hosting)
- **Backend**: Heroku, Railway, or other cloud service

## Architecture

```
GitLab Pages (Frontend)
         ↓
    React App (Static)
         ↓
    API Calls → Backend Server (Heroku/Railway)
                     ↓
              File Storage
```

## Step 1: Prepare Your GitLab Repository

### 1.1 Create Project Structure
```bash
large-file-transfer/
├── frontend/                 # React app
│   ├── src/
│   ├── public/
│   └── package.json
├── backend/                  # Node.js server
│   ├── file-transfer-server.js
│   ├── package.json
│   └── .env
├── .gitlab-ci.yml           # CI/CD pipeline
└── README.md
```

### 1.2 Initialize Git Repository
```bash
cd large-file-transfer
git init
git remote add origin https://gitlab.com/your-username/large-file-transfer.git
```

### 1.3 Create .gitignore
```
# Frontend
frontend/node_modules/
frontend/build/
frontend/.env.local

# Backend
backend/node_modules/
backend/.env
backend/uploads/
backend/chunks/
backend/files.json

# OS
.DS_Store
.env
*.log
```

## Step 2: Set Up Frontend for GitLab Pages

### 2.1 Create React App
```bash
npx create-react-app frontend
cd frontend
```

### 2.2 Update package.json for GitLab Pages
Add the homepage field (replace `your-username` and `project-name`):
```json
{
  "name": "file-transfer-frontend",
  "version": "0.1.0",
  "homepage": "https://your-username.gitlab.io/project-name/",
  "private": true,
  "dependencies": {
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  },
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build",
    "test": "react-scripts test",
    "eject": "react-scripts eject"
  }
}
```

### 2.3 Copy Frontend Component
```bash
cp ../file-transfer-frontend.jsx src/App.js
```

### 2.4 Create .env for Frontend
```
# .env file in frontend/
REACT_APP_SERVER_URL=https://your-backend-url.herokuapp.com
```

### 2.5 Update App.jsx to Use Environment Variable
```javascript
const SERVER_URL = process.env.REACT_APP_SERVER_URL || 'http://localhost:3001';
```

## Step 3: Set Up Backend for Deployment

### 3.1 Create Heroku Account
1. Go to https://www.heroku.com
2. Sign up (free tier available)
3. Verify email

### 3.2 Create Heroku App
```bash
npm install -g heroku
heroku login
heroku create your-app-name
```

### 3.3 Configure Backend for Heroku

**Procfile** (in backend/ directory):
```
web: node file-transfer-server.js
```

**backend/package.json** - Ensure you have:
```json
{
  "engines": {
    "node": "18.x",
    "npm": "9.x"
  },
  "scripts": {
    "start": "node file-transfer-server.js",
    "dev": "nodemon file-transfer-server.js"
  }
}
```

### 3.4 Create Heroku .env
Don't commit .env to Git! Set on Heroku instead:
```bash
heroku config:set NODE_ENV=production
heroku config:set PORT=process.env.PORT || 3001
heroku config:set CORS_ORIGIN=https://your-username.gitlab.io/project-name
```

### 3.5 Update Backend CORS for Heroku
Modify `file-transfer-server.js`:
```javascript
const corsOrigins = [
  process.env.CORS_ORIGIN,
  'http://localhost:3000',
  'http://localhost:3001'
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || corsOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
```

## Step 4: GitLab CI/CD Setup

### 4.1 Add .gitlab-ci.yml to Root
Copy the provided `gitlab-ci.yml` to your repository root as `.gitlab-ci.yml`

### 4.2 Set GitLab Variables
1. Go to your GitLab project
2. Navigate to: **Settings → CI/CD → Variables**
3. Add these variables:

| Variable Name | Value | Protected |
|---|---|---|
| `HEROKU_API_TOKEN` | Your Heroku API token | ✓ |
| `HEROKU_APP_NAME` | your-app-name | |
| `RAILWAY_TOKEN` | (Optional) Railway token | ✓ |

**Get Heroku API Token:**
```bash
heroku auth:token
```

### 4.3 Generate GitLab Access Token (if needed)
1. Go to **Settings → Access Tokens**
2. Create token with `api` scope
3. Copy and save securely

## Step 5: Deploy!

### 5.1 Push to GitLab
```bash
git add .
git commit -m "Initial commit: File transfer app"
git branch -M main
git push -u origin main
```

### 5.2 Monitor Deployment
1. Go to your GitLab project
2. Click **CI/CD → Pipelines**
3. Watch the pipeline run:
   - Build frontend ✓
   - Deploy to GitLab Pages ✓
   - Deploy backend to Heroku ✓

### 5.3 View Your App
- **Frontend**: `https://your-username.gitlab.io/project-name/`
- **Backend API**: `https://your-app-name.herokuapp.com/`

## Troubleshooting

### Pages Not Showing
- Check GitLab Pages is enabled: **Settings → Pages**
- Verify artifact path in `.gitlab-ci.yml` (should be `public/`)
- Check pipeline passed (green checkmark)

### CORS Errors
Update backend CORS settings:
```javascript
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
```

Set in Heroku:
```bash
heroku config:set CORS_ORIGIN=https://your-username.gitlab.io/project-name
```

### Upload Failures
1. Check Heroku logs: `heroku logs --tail`
2. Verify disk space: `heroku ps:autoscale off` (free tier limitation)
3. Check environment variables: `heroku config`

### File Storage Issues
For Heroku free tier, use temporary storage:
```bash
# Heroku file system is ephemeral, so consider:
npm install aws-sdk  # For S3 storage
```

Or upgrade to paid dyno with persistent storage.

## Alternative Backend Deployments

### Railway.app
```bash
# 1. Sign up: https://railway.app
# 2. Connect GitHub/GitLab
# 3. Deploy from repo
# 4. Set environment variables in dashboard
```

### Fly.io
```bash
curl -L https://fly.io/install.sh | sh

flyctl launch

# Fill in prompts, then:
flyctl deploy
```

### DigitalOcean App Platform
1. Connect GitHub/GitLab
2. Select repository
3. Auto-detect Node.js
4. Set environment variables
5. Deploy

## Production Checklist

### Security
- [ ] Enable HTTPS (automatic on GitLab Pages & Heroku)
- [ ] Set CORS_ORIGIN to exact domain
- [ ] Add rate limiting to backend
- [ ] Sanitize file names
- [ ] Add authentication if needed

### Performance
- [ ] Enable gzip compression (done in Express)
- [ ] Cache frontend assets
- [ ] Use CDN for downloads (S3 + CloudFront)
- [ ] Monitor backend logs

### Reliability
- [ ] Set up error tracking (Sentry)
- [ ] Add health check endpoint
- [ ] Monitor disk usage
- [ ] Set up backup strategy

### Monitoring
```bash
# Heroku logs
heroku logs --tail --app your-app-name

# CPU/Memory
heroku ps -a your-app-name

# Config check
heroku config -a your-app-name
```

## Cleanup & Maintenance

### Clear Old Uploads
```bash
# Heroku doesn't persist files by default
# But if using storage, clean regularly:
heroku run "node cleanup.js" -a your-app-name
```

### Update Dependencies
```bash
npm outdated
npm update
```

### Redeploy (If Needed)
```bash
git push origin main  # Auto-triggers pipeline
# OR manual:
heroku deploy:repo --app your-app-name
```

## Cost Estimates (As of 2024)

| Service | Cost |
|---------|------|
| GitLab Pages | Free (included) |
| Heroku | Free tier (limited), $7+/month paid |
| Railway | $5/month minimum, pay-as-you-go |
| DigitalOcean | $4/month+ |

## Need Help?

- **GitLab Pages Docs**: https://docs.gitlab.com/ee/user/project/pages/
- **Heroku Docs**: https://devcenter.heroku.com/
- **Railway Docs**: https://docs.railway.app/
- **CORS Issues**: Check browser console for specific errors

## Next Steps

1. ✅ Set up GitLab Pages
2. ✅ Deploy backend to Heroku
3. ✅ Test file transfers
4. ✅ Monitor logs
5. ✅ Scale as needed
