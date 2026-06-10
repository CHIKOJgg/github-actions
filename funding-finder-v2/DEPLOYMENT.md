# Deployment Guide - Funding Finder V2

## Recommended: Render (Free Tier)

### Why Render?
- **Free PostgreSQL database** (90 days, then $7/mo)
- **Free web service** (512 MB RAM, spins down after inactivity)
- **No credit card required** for free tier
- **Automatic deploys** from GitHub

### Step 1: Push to GitHub

```bash
cd funding-finder-v2
git init
git add .
git commit -m "Initial commit - Funding Finder V2"
git remote add origin https://github.com/YOUR_USERNAME/funding-finder-v2.git
git push -u origin main
```

### Step 2: Create PostgreSQL Database

1. Go to [render.com](https://render.com) and sign up
2. Click **New +** → **PostgreSQL**
3. Name: `funding-finder-db`
4. Database: `funding_finder`
5. User: `postgres`
6. Choose **Free** plan
7. Click **Create Database**
8. Copy the **Internal Database URL** (looks like `postgresql://postgres:xxx@xxx:5432/funding_finder`)

### Step 3: Deploy Backend

1. Click **New +** → **Web Service**
2. Connect your GitHub repo
3. Settings:
   - **Name**: `funding-finder-api`
   - **Runtime**: `Node`
   - **Build Command**: `cd backend && npm install && npx prisma generate && npm run build`
   - **Start Command**: `cd backend && npx prisma migrate deploy && node dist/index.js`
   - **Plan**: Free
4. Add Environment Variables:
   ```
   DATABASE_URL=postgresql://postgres:xxx@xxx:5432/funding_finder
   NODE_ENV=production
   TELEGRAM_BOT_TOKEN=your_bot_token
   OPENROUTER_API_KEY=your_api_key
   AI_MODEL=x-ai/grok-4.1-fast:free
   CRYPTO_PAY_API_TOKEN=your_token
   CRYPTO_BOT_USERNAME=your_bot_username
   CRYPTO_PAY_NETWORK=mainnet
   WEBHOOK_SECRET=your_secret
   ```
5. Click **Create Web Service**

### Step 4: Deploy Frontend

1. Click **New +** → **Static Site**
2. Connect your GitHub repo
3. Settings:
   - **Name**: `funding-finder`
   - **Build Command**: `cd frontend && npm install && npm run build`
   - **Publish Directory**: `frontend/dist`
4. Add Environment Variable:
   ```
   VITE_API_URL=https://funding-finder-api.onrender.com
   ```
5. Click **Create Static Site**

### Step 5: Update Frontend API Client

Update `frontend/src/api/client.ts` to use the production API URL:

```typescript
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});
```

### Step 6: Run Database Migrations

After first deploy, go to the backend service → **Shell** tab and run:

```bash
npx prisma migrate deploy
```

---

## Alternative: Fly.io (Free Tier)

### Why Fly.io?
- **$5 monthly credit** (covers 3 VMs + database)
- **Docker-based** (more control)
- **Global deployment** (30+ regions)
- **Persistent storage**

### Quick Start

```bash
# Install Fly.io CLI
curl -L https://fly.io/install.sh | sh

# Login
flyctl auth login

# Create app
cd backend
flyctl launch

# Add PostgreSQL
flyctl postgres create --name funding-finder-db

# Set secrets
flyctl secrets set DATABASE_URL="postgresql://..."
flyctl secrets set TELEGRAM_BOT_TOKEN="..."

# Deploy
flyctl deploy
```

---

## Alternative: Railway ($5 Trial Credits)

### Why Railway?
- **Best developer experience**
- **$20 free credits** for new users
- **One-click deploys**
- **Automatic PostgreSQL**

### Quick Start

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Create project
railway init

# Add PostgreSQL
railway add postgresql

# Set variables
railway variables set TELEGRAM_BOT_TOKEN="..."

# Deploy
railway up
```

---

## Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host:5432/db` |
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `production` |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token | `123456:ABC-DEF...` |
| `OPENROUTER_API_KEY` | OpenRouter API key | `sk-or-v1-...` |
| `AI_MODEL` | AI model to use | `x-ai/grok-4.1-fast:free` |
| `CRYPTO_PAY_API_TOKEN` | Crypto Pay API token | `123456:ABC...` |
| `CRYPTO_BOT_USERNAME` | Crypto Bot username | `CryptoBot` |
| `CRYPTO_PAY_NETWORK` | Crypto Pay network | `mainnet` or `testnet` |
| `WEBHOOK_SECRET` | Webhook secret | `your_secret_here` |

---

## Post-Deployment Checklist

- [ ] Rotate all API keys (Telegram, OpenRouter, Crypto Pay)
- [ ] Update `.env` with production values
- [ ] Run database migrations
- [ ] Test all API endpoints
- [ ] Configure Telegram MiniApp URL
- [ ] Set up webhook for Crypto Pay
- [ ] Monitor logs for errors

---

## Troubleshooting

### Database Connection Issues
- Ensure `DATABASE_URL` is correct
- Check if database is running
- Verify network connectivity

### Build Failures
- Check build logs in Render/Fly.io dashboard
- Ensure all dependencies are installed
- Verify Node.js version (18+)

### API Errors
- Check environment variables
- Verify API keys are valid
- Look at application logs
