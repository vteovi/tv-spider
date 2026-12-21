// ============================================================
// 大师兄影视 szakb.com 爬虫 — drpy2 type=3
// 网站: 海洋CMS 10 纯 SSR
// 日期: 2026-12-21
// 最终修复: 用 JSON.parse 解 player_aaaa；按 vodId 过滤集数；
//          正确的 regex literal 语法（\{ 匹配字面花括号）
// ============================================================

var rule = {
    title: '大师兄影视',
    host: 'https://www.szakb.com',

    // ===== 分类 =====
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&37',
    url: '/dsxyy/fyclass-fypage.html',

    // ===== Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ===== 一级列表 =====
    一级: '.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href',
    推荐: '.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href',

    // ========================================================
    // ===== 搜索 =====
    // ========================================================
    searchable: 1,
    quickSearch: 1,
    searchUrl: '/dsxyysearch/key-------------.html',
    搜索: `.myui-vodlist__thumb&&title;.myui-vodlist__thumb&&data-original;.pic-text&&Text;.myui-vodlist__thumb&&href`,

    // ========================================================
    // ===== 二级详情 =====
    // 输入: /dsxyydetail/{vodId}.html
    // 1. 提取 vodId
    // 2. 请求详情页 HTML
    // 3. new RegExp 按 vodId 过滤集数链接（正则里的 / 不需要转义，反斜杠要转义成 \\）
    // 4. 按 srcId 分组，对每个源请求第一集拿 from 字段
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
            var idMatch = String(input).match(/(\\d{5,})/);
            if (!idMatch) { VOD = vod; return; }
            var vodId = idMatch[1];
            vod.vod_id = vodId;

            var raw = request(input);
            if (!raw) { VOD = vod; return; }

            // 基础信息
            var m;
            m = raw.match(/<h1[^>]*class="[^"]*title[^"]*"[^>]*>([\\s\\S]*?)<\\/h1>/);
            if (m) vod.vod_name = m[1].replace(/<[^>]+>/g, '').trim();

            m = raw.match(/data-original="(https?:\\/\\/[^"]+)"/);
            if (m) vod.vod_pic = m[1];

            m = raw.match(/class="[^"]*content[^"]*"[^>]*>([\\s\\S]*?)<\\/div>/);
            if (m) vod.vod_content = m[1].replace(/<[^>]+>/g, '').trim();

            // 集数链接 —— 必须按 vodId 过滤
            // RegExp 构造字符串里 \\/ = 匹配字面 \/
            var linkPat = new RegExp('href="(\\/dsxyyplay\\/' + vodId + '-(\\d+)-(\\d+)\\.html)"[^>]*>([^<]+)<', 'g');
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

            // 构造线路
            var fromArr = [];
            var urlArr = [];
            for (var s = 0; s < srcOrder.length; s++) {
                var sid = srcOrder[s];
                var eps = srcMap[sid];
                eps.sort(function(a, b) { return a.num - b.num; });

                // 请求第一集拿 from 字段
                var srcName = '播放源' + (s + 1);
                try {
                    var firstRaw = request(eps[0].url);
                    if (firstRaw) {
                        // 用 regex literal: \\{ 是反斜杠+花括号？不对！
                        // 在 regex literal 里，\{ 才是匹配字面 {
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
    // input = /dsxyyplay/{vodId}-{src}-{ep}.html
    // 海洋CMS: var player_aaaa={"url":"https:\/\/xxx","from":"xxx",...}
    // HTML 里 url 带 JSON.stringify 反斜杠转义
    // 直接用 JSON.parse 自动处理 \/ → /，最稳
    // regex literal 里 \{ 匹配字面 {，[\s\S]*? 匹配到最后一个 }
    // ========================================================
    play_parse: true,
    lazy: `js:
        try {
            var raw = request(input);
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
