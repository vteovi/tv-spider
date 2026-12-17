# TVBox Java 爬虫工程

一个完整可编译的 **TVBox Java 爬虫** 项目骨架，以**策驰影视**为示例。

---

## 📁 为什么 Owldrama 不能写 Java 爬虫

**Owldrama (owldrama.com) 这个站不适合 TVBox Java 爬虫**，三个无法绕过的硬伤：

| 问题 | 影响 |
|------|------|
| **Cloudflare Bot Management** | API `/api/lines` 和 `/api/play` 裸请求返回 403，curl/PowerShell/Java OkHttp 全部被拦 |
| **Next.js BAILOUT_TO_CLIENT_SIDE_RENDERING** | 原始 HTML 里只有 `<template>` 占位标签，剧集列表、播放地址全部靠前端 JS CSR 渲染 |
| **播放地址需要会话 cookie** `owl_lib` | 这个 cookie 是前端 JS 写入的，每次不同，Java 爬虫没有浏览器上下文无法拿到 |

✅ **适合 TVBox Java 爬虫的网站特征**：
- SSR 服务端渲染（苹果CMS v10 / WordPress / ThinkPHP 这类）
- 无 Cloudflare / 五秒盾 / 腾讯防水墙这类 JS 验证型防护
- 播放地址直接写在 HTML 里或简单 API 返回

---

## 🏗️ 项目结构

```
tvbox/
├── build.gradle                 # 根 Gradle 配置
├── settings.gradle              # 包含 ':app' 模块
├── gradle.properties
├── app/
│   ├── build.gradle             # 爬虫模块（依赖 OkHttp / Jsoup / Fastjson）
│   ├── src/main/
│   │   ├── AndroidManifest.xml
│   │   └── java/com/github/catvod/spider/
│   │       ├── CeChi.java       # ⭐ 策驰影视爬虫主体
│   │       └── Init.java        # 可选全局初始化入口
├── tv_config.json               # TVBox 自定义配置示例
└── README.md                    # 本文件
```

---

## 🛠️ 怎么编译

### 方式一：Android Studio（推荐）

1. **下载并安装 Android Studio**（https://developer.android.com/studio）
2. **打开项目**：File → Open → 选择 `tvbox/` 目录
3. 等 Gradle Sync 完成（第一次会下载依赖，需要几分钟）
4. **打包 jar**：
   - Build → Build Bundle(s) / APK(s) → Build APK(s)
   - 或者在 Terminal 里执行：`./gradlew :app:assembleRelease`
5. 在以下路径找到 jar：
   ```
   app/build/intermediates/runtime_jar/release/
   ```
   里面的 `classes.jar` 就是 TVBox 要用的 jar

### 方式二：命令行 Gradle

```bash
# 需要先装 Android SDK + Android Gradle Plugin
gradle :app:assembleRelease
```

---

## 📦 怎么放到 TVBox 里

### 1. 本地加载

把 jar 重命名成 `custom_spider.jar`，放到手机 `/sdcard/` 根目录。

⚠️ **注意**：需要给 TVBox 应用授予存储空间读写权限（Android 6.0+）。

### 2. 远程加载（推荐）

把 jar 上传到你的网络空间（GitHub Release / 自建 CDN / 腾讯云 COS），拿到直链 URL。

### 3. 自定义配置

打开 TVBox → 设置 → 自定义配置，粘贴下面的 JSON（jar 地址换成你的）：

```json
{
  "sites": [
    {
      "key": "cechi",
      "name": "策驰影视[Java]",
      "type": 3,
      "api": "csp_CeChi",
      "ext": "https://cechi16.com"
    }
  ],
  "lives": [],
  "parses": []
}
```

| 字段 | 说明 |
|------|------|
| `key` | 唯一标识，随便填 |
| `name` | TVBox 界面里显示的源名称 |
| `type` | 固定填 `3` 表示 Java jar 爬虫 |
| `api` | **关键**：固定格式 `csp_类名`（Spider 类名是 CeChi，所以填 `csp_CeChi`） |
| `ext` | 可选的扩展参数，传给 `init(context, extend)` 的 extend 参数。策驰这里填备用域名 |

---

## 🔧 5 个核心接口说明

TVBox 的 `com.github.catvod.crawler.Spider` 基类需要重写这 5 个方法：

| 方法 | 作用 | 返回格式 |
|------|------|----------|
| `init(context, extend)` | 初始化 | 无 |
| `homeContent(filter)` | 首页（分类 + 推荐） | JSON: `{class: [], list: [], filters: {}}` |
| `categoryContent(tid, pg, filter, extend)` | 分类列表（分页） | JSON: `{list: []}` |
| `detailContent(ids)` | 详情页 | JSON: `{vod: {vod_id, vod_name, vod_play_from, vod_play_url, ...}}` |
| `searchContent(key, quick)` | 搜索 | JSON: `{list: []}` |
| `playerContent(flag, id, vipFlags)` | 播放地址解析 | JSON: `{parse: 0, url: "https://xxx.m3u8", header: {}}` |

### 播放线路分隔符协议（最容易踩坑）

**vod_play_from**（线路标题列表）：
```
线路名1$$$线路名2$$$线路名3
```
→ `$$$` 分隔不同线路

**vod_play_url**（每线路的集数列表）：
```
第1集$url1#第2集$url2$$$第1集$url1$$$...
```
→ `$` 分隔集数标题和播放页地址
→ `#` 分隔同一线路下不同集数
→ `$$$` 分隔不同线路

### playerContent 返回值

```java
// 返回直链
Result.get().url("https://xxx.m3u8").header(headers).parse(0).string();

// 返回播放页，让 TVBox 内置嗅探
Result.get().url("https://xxx.com/play/123").header(headers).parse(1).string();
```
- `parse=0`：url 就是直链（m3u8 / mp4）
- `parse=1`：url 是播放页，TVBox 用内置解析器嗅探 m3u8
- `parse=2`：url 是 JSON 格式播放数据

---

## 📚 参考资源

| 资源 | 地址 |
|------|------|
| CatVodTVSpider 官方仓库 | https://github.com/catvod/CatVodTVSpider |
| CatVodSpider（含更多示例） | https://github.com/FongMi/CatVodSpider |
| 接口详细文档 | https://apifox.com/apidoc/shared-284a6632-f5d4-45f8-b796-d85605de5af4 |
| TVBox Java 爬虫详解 | https://www.bilibili.com/opus/886910823939702792 |

---

## ❓ 想加新站？

1. **先确认目标站特征**：
   - 原始 HTML 里有没有列表数据？（没有 = CSR，放弃）
   - 有没有 Cloudflare 五秒盾？（有 = 放弃）
   - 播放地址是不是直接在 HTML/JS 里？（不是 = 看情况）
2. **复制 CeChi.java** 改成新类名，重写 CSS 选择器
3. **更新 tv_config.json** 里的 `api` 字段（`csp_新类名`）
4. **重新打包 jar**
