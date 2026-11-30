/* 根据当前页面渲染文章列表或文章正文 */

function formatDate(dateStr) {
  // 将 2026-11-28 格式化为 2026 年 11 月 28 日
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    return `${parts[0]} 年 ${parseInt(parts[1], 10)} 月 ${parseInt(parts[2], 10)} 日`;
  }
  return dateStr;
}

function renderPostList() {
  const container = document.getElementById("post-list");
  if (!container) return;

  if (!posts.length) {
    container.innerHTML = '<p class="post-item-summary">还没有文章，敬请期待。</p>';
    return;
  }

  container.innerHTML = posts.map(post => `
    <a class="post-item" href="post.html?id=${encodeURIComponent(post.id)}">
      <div class="post-item-date">${formatDate(post.date)}</div>
      <h2 class="post-item-title">${post.title}</h2>
      <p class="post-item-summary">${post.summary}</p>
    </a>
  `).join("");
}

function renderPost() {
  const container = document.getElementById("post");
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const post = posts.find(p => p.id === id);

  if (!post) {
    document.title = "文章未找到 — 素笺";
    container.innerHTML = `
      <h1 class="post-title">文章未找到</h1>
      <p class="post-content">这篇文章不存在，或已被移除。<br><a href="index.html">返回文章列表</a></p>
    `;
    return;
  }

  document.title = `${post.title} — 素笺`;
  container.innerHTML = `
    <h1 class="post-title">${post.title}</h1>
    <div class="post-meta">${formatDate(post.date)}</div>
    <div class="post-content">${post.content}</div>
  `;
}

// 根据页面元素决定渲染哪个视图
if (document.getElementById("post-list")) {
  renderPostList();
} else if (document.getElementById("post")) {
  renderPost();
}
