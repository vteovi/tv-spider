// ============================================================
// 大师兄影视 szakb.com — drpy2 type=3
// 海洋CMS 10 纯 SSR，所有内容直接嵌 HTML
// 一级/推荐: drpy2 CSS 简化语法（最稳妥）
// 搜索/二级/lazy: js: 模式 + 外部全局函数
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',
    homeUrl: '/',

    // ===== 分类 =====
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    // 分页: /dsxyy/1-1.html  /dsxyy/1-2.html
    url: '/dsxyy/fyclass-fypage.html',

    // ===== Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ========================================================
    // ===== 推荐 / 一级 —— 用 drpy2 CSS 简化语法 =====
    // 容器: .myui-vodlist__box (卡片完整包裹 div)
    // 字段: .myui-vodlist__thumb 的 title/pic; .pic-text 的更新状态; a&&href(自动取第一个a的href)
    // ========================================================
    推荐: '.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',
    一级: '.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',

    // ========================================================
    // ===== 搜索 =====
    // URL: /dsxyysearch/{keyword}-------------.html
    // 搜索结果 DOM 和列表页同构，直接用全局函数 parseCards
    // ========================================================
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `js: VODS = parseCards(rule.host + '/dsxyysearch/' + encodeURIComponent(KEY) + '-------------.html');`,

    // ========================================================
    // ===== 二级详情 =====
    // input = /dsxyydetail/xxx.html 或完整 URL
    // ========================================================
    二级: `js:
        var vod = { vod_id: input, vod_name: '', vod_pic: '', vod_remarks: '', vod_content: '', vod_play_from: '', vod_play_url: '' };
        try {
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;

            var idMatch = String(input).match(/(\\d{5,})/);
            if (!idMatch) { VOD = vod; return; }
            var vodId = idMatch[1];
            vod.vod_id = vodId;

            var raw = request(reqUrl);
            if (!raw) { VOD = vod; return; }

            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\\/\\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            // 集数链接 —— 严格按 vodId 过滤，避免详情页混推荐集数
            var linkPat = new RegExp('href="(\\/dsxyyplay\\/' + vodId + '-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)<', 'g');
            var srcMap = {};
            var srcOrder = [];
            var lm;
            while ((lm = linkPat.exec(raw)) !== null) {
                var srcId = lm[2];
                var epNum = parseInt(lm[3]);
                var epName = lm[4].trim() || ('第' + epNum + '集');
                if (!srcMap[srcId]) { srcMap[srcId] = []; srcOrder.push(srcId); }
                srcMap[srcId].push({ num: epNum, name: epName, url: lm[1] });
            }
            if (srcOrder.length === 0) { VOD = vod; return; }

            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                eps.sort(function(a, b) { return a.num - b.num; });

                var srcName = '播放源' + (s + 1);
                try {
                    var firstUrl = eps[0].url;
                    if (firstUrl.indexOf('http') !== 0) firstUrl = rule.host + firstUrl;
                    var firstRaw = request(firstUrl);
                    if (firstRaw) {
                        var pm = firstRaw.match(/player_aaaa=(\\{.*?\\})<\\//);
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
    // ===== 播放 lazy =====
    // ========================================================
    play_parse: true,
    lazy: `js:
        try {
            var reqUrl = input;
            if (reqUrl.indexOf('http') !== 0) reqUrl = rule.host + reqUrl;
            var raw = request(reqUrl);
            if (raw) {
                var pm = raw.match(/player_aaaa=(\\{.*?\\})<\\//);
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

// ========================================================
// ===== 全局函数：parseCards(url) → 搜索页/首页卡片 =====
// 放在 rule 外面，drpy2 所有 js: 块共享
// ========================================================
function parseCards(url) {
    var list = [];
    try {
        var raw = request(url);
        if (!raw) return list;
        // 匹配 .myui-vodlist__thumb 的 href/title/data-original + 兄弟节点的 .pic-text
        var pat = /<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*href="(\/dsxyydetail\/\d+\.html)"[^>]*title="([^"]*)"[^>]*data-original="([^"]+)"[\s\S]*?<span class="pic-text[^"]*">([^<]*)<\/span>/g;
        var m, seen = {};
        while ((m = pat.exec(raw)) !== null) {
            var href = m[1];
            if (seen[href]) continue;
            seen[href] = 1;
            var name = m[2].trim();
            if (!name) continue;
            list.push({
                vod_id: href,
                vod_name: name,
                vod_pic: m[3],
                vod_remarks: m[4].trim()
            });
        }
    } catch (e) {}
    return list;
}
