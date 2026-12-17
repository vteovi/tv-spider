/**
 * 策驰影视 - drpy2 JS 爬虫
 * 域   名: https://www.yzcqjx.cn
 * 模板: zanpiancms
 * 模式: 规则模式 + lazy 二级详情页
 *
 * ===== 验证过的选择器 =====
 * 分类卡片:   li.swiper-slide > a.video-pic.swiper-lazy [title + data-background + href]
 * 详情线路:   div.details-play-title ul.nav li a (量子/暴风/无尽/优酷)
 * 详情集数:   div.playlist ul[id^=con_playlist_] li a[href^=/bofang/]
 * 播放m3u8:   zanpiancms_player={"url":"https://xxx.m3u8",...}  直链!
 * 基本信息:   li.col-md-6.text (状态/类型/主演/导演)
 * 分页:       ?page=N
 * 搜索:       /search/wd/{关键词}.html
 *
 * ===== drpy2 内置变量 =====
 * input / HOST / request(url, opts) / jsp.pdfh(html, rule) / jsp.pdfa(html, rule) / log(msg)
 * MY_URL (lazy 模式里自动设为当前 URL)
 */

var rule = {

    // ========= 基础配置 =========
    title: '策驰影视',
    host: 'https://www.yzcqjx.cn',
    编码: 'utf-8',

    // ========= 首页分类 =========
    class_name: '电视剧&电影&动漫&综艺',
    class_url: '/dianshiju/&/dianying/&/dongman/&/zongyi/',

    // ========= 分类列表 URL =========
    // fyclass 替换为分类路径, fypage 替换为页码
    url: '/fyclass/?page=fypage',

    // ========= 搜索 =========
    searchUrl: '/search/wd/**.html',
    searchable: 1,
    quickSearch: 0,

    // ========= 全局请求头 =========
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    },
    timeout: 5000,

    // ========= 首页推荐 =========
    // drpy2 规则语法: "列表选择器;标题选择器;图片选择器;备注;链接选择器"
    推荐: 'li.swiper-slide;a.video-pic.swiper-lazy&&title;a.video-pic.swiper-lazy&&data-background;span.note&&Text;a.video-pic.swiper-lazy&&href',

    // ========= 分类列表 =========
    一级: 'li.swiper-slide;a.video-pic.swiper-lazy&&title;a.video-pic.swiper-lazy&&data-background;span.note&&Text;a.video-pic.swiper-lazy&&href',

    // ========= 搜索 (同一级) =========
    搜索: 'li.swiper-slide;a.video-pic.swiper-lazy&&title;a.video-pic.swiper-lazy&&data-background;span.note&&Text;a.video-pic.swiper-lazy&&href',

    // ========= 二级: 详情页 (用 lazy 纯 JS) =========
    二级: '*',

    lazy: `
        var html = request(HOST + MY_URL);

        // ===== 1. 基本信息 =====
        var vod_name = jsp.pdfh(html, 'h1&&Text').replace(/\\s+/g, '').replace(/已完结|更新中|连载中/g, '').trim();
        var vod_pic  = jsp.pdfh(html, '.col-lg-3 img&&src') || jsp.pdfh(html, 'img.img-responsive&&src');
        if (vod_pic && vod_pic.startsWith('//')) vod_pic = 'https:' + vod_pic;

        // 从 li.text 里提取 状态/类型/主演/导演/年代
        var infoLis = jsp.pdfa(html, 'li.text&&Text');
        var vod_remarks = '', vod_type = '', vod_year = '', vod_actor = '', vod_director = '';
        for (var i = 0; i < infoLis.length; i++) {
            var t = infoLis[i];
            if (t.indexOf('状态') > -1)   vod_remarks = t.replace(/状态[：:]/, '').trim();
            if (t.indexOf('类型') > -1)   vod_type     = t.replace(/类型[：:]/, '').trim();
            if (t.indexOf('主演') > -1)   vod_actor    = t.replace(/主演[：:]/, '').trim();
            if (t.indexOf('导演') > -1)   vod_director = t.replace(/导演[：:]/, '').trim();
            if (t.indexOf('年代') > -1)   vod_year     = t.replace(/年代[：:]/, '').trim();
        }

        var vod_content = jsp.pdfh(html, '.details-content&&Text') || jsp.pdfh(html, '.vod-content&&Text') || '';
        vod_content = vod_content.replace(/\\s+/g, ' ').trim();

        // ===== 2. 播放线路 tab 名 =====
        // 位置: div.details-play-title ul.nav li a
        var rawTabs = jsp.pdfa(html, 'div.details-play-title ul.nav li a&&Text');
        // 过滤空值和 # 开头的锚点, 去重
        var seen = {};
        var playFrom = [];
        for (var i = 0; i < rawTabs.length; i++) {
            var tab = rawTabs[i].trim();
            if (tab && !tab.startsWith('#') && !seen[tab]) {
                seen[tab] = true;
                playFrom.push(tab);
            }
        }

        // ===== 3. 集数列表 =====
        // 结构: div.playlist 下有多个 ul[id^=con_playlist_N]
        // 每个 ul 是一条线路的集数, 里面 li a[href^=/bofang/]
        var playLists = jsp.pdfa(html, '[id^=con_playlist_]');
        var playUrlArr = [];
        for (var li = 0; li < playLists.length; li++) {
            var listHtml = playLists[li];
            // 在每个 con_playlist div 里找集数
            var eps = jsp.pdfa(listHtml, 'a&&href');
            var epNames = jsp.pdfa(listHtml, 'a&&Text');
            var epStrs = [];
            for (var j = 0; j < eps.length; j++) {
                var epUrl  = eps[j];
                var epName = (j < epNames.length) ? epNames[j].trim() : ('第' + (j+1) + '集');
                if (epUrl.startsWith('//')) epUrl = 'https:' + epUrl;
                if (!epUrl.startsWith('http')) epUrl = HOST + epUrl;
                epStrs.push(epName + '$' + epUrl);
            }
            if (epStrs.length > 0) playUrlArr.push(epStrs.join('#'));
        }

        // ===== 4. 组装结果 =====
        var vod = {
            vod_id: MY_URL,
            vod_name: vod_name,
            vod_pic: vod_pic,
            vod_remarks: vod_remarks,
            type_name: vod_type,
            vod_actor: vod_actor,
            vod_director: vod_director,
            vod_year: vod_year,
            vod_content: vod_content,
            vod_play_from: playFrom.join('$$$'),
            vod_play_url: playUrlArr.join('$$$')
        };
        setResult(vod);
    `,

    // ========= 播放解析 =========
    // 播放页里 zanpiancms_player = {"url":"https://xxx.m3u8",...}
    // url 是直链, parse=0
    lazy_parse: `
        var html = request(input);
        var matcher = html.match(/zanpiancms_player\\s*=\\s*\\{(.+?)\\};?/);
        if (matcher) {
            try {
                var json = JSON.parse('{' + matcher[1] + '}');
                if (json.url) {
                    // 转义斜杠处理 \\u002F -> /
                    var realUrl = json.url.replace(/\\\\/g, '');
                    setResult({ url: realUrl, parse: 0 });
                    return;
                }
            } catch (e) {
                log('zanpiancms_player 解析失败: ' + e);
            }
        }
        // 降级: 让 Tvbox 内置嗅探
        setResult({ parse: 1 });
    `,

    // ========= 线路名替换 =========
    tab_remove: [],
    tab_order: ['量子', '无尽', '暴风', '优酷'],
    tab_rename: {},

    sniffer: 0,
    play_parse: false
};
