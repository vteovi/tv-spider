// ============================================================
// 大师兄影视 szakb.com — 完全对照 Owldrama 写法
// Owldrama 完全正常，逐字照搬它的模式：
// 1. 容器用 tag>class 父子选择器
// 2. 字段用 tag.class&&attr (不带 . 开头)
// 3. 二级直接 request(input) — 假设 drpy2 已拼好 rule.host
// 4. js: 块内正则反斜杠双写
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',
    homeUrl: '/',

    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    url: '/dsxyy/fyclass-fypage.html',

    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ========================================================
    // ===== 推荐 / 一级 —— 100% 对照 Owldrama 语法 =====
    // Owldrama: ul.hot-grid>li,ul.grid-cols-3>li;p.pc-name&&Text;img&&src;.pc-tag&&Text;a&&href
    //                                                               ↑ tag.class  ↑ tag      ↑ .class  ↑ a
    // szakb:
    // 容器: ul.myui-vodlist>li.col-lg-8.col-md-6.col-sm-4.col-xs-3  (父子选择器 >)
    // name: a.myui-vodlist__thumb&&title                              (tag.class&&attr)
    // pic:  a.myui-vodlist__thumb&&data-original                      (tag.class&&attr)
    // rem:  .pic-text&&Text                                           (.class&&Text)
    // href: a&&href                                                    (a&&href)
    // ========================================================
    推荐: 'ul.myui-vodlist>li.col-lg-8.col-md-6.col-sm-4.col-xs-3;a.myui-vodlist__thumb&&title;a.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',
    一级: 'ul.myui-vodlist>li.col-lg-8.col-md-6.col-sm-4.col-xs-3;a.myui-vodlist__thumb&&title;a.myui-vodlist__thumb&&data-original;.pic-text&&Text;a&&href',

    // ===== 搜索 =====
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `js:
        var list = [];
        try {
            var raw = request('/dsxyysearch/' + encodeURIComponent(KEY) + '-------------.html');
            if (raw) {
                var pat = /<a[^>]+class="[^"]*myui-vodlist__thumb[^"]*"[^>]*href="(\\/dsxyydetail\\/\\d+\\.html)"[^>]*title="([^"]*)"[^>]*data-original="([^"]+)"[\\s\\S]*?<span class="pic-text[^"]*">([^<]*)<\\/span>/g;
                var m, seen = {};
                while ((m = pat.exec(raw)) !== null) {
                    if (seen[m[1]]) continue;
                    seen[m[1]] = 1;
                    var name = m[2].trim();
                    if (!name) continue;
                    list.push({ vod_id: m[1], vod_name: name, vod_pic: m[3], vod_remarks: m[4].trim() });
                }
            }
        } catch (e) {}
        VODS = list;
    `,

    // ===== 二级详情 =====
    // Owldrama: var html = request(input); ← 直接 request
    // input 可能是相对路径或绝对路径，drpy2 会拼 host
    二级: `js:
        var vod = { vod_id: input, vod_name: '', vod_pic: '', vod_remarks: '', vod_content: '', vod_play_from: '', vod_play_url: '' };
        try {
            // Owldrama 直接 request(input) — 我也一样
            var raw = request(input);
            if (!raw || raw.length < 1000) { VOD = vod; return; }

            var idMatch = String(input).match(/(\\d{5,})/);
            if (!idMatch) { VOD = vod; return; }
            var vodId = idMatch[1];
            vod.vod_id = vodId;

            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\\/\\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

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
                    // Owldrama 调 API 也是直接 request 相对路径
                    var firstRaw = request(eps[0].url);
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

    // ===== 播放 =====
    play_parse: true,
    lazy: `js:
        try {
            var raw = request(input);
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
