(() => {
  "use strict";
  const KEY = "ksFestivalStateV1";
  const defaults = {
    mode: "opening",
    event: { title: "CULTURE FESTIVAL", school: "KYOTO SHOUEI HIGH SCHOOL", dateLabel: "2027 — SCHOOL FESTIVAL", countdownTarget: "", standbyTitle: "COMING UP NEXT" },
    programs: [{ id: "sample-1", title: "軽音楽部 LIVE", group: "軽音楽部", time: "10:30", description: "最高のステージをお楽しみください。" }, { id: "sample-2", title: "ダンスパフォーマンス", group: "ダンス部", time: "11:15", description: "エネルギッシュなパフォーマンスをお届けします。" }],
    news: [{ id: "sample-news", text: "KS Festivalへようこそ！本日はご来場ありがとうございます。", enabled: true }],
    background: { type: "gradient", url: "", overlay: 20 }
  };
  const $ = id => document.getElementById(id);
  let state = readState();
  function readState() {
    try { const saved = JSON.parse(localStorage.getItem(KEY)); return saved ? merge(defaults, saved) : structuredClone(defaults); }
    catch (_) { return structuredClone(defaults); }
  }
  function merge(base, saved) {
    return { ...structuredClone(base), ...saved, event: { ...base.event, ...(saved.event || {}) }, background: { ...base.background, ...(saved.background || {}) }, programs: Array.isArray(saved.programs) ? saved.programs : base.programs, news: Array.isArray(saved.news) ? saved.news : base.news };
  }
  function nextPrograms() {
    const list = [...state.programs].sort((a,b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
    const now = new Date(), current = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const nextIndex = list.findIndex(p => p.time && p.time >= current);
    return { current: nextIndex >= 0 ? list[nextIndex] : (list[0] || null), following: nextIndex >= 0 ? (list[nextIndex + 1] || null) : (list[1] || null) };
  }
  function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString("ja-JP", { hour12: false });
    const date = now.toLocaleDateString("ja-JP", { year:"numeric", month:"long", day:"numeric", weekday:"short" });
    ["headerClock","footerClock","programClock","standbyClock"].forEach(id => { if ($(id)) $(id).textContent = time; });
    if ($("programClockDate")) $("programClockDate").textContent = date;
    if ($("standbyDate")) $("standbyDate").textContent = date;
    updateCountdown();
  }
  function updateCountdown() {
    const target = state.event.countdownTarget ? new Date(state.event.countdownTarget).getTime() : NaN;
    let seconds = Number.isFinite(target) ? Math.max(0, Math.floor((target - Date.now()) / 1000)) : 0;
    const days = Math.floor(seconds / 86400); seconds %= 86400;
    const hours = Math.floor(seconds / 3600); seconds %= 3600;
    const mins = Math.floor(seconds / 60); const secs = seconds % 60;
    const values = [String(days).padStart(2,"0"), String(hours).padStart(2,"0"), String(mins).padStart(2,"0"), String(secs).padStart(2,"0")];
    if ($("countdown")) $("countdown").innerHTML = values.map((v,i) => `${i ? "<b>:</b>" : ""}<span>${v}</span>`).join("");
  }
  function render() {
    document.body.dataset.mode = state.mode || "opening";
    const e = state.event;
    $("eventTitle").innerHTML = escapeHtml(e.title || "CULTURE FESTIVAL").replace(/\s+/g, "<br>");
    $("schoolName").textContent = e.school || "";
    $("footerSchool").textContent = e.school || "";
    $("eventDateLabel").textContent = e.dateLabel || "";
    $("openingDateSmall").textContent = e.dateLabel || "KS FESTIVAL";
    $("standbyTitle").innerHTML = escapeHtml(e.standbyTitle || "COMING UP NEXT").replace(/\s+/g, "<br>");
    const { current, following } = nextPrograms();
    if (current) {
      $("programTime").innerHTML = `${escapeHtml(current.time || "--:--")} <small>START</small>`;
      $("programTitle").textContent = current.title;
      $("programGroup").textContent = current.group || "";
      $("programDescription").textContent = current.description || "";
      $("standbyNextTitle").textContent = current.title;
      $("standbyNextTime").textContent = current.time || "TIME TBA";
    } else {
      $("programTime").innerHTML = `--:-- <small>START</small>`;
      $("programTitle").textContent = "プログラム未登録";
      $("programGroup").textContent = "";
      $("programDescription").textContent = "";
      $("standbyNextTitle").textContent = "プログラムをお待ちください";
      $("standbyNextTime").textContent = "---";
    }
    $("followingTitle").textContent = following ? following.title : "COMING SOON";
    $("followingTime").textContent = following ? (following.time || "TIME TBA") : "NEXT PROGRAM";
    const activeNews = state.news.filter(n => n.enabled && n.text).map(n => n.text);
    $("newsTrack").textContent = activeNews.length ? activeNews.join("　　✦　　") : "KS Festivalへようこそ！";
    const bg = state.background;
    document.body.style.removeProperty("background-image");
    document.body.classList.toggle("custom-bg", bg.type !== "gradient" && !!bg.url);
    document.body.dataset.bgType = bg.type;
    document.body.style.setProperty("--bg-overlay", `${Number(bg.overlay || 0) / 100}`);
    if (bg.type === "image" && bg.url) document.body.style.backgroundImage = `linear-gradient(#1b102d${Math.round((Number(bg.overlay)||0)*2.55).toString(16).padStart(2,"0")},#1b102d${Math.round((Number(bg.overlay)||0)*2.55).toString(16).padStart(2,"0")}),url("${bg.url.replace(/["\\]/g,"")}"),radial-gradient(ellipse at 18% 18%,#59327f,transparent 36%),linear-gradient(125deg,#1d1234,#32194e)`;
    updateClock();
  }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
  window.addEventListener("storage", e => { if (e.key === KEY) { state = readState(); render(); } });
  window.addEventListener("ksfestival:update", () => { state = readState(); render(); });
  render(); setInterval(updateClock, 1000);
})();