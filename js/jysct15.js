// ============================================================
// 极速传媒 jysct15.com 爬虫 — drpy2 type=3
// 签名算法已用 Node crypto / Python 双重验证
// ============================================================

var rule = {
    title: '极速传媒',
    host: 'https://jysct15.com',

    // ===== 分类（site id）=====
    class_name: '电影&电视剧&综艺&动漫&短剧',
    class_url: '1&2&3&4&88',
    url: '/vod/show/id/fyclass/page/fypage',

    // ===== 全局 Headers =====
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9',
    },

    // ===== 列表页解析 =====
    // title 在 img alt，海报在 img src
    一级: 'a.content-card;img&&alt;img&&src;.remarks&&Text;a&&href',
    推荐: 'a.content-card;img&&alt;img&&src;.remarks&&Text;a&&href',

    // ===== 搜索（签名 API）=====
    searchUrl: 'https://jysct15.com/mw-movie/anonymous/video/searchByWord',
    searchable: 1,
    quickSearch: 1,
    搜索: `js:
        var list = [];
        try {
            var signed = _jysSign('/mw-movie/anonymous/video/searchByWord', { keyword: KEY, pageNum: 1, pageSize: 20 });
            var raw = request(signed.url, signed.headers);
            if (raw) {
                var data = JSON.parse(raw);
                var arr = (data && data.data && data.data.result && data.data.result.list) || [];
                for (var i = 0; i < arr.length; i++) {
                    var it = arr[i];
                    if (!it) continue;
                    var rem = [];
                    if (it.vodClass) rem.push(it.vodClass);
                    list.push({
                        vod_id: String(it.vodId),
                        vod_name: it.vodName || '',
                        vod_pic: it.vodPic || '',
                        vod_remarks: rem.join(' / ')
                    });
                }
            }
        } catch (e) { }
        VODS = list;
    `,

    // ===== 二级详情（签名 API + 剧集展开）=====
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
            var vodId = String(input).match(/(\\d{5,})/);
            if (!vodId) { VOD = vod; return; }
            vodId = vodId[1];
            vod.vod_id = vodId;

            // 调 detail API
            var signedD = _jysSign('/mw-movie/anonymous/video/detail', { id: vodId });
            var rawD = request(signedD.url, signedD.headers);
            if (!rawD) { VOD = vod; return; }
            var detail = JSON.parse(rawD);
            var data = detail && detail.data;
            if (!data) { VOD = vod; return; }

            vod.vod_name = data.vodName || '';
            vod.vod_pic  = data.vodPic || '';
            vod.vod_content = data.vodContent || '';
            var rem = [];
            if (data.vodClass) rem.push(data.vodClass);
            if (data.vodArea) rem.push(data.vodArea);
            if (data.vodYear) rem.push(data.vodYear);
            vod.vod_remarks = rem.join(' | ');

            // 对每一集调 episode/url API
            var epList = data.episodeList || [];
            if (epList.length === 0) { VOD = vod; return; }

            var resMap = {};
            var resOrder = [];

            for (var i = 0; i < epList.length; i++) {
                var ep = epList[i];
                var nid = ep.nid;
                if (!nid) continue;
                var epName = ep.name || ('第' + (ep.sort || i + 1) + '集');

                var signedP = _jysSign('/mw-movie/anonymous/v2/video/episode/url', {
                    id: vodId, nid: String(nid), clientType: 2
                });
                var rawP = request(signedP.url, signedP.headers);
                if (!rawP) continue;
                var pl = JSON.parse(rawP);
                var urls = (pl && pl.data && pl.data.list) || [];

                for (var j = 0; j < urls.length; j++) {
                    var u = urls[j];
                    var rName = u.resolutionName || '清晰度';
                    var mUrl = u.url || '';
                    if (!mUrl) continue;
                    if (!resMap[rName]) {
                        resMap[rName] = [];
                        resOrder.push(rName);
                    }
                    resMap[rName].push({ name: epName, url: mUrl });
                }
            }

            // 展开成线路
            var fromArr = [];
            var urlArr = [];
            for (var k = 0; k < resOrder.length; k++) {
                var r = resOrder[k];
                var eps = resMap[r];
                if (!eps || eps.length === 0) continue;
                fromArr.push(r);
                var epStrs = [];
                for (var m = 0; m < eps.length; m++) {
                    epStrs.push(eps[m].name + '$' + eps[m].url);
                }
                urlArr.push(epStrs.join('#'));
            }
            vod.vod_play_from = fromArr.join('$$$');
            vod.vod_play_url  = urlArr.join('$$$');
            vod.vod_remarks = fromArr.length > 0 ? (fromArr.length + '种清晰度') : vod.vod_remarks;
        } catch (e) { }
        VOD = vod;
    `,

    // ===== 播放（m3u8 直链）=====
    play_parse: true,
    lazy: `js: input = {parse: 0, jx: 0, url: input};`,
    sniffer: 0,
};

// ========================================================
// ===== 签名常量 =====
// ========================================================
var _JYS_SIGN_KEY = 'cb808529bae6b6be45ecfab29a4889bc';
var _JYS_DEVICE   = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

// ========================================================
// ===== UTF-8 编码器 =====
// ========================================================
function _utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
        var c = str.charCodeAt(i);
        if (c < 0x80) out.push(c);
        else if (c < 0x800) {
            out.push(0xC0 | (c >> 6));
            out.push(0x80 | (c & 0x3F));
        } else if (c < 0xD800 || c >= 0xE000) {
            out.push(0xE0 | (c >> 12));
            out.push(0x80 | ((c >> 6) & 0x3F));
            out.push(0x80 | (c & 0x3F));
        } else {
            i++;
            var c2 = str.charCodeAt(i);
            var cp = 0x10000 + (((c & 0x3FF) << 10) | (c2 & 0x3FF));
            out.push(0xF0 | (cp >> 18));
            out.push(0x80 | ((cp >> 12) & 0x3F));
            out.push(0x80 | ((cp >> 6) & 0x3F));
            out.push(0x80 | (cp & 0x3F));
        }
    }
    return out;
}

// ========================================================
// ===== 纯 JS MD5 =====
// ========================================================
function _md5(str) {
    function safeAdd(x, y) {
        var lsw = (x & 0xFFFF) + (y & 0xFFFF);
        var msw = (x >> 16) + (y >> 16) + (lsw >> 16);
        return (msw << 16) | (lsw & 0xFFFF);
    }
    function rol(n, c) { return (n << c) | (n >>> (32 - c)); }
    function cmn(q, a, b, x, s, t) { return safeAdd(rol(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b); }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }

    var bytes = _utf8Bytes(str);
    var nblk = ((bytes.length + 8) >> 6) + 1;
    var x = [];
    for (var i = 0; i < nblk * 16; i++) x[i] = 0;
    for (var i = 0; i < bytes.length; i++) x[i >> 2] |= bytes[i] << ((i % 4) * 8);
    x[i >> 2] |= 0x80 << ((i % 4) * 8);
    x[nblk * 16 - 2] = bytes.length * 8;

    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (var i = 0; i < x.length; i += 16) {
        var oa = a, ob = b, oc = c, od = d;
        a = ff(a,b,c,d,x[i+0],7,-680876936); d = ff(d,a,b,c,x[i+1],12,-389564586); c = ff(c,d,a,b,x[i+2],17,606105819); b = ff(b,c,d,a,x[i+3],22,-1044525330);
        a = ff(a,b,c,d,x[i+4],7,-176418897); d = ff(d,a,b,c,x[i+5],12,1200080426); c = ff(c,d,a,b,x[i+6],17,-1473231341); b = ff(b,c,d,a,x[i+7],22,-45705983);
        a = ff(a,b,c,d,x[i+8],7,1770035416); d = ff(d,a,b,c,x[i+9],12,-1958414417); c = ff(c,d,a,b,x[i+10],17,-42063); b = ff(b,c,d,a,x[i+11],22,-1990404162);
        a = ff(a,b,c,d,x[i+12],7,1804603682); d = ff(d,a,b,c,x[i+13],12,-40341101); c = ff(c,d,a,b,x[i+14],17,-1502002290); b = ff(b,c,d,a,x[i+15],22,1236535329);
        a = gg(a,b,c,d,x[i+1],5,-165796510); d = gg(d,a,b,c,x[i+6],9,-1069501632); c = gg(c,d,a,b,x[i+11],14,643717713); b = gg(b,c,d,a,x[i+0],20,-373897302);
        a = gg(a,b,c,d,x[i+5],5,-701558691); d = gg(d,a,b,c,x[i+10],9,38016083); c = gg(c,d,a,b,x[i+15],14,-660478335); b = gg(b,c,d,a,x[i+4],20,-405537848);
        a = gg(a,b,c,d,x[i+9],5,568446438); d = gg(d,a,b,c,x[i+14],9,-1019803690); c = gg(c,d,a,b,x[i+3],14,-187363961); b = gg(b,c,d,a,x[i+8],20,1163531501);
        a = gg(a,b,c,d,x[i+13],5,-1444681467); d = gg(d,a,b,c,x[i+2],9,-51403784); c = gg(c,d,a,b,x[i+7],14,1735328473); b = gg(b,c,d,a,x[i+12],20,-1926607734);
        a = hh(a,b,c,d,x[i+5],4,-378558); d = hh(d,a,b,c,x[i+8],11,-2022574463); c = hh(c,d,a,b,x[i+11],16,1839030562); b = hh(b,c,d,a,x[i+14],23,-35309556);
        a = hh(a,b,c,d,x[i+1],4,-1530992060); d = hh(d,a,b,c,x[i+4],11,1272893353); c = hh(c,d,a,b,x[i+7],16,-155497632); b = hh(b,c,d,a,x[i+10],23,-1094730640);
        a = hh(a,b,c,d,x[i+13],4,681279174); d = hh(d,a,b,c,x[i+0],11,-358537222); c = hh(c,d,a,b,x[i+3],16,-722521979); b = hh(b,c,d,a,x[i+6],23,76029189);
        a = hh(a,b,c,d,x[i+9],4,-640364487); d = hh(d,a,b,c,x[i+12],11,-421815835); c = hh(c,d,a,b,x[i+15],16,530742520); b = hh(b,c,d,a,x[i+2],23,-995338651);
        a = ii(a,b,c,d,x[i+0],6,-198630844); d = ii(d,a,b,c,x[i+7],10,1126891415); c = ii(c,d,a,b,x[i+14],15,-1416354905); b = ii(b,c,d,a,x[i+5],21,-57434055);
        a = ii(a,b,c,d,x[i+12],6,1700485571); d = ii(d,a,b,c,x[i+3],10,-1894986606); c = ii(c,d,a,b,x[i+10],15,-1051523); b = ii(b,c,d,a,x[i+1],21,-2054922799);
        a = ii(a,b,c,d,x[i+8],6,1873313359); d = ii(d,a,b,c,x[i+15],10,-30611744); c = ii(c,d,a,b,x[i+6],15,-1560198380); b = ii(b,c,d,a,x[i+13],21,1309151649);
        a = ii(a,b,c,d,x[i+4],6,-145523070); d = ii(d,a,b,c,x[i+11],10,-1120210379); c = ii(c,d,a,b,x[i+2],15,718787259); b = ii(b,c,d,a,x[i+9],21,-343485551);
        a = safeAdd(a, oa); b = safeAdd(b, ob); c = safeAdd(c, oc); d = safeAdd(d, od);
    }
    function hexCnvt(a) {
        var hexTab = '0123456789abcdef';
        var out = '';
        for (var i = 0; i < 4; i++) {
            var b = (a >> (i * 8)) & 0xFF;
            out += hexTab.charAt(b >> 4) + hexTab.charAt(b & 0x0F);
        }
        return out;
    }
    return hexCnvt(a) + hexCnvt(b) + hexCnvt(c) + hexCnvt(d);
}

// ========================================================
// ===== 纯 JS SHA1（已验证与 Node crypto 完全一致）=====
// ========================================================
function _sha1(str) {
    function safeAdd(x, y) {
        var lsw = (x & 0xFFFF) + (y & 0xFFFF);
        var msw = (x >> 16) + (y >> 16) + (lsw >> 16);
        return (msw << 16) | (lsw & 0xFFFF);
    }
    function rol(n, c) { return (n << c) | (n >>> (32 - c)); }

    var bytes = _utf8Bytes(str);
    var x = [];
    var nblk = ((bytes.length + 9) >> 6) + 1;
    for (var i = 0; i < nblk * 16; i++) x[i] = 0;
    for (var i = 0; i < bytes.length; i++) x[i >> 2] |= bytes[i] << ((24 - (i % 4) * 8));
    x[i >> 2] |= 0x80 << (24 - (i % 4) * 8);
    x[nblk * 16 - 1] = bytes.length * 8;

    var a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476, e = 0xC3D2E1F0;
    for (var i = 0; i < x.length; i += 16) {
        var w = [];
        var oa = a, ob = b, oc = c, od = d, oe = e;
        for (var j = 0; j < 16; j++) w[j] = x[i + j];
        for (var j = 16; j < 80; j++) w[j] = rol(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
        for (var j = 0; j < 80; j++) {
            var f = j < 20 ? ((b & c) | (~b & d)) : j < 40 ? (b ^ c ^ d) : j < 60 ? ((b & c) | (b & d) | (c & d)) : (b ^ c ^ d);
            var kc = j < 20 ? 0x5A827999 : j < 40 ? 0x6ED9EBA1 : j < 60 ? 0x8F1BBCDC : 0xCA62C1D6;
            var t = safeAdd(safeAdd(rol(a, 5), e), safeAdd(safeAdd(f, kc), w[j]));
            e = d; d = c; c = rol(b, 30); b = a; a = t;
        }
        a = safeAdd(a, oa); b = safeAdd(b, ob); c = safeAdd(c, oc); d = safeAdd(d, od); e = safeAdd(e, oe);
    }
    function hexCnvt(a) {
        var hexTab = '0123456789abcdef';
        var out = '';
        for (var i = 3; i >= 0; i--) {
            out += hexTab.charAt((a >> (i * 8 + 4)) & 0x0F) + hexTab.charAt((a >> (i * 8)) & 0x0F);
        }
        return out;
    }
    return hexCnvt(a) + hexCnvt(b) + hexCnvt(c) + hexCnvt(d) + hexCnvt(e);
}

// ========================================================
// ===== 签名函数 =====
// 返回 { url, headers }
// ========================================================
function _jysSign(path, params) {
    var clean = {};
    for (var k in params) {
        if (!params.hasOwnProperty(k)) continue;
        var v = params[k];
        if (v == null || v === '') continue;
        clean[k] = String(v);
    }
    var keys = [];
    for (var k in clean) keys.push(k);
    keys.sort();
    var parts = [];
    for (var i = 0; i < keys.length; i++) parts.push(keys[i] + '=' + clean[keys[i]]);
    var h = parts.join('&');
    var t = Date.now();
    var g = (h ? h + '&' : '') + 'key=' + _JYS_SIGN_KEY + '&t=' + t;
    var md5hex = _md5(g);
    var sign = _sha1(md5hex);
    var qs = parts.join('&');
    var url = rule.host + path + (qs ? '?' + qs : '');
    var headers = {
        't': String(t),
        'sign': sign,
        'deviceId': _JYS_DEVICE,
        'authorization': '',
        'Accept': 'application/json, text/plain, */*',
        'Referer': rule.host + '/',
        'Origin': rule.host
    };
    return { url: url, headers: headers };
}
