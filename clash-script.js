// ============================================================
// FlClash 外部扩展脚本（加固优化版）
//  1) 校园网 / Portal 放行（IP 直连，订阅更新不丢）
//  2) 修复 NCSI / Portal 自动弹出（防止 DoH 离线死锁）
//  3) DNS 加密防监控 + 校园 DNS 加速（修复 223.5.5.5 超时）
//  4) TUN：MTU 1480 + gvisor 栈
//  5) Google AI (Gemini/DeepMind) 分流（净化非必要阻断组，支持节点优先）
// ============================================================

function main(config) {
  config = config || {};

  // =========================================================
  // 一、Google AI 专用分流（Gemini / DeepMind）
  // =========================================================
  var GROUP = "Google AI";
  var PROVIDER = "google-ai";

  var proxies = Array.isArray(config.proxies) ? config.proxies : [];
  config.proxies = proxies;
  var groups = Array.isArray(config["proxy-groups"])
    ? config["proxy-groups"]
    : [];
  config["proxy-groups"] = groups;
  var providers = config["rule-providers"] || {};
  config["rule-providers"] = providers;

  // 节点名：按地区过滤，优先让支持 Gemini 的地区（美/日/台/新）排在前列，避免默认选中香港导致无法使用
  var supportedProxies = [];
  var otherProxies = [];
  proxies.forEach(function (proxy) {
    if (!proxy || !proxy.name) return;
    var name = proxy.name;
    if (/香港|HK|Hong Kong/i.test(name)) {
      otherProxies.push(name);
    } else if (
      /日本|JP|Japan|台湾|TW|Taiwan|美国|US|United States|新加坡|SG|Singapore/i.test(
        name,
      )
    ) {
      supportedProxies.push(name);
    } else {
      otherProxies.push(name);
    }
  });
  var sortedProxyNames = supportedProxies.concat(otherProxies);

  // 收集可用的安全策略组（排除循环、DIRECT、REJECT、广告过滤组）
  var safeGroupNames = [];
  var excludeGroups = [
    "Google AI",
    "🛑 广告过滤",
    "🚧 屏蔽访问",
    "🎯 绕过代理",
    "DIRECT",
    "REJECT",
  ];
  for (var i = 0; i < groups.length; i++) {
    var g = groups[i];
    if (!g || !g.name || excludeGroups.indexOf(g.name) >= 0) continue;
    var members = Array.isArray(g.proxies) ? g.proxies : [];
    var cyclic = false;
    for (var j = 0; j < members.length; j++) {
      if (members[j] === GROUP) {
        cyclic = true;
        break;
      }
    }
    if (!cyclic) {
      safeGroupNames.push(g.name);
    }
  }

  // 重建 Google AI 策略组
  config["proxy-groups"] = config["proxy-groups"].filter(function (g) {
    return g && g.name !== GROUP;
  });
  config["proxy-groups"].unshift({
    name: GROUP,
    type: "select",
    proxies: Array.from(new Set(sortedProxyNames.concat(safeGroupNames))),
  });

  // Google DeepMind / Gemini 规则集（MRS 镜像）
  providers[PROVIDER] = {
    type: "http",
    behavior: "domain",
    format: "mrs",
    interval: 86400,
    url: "https://cdn.jsdelivr.net/gh/MetaCubeX/meta-rules-dat@meta/geo/geosite/google-deepmind.mrs",
    path: "./ruleset/google-deepmind.mrs",
  };

  // =========================================================
  // 二、规则：校园网/内网直连 + NCSI + Google AI 分流（插到最前）
  // =========================================================
  var campusRules = [
    "IP-CIDR,172.16.4.14/32,DIRECT,no-resolve",
    "IP-CIDR,10.2.7.8/32,DIRECT,no-resolve",
    "IP-CIDR,10.2.6.8/32,DIRECT,no-resolve",
    "IP-CIDR,172.16.3.18/32,DIRECT,no-resolve",
    "GEOIP,private,DIRECT,no-resolve",
    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
    "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
  ];
  var detectRules = [
    "DOMAIN-SUFFIX,msftconnecttest.com,DIRECT",
    "DOMAIN-SUFFIX,msftncsi.com,DIRECT",
    "DOMAIN-SUFFIX,edu.cn,DIRECT",
  ];
  var googleRule = "RULE-SET," + PROVIDER + "," + GROUP;
  var front = campusRules.concat(detectRules).concat([googleRule]);
  var frontSet = {};
  front.forEach(function (rule) {
    frontSet[rule] = true;
  });

  var oldRules = Array.isArray(config.rules) ? config.rules : [];
  config.rules = front.concat(
    oldRules.filter(function (rule) {
      if (typeof rule !== "string") return true;
      if (frontSet[rule]) return false;
      return rule.indexOf("RULE-SET," + PROVIDER + ",") !== 0;
    }),
  );

  // =========================================================
  // 三、DNS：安全加密防监控，修复 NCSI 认证探测与 223.5.5.5 超时
  // =========================================================
  var dns = config.dns || {};
  dns["enable"] = true;
  dns["enhanced-mode"] = "fake-ip";
  dns["fake-ip-range"] = "198.18.0.1/16";
  dns["default-nameserver"] = ["223.5.5.5", "119.29.29.29"];
  dns["nameserver"] = [
    "https://223.6.6.6/dns-query",
    "https://1.12.12.12/dns-query",
  ];
  dns["respect-rules"] = false;

  dns["nameserver-policy"] = {
    "geosite:private": ["system", "https://223.6.6.6/dns-query"],
    "+.edu.cn": ["system", "https://223.6.6.6/dns-query"],
    // 关键修复：Portal 认证与 NCSI 探测域名必须走 system，否则未登录校园网时 DoH 无法连通导致认证死锁
    "+.msftconnecttest.com": ["system", "https://223.6.6.6/dns-query"],
    "+.msftncsi.com": ["system", "https://223.6.6.6/dns-query"],
    "+.bilibili.com": ["system", "https://223.6.6.6/dns-query"],
    "+.hdslb.com": ["system", "https://223.6.6.6/dns-query"],
    "+.bilivideo.com": ["system", "https://223.6.6.6/dns-query"],
    "+.bilivideo.cn": ["system", "https://223.6.6.6/dns-query"],
    "+.acgvideo.com": ["system", "https://223.6.6.6/dns-query"],
    // 关键修复：将超时的 223.5.5.5 更换为实测秒级响应的 223.6.6.6
    "geosite:cn,apple,category-games@cn": [
      "https://223.6.6.6/dns-query",
      "https://1.12.12.12/dns-query",
    ],
  };

  var fakeIpFilter = dns["fake-ip-filter"];
  if (!Array.isArray(fakeIpFilter)) {
    fakeIpFilter = [];
  }
  ["+.edu.cn", "+.msftconnecttest.com", "+.msftncsi.com"].forEach(
    function (item) {
      if (fakeIpFilter.indexOf(item) < 0) {
        fakeIpFilter.push(item);
      }
    },
  );
  dns["fake-ip-filter"] = fakeIpFilter;
  config.dns = dns;

  // =========================================================
  // 四、TUN：MTU 1480 + gvisor 栈
  // =========================================================
  var tun = config.tun || {};
  tun["enable"] = true;
  tun["mtu"] = 1480;
  tun["stack"] = "gvisor";
  tun["auto-route"] = true;
  tun["auto-detect-interface"] = true;
  tun["dns-hijack"] = ["any:53", "tcp://any:53"];
  config.tun = tun;

  return config;
}
