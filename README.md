# 下一站 · 上上签

全国 36 座精选旅行城市随机抽取 PWA。抽中城市后展示编辑推荐指数、5 个景点排名、1 日/2 日线路、美食与实用提示。

“旅行足迹”功能支持分别记录去过的城市、景点和美食，统计区域覆盖率与总完成度，并根据打卡进度解锁 12 枚旅行成就徽章。记录保存于当前浏览器的 `localStorage`，不会上传到服务器。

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
