(() => {
  "use strict";
  const KEY = "ksFestivalStateV1";
  const defaults = {
    mode: "opening",
    event: { title: "CULTURE FESTIVAL", school: "KYOTO SHOUEI HIGH SCHOOL", dateLabel: "2027 / SCHOOL FESTIVAL", countdownTarget: "", standbyTitle: "COMING UP NEXT" },
    programs: [
      { id: "sample-1", title: "軽音楽部 LIVE", group: "軽音楽部", time: "10:30", description: "最高のステージをお楽しみください。" },
      { id: "sample-2", title: "ダンスパフォーマンス", group: "ダンス部", time: "11:15", description: "エネルギッシュなパフォーマンスをお届けします。" },
      { id: "sample-3", title: "吹奏楽部 演奏会", group: "吹奏楽部", time: "12:00", description: "心を込めた演奏をお届けします。" },
      { id: "sample-4", title: "有志ステージ", group: "有志企画", time: "13:30", description: "ぜひ最後までお楽しみください。" }
    ],
    news: [{ id: "sample-news", text: "KS Festivalへようこそ！本日はご来場ありがとうございます。", enabled: true }],
    background: { type: "gradient", url: "", overlay: 20 }
  };
  const $ = id => document.getElementById(id);
  let state = readState();
  function readState() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY));
      return saved ? { ...structuredClone(defaults), ...saved, event: { ...defaults.event, ...(saved.event || {}) }, background: { ...defaults.background, ...(saved.background || {}) }, programs: Array.isArray(saved.programs) ? saved.programs : defaults.programs, news: Array.isArray(saved.news) ? saved.news : defaults.news } : structuredClone(defaults);
    } catch (_) { return structuredClone(defaults); }
  }
  function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
  function sortedPrograms() { return [...state.programs].sort((a,b) => (a.time || "99:99").localeCompare(b.time || "99:99")); }
  function getNextProgram() {
    const list = sortedPrograms();
    const now = new Date(); const current = `${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}`;
    const index = list.findIndex(p => p.time && p.time >= current);
    return { current: index >= 0 ? list[index] : (list[0] || null), index: index >= 0 ? index : 0 };
  }
  function updateClock() {
    const now = new Date();
    const time = now.toLocaleTimeString("ja-JP", { hour12:false });
    const date = now.toLocaleDateString("ja-JP", { year:"numeric", month:"long", day:"numeric", weekday:"short" });
    ["currentClock","footerClock"].forEach(id => { if ($(id)) $(id).textContent = time; });
    if ($("currentDate")) $("currentDate").textContent = date;
    updateCountdown();
  }
  function updateCountdown() {
    const target = state.event.countdownTarget ? new Date(state.event.countdownTarget).getTime() : NaN;
    let seconds = Number.isFinite(target) ? Math.max(0, Math.floor((target - Date.now()) / 1000)) : 0;
    const days = Math.floor(seconds / 86400); seconds %= 86400;
    const hours = Math.floor(seconds / 3600); seconds %= 3600;
    const mins = Math.floor(seconds / 60); const secs = seconds % 60;
    const value = days > 0 ? `${String(days).padStart(2,"0")}:${String(hours).padStart(2,"0")}:${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}` : `${String(hours).padStart(2,"0")}:${String(mins).padStart(2,"0")}:${String(secs).padStart(2,"0")}`;
    if ($("countdown")) $("countdown").textContent = value;
  }
  function renderPrograms() {
    const list = sortedPrograms(); const { current, index } = getNextProgram();
    const schedule = $("scheduleList"); schedule.innerHTML = "";
    list.slice(0,6).forEach((p,i) => {
      const item = document.createElement("div"); item.className = `schedule-item${p.id === current?.id ? " is-next" : ""}`;
      item.innerHTML = `<div class="schedule-item-top"><span>PROGRAM ${String(i+1).padStart(2,"0")}</span><time>${escapeHtml(p.time || "--:--")}</time></div><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.group || "")}</small>`;
      schedule.appendChild(item);
    });
    if (!list.length) schedule.innerHTML = '<div class="schedule-item"><strong>プログラム未登録</strong><small>管理画面から登録してください</small></div>';
    const next = current;
    $("programTime").textContent = next?.time || "--:--";
    $("programTitle").textContent = next?.title || "プログラム未登録";
    $("programGroup").textContent = next?.group || "";
    $("programDescription").textContent = next?.description || "次の企画をお待ちください。";
    const ribbon = $("ribbonItems"); ribbon.innerHTML = "";
    list.slice(0,5).forEach((p,i) => {
      const item = document.createElement("div"); item.className = "ribbon-item";
      item.innerHTML = `<time>${escapeHtml(p.time || "--:--")}</time><strong>${escapeHtml(p.title)}</strong><small>${escapeHtml(p.group || "PROGRAM")}</small>`;
      ribbon.appendChild(item);
    });
  }
  function render() {
    document.body.dataset.mode = state.mode || "opening";
    const e = state.event;
    $("eventYear").textContent = (e.dateLabel || "2027").match(/20\d{2}/)?.[0] || "2027";
    $("eventTitleHeader").textContent = `${e.title || "KS FESTIVAL"} — SCHOOL CULTURE FESTIVAL`;
    $("brandSchool").textContent = (e.school || "KYOTO SHOUEI").replace(/ HIGH SCHOOL/i, "");
    $("eventDateLabel").textContent = e.dateLabel || "SCHOOL FESTIVAL";
    const modeLabels = { opening:"OPENING / COUNTDOWN", program:"PROGRAM / NEXT STAGE", standby:"STANDBY / PLEASE WAIT" };
    $("modeLabel").textContent = modeLabels[state.mode] || modeLabels.opening;
    if (state.mode === "standby") $("programDescription").textContent = e.standbyTitle || "次の企画までしばらくお待ちください。";
    renderPrograms();
    const news = state.news.filter(n => n.enabled && n.text).map(n => n.text);
    $("newsTrack").textContent = news.length ? news.join("　　✦　　") : "KS Festivalへようこそ！";
    const bg = state.background || {};
    const video = $("backgroundVideo");
    if (bg.type === "image" && bg.url) {
      document.body.style.backgroundImage = `linear-gradient(#06172f${Math.round((Number(bg.overlay)||0)*2.55).toString(16).padStart(2,"0")},#06172f${Math.round((Number(bg.overlay)||0)*2.55).toString(16).padStart(2,"0")}),url("${bg.url.replace(/["\\]/g,"")}")`;
      video.hidden = true; video.pause();
    } else if (bg.type === "video" && bg.url) {
      video.src = bg.url; video.hidden = false; video.play().catch(()=>{}); document.body.style.backgroundImage = "";
    } else {
      document.body.style.backgroundImage = ""; video.hidden = true; video.pause();
    }
    updateClock();
  }
  window.addEventListener("storage", e => { if (e.key === KEY) { state = readState(); render(); } });
  window.addEventListener("ksfestival:update", () => { state = readState(); render(); });
  render(); setInterval(updateClock, 1000); setInterval(() => { state = readState(); renderPrograms(); }, 30000);
})();
