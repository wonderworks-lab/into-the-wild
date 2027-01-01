# 无边之野 · Into the Wild

**Wonder Works Lab　／　2026.12.31**

[走进原野](https://wonderworks-lab.github.io/into-the-wild/)　·　[创作交接](docs/HANDOFF.md)　·　[视觉约定](docs/STYLE.md)

这所大学的第一间教室，是暮色里围着火的三张木凳。

地平线上有五颗星。它们指向因果、概率、反馈、演化和「什么值得追求」。我们每实际聊透一个问题，就在原野里留下一点光。第一晚有四盏灯，沿着因果小径排开。第四盏下挂着一颗星。

## 去走走

- 轻点地面行走，单指或触控板拖动环顾。方向键 ↑ ↓ 前进后退，← → 转向。
- 点一盏灯，或选「沿灯走」。在第四盏点「换个角度」，回头看看自己走过的路。
- 点篝火坐下。可以打开右上角的风声和柴火声，什么也不做。
- 「星图」能找到全部五个问题。左上角箭头带你回到入口。

这是一片单人漫游的 3D 原野。场景会随着作品更新生长。站点无需登录，不记录个人进度。若设备无法启用 WebGL，可从星图阅读四盏灯。

## 运行与检查

在仓库根目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，访问 [本地原野](http://127.0.0.1:8000/)。无需安装依赖或构建。可选用 Node.js 20+ 运行 `node --test tests/*.test.mjs`。发布位置为 GitHub Pages 的 `main` 分支根目录。

## 素材

场景由程序生成。地形、火焰和灯笼使用三维几何体，远山、树影和灯纸纹理由代码绘制。环境音由 Web Audio 实时合成。依赖与字体随站点提供。

- [Three.js r160](vendor/three.LICENSE.txt) · MIT
- [Ma Shan Zheng 标题字子集](vendor/brush.LICENSE.txt) · SIL OFL 1.1
- [Cormorant Garamond Medium 拉丁字母](vendor/serif.LICENSE.txt) · SIL OFL 1.1
