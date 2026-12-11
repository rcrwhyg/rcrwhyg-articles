# Cover exports

| 文件 | 尺寸 | 用途 |
| --- | --- | --- |
| `web-1920x1080` | 1920 x 1080 | 网站头图 |
| `social-1200x630` | 1200 x 630 | Open Graph 和分享卡 |
| `wechat-900x383` | 900 x 383 | 微信公众号精确尺寸 |
| `wechat-1080x460` | 1080 x 460 | 微信公众号高清版 |
| `square-1080x1080` | 1080 x 1080 | 方形封面 |
| `portrait-1080x1350` | 1080 x 1350 | 4:5 竖版 |
| `xiaohongshu-1080x1440` | 1080 x 1440 | 3:4 竖版 |

SVG 是可编辑母版，PNG 是发布文件。

```bash
node content/projects/rcrwhyg-site/generate-project-covers.mjs --png
```
