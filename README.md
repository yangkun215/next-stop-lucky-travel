# 下一站 · 上上签

全国 83 个精选旅行目的地随机抽取 PWA，覆盖全部省级行政中心以及县城、古镇与知名景区。抽中目的地后通过 Tab 查看城市历史、景点图文、1 天/3 天/5 天线路、美食图文与实用提示。

“旅行图鉴”按地区、景点和美食分别展示全部数据；用户打卡目的地、景点和美食后点亮对应卡片，并统计各区域与总体完成度。记录保存于当前浏览器的 `localStorage`，不会上传到服务器。

## 本地预览

```powershell
npm start
```

打开 `http://127.0.0.1:4173`。

## 校验

```powershell
npm run validate
```

## 发布

仓库推送到 GitHub `main` 分支后，由 `.github/workflows/pages.yml` 自动发布 GitHub Pages。PWA 安装需要 HTTPS，GitHub Pages 默认提供。

照片素材说明见 [PHOTO_CREDITS.md](./PHOTO_CREDITS.md)。
