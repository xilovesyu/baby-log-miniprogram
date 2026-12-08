// 主题运行时：统一「跟随系统 / 手动浅色 / 手动深色」，把生效模式落到
// 1) 页面根节点 class（内容层由 app.wxss 的 .theme-dark 变量覆盖）
// 2) 原生窗口背景 / 导航栏 / 标签栏（wx.set*Color，强制覆盖 theme.json 的系统值）
//
// 模式来源永远是 getApp().globalData.effectiveTheme，本模块不存状态，只做应用与广播。

const CHROME = {
  light: { window: "#F5F6F8", navBg: "#2BB3A3", tabBg: "#FFFFFF", tabColor: "#999999", tabSelected: "#2BB3A3", tabBorder: "white" },
  dark:  { window: "#121212", navBg: "#1E1F20", tabBg: "#1E1F20", tabColor: "#9A9EA6", tabSelected: "#2BB3A3", tabBorder: "black" }
};

// 标签栏图标：theme.json 只跟随系统，手动强制时需在运行时用 setTabBarItem 覆盖
const TABS = [
  { i: 0, light: ["images/tabbar/home.png", "images/tabbar/home-active.png"], dark: ["images/tabbar/home-dark.png", "images/tabbar/home-active-dark.png"] },
  { i: 1, light: ["images/tabbar/calendar.png", "images/tabbar/calendar-active.png"], dark: ["images/tabbar/calendar-dark.png", "images/tabbar/calendar-active-dark.png"] },
  { i: 2, light: ["images/tabbar/stats.png", "images/tabbar/stats-active.png"], dark: ["images/tabbar/stats-dark.png", "images/tabbar/stats-active-dark.png"] },
  { i: 3, light: ["images/tabbar/profile.png", "images/tabbar/profile-active.png"], dark: ["images/tabbar/profile-dark.png", "images/tabbar/profile-active-dark.png"] }
];

// 读取系统当前主题（仅 wx.onThemeChange / getWindowInfo 在部分环境返回 theme）
function sysTheme() {
  try {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    return info && info.theme === "dark" ? "dark" : "light";
  } catch (e) {
    try { return wx.getSystemInfoSync().theme === "dark" ? "dark" : "light"; } catch (e2) { return "light"; }
  }
}

function currentMode() {
  const app = getApp();
  return (app && app.globalData && app.globalData.effectiveTheme) === "dark" ? "dark" : "light";
}

const noop = function () {};

function applyChrome(ctx) {
  const mode = currentMode();
  if (ctx && ctx.setData && ctx.data && ctx.data.theme !== mode) ctx.setData({ theme: mode });

  const c = CHROME[mode];
  wx.setBackgroundColor({ backgroundColor: c.window, backgroundColorTop: c.window, backgroundColorBottom: c.window, fail: noop });
  wx.setNavigationBarColor({ frontColor: "#ffffff", backgroundColor: c.navBg, fail: noop });
  if (ctx && ctx.__tabBarPage) {
    wx.setTabBarStyle({ color: c.tabColor, selectedColor: c.tabSelected, backgroundColor: c.tabBg, borderStyle: c.tabBorder, fail: noop });
    const set = mode === "dark" ? "dark" : "light";
    for (let k = 0; k < TABS.length; k++) {
      const t = TABS[k];
      wx.setTabBarItem({ index: t.i, iconPath: t[set][0], selectedIconPath: t[set][1], fail: noop });
    }
  }
  return mode;
}

// 页面 onShow/onLoad 调用：登记为订阅者并立即应用当前主题
function attach(ctx, opts) {
  opts = opts || {};
  ctx.__tabBarPage = !!opts.tab;
  if (!SUBS.includes(ctx)) SUBS.push(ctx);
  return applyChrome(ctx);
}

// 页面 onHide/onUnload 调用：注销订阅，避免给已隐藏/销毁页面设置原生色
function detach(ctx) {
  const i = SUBS.indexOf(ctx);
  if (i >= 0) SUBS.splice(i, 1);
}

// 主题变化（系统切换或用户改偏好）时由 app 调用，刷新所有在册页面
function refresh() {
  for (let i = 0; i < SUBS.length; i++) {
    try { applyChrome(SUBS[i]); } catch (e) {}
  }
}

const SUBS = [];

module.exports = { attach, detach, refresh, applyChrome, currentMode, sysTheme };
