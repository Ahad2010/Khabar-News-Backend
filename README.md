# News Automation Backend — Setup Guide

## Ye system kya karta hai

Har ghanta (cron job) ye check karta hai:
1. Aaj kitne articles publish ho chuke hain (max 3-4/day limit)
2. Agar limit baqi hai → RSS feeds se latest news fetch karta hai (Dawn, Geo, BBC, Al Jazeera, ESPN, etc.)
3. Trending topics nikalta hai (jo story multiple sources cover kar rahe hon, wo "trending" maani jati hai)
4. Top trending stories ko select kar ke Gemini AI se English mein original article likhwata hai
5. Risk check karta hai (label ke liye) — **har article "pending review" mein jata hai**, kuch bhi auto-publish nahi hota. Admin panel (`/admin`) se approve/edit/reject karein.

## Setup Steps

### 1. Database (Neon - free cloud Postgres, koi local install nahi chahiye)
- **neon.tech** par signup karein
- Naya project banayein
- Dashboard se "Connection String" copy karein — kuch is tarah lagegi:
  `postgresql://user:pass@ep-xxxx.region.aws.neon.tech/news_platform?sslmode=require`

### 2. Dependencies install karein
```bash
cd backend
npm install
```

### 3. Environment variables set karein
```bash
cp .env.example .env
```
`.env` file edit karein aur ye 2 values daalein:
- `DATABASE_URL` — Neon se mili connection string
- `GEMINI_API_KEY` — aistudio.google.com se free key milti hai

### 4. Database tables banayein
```bash
npm run setup-db
```
Ye command tables bana dega aur 5 default RSS sources (Dawn, Geo, BBC, Al Jazeera, ESPN) bhi add kar dega.

### 5. Pipeline ko ek dafa manually test karein
```bash
npm run pipeline
```
Terminal mein dekhein — ye fetch, trending score, AI writing, sab steps live dikhayega.

### 6. Production mein chalayein (continuous service)
```bash
npm start
```
Ye har ghanta automatically chalta rahega. Server par PM2 se chalayein taake crash hone par restart ho jaye:
```bash
npm install -g pm2
pm2 start src/index.js --name news-bot
pm2 save
pm2 startup
```

## Apne RSS sources add/change karna

`sources` table mein direct row add karein (Neon dashboard ke SQL editor se, ya kisi DB client se):
```sql
INSERT INTO sources (name, type, url, category)
VALUES ('Geo Urdu', 'rss', 'https://urdu.geo.tv/rss/1/1', 'pakistan');
```

Punjab/local news ke liye agar koi specific local outlet ka RSS mil jaye, wahi tarah add kar dein.

## Review queue dekhna

Frontend ke admin panel se karein: `http://localhost:3000/admin` — wahan pending articles
approve/edit/reject ho jate hain, naya article manually bhi likh sakte hain, aur published/rejected
lists bhi manage hoti hain. (Password `frontend/.env.local` mein `ADMIN_PASSWORD` se set hota hai.)

## Daily limit change karna

`.env` file mein `MAX_ARTICLES_PER_DAY=4` ko jo number chahiye us se replace kar dein.

## Frontend

Frontend (`frontend/` folder, Next.js) isi `articles` table se data le kar **Khabar** website
(English-only) serve karta hai. `cd frontend && npm run dev` se chalayein.

## Important Reminders

- **Free tier limits**: RSS feeds unlimited hain. Gemini API ka free tier bhi generous hai is volume (8 calls/day) ke liye, lekin agar bohot zyada use karein to Google AI Studio dashboard mein apni usage check karte rahein.
- **Pending review articles ko regularly check karte rahein**, warna wo publish hi nahi hongay aur traffic miss hoga.
- **Copyright safety**: AI ko prompt mein clearly bola gaya hai ke source ko paraphrase na kare, sirf facts le kar naya likhe. Phir bhi occasionally output check karte rahein.
