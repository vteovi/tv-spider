package com.github.catvod.spider;

import android.content.Context;

/**
 * TVBox 爬虫的可选全局初始化入口
 * TVBox 在加载任何爬虫之前会先调 Init.init()
 * 一般在这里做全局配置、代理设置等
 */
public class Init {
    public static void init(Context context, String extend) {
        // 目前策驰不需要全局初始化，留空即可
    }
}
