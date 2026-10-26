# 4SYNC ERP — Package Manifest

Every file this project needs to install, typecheck, and build. 60 files
(59 source files plus this manifest). Verified by a fresh clone →
`pnpm install --frozen-lockfile` → `tsc --noEmit` → `vite build`.

Not part of the package (regenerated locally, already in `.gitignore`):
`node_modules/`, `dist/`, `build/`, `.vite/`, `*.tsbuildinfo`, `.env*`.

## 1. Code files (44)

### Entry and shell
- [ ] `index.html` — HTML shell; `#root` mount point, favicon, loads `src/main.tsx`
- [ ] `src/main.tsx` — React entry; imports `index.css`, mounts `App`
- [ ] `src/App.tsx` — Auth gate, providers, page routing, `data-page` theming hook
- [ ] `src/index.css` — All global styles, Tailwind v4 import, theme tokens, Google Font import
- [ ] `src/vite-env.d.ts` — Vite type references (asset imports)

### State, hooks, utilities
- [ ] `src/context/AppContext.tsx` — App state, seed data, actions, undo registry, persistence
- [ ] `src/hooks/useIsMobile.ts` — Viewport breakpoint hook
- [ ] `src/hooks/useRecordNavigation.ts` — Cross-page record navigation and back bar
- [ ] `src/hooks/useVisibleItemCap.ts` — Caps scroll areas at N visible rows
- [ ] `src/lib/date.ts` — Date formatting helpers
- [ ] `src/lib/notificationTarget.ts` — Notification → page/section/record resolution

### Pages (screens)
- [ ] `src/pages/Login.tsx`
- [ ] `src/pages/Overview.tsx`
- [ ] `src/pages/Finance.tsx`
- [ ] `src/pages/Inventory.tsx`
- [ ] `src/pages/Marketing.tsx`
- [ ] `src/pages/Accounting.tsx`
- [ ] `src/pages/ProfileSettings.tsx`

### Layout components
- [ ] `src/components/layout/Header.tsx`
- [ ] `src/components/layout/Sidebar.tsx`
- [ ] `src/components/layout/MobileNavMenu.tsx`
- [ ] `src/components/layout/NotificationPanel.tsx`
- [ ] `src/components/layout/ProfileDropdown.tsx`
- [ ] `src/components/layout/navigation.tsx`

### UI components
- [ ] `src/components/ui/Avatar.tsx`
- [ ] `src/components/ui/Badge.tsx`
- [ ] `src/components/ui/BrandLogo.tsx` — imports `src/assets/4sync-logo.png`
- [ ] `src/components/ui/Button.tsx`
- [ ] `src/components/ui/ConfirmDialog.tsx`
- [ ] `src/components/ui/DateText.tsx`
- [ ] `src/components/ui/GlassCard.tsx`
- [ ] `src/components/ui/InlineMessage.tsx`
- [ ] `src/components/ui/Input.tsx`
- [ ] `src/components/ui/Modal.tsx`
- [ ] `src/components/ui/RedirectBar.tsx`
- [ ] `src/components/ui/ScrollArea.tsx`
- [ ] `src/components/ui/Select.tsx`
- [ ] `src/components/ui/StatCard.tsx`
- [ ] `src/components/ui/Textarea.tsx`
- [ ] `src/components/ui/Toast.tsx`

### Docs
- [ ] `AGENTS.md` — Agent guide (written for Figma Make; see note below)
- [ ] `CLAUDE.md` — Points to `AGENTS.md`
- [ ] `MANIFEST.md` — This file
- [ ] `.figma/make/dev.json` — Make dev-server descriptor (Make only)

## 2. Assets (1 file + external)

- [ ] `src/assets/4sync-logo.png` — 384 × 384 RGBA PNG, **157,440 bytes**.
      Used by `BrandLogo.tsx` and as the favicon. Stored with **Git LFS**
      (see `.gitattributes`); confirm the file is ~157 KB, not a ~130-byte
      text pointer.

Not files, but required at runtime:
- **Plus Jakarta Sans** (400/500/600/700) — loaded from Google Fonts by the
  first line of `src/index.css`. Needs internet; no local font files exist.
- **JetBrains Mono** — named for IDs/numbers but never loaded; renders in the
  system monospace fallback unless installed locally.
- **Icons** — `lucide-react` package plus inline SVG in JSX; no icon files.

## 3. Configuration files (15)

- [ ] `package.json` — Dependencies and scripts (`dev`, `build`, `preview`, `format`)
- [ ] `pnpm-lock.yaml` — Exact dependency versions; required for a reproducible install
- [ ] `tsconfig.json` — TypeScript settings and `@/*` → `src/*` alias
- [ ] `vite.config.ts` — React + Tailwind plugins, `@` alias, and site-config plugin
- [ ] `.mise.toml` — Toolchain pins: Node 22, pnpm 10.34.3
- [ ] `.gitignore`
- [ ] `.gitattributes` — Git LFS rules for binary assets (PNG, JPG, fonts, …)
- [ ] `.figma/make/site.json` — **Required by the build**: `vite.config.ts`
      imports it for page description / robots / accessibility settings
- [ ] `.figma/make/analyze-routes` — Make platform script (not needed locally)
- [ ] `.figma/make/deploy` — Make platform script (not needed locally)
- [ ] `.figma/make/deploy-preview` — Make platform script (not needed locally)
- [ ] `.figma/make/dev` — Make platform script (not needed locally)
- [ ] `.figma/make/format` — Make platform script (not needed locally)
- [ ] `.figma/make/install` — Make platform script (not needed locally)
- [ ] `.figma/make/langserver` — Make platform script (not needed locally)

Keep the whole `.figma/` folder so the project can round-trip back into
Figma Make; only `site.json` is needed to build elsewhere.

## Verify a downloaded copy

Run from the project root. Every line must print `ok`, then the build must pass.

```sh
for f in index.html src/main.tsx src/App.tsx src/index.css src/vite-env.d.ts \
  src/context/AppContext.tsx src/hooks/useIsMobile.ts src/hooks/useRecordNavigation.ts \
  src/hooks/useVisibleItemCap.ts src/lib/date.ts src/lib/notificationTarget.ts \
  src/pages/Login.tsx src/pages/Overview.tsx src/pages/Finance.tsx src/pages/Inventory.tsx \
  src/pages/Marketing.tsx src/pages/Accounting.tsx src/pages/ProfileSettings.tsx \
  src/components/layout/Header.tsx src/components/layout/Sidebar.tsx \
  src/components/layout/MobileNavMenu.tsx src/components/layout/NotificationPanel.tsx \
  src/components/layout/ProfileDropdown.tsx src/components/layout/navigation.tsx \
  src/components/ui/Avatar.tsx src/components/ui/Badge.tsx src/components/ui/BrandLogo.tsx \
  src/components/ui/Button.tsx src/components/ui/ConfirmDialog.tsx src/components/ui/DateText.tsx \
  src/components/ui/GlassCard.tsx \
  src/components/ui/InlineMessage.tsx src/components/ui/Input.tsx src/components/ui/Modal.tsx \
  src/components/ui/RedirectBar.tsx src/components/ui/ScrollArea.tsx src/components/ui/Select.tsx \
  src/components/ui/StatCard.tsx src/components/ui/Textarea.tsx src/components/ui/Toast.tsx \
  src/assets/4sync-logo.png package.json pnpm-lock.yaml tsconfig.json vite.config.ts \
  .mise.toml .gitignore .gitattributes .figma/make/site.json; do
  [ -f "$f" ] && echo "ok  $f" || echo "MISSING  $f"
done
wc -c src/assets/4sync-logo.png   # expect 157440

corepack enable && corepack prepare pnpm@10.34.3 --activate   # or: mise install
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit -p .
pnpm build
```
