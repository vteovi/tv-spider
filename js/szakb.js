// ============================================================
// 大师兄影视 szakb.com — drpy2 type=3
// 海洋CMS 10 纯 SSR，所有内容直接嵌 HTML
// 修复: 2026-12-21 — 补容器选择器 + 推荐字段 + 修复二级/播放正则
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',
    homeUrl: '/',

    // ===== 分类 =====
    // 电影=1 电视剧=2 综艺=3 动漫=4 短剧=37
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    // OceanCMS 分页: /dsxyy/1-1.html  /dsxyy/1-2.html
    url: '/dsxyy/fyclass-fypage.html',

    // ===== Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ===== 首页推荐 =====
    // 语法: 容器;title字段;pic字段;remark字段;a&&href(自动取卡片里第一个a标签)
    推荐: 'li.col-lg-8.col-md-6.col-sm-4.col-xs-3,.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',

    // ===== 一级列表 =====
    一级: 'li.col-lg-8.col-md-6.col-sm-4.col-xs-3,.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',

    // ========================================================
    // ===== 搜索 =====
    // URL: /dsxyysearch/{keyword}-------------.html  (keyword URL编码 + 13个横杠过滤条件)
    // 搜索结果 DOM 和列表页同构，直接复用一级的选择器
    // ========================================================
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `js:
        var list = [];
        try {
            var raw = request('/dsxyysearch/' + encodeURIComponent(KEY) + '-------------.html');
            if (raw) {
                // 用正则解析卡片（和一级列表同构）
                var pat = /<li class="col-lg-8 col-md-6 col-sm-4 col-xs-3">.*?<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*href="([^"]+)"[^>]*title="([^"]*)"[^>]*data-original="([^"]+)"/g;
                var m;
                var seen = {};
                while ((m = pat.exec(raw)) !== null) {
                    if (seen[m[1]]) continue;
                    seen[m[1]] = 1;
                    var url = m[1];
                    var name = m[2].trim();
                    var pic = m[3];
                    if (!name) continue;
                    list.push({
                        vod_id: url,
                        vod_name: name,
                        vod_pic: pic,
                        vod_remarks: ''
                    });
                }
            }
        } catch (e) {}
        VODS = list;
    `,

    // ========================================================
    // ===== 二级详情（JS 模式）=====
    // 输入: /dsxyydetail/{vodId}.html 或 完整 URL
    // 流程: 提取 vodId → 请求详情页 → 按 vodId 过滤集数 → 按 src 分组
    // 关键: new RegExp 构造的集数正则里的 \\/ 表示匹配字面 \/
    // ========================================================
    二级: `js:
        var vod = {
            vod_id: input,
            vod_name: '',
            vod_pic: '',
            vod_remarks: '',
            vod_content: '',
            vod_play_from: '',
            vod_play_url: ''
        };
        try {
            // 1. 提取 vodId（5+ 位数字）
            var idMatch = String(input).match(/(\d{5,})/);
            if (!idMatch) { VOD = vod; return; }
            var vodId = idMatch[1];
            vod.vod_id = vodId;

            // 2. 请求详情页（补 host 前缀如果是相对路径）
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;
            var raw = request(reqUrl);
            if (!raw) { VOD = vod; return; }

            // 3. 基础信息
            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\/\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            // 4. 集数链接 —— 必须按 vodId 过滤，详情页会混其他 vodId 的推荐
            // new RegExp 里 \\/ = JS 字符串里的 \/，到正则引擎就是匹配字面 /
            var linkPat = new RegExp('href="(/dsxyyplay/' + vodId + '-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)<', 'g');
            var srcMap = {};
            var srcOrder = [];
            var lm;
            while ((lm = linkPat.exec(raw)) !== null) {
                var fullUrl = lm[1];
                var srcId   = lm[2];
                var epNum   = parseInt(lm[3]);
                var epName  = lm[4].trim();
                if (!srcMap[srcId]) {
                    srcMap[srcId] = [];
                    srcOrder.push(srcId);
                }
                srcMap[srcId].push({ num: epNum, name: epName || ('第' + epNum + '集'), url: fullUrl });
            }
            if (srcOrder.length === 0) { VOD = vod; return; }

            // 5. 构造线路（每个源一组集数）
            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                eps.sort(function(a, b) { return a.num - b.num; });

                // 请求该源第一集播放页拿 from 字段（比如 ikm3u8）
                var srcName = '播放源' + (s + 1);
                try {
                    var firstUrl = eps[0].url;
                    if (firstUrl.indexOf('http') !== 0) firstUrl = rule.host + firstUrl;
                    var firstRaw = request(firstUrl);
                    if (firstRaw) {
                        var pm = firstRaw.match(/player_aaaa=(\{.*?\})<\//);
                        if (pm) {
                            var obj = JSON.parse(pm[1]);
                            if (obj && obj.from) srcName = obj.from;
                        }
                    }
                } catch (e) {}

                var epStrs = [];
                for (var i = 0; i < eps.length; i++) {
                    epStrs.push(eps[i].name + '$' + eps[i].url);
                }
                fromArr.push(srcName);
                urlArr.push(epStrs.join('#'));
            }

            vod.vod_play_from = fromArr.join('$$$');
            vod.vod_play_url  = urlArr.join('$$$');
            vod.vod_remarks   = fromArr.length + '个播放源';
        } catch (e) {}
        VOD = vod;
    `,

    // ========================================================
    // ===== 播放 =====
    // input = /dsxyyplay/{vodId}-{srcId}-{epNum}.html
    // 海洋CMS 播放页把 m3u8 嵌在:
    //   var player_aaaa={"url":"https:\/\/xxx\/index.m3u8","from":"ikm3u8",...}
    // 用 /player_aaaa=(\{.*?\})<\// 截取完整对象（锚定 </script> 之前）
    // 再 JSON.parse 直接取 obj.url（自动处理 \/ → /）
    // ========================================================
    play_parse: true,
    lazy: `js:
        try {
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;
            var raw = request(reqUrl);
            if (raw) {
                var pm = raw.match(/player_aaaa=(\{.*?\})<\//);
                if (pm) {
                    var obj = JSON.parse(pm[1]);
                    if (obj && obj.url) input = obj.url;
                }
            }
        } catch (e) {}
        input = {parse: 0, jx: 0, url: input};
    `,
    sniffer: 0,
};
