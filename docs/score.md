# 空地一体实验数据上传

本页面从实验平台进入后，填写信息并点击"提交"，成绩会自动回传到实验平台。
数据回传通过学校服务器代理转发到实验平台（避免跨域和海外 IP 拦截）。

```html
<div class="upload-card">
  <div class="upload-row">
    <label>学号</label>
    <input id="user-id" type="text" placeholder="请输入学号" />
  </div>
  <div class="upload-row">
    <label>姓名</label>
    <input id="user-name" type="text" placeholder="请输入姓名" />
  </div>
  <div class="upload-row">
    <label>分数</label>
    <input id="score" type="number" min="0" max="100" step="1" placeholder="0 ~ 100（留空自动评分）" />
  </div>
  <div class="upload-row">
    <label>数据文件</label>
    <input id="file" type="file" accept=".json,.txt,.md,.pdf,.docx,.zip" />
  </div>
  <button type="button" id="btn-submit">提交</button>
  <p id="status" class="upload-status">正在检查链接……</p>
</div>

<style>
.upload-card { border: 1px solid #d8d8d8; border-radius: 6px; padding: 16px 18px; max-width: 560px; }
.upload-row { display: flex; align-items: center; margin-bottom: 10px; }
.upload-row label { width: 72px; color: #444; }
.upload-row input[type="text"],
.upload-row input[type="number"] { flex: 1; padding: 5px 8px; border: 1px solid #ccc; border-radius: 4px; }
.upload-tip { color: #666; font-size: 13px; }
.upload-card button { padding: 7px 22px; border: 1px solid #3f78c0; background: #fff; color: #2b5c99; border-radius: 4px; cursor: pointer; }
.upload-card button:hover { background: #2b5c99; color: #fff; }
.upload-status { margin: 12px 0 0; font-size: 13px; color: #444; }
.upload-status.ok { color: #1a7f37; }
.upload-status.err { color: #d1242f; }
</style>

<script>
(function () {
  var $ = function (id) { return document.getElementById(id); };

  // ====== 配置：部署到学校服务器后改成实际域名 ======
  var PROXY = "https://openhutb.hutb.edu.cn/api";
  // 开发时可临时指向本地：  var PROXY = "http://127.0.0.1:5100/api";
  // ==================================================

  function ticket() {
    var q = new URLSearchParams(window.location.search);
    var t = (q.get("ticket") || q.get("token") || "").trim();
    if (t) { sessionStorage.setItem("ohb_ticket", t); return t; }
    return sessionStorage.getItem("ohb_ticket") || "";
  }
  function say(text, cls) {
    var el = $("status");
    el.textContent = text;
    el.className = "upload-status" + (cls ? " " + cls : "");
  }

  var busy = false;
  $("btn-submit").onclick = function () {
    if (busy) return;
    var t = ticket();
    if (!t) { say("链接缺少 ticket 参数，请从实验平台重新进入。", "err"); return; }
    var userId = $("user-id").value.trim();
    var userName = $("user-name").value.trim();
    var scoreRaw = $("score").value.trim();
    var score = scoreRaw ? Math.round(Number(scoreRaw)) : null;
    var file = $("file").files[0];
    if (!userId) { say("请填写学号", "err"); return; }
    if (score !== null && !(score >= 0 && score <= 100)) { say("分数必须在 0~100 之间", "err"); return; }

    busy = true;
    say("正在提交到学校代理……");

    var fd = new FormData();
    fd.append("userId", userId);
    fd.append("userName", userName);
    if (score !== null) fd.append("score", String(score));
    if (file) fd.append("file", file);

    var url = PROXY + "/upload?ticket=" + encodeURIComponent(t);
    if (score !== null) url += "&score=" + score;

    fetch(url, { method: "POST", body: fd })
      .then(function (r) {
        var ct = r.headers.get("content-type") || "";
        return r.text().then(function (txt) {
          if (!txt) return {};
          try { return JSON.parse(txt); } catch (e) { return { code: -1, msg: txt }; }
        }).then(function (d) { d._status = r.status; return d; });
      })
      .then(function (d) {
        if (d.code === 0) {
          var parts = ["提交成功 ✅"];
          if (d.score != null) parts.push("总评 " + d.score);
          if (d.platformId) parts.push("平台记录 id=" + d.platformId);
          say(parts.join("  |  "), "ok");
        } else {
          say("提交失败：" + (d.msg || "未知错误 code=" + d.code), "err");
        }
      })
      .catch(function (e) { say("提交失败（网络错误）：" + e.message, "err"); })
      .then(function () { busy = false; });
  };

  say(ticket() ? "请填写信息后点击提交。" : "链接缺少 ticket 参数，请从实验平台重新进入。");
})();
</script>
```

## 说明

* 请从实验平台点击「我要做实验」进入本页面，链接中的 `ticket` 用于识别身份。
* 学号、姓名必填；分数留空时由服务器端自动生成；数据文件可选（JSON 自动算分，其他格式作为实验报告附件）。
* 每次进入页面的链接只能提交一次，若提示失败请回实验平台重新进入。
* 代理服务器代码在仓库 `upload_server/` 目录，部署命令：

```bash
cd upload_server
export ILAB_ENV=prod
export ILAB_SECRET="SfvUqdPBCRTaXpbAmYrYaKLThHQwSuRB+MlSzJ91U8E="
export ILAB_BIND=0.0.0.0
python3 server.py
```

| 环境变量 | 说明 | 默认值 |
|---|---|---|
| `ILAB_ENV` | 测试还是正式 | test |
| `ILAB_SECRET` | **必填**（prod 时）正式 SECRET | 空 |
| `ILAB_APPID` | APPID | 正式：111264 / 测试：10000 |
| `ILAB_TICKET` | 可用ticket（备用） | 空 |
| `ILAB_ACCESS_TOKEN` | 可用access_token（备用） | 空 |
| `ILAB_BIND` | 监听地址 | 127.0.0.1 |
| `PORT` | 端口 | 5000 |
