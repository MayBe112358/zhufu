# 祝福集

写给不同的人的祝福页，每个目录是一张独立的网页，互不依赖。

| 目录 | 内容 |
| --- | --- |
| `christmas-2026/` | 星光圣诞树：3D 粒子圣诞树，极光、烟花、流星，可散作星河、送心愿上树梢 |
| `christmas-2025/` | 2025 年的圣诞树：摄像头手势控制的粒子圣诞树 |
| `dongzhi-2026/` | 2026 年冬至《给你留了一盘》：起雾的窗上写着名字和祝福，擦开是一盘热饺子。`?to=小满&from=阿远&msg=早点回家` 可写给任何人 |
| `xiaochengzi-61/` | 小橙子 · 六一儿童节快乐 |
| `birthday-jiayao/` | 致嘉瑶 · 生日快乐 |
| `birthday-wang-guanlin/` | 致汪冠霖 · 生日快乐 |

## 发布

仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支 `main`、目录 `/ (root)`。
发布后每张页面的地址是 `https://<用户名>.github.io/<仓库名>/<目录>/`。

首页故意不列出各页链接，收到其中一张的人不会顺着看到别人的那张。

## 来源

- `xiaochengzi-61/` 来自原仓库 `xiaochengzi-61`
- `birthday-jiayao/`、`birthday-wang-guanlin/` 来自原仓库 `shengri-zhufu`（根页面与 `wang-guanlin/`）
- `dongzhi-2026/` 的画面为自制三维渲染；笔顺数据来自 Make Me a Hanzi（Arphic Public License），字体为霞鹜文楷子集（SIL OFL 1.1），许可全文都在目录内

## 给 2026 圣诞树挂照片

把照片放进 `christmas-2026/photos/`，再在同一目录写一个 `photos.json` 列出它们（最多 24 张，`name`、`caption` 都可省略）：

```json
[
  { "src": "1.jpg", "name": "小满", "caption": "去年冬天一起堆的雪人，今年还要再堆一个" },
  { "src": "2.jpg", "name": "阿远" }
]
```

照片会做成拍立得挂在树上，相纸底边写着名字；散作星河时放大并绕着旋转；轻点可看大图和完整配文。
页面上的「挂照片」按钮只把照片挂在当前这台设备上看，不会上传，刷新后消失。
仓库是公开的，放进 `photos/` 的照片任何人都能看到。
