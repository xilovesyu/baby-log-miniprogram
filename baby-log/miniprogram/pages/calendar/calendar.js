const app = getApp();
const babySvc = require("../../services/baby");
const data = require("../../services/data");
const recordSvc = require("../../services/record");
const U = require("../../utils/date");
const rt = require("../../utils/recordTypes");
const theme = require("../../utils/theme");

const WEEKS = ["日", "一", "二", "三", "四", "五", "六"];

Page({
  data: {
    babyId: "", ym: U.monthKey(U.todayStr()), monthLabel: U.monthLabel(U.todayStr()),
    weeks: WEEKS, cells: [], monthTotal: 0, cumulative: 0, avgDaily: 0,
    selectedDate: "", selectedSummary: {}, selectedEvents: [],
    addTypes: rt.QUICK, legend: rt.DOTS, poopMode: "only", theme: "light"
  },

  onShow() {
    theme.attach(this, { tab: true });
    if (!this._loaded) { this.ensureBaby().then(() => this.load(false)); return; }
    if (this.data.babyId && this.data.babyId !== app.globalData.currentBabyId) {
      const cur = app.globalData.currentBaby || {};
      this.setData({ babyId: app.globalData.currentBabyId, poopMode: cur.poopMode || "only" }, () => this.load(false)); return; // 切换宝宝
    }
    if (this._rev !== app.globalData.rev) this.load(true); // 记录变化：静默刷新
  },
  onHide() { theme.detach(this); },

  async ensureBaby() {
    if (this.data.babyId) return;
    try {
      const list = await babySvc.list();
      if (list && list.length) {
        const cur = list.find(b => b._id === app.globalData.currentBabyId) || list[0];
        babySvc.setCurrent(app, cur);
        this.setData({ babyId: cur._id, poopMode: cur.poopMode || "only" });
      }
    } catch (e) {}
  },

  async load(silent) {
    if (!this.data.babyId) return;
    if (!silent) wx.showLoading({ title: "加载中" });
    try {
      const r = await data.calendarMonth(this.data.babyId, this.data.ym);
      this._days = r.days || {};
      const avgDaily = r.recordDayCount ? Math.round((r.monthTotal || 0) / r.recordDayCount) : 0;
      const withNo = this.data.poopMode === "withNo";
      this.setData({
        cells: this.buildCells(this.data.ym, this._days),
        legend: withNo ? rt.DOTS.concat([{ key: "nopoop", label: "没拉", color: rt.NOPOOP_COLOR }]) : rt.DOTS,
        monthTotal: r.monthTotal, cumulative: r.cumulative, avgDaily,
        monthLabel: U.monthLabel(this.data.ym + "-01")
      });
      this._loaded = true;
    } catch (e) {}
    if (!silent) wx.hideLoading();
    this._rev = app.globalData.rev;
  },

  buildCells(ym, days, selected) {
    const sel = selected !== undefined ? selected : this.data.selectedDate;
    const [y, m] = ym.split("-").map(Number);
    const firstWd = new Date(y, m - 1, 1).getDay();
    const n = U.daysInMonth(y, m);
    const today = U.todayStr();
    const cells = [];
    for (let i = 0; i < firstWd; i++) cells.push({ key: "b" + i, blank: true, date: "" });
    for (let d = 1; d <= n; d++) {
      const ds = y + "-" + U.pad(m) + "-" + U.pad(d);
      const s = days[ds];
      const recorded = !!(s && (s.feedCount > 0 || s.solidCount > 0 || s.diaperCount > 0 || s.sleepMin > 0));
      cells.push({
        key: ds, day: d, date: ds, recorded,
        total: s ? s.totalMilkMl : 0,
        hasSolid: s ? s.solidCount > 0 : false,
        hasDiaper: s ? s.diaperCount > 0 : false,
        hasNoPoop: this.data.poopMode === "withNo" ? !!(s && s.noPoop) : false,
        solidColor: rt.colorOf("solid"),
        diaperColor: rt.colorOf("diaper"),
        noPoopColor: rt.NOPOOP_COLOR,
        hasTemp: false, hasWeight: false,
        isFuture: ds > today,
        selected: ds === sel
      });
    }
    return cells;
  },

  prevMonth() {
    const [y, m] = this.data.ym.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    this.setData({ ym: d.getFullYear() + "-" + U.pad(d.getMonth() + 1), selectedDate: "" }, () => this.load(false));
  },
  nextMonth() {
    const [y, m] = this.data.ym.split("-").map(Number);
    const d = new Date(y, m, 1);
    this.setData({ ym: d.getFullYear() + "-" + U.pad(d.getMonth() + 1), selectedDate: "" }, () => this.load(false));
  },

  async openDay(e) {
    const ds = e.currentTarget.dataset.date;
    if (!ds || ds > U.todayStr()) return;
    wx.showLoading({ title: "加载" });
    try {
      const r = await data.home(this.data.babyId, ds);
      const events = (r.events || []).map(e => Object.assign({}, e, { dotColor: rt.dotColorOf(e) }));
      this.setData({
        selectedDate: ds, selectedSummary: r.summary, selectedEvents: events,
        cells: this.buildCells(this.data.ym, this._days || {}, ds)
      });
    } catch (err) {}
    wx.hideLoading();
  },
  closeDay() { this.setData({ selectedDate: "", cells: this.buildCells(this.data.ym, this._days || {}, "") }); },

  editEvent(e) {
    const it = e.currentTarget.dataset.item;
    wx.navigateTo({ url: "/pages/record/record?type=" + it.type + "&id=" + it.id + "&babyId=" + this.data.babyId });
  },
  addOnDay(e) {
    const type = e.currentTarget.dataset.type;
    wx.navigateTo({ url: "/pages/record/record?type=" + type + "&babyId=" + this.data.babyId + "&date=" + this.data.selectedDate });
  }
});
