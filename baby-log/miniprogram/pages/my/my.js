const app = getApp();
const babySvc = require("../../services/baby");
const exporter = require("../../services/export");
const date = require("../../utils/date");
const theme = require("../../utils/theme");

Page({
  data: { cloudReady: false, babies: [], current: {}, currentInitial: "宝", ageText: "", avatarUrl: "",
    theme: "light", themePref: "system", themeLabel: "跟随系统",
    poopMode: "only", poopModeLabel: "仅记录拉了" },

  onShow() {
    theme.attach(this, { tab: true });
    const pref = app.globalData.themePref;
    this.setData({ cloudReady: app.globalData.cloudReady, themePref: pref, themeLabel: this.labelOf(pref) });
    this.load();
  },
  onHide() { theme.detach(this); },

  labelOf(pref) { return pref === "light" ? "浅色" : pref === "dark" ? "深色" : "跟随系统"; },

  chooseTheme() {
    const vals = ["system", "light", "dark"];
    wx.showActionSheet({
      itemList: ["跟随系统", "浅色", "深色"],
      success: (r) => {
        const pref = vals[r.tapIndex];
        app.setThemePref(pref);
        this.setData({ themePref: pref, themeLabel: this.labelOf(pref) });
      }
    });
  },

  poopLabelOf(mode) { return mode === "withNo" ? "拉了和没拉" : "仅记录拉了"; },

  // 便便记录方式（按宝宝存档，仅创建者可改）
  choosePoopMode() {
    const cur = this.data.current;
    if (!cur || !cur._id) return;
    wx.showActionSheet({
      itemList: ["仅记录拉了", "记录拉了和没拉"],
      success: async (r) => {
        const mode = r.tapIndex === 1 ? "withNo" : "only";
        if (mode === (cur.poopMode || "only")) return;
        try {
          await babySvc.update(cur._id, { poopMode: mode });
          cur.poopMode = mode;
          if (app.globalData.currentBaby && app.globalData.currentBaby._id === cur._id) {
            app.globalData.currentBaby.poopMode = mode;
          }
          this.setData({ poopMode: mode, poopModeLabel: this.poopLabelOf(mode) });
          wx.showToast({ title: "已切换", icon: "success" });
        } catch (e) { /* api 层已 toast 错误（如"仅创建者可修改档案"） */ }
      }
    });
  },

  async load() {
    if (!this.data.cloudReady) return;
    try {
      const list = await babySvc.list();
      if (!list.length) { wx.navigateTo({ url: "/pages/onboarding/onboarding" }); return; }
      const cur = list.find(b => b._id === app.globalData.currentBabyId) || list[0];
      babySvc.setCurrent(app, cur);
      this.setData({
        babies: list, current: cur,
        currentInitial: (cur.name || "宝").slice(0, 1),
        ageText: date.ageText(cur.birthDate),
        poopMode: cur.poopMode || "only",
        poopModeLabel: this.poopLabelOf(cur.poopMode || "only")
      });
      this.setData({ avatarUrl: "" });
      if (cur.avatarFileId) {
        wx.cloud.getTempFileURL({ fileList: [cur.avatarFileId] }).then(r => {
          const it = r.fileList && r.fileList[0];
          if (it && it.tempFileURL) this.setData({ avatarUrl: it.tempFileURL });
        }).catch(() => {});
      }
    } catch (e) {}
  },

  switchBaby(e) {
    const id = e.currentTarget.dataset.id;
    const b = this.data.babies.find(x => x._id === id);
    if (b) { babySvc.setCurrent(app, b); this.setData({ current: b, currentInitial: (b.name || "宝").slice(0, 1), ageText: date.ageText(b.birthDate) }); }
  },

  editProfile() { wx.navigateTo({ url: "/pages/baby-profile/baby-profile?id=" + this.data.current._id }); },
  goFamily() { wx.navigateTo({ url: "/pages/family/family" }); },
  goShareView() { wx.navigateTo({ url: "/pages/share-view/share-view" }); },
  goMilkOptions() { wx.navigateTo({ url: "/pages/milk-options/milk-options?babyId=" + this.data.current._id }); },
  createNew() { wx.navigateTo({ url: "/pages/onboarding/onboarding" }); },
  doImport() { wx.navigateTo({ url: "/pages/import/import?babyId=" + this.data.current._id }); },
  async exportData() {
    if (!this.data.babyId && !this.data.current._id) return wx.showToast({ title: "先选择宝宝", icon: "none" });
    wx.showLoading({ title: "生成 xlsx…", mask: true });
    try {
      const r = await exporter.exportXlsx(this.data.current._id);
      wx.hideLoading();
      wx.showToast({ title: `已导出 ${r.months} 个月`, icon: "success" });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: "导出失败：" + (e.message || e), icon: "none" });
    }
  },

  delBaby() {
    wx.showModal({
      title: "确认删除？", content: "将删除该宝宝的全部记录，不可恢复。", confirmColor: "#E5645A",
      success: async (res) => {
        if (!res.confirm) return;
        wx.showLoading({ title: "删除中" });
        try {
          await babySvc.remove(this.data.current._id);
          wx.setStorageSync("currentBabyId", ""); app.globalData.currentBabyId = ""; app.globalData.currentBaby = null;
          wx.hideLoading();
          wx.reLaunch({ url: "/pages/onboarding/onboarding" });
        } catch (e) { wx.hideLoading(); }
      }
    });
  }
});
