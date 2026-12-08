const { CLOUD_ENV } = require("./cloud");
const theme = require("./utils/theme");

const PREF_KEY = "themePref"; // "system" | "light" | "dark"

App({
  globalData: {
    cloudReady: false,
    openid: "",
    currentBabyId: "",
    currentBaby: null,
    rev: 0,
    themePref: "system",
    effectiveTheme: "light"
  },

  markDataChanged() { this.globalData.rev = (this.globalData.rev || 0) + 1; },

  onLaunch() {
    if (!wx.cloud) {
      console.error("请使用 2.2.3 以上基础库以使用云能力");
    } else if (wx.cloud) {
      wx.cloud.init({ env: CLOUD_ENV || undefined, traceUser: true });
      this.globalData.cloudReady = !!CLOUD_ENV;
      if (!CLOUD_ENV) {
        console.warn("[baby-log] 未配置云开发环境 ID（miniprogram/cloud.js）。当前仅可预览界面。");
      }
    }
    // 记住上次选择的宝宝
    this.globalData.currentBabyId = wx.getStorageSync("currentBabyId") || "";

    // 主题：读取偏好，解析生效模式，监听系统切换
    const pref = wx.getStorageSync(PREF_KEY) || "system";
    this.globalData.themePref = pref;
    this.resolveTheme();
    if (wx.onThemeChange) {
      wx.onThemeChange(() => {
        if (this.globalData.themePref === "system") {
          this.resolveTheme();
          theme.refresh();
        }
      });
    }
  },

  // 根据偏好 + 系统当前主题，算出生效模式
  resolveTheme() {
    const pref = this.globalData.themePref;
    const eff = pref === "system" ? theme.sysTheme() : pref;
    this.globalData.effectiveTheme = eff === "dark" ? "dark" : "light";
    return this.globalData.effectiveTheme;
  },

  // 用户在「我的」页切换外观：system / light / dark
  setThemePref(pref) {
    if (pref !== "system" && pref !== "light" && pref !== "dark") pref = "system";
    this.globalData.themePref = pref;
    wx.setStorageSync(PREF_KEY, pref);
    this.resolveTheme();
    theme.refresh();
    return this.globalData.effectiveTheme;
  }
});
