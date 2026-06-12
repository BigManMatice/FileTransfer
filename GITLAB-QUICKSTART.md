# GitLab Pages File Transfer App - Quick Start

**Get your app live in 10 minutes** ⚡

## Prerequisites

- GitLab account (free)
- Heroku account (free tier available)
- Node.js 18+ installed locally
- Git installed

## Step 1: Create GitLab Repository (2 minutes)

```bash
# Create new project on https://gitlab.com
# Clone it locally
git clone https://gitlab.com/YOUR-USERNAME/file-transfer.git
cd file-transfer

# Copy all files from the application package
# Structure should look like:
# file-transfer/
# ├── frontend/
# ├── backend/
# ├── .gitlab-ci.yml
# └── README.md
```

## Step 2: Set Up Frontend (2 minutes)

```bash
# Create React app
npx create-react-app frontend
cd frontend

# Copy the optimized component
cp ../file-transfer-frontend-gitlab.jsx src/App.js

# Add homepage for GitLab Pages
# Edit frontend/package.json - add this line under "name":
# "homepage": "https://YOUR-USERNAME.gitlab.io/file-transfer/",

# Install and build
npm install
npm run build
cd ..
```

## Step 3: Set Up Backend (2 minutes)

```bash
# Create backend directory
mkdir -p backend
cd backend

# Copy backend files
cp ../file-transfer-server-heroku.js .
cp ../file-transfer-server-heroku.js file-transfer-server.js
cp ../package.json .
cp ../Procfile .

# Install dependencies
npm install

cd ..
```

## Step 4: Set Up GitLab CI/CD (2 minutes)

1. Copy `.gitlab-ci.yml` to repository root:
```bash
cp gitlab-ci.yml .gitlab-ci.yml
```

2. Create Heroku app:
```bash
# If not installed
npm install -g heroku

# Login
heroku login

# Create app
heroku create your-file-transfer-app

# View dashboard at: https://dashboard.heroku.com/apps/your-file-transfer-app
```

## Step 5: Configure Environment Variables (2 minutes)

### In GitLab:
1. Go to your GitLab project
2. **Settings → CI/CD → Variables** (Expand the section)
3. Add these variables:

| Variable Name | Value | Protected | Masked |
|---|---|---|---|
| `HEROKU_API_TOKEN` | `heroku auth:token` | ✓ | ✓ |
| `HEROKU_APP_NAME` | `your-file-transfer-app` | | |

**Get Heroku API Token:**
```bash
heroku auth:token
# Copy the output and paste in GitLab
```

### In Heroku:
1. Go to https://dashboard.heroku.com/apps/your-file-transfer-app
2. **Settings → Config Vars** - Add:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://YOUR-USERNAME.gitlab.io/file-transfer` |

### In Frontend:
Update `frontend/.env`:
```
REACT_APP_SERVER_URL=https://your-file-transfer-app.herokuapp.com
```

## Step 6: Deploy! (1 minute)

```bash
# Commit everything
git add .
git commit -m "Initial commit: File transfer app"
git branch -M main  # Rename to main if needed
git push -u origin main

# Done! Watch the pipeline at:
# Project → CI/CD → Pipelines
```

## ✅ What Happens Automatically

1. **Build Frontend** - React build runs
2. **Deploy Frontend** - Goes to GitLab Pages
3. **Deploy Backend** - Goes to Heroku
4. **Setup Complete** - Your app is live!

## 🎯 Access Your App

- **Frontend**: `https://YOUR-USERNAME.gitlab.io/file-transfer/`
- **Backend API**: `https://your-file-transfer-app.herokuapp.com/health`

## 📋 Checklist

- [ ] GitLab repository created
- [ ] Frontend built and deployed
- [ ] Backend created on Heroku
- [ ] CI/CD variables configured
- [ ] `.env` files updated
- [ ] Files pushed to main branch
- [ ] Pipeline completed successfully
- [ ] Frontend loads at GitLab Pages URL
- [ ] Can upload files successfully
- [ ] Can download files successfully

## 🔧 If Something Goes Wrong

### Pipeline fails?
1. Go to **CI/CD → Pipelines**
2. Click the red ✗
3. Check the error message
4. Most common: Wrong `HEROKU_APP_NAME` variable

### Can't upload files?
1. Check browser console (F12)
2. Look for CORS errors
3. Verify `CORS_ORIGIN` in Heroku config matches your GitLab Pages URL
4. Check backend logs: `heroku logs -a your-file-transfer-app`

### 404 errors?
1. Clear browser cache (Ctrl+Shift+Delete)
2. Check `homepage` in `frontend/package.json`
3. Rebuild frontend: `cd frontend && npm run build`

### Backend not responding?
```bash
# Check if app is running
heroku logs -a your-file-transfer-app --tail

# Check it's awake
curl https://your-file-transfer-app.herokuapp.com/health

# Restart if needed
heroku restart -a your-file-transfer-app
```

## 🚀 Next Steps

### Scale Up
- Add authentication
- Use database for file metadata
- Enable compression
- Add file encryption

### Custom Domain
1. Buy domain
2. GitLab Pages: **Settings → Pages → New domain**
3. Add DNS records from GitLab
4. Update Heroku CORS accordingly

### Use S3 for Storage
```bash
npm install aws-sdk
# Update STORAGE_TYPE=s3 in Heroku config
```

## 📊 Monitoring

```bash
# View backend logs (live)
heroku logs -a your-file-transfer-app --tail

# Check app health
curl https://your-file-transfer-app.herokuapp.com/health

# View all uploads
curl https://your-file-transfer-app.herokuapp.com/api/uploads

# View memory usage
heroku ps -a your-file-transfer-app
```

## 💡 Pro Tips

1. **Save money**: Add a `Procfile` to use free Heroku tier
2. **Faster uploads**: Chunks are 1MB - adjust in `file-transfer-frontend-gitlab.jsx` if needed
3. **Backup data**: Enable Heroku backups (paid)
4. **Monitor**: Use Sentry for error tracking (free tier)

## 🆘 Support

- **GitLab Pages Issues**: https://docs.gitlab.com/ee/user/project/pages/
- **Heroku Issues**: https://devcenter.heroku.com/
- **CORS Problems**: Check console errors, verify CORS_ORIGIN matches exactly

## 📝 File Locations

```
your-file-transfer-app.herokuapp.com
                       ↑
                   HEROKU_APP_NAME

https://YOUR-USERNAME.gitlab.io/file-transfer
        ↑                           ↑
  GitLab username          project name/slug
```

## What's Next After Deployment?

1. ✅ **Share the link**: Send `https://YOUR-USERNAME.gitlab.io/file-transfer/` to users
2. 📊 **Monitor usage**: Check Heroku logs
3. 🔐 **Add security**: Implement authentication
4. 📈 **Scale**: Upgrade Heroku tier if needed

---

**Deployed successfully? Share feedback!** 🎉

Your file transfer app is now live and ready to handle large files across networks!
