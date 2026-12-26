# lens-web (shranet-lens)

React panel: prod baza (faqat öqiş), prod loglar, dev konteynerlar. API kontrakti va arxitektura —
`../lens-docs/README.md`. Backend (`../lens-backend`) va docs (`../lens-docs`) — boşqa sessiyalarniki, bu repodan
özgartirilmaydi.

- Stack: React 19, Vite 7, TypeScript 5.9, Mantine 9.7, TanStack Query 5, react-router 7 (versiyalar ruvex-lens/lens-web
  bilan bir xil). i18n yöq: hamma matn `src/texts.ts` da, özbek lotin, yangi alifbo (ö ğ ş ç).
- MCP OAuth rozilik sahifasi — SPA `/authorize` (`pages/Authorize.tsx`); OAuth API (`/oauth/*`) — backend.
- Tuzilma: `src/lib` (API mijoz, sessiya, sof mantiq + testlar), `src/pages` (har biri lazy bölak), `src/project`
  (proyekt sahifasi tablari), `src/diff` (git diff körinişi: çizişi — `@pierre/diffs` + Shiki, faqat fayl oçilganda
  yuklanadi; mavzu, grammatika va ranglar slens IDE bilan bir xil — manba `../lens-backend/internal/devspec/ide`),
  `src/router.tsx`, `src/Shell.tsx`.
- Eski WebView: `@vitejs/plugin-legacy` (browserslist: Chrome/Android 61+, iOS 12+), build oxirida
  `es-check checkBrowser`; `index.html` da inline yuklagiç va ES5 işga tuşiş tekşiruvi (`window.__slensMounted`).
- Hamma npm — konteynerda (`node:24.22.1-trixie-slim`, `devcache-npm`, node_modules anonim volume da).
- Image: `Dockerfile` (build → `caddy:2.10.2-alpine`, :8080, user 65534), `deploy/Caddyfile`: SPA, `/api/*` `/mcp`
  `/mcp/*` `/oauth/*` `/.well-known/oauth-*` → `{$API_UPSTREAM}` (standart `backend:8080`). Bu builder da `COPY --chmod` işlamaydi — `RUN chmod`.

## Tekşiruv

`scripts/check.sh` (typecheck + eslint + vitest + build + es-check). USB modemda: `OFFLINE=1 scripts/check.sh`.

Davomiyligi (oxirgi):
- `check.sh`: ~31 s (load 2, 2026-12-26; `dist` konteyner volume ida — papkaga yozilsa ~4 daqiqa)
- `docker build`: ~37 s (keş issiq, load 1)
