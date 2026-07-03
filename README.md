# Ephphata – AI SWOT Planner (Next.js)

A conversion of the original single-file PHP prototype into a Next.js app that deploys on Vercel's free tier. Instead of a form wizard, it now works like a normal AI chat: the assistant asks one question at a time, and you answer by **typing or speaking**.

## ⚠️ Before anything else

The old `index.php` had an OpenRouter API key hardcoded in it. That key is exposed — **revoke it** at https://openrouter.ai/keys and create a new one. In this app the key is only ever stored as a server-side environment variable.

## What changed from the PHP version

| PHP version | Next.js version |
|---|---|
| Form wizard with steps and chips | Chat conversation (like ChatGPT/Claude) |
| Text input only | Text **or voice** input (English, Shona, isiNdebele) |
| PHP sessions on the server | State lives in the browser (localStorage), survives refreshes |
| API key in the code | API key in Vercel environment variable |
| `?action=` endpoints | One serverless route: `POST /api/recommend` |
| Export JSON | Download a readable `.txt` plan |

Kept the same core logic: one recommendation generated at a time (up to 4), each labelled SO/ST/WO/WT, duplicate answers rejected, same OpenRouter model.

## Built for the general Zimbabwean user

- **Mobile-first** layout — designed for a phone screen first, desktop second.
- **Data-light** — no images, no web fonts, ~90 KB total JavaScript. Loads on 3G.
- **Voice input** via the browser's built-in speech recognition (free, works in Chrome on Android — the most common setup in Zimbabwe). Language picker for English (ZW), Shona and isiNdebele. If the browser doesn't support voice, the app says so and typing still works.
- **Plain, friendly language** in every prompt, with local examples (poultry project, EcoCash, power cuts).
- **Progress survives disconnection** — answers are saved on the phone, so a dropped connection doesn't lose the session.
- Downloadable plan as a simple text file that can be shared on WhatsApp.

## Run locally

```bash
npm install
cp .env.example .env.local   # then put your NEW OpenRouter key inside
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel (free)

1. Push this folder to a GitHub repository.
2. Go to https://vercel.com → **Add New Project** → import the repo. Vercel auto-detects Next.js; no settings needed.
3. Before (or after) the first deploy, go to **Project → Settings → Environment Variables** and add:
   - `OPENROUTER_API_KEY` = your new key
   - `OPENROUTER_MODEL` = `meta-llama/llama-4-scout` (optional — this is the default)
4. Deploy. Your app is live at `your-project.vercel.app`.

Note: voice input requires HTTPS, which Vercel provides automatically.

## Project structure

```
app/
  page.tsx              # the chat UI (client component)
  layout.tsx            # metadata + global shell
  globals.css           # mobile-first styles
  api/recommend/route.ts# serverless call to OpenRouter (replaces PHP backend)
```
