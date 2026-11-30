# 素笺 — 极简写作博客

一个零依赖、无需构建的纯静态博客。黑白灰配色、衬线字体、阅读优先，适合记录随笔、读书笔记与生活感悟。

## 本地预览

直接用浏览器打开 `index.html` 即可，或在目录下启动一个静态服务器：

```bash
cd minimal-blog
python3 -m http.server 8000
# 访问 http://localhost:8000
```

## 如何写文章

打开 `js/posts.js`，在 `posts` 数组中添加一个对象：

```js
{
  id: "my-new-post",        // 唯一标识，用于生成文章链接
  title: "文章标题",
  date: "2026-12-01",       // 格式：YYYY-MM-DD
  summary: "文章摘要，显示在列表中。",
  content: `
    <p>正文内容，支持 HTML 标签。</p>
    <h2>小标题</h2>
    <blockquote>引用文字。</blockquote>
  `
}
```

保存后刷新页面即可，无需重新构建。

## 部署到 GitHub Pages

1. 将代码推送到 GitHub 仓库
2. 进入仓库 **Settings → Pages**
3. Source 选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`
4. 保存后等待部署完成，访问 `https://<用户名>.github.io/<仓库名>/`
