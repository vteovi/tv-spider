// ============================================================
// 大师兄影视 szakb.com 爬虫 — drpy2 type=3
// 网站类型: 海洋CMS 10 (OceanCMS) 纯 SSR
// 作者: TVBox
// 日期: 2026-12-21
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',

    // ===== 分类 =====
    // 电影=1 电视剧=2 综艺=3 动漫=4 短剧=37
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    url: '/dsxyy/fyclass-fypage.html',

    // ===== Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ===== 一级列表（SSR HTML 直接 CSS 解析）=====
    // 卡片结构: div.myui-vodlist__box > a.myui-vodlist__thumb[title,data-original,href] > span.pic-text
    一级: '.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href',
    推荐: '.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href',

    // ========================================================
    // ===== 搜索 =====
    // URL: /dsxyysearch/{keyword}-------------.html  (URL编码 + 13个横杠)
    // 搜索结果 DOM 和列表页同构
    // ========================================================
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `.myui-vodlist__box;.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href`,

    // ========================================================
    // ===== 二级详情 =====
    // 从详情页 HTML 里正则提取:
    //   1. 基础信息（title/photo/remark）
    //   2. 集数链接 /dsxyyplay/{vodId}-{src}-{ep}.html
    //   3. 按 src 分组成多条线路
    // ========================================================
    二级: `js:
        var vod = {
            vod_id: '',
            vod_name: '',
            vod_pic: '',
            vod_remarks: '',
            vod_content: '',
            vod_play_from: '',
            vod_play_url: ''
        };
        try {
            var raw = request(input);
            if (!raw) { VOD = vod; return; }

            // 1. 基础信息
            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/class="[^"]*vod-list__pic[^"]*"[^>]*>.*?data-original="([^"]+)"/);
            if (!m) m = raw.match(/class="[^"]*thumb[^"]*"[^>]*>.*?data-original="([^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/[^>]+>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            // 2. 提取所有集数链接 - 只取第一个匹配 group 里的集数列表
            // 详情页的集数链接结构是 li.btn a[href, text]
            var allLinks = raw.match(/href="(\\/dsxyyplay\\/\\d+-\\d+-\\d+\\.html)"[^>]*>([^<]+)<\\/a>/g);
            if (!allLinks || allLinks.length === 0) { VOD = vod; return; }

            // 3. 解析每条: 按源ID分组
            var srcMap = {};     // { srcId: [{name, url}] }
            var srcOrder = [];
            var vodIdMatch = null;

            for (var i = 0; i < allLinks.length; i++) {
                var hrefMatch = allLinks[i].match(/href="(\\/dsxyyplay\\/(\\d+)-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)/);
                if (!hrefMatch) continue;
                var playUrl = hrefMatch[1];
                var curVodId = hrefMatch[2];
                var srcId = hrefMatch[3];
                var epNum = parseInt(hrefMatch[4]);
                var epName = hrefMatch[5].trim();
                if (!vodIdMatch) vodIdMatch = curVodId;

                if (!srcMap[srcId]) {
                    srcMap[srcId] = [];
                    srcOrder.push(srcId);
                }
                srcMap[srcId].push({ num: epNum, name: epName || ('第' + epNum + '集'), url: playUrl });
            }

            vod.vod_id = vodIdMatch || input;

            // 4. 构造线路
            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                if (!eps || eps.length === 0) continue;
                // 按集号排序
                eps.sort(function(a, b) { return a.num - b.num; });

                // 先请求每个源的第一集播放页拿到源名
                var srcName = '播放源' + (s + 1);
                try {
                    var firstEp = eps[0].url;
                    var firstRaw = request(firstEp);
                    if (firstRaw) {
                        var fm = firstRaw.match(/"from":"([^"]+)"/);
                        if (fm) srcName = fm[1];
                    }
                } catch(e) {}

                var epStrs = [];
                for (var e = 0; e < eps.length; e++) {
                    epStrs.push(eps[e].name + '$' + eps[e].url);
                }
                fromArr.push(srcName);
                urlArr.push(epStrs.join('#'));
            }

            vod.vod_play_from = fromArr.join('$$$');
            vod.vod_play_url  = urlArr.join('$$$');
        } catch (e) { }
        VOD = vod;
    `,

    // ========================================================
    // ===== 播放 =====
    // input = /dsxyyplay/{vodId}-{src}-{ep}.html
    // 请求播放页 → 正则抽 var player_aaaa 里的 url 字段 (m3u8)
    // ========================================================
    play_parse: true,
    lazy: `js:
        try {
            var raw = request(input);
            if (raw) {
                // 匹配 player_aaaa 里的 url 字段（反斜杠转义的 JSON）
                var m = raw.match(/var player_aaaa\\s*=\\s*\\{[\\s\\S]*?"url"\\s*:\\s*"(https?:\\/\\/[^"]+\\.m3u8[^"]*)"/);
                if (m) {
                    input = m[1].replace(/\\\\\\//g, '/');
                }
            }
        } catch (e) {}
        input = {parse: 0, jx: 0, url: input};
    `,
    sniffer: 0,
};
