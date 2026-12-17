package com.github.catvod.spider;

import android.content.Context;

import com.alibaba.fastjson.JSONArray;
import com.alibaba.fastjson.JSONObject;
import com.github.catvod.bean.Class;
import com.github.catvod.bean.Filter;
import com.github.catvod.bean.Result;
import com.github.catvod.bean.Vod;
import com.github.catvod.crawler.Spider;
import com.github.catvod.net.OkHttp;
import com.github.catvod.utils.Util;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 策驰影视 Java 爬虫 —— TVBox 可直接使用
 *
 * TVBox 框架: CatVodTVSpider (com.github.catvod.crawler.Spider)
 * 依赖库: OkHttp, Jsoup, Fastjson, org.json
 *
 * 完整实现了 Spider 基类的 5 个核心接口:
 *   1. init()            —— 初始化，从 extend 里读取站点配置
 *   2. homeContent()     —— 首页分类 + 推荐列表 + 筛选条件
 *   3. categoryContent() —— 分类列表（支持分页和高级筛选）
 *   4. detailContent()   —— 详情页（标题、封面、演员、播放线路和集数）
 *   5. searchContent()   —— 搜索
 *   6. playerContent()   —— 播放地址解析（从页面里的 JS 变量提取 m3u8/mp4）
 *
 * 打包 jar 后，在 TVBox 自定义配置里这样使用:
 *   {
 *     "key": "cechi",
 *     "name": "策驰影视[Java]",
 *     "type": 3,
 *     "api": "csp_CeChi",
 *     "ext": "https://cechi16.com"
 *   }
 */
public class CeChi extends Spider {

    // ===== 配置 =====
    // 主站地址（ext 为空时用这个）
    private static String siteUrl = "https://cechi16.com";

    // 分类接口: 策驰的分类用 PHP 接口返回 HTML 片段
    private static String cateUrl = "https://gda52.quelingfei.com/getsortdata_all_z.php?";

    // 搜索接口
    private static String searchUrl = "https://v2.quelingfei.com/ssszz.php?q=";

    // ===== 通用请求头 =====
    private Map<String, String> getHeader() {
        Map<String, String> header = new HashMap<>();
        header.put("User-Agent", Util.CHROME);
        return header;
    }

    // ================================================================
    // 1. 初始化 —— TVBox 在加载这个爬虫时调用一次
    // ================================================================
    @Override
    public void init(Context context, String extend) throws Exception {
        super.init(context, extend);
        // ext 里可以直接填新域名，比如 "https://cechi16.com"
        if (extend != null && !extend.isEmpty()) {
            siteUrl = extend;
        }
    }

    // ================================================================
    // 2. 首页 —— 返回分类 + 推荐列表 + 筛选条件
    // ================================================================
    @Override
    public String homeContent(boolean filter) throws Exception {

        // 静态分类（策驰用的是这种）
        List<Class> classes = new ArrayList<>();
        List<String> typeIds = Arrays.asList("tv", "mov", "acg", "zongyi");
        List<String> typeNames = Arrays.asList("电视剧", "电影", "动漫", "综艺");
        for (int i = 0; i < typeIds.size(); i++) {
            classes.add(new Class(typeIds.get(i), typeNames.get(i)));
        }

        // 首页推荐列表
        Document doc = Jsoup.parse(OkHttp.string(siteUrl, getHeader()));
        List<Vod> list = new ArrayList<>();
        for (Element li : doc.select("div.index-list-l").select("ul").select("li")) {
            String vid  = siteUrl + "/" + li.select("a.li-hv").attr("href");
            String name = li.select("a.li-hv").attr("title");
            String pic  = li.select("a.li-hv img").attr("data-original");
            String remark = li.select(".name").text();
            list.add(new Vod(vid, name, pic, remark));
        }

        // 每个分类的筛选条件（地区、年代、类型）
        LinkedHashMap<String, List<Filter>> filters = new LinkedHashMap<>();
        for (String typeId : typeIds) {
            String filterUrl = siteUrl + String.format("/%s/0/0/all/1.html", typeId);
            Document filterDoc = Jsoup.parse(OkHttp.string(filterUrl, getHeader()));
            List<Filter> filterTemp = new ArrayList<>();
            for (Element dl : filterDoc.select("div.sy").eq(0).select("dl")) {
                String key  = dl.select("dt").eq(0).text().trim().replace("：", "");
                String name = dl.select("dt").eq(0).text().trim().replace("：", "");
                List<Filter.Value> filterValues = new ArrayList<>();
                for (Element a : dl.select("dd").select("a")) {
                    String n = a.text();
                    String vList = a.attr("href");
                    String v = "";
                    if (name.contains("剧情")) {
                        v = vList.split("/")[3];
                    } else if (name.contains("年代")) {
                        v = vList.split("/")[2];
                    } else if (name.contains("地区")) {
                        v = vList.split("/")[4];
                    }
                    filterValues.add(new Filter.Value(n, v));
                }
                filterTemp.add(new Filter(key, name, filterValues));
            }
            filters.put(typeId, filterTemp);
        }

        return Result.string(classes, list, filters);
    }

    // ================================================================
    // 3. 分类列表 —— 支持分页和高级筛选
    // ================================================================
    @Override
    public String categoryContent(String tid, String pg, boolean filter, HashMap<String, String> extend) throws Exception {

        HashMap<String, String> ext = new HashMap<>();
        if (extend != null && extend.size() > 0) ext.putAll(extend);

        String cla  = ext.get("按剧情") == null ? "0"   : ext.get("按剧情");
        String area = ext.get("按地区") == null ? "all" : ext.get("按地区");
        String year = ext.get("按年代") == null ? "0"   : ext.get("按年代");

        // 策驰的分类走 PHP 接口返回 HTML 片段
        String cateUrlFinal = cateUrl + String.format(
            "action=%s&page=%s&year=%s&area=%s&class=%s&dect=0&id=",
            tid, pg, year, area, cla
        );

        Document doc = Jsoup.parse(OkHttp.string(cateUrlFinal, getHeader()));
        List<Vod> list = new ArrayList<>();
        for (Element li : doc.select("li")) {
            String vid    = siteUrl + li.select("a").attr("href");
            String name   = li.select("a").attr("title");
            String pic    = li.select("img").attr("data-original");
            String remark = li.select(".name").text();
            list.add(new Vod(vid, name, pic, remark));
        }

        return Result.string(list);
    }

    // ================================================================
    // 4. 详情页 —— 返回标题、封面、演员、播放线路和集数列表
    //
    // TVBox 播放线路分隔符协议（必须严格遵守）:
    //   vod_play_from:  "线路1$$$线路2$$$线路3"    ($$$ 分隔不同线路)
    //   vod_play_url:   "第1集$url1#第2集$url2$$$第1集$url1$$$..."   (# 分隔集数, $ 分隔标题和 url, $$$ 分隔线路)
    // ================================================================
    @Override
    public String detailContent(List<String> ids) throws Exception {

        Document doc = Jsoup.parse(OkHttp.string(ids.get(0), getHeader()));

        // ===== 播放线路（tab 标题）=====
        StringBuilder vod_play_from = new StringBuilder();
        Elements titles = doc.select("div.pfrom").select("ul").select("li[id^=tab]");
        for (int i = 0; i < titles.size(); i++) {
            vod_play_from.append(titles.get(i).text());
            if (i != titles.size() - 1) vod_play_from.append("$$$");
        }

        // ===== 播放线路（集数列表）=====
        StringBuilder vod_play_url = new StringBuilder();
        Elements lists = doc.select("div.url").select("ul.urlli").select("ul");
        for (int i = 0; i < lists.size(); i++) {
            if (i + 1 > titles.size()) continue;
            Elements liList = lists.get(i).select("li");
            for (int j = 0; j < liList.size(); j++) {
                Element li = liList.get(j);
                String name = li.select("a").text();
                String url  = siteUrl + li.select("a").attr("href");
                vod_play_url.append(name).append("$").append(url);
                if (j != liList.size() - 1) vod_play_url.append("#");
            }
            if (i != lists.size() - 1) vod_play_url.append("$$$");
        }

        // ===== 影视基本信息 =====
        String title  = doc.select("dt.name").text();
        String remark = "";
        String typeName = "";
        String actor = "";
        String director = "";
        String year = "";

        Elements videoInfo = doc.select("div.info").eq(0).select("dl").select("dd");
        for (Element div : videoInfo.select("div")) {
            String span = div.select("span").text();
            String text = div.text();
            if (span.contains("状态"))   remark    = text;
            if (span.contains("类型"))   typeName  = text;
            if (span.contains("主演"))   actor     = text;
            if (span.contains("导演"))   director  = text;
            if (span.contains("年代"))   year      = text;
        }

        String brief = doc.select("div.article-content").text();

        // ===== 组装 Vod Bean =====
        Vod vod = new Vod();
        vod.setVodId(ids.get(0));
        vod.setVodYear(year);
        vod.setVodName(title);
        vod.setVodActor(actor);
        vod.setVodDirector(director);
        vod.setVodRemarks(remark);
        vod.setVodContent(brief);
        vod.setTypeName(typeName);
        vod.setVodPlayFrom(vod_play_from.toString());
        vod.setVodPlayUrl(vod_play_url.toString());

        return Result.string(vod);
    }

    // ================================================================
    // 5. 搜索
    // ================================================================
    @Override
    public String searchContent(String key, boolean quick) throws Exception {

        String searchUrlFinal = searchUrl + URLEncoder.encode(key);
        Document doc = Jsoup.parse(OkHttp.string(searchUrlFinal, getHeader()));

        List<Vod> list = new ArrayList<>();
        for (Element li : doc.select("li")) {
            String vid    = siteUrl + li.select("a").attr("href");
            String name   = li.select("a").attr("title");
            String pic    = li.select("img").attr("data-original");
            String remark = li.select(".name").text();
            list.add(new Vod(vid, name, pic, remark));
        }

        return Result.string(list);
    }

    // ================================================================
    // 6. 播放地址解析
    //
    // 这是最复杂的部分：从播放页面的 JS 里提取 m3u8/mp4 直链
    // 策驰在播放页有一段 JS: zanpiancms_player = { url: "...", parse: 0 }
    // parse=0 表示直链不需要解析，parse=1 表示需要 Tvbox 内置解析器
    // ================================================================
    @Override
    public String playerContent(String flag, String id, List<String> vipFlags) throws Exception {

        String content = OkHttp.string(id, getHeader());

        // 提取 zanpiancms_player 对象
        Matcher matcher = Pattern.compile("zanpiancms_player\\s*=\\s*\\{(.+?)\\}").matcher(content);
        if (!matcher.find()) {
            // 没找到，直接返回 id 让 Tvbox 走内置嗅探
            return Result.get().url(id).header(getHeader()).parse(1).string();
        }

        String jsonStr = matcher.group(0).replace("zanpiancms_player = ", "").replace(";", "");
        JSONObject player = JSONObject.parseObject(jsonStr);
        String realUrl = player.getString("url");
        int parse = player.getIntValue("parse");
        // parse=0 直链，parse=1 需要解析
        return Result.get().url(realUrl).header(getHeader()).parse(parse).string();
    }
}
