import { GitHubJournal, getToken, saveToken, clearToken, validateEntry, blobFromDataURL } from './github-sync.mjs';
const cloud = new GitHubJournal();
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const moodMeta = {
  great: { label: "很好", color: "#759d72", score: 4 },
  good: { label: "不错", color: "#b7b96f", score: 3 },
  neutral: { label: "平常", color: "#d4b07a", score: 2 },
  low: { label: "低落", color: "#8792a5", score: 1 }
};

const state = {
  entries: [],
  calendarDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  selectedDate: null,
  editingImage: null,
  originalImage: null,
  activeEntryId: null,
  year: new Date().getFullYear(),
  ocrWorker: null,
  syncPromise: null,
  lastSync: 0,
  editorGeneration: 0,
  ocrBusy: false
};

const dateKey = date => {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
const localToday = () => dateKey(new Date());
const formatDate = (value, options = { month: "long", day: "numeric", weekday: "short" }) => new Intl.DateTimeFormat("zh-CN", options).format(new Date(`${value}T12:00:00`));

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("rijibu", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("entries")) {
        const store = db.createObjectStore("entries", { keyPath: "id" });
        store.createIndex("date", "date");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function dbAction(mode, action) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("entries", mode);
    const result = action(transaction.objectStore("entries"));
    transaction.oncomplete = () => resolve(result?.result);
    transaction.onerror = () => reject(transaction.error);
  }).finally(() => db.close());
}

const getEntries = () => dbAction("readonly", store => store.getAll());
const putEntry = entry => dbAction("readwrite", store => store.put(entry));
const removeEntry = id => dbAction("readwrite", store => store.delete(id));

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function setView(name) {
  $$(".view").forEach(view => view.classList.toggle("active", view.dataset.view === name));
  $$(".bottom-nav [data-target]").forEach(button => button.classList.toggle("active", button.dataset.target === name));
  if (name === "calendar") renderCalendar();
  if (name === "insights") renderInsights();
  scrollTo({ top: 0, behavior: "smooth" });
}

function bindNavigation() {
  $$("[data-target]").forEach(button => button.addEventListener("click", () => setView(button.dataset.target)));
  $$("[data-calendar-mode]").forEach(button => button.addEventListener("click", () => {
    $$("[data-calendar-mode]").forEach(x => x.classList.toggle("active", x === button));
    $("#monthPanel").hidden = button.dataset.calendarMode !== "month";
    $("#yearPanel").hidden = button.dataset.calendarMode !== "year";
    if (button.dataset.calendarMode === "year") renderYear();
  }));
}

function renderRecent() {
  const list = $("#recentEntries");
  list.replaceChildren();
  const entries = [...state.entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 4);
  $("#todayEmpty").hidden = entries.length > 0;
  entries.forEach(entry => list.append(entryRow(entry)));
}

function entryRow(entry) {
  const button = document.createElement("button");
  button.className = "entry-row";
  const imageUrl = URL.createObjectURL(entry.image);
  const excerpt = entry.text?.trim().replace(/\s+/g, " ") || "一页手写日记";
  button.innerHTML = `<img alt="" src="${imageUrl}"><span><b>${formatDate(entry.date)}</b><small>${escapeHTML(excerpt)}</small></span><i class="mood-dot" style="background:${moodMeta[entry.mood]?.color || moodMeta.neutral.color}"></i>`;
  $("img", button).addEventListener("load", () => URL.revokeObjectURL(imageUrl), { once: true });
  const status = document.createElement('small');
  status.className = 'sync-label';
  status.textContent = entry.syncState === 'synced' ? '已同步到 GitHub' : '仅在本机 · 待上传';
  $('span', button).append(status);
  button.addEventListener("click", () => openEntry(entry.id));
  return button;
}

function renderCalendar() {
  const y = state.calendarDate.getFullYear();
  const m = state.calendarDate.getMonth();
  $("#monthTitle").textContent = `${y} 年 ${m + 1} 月`;
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(y, m, 1 - offset);
  const grid = $("#monthGrid");
  grid.replaceChildren();
  for (let i = 0; i < 42; i++) {
    const day = new Date(start); day.setDate(start.getDate() + i);
    const key = dateKey(day);
    const dayEntries = state.entries.filter(entry => entry.date === key);
    const button = document.createElement("button");
    button.className = "calendar-day";
    if (day.getMonth() !== m) button.classList.add("outside");
    if (key === localToday()) button.classList.add("today");
    if (key === state.selectedDate) button.classList.add("selected");
    if (dayEntries.length) {
      button.classList.add("has-entry");
      button.style.setProperty("--mood-color", averageMoodColor(dayEntries));
    }
    button.textContent = day.getDate();
    button.addEventListener("click", () => selectDay(key));
    grid.append(button);
  }
  if (state.selectedDate) renderSelectedDay();
}

function selectDay(key) {
  state.selectedDate = key;
  renderCalendar();
  $("#selectedDayEntries").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function renderSelectedDay() {
  const container = $("#selectedDayEntries");
  container.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = formatDate(state.selectedDate, { month: "long", day: "numeric", weekday: "long" });
  container.append(heading);
  const entries = state.entries.filter(entry => entry.date === state.selectedDate);
  if (!entries.length) {
    const p = document.createElement("p"); p.className = "card-caption"; p.textContent = "这一天还没有留下纸页。"; container.append(p);
  } else entries.forEach(entry => container.append(entryRow(entry)));
}

function renderYear() {
  $("#yearTitle").textContent = `${state.year} 年`;
  const grid = $("#yearGrid"); grid.replaceChildren();
  for (let month = 0; month < 12; month++) {
    const wrapper = document.createElement("div"); wrapper.className = "mini-month";
    wrapper.innerHTML = `<h3>${month + 1} 月</h3><div class="mini-days"></div>`;
    const days = $(".mini-days", wrapper);
    const firstDay = new Date(state.year, month, 1);
    const blanks = (firstDay.getDay() + 6) % 7;
    for (let x = 0; x < blanks; x++) days.append(Object.assign(document.createElement("i"), { className: "mini-day blank" }));
    const count = new Date(state.year, month + 1, 0).getDate();
    for (let day = 1; day <= count; day++) {
      const key = dateKey(new Date(state.year, month, day));
      const entries = state.entries.filter(entry => entry.date === key);
      const dot = document.createElement("i"); dot.className = "mini-day";
      if (entries.length) { dot.classList.add("has"); dot.style.setProperty("--mood-color", averageMoodColor(entries)); dot.title = `${key} · ${entries.length} 篇`; }
      days.append(dot);
    }
    grid.append(wrapper);
  }
}

function averageMoodColor(entries) {
  const score = entries.reduce((sum, x) => sum + (moodMeta[x.mood]?.score || 2), 0) / entries.length;
  if (score >= 3.5) return moodMeta.great.color;
  if (score >= 2.5) return moodMeta.good.color;
  if (score >= 1.5) return moodMeta.neutral.color;
  return moodMeta.low.color;
}

function renderInsights() {
  $("#entryCount").textContent = state.entries.length;
  $("#dayCount").textContent = new Set(state.entries.map(x => x.date)).size;
  $("#wordCount").textContent = state.entries.reduce((sum, x) => sum + (x.text?.replace(/\s/g, "").length || 0), 0).toLocaleString("zh-CN");
  const stream = $("#moodStream"); stream.replaceChildren();
  const recent = [...state.entries].sort((a,b) => a.date.localeCompare(b.date)).slice(-24);
  recent.forEach((entry, index) => {
    const bar = document.createElement("i"); bar.className = "mood-bar";
    bar.style.height = `${35 + moodMeta[entry.mood].score * 13 + (index % 3) * 3}px`;
    bar.style.background = moodMeta[entry.mood].color; bar.dataset.date = entry.date.slice(5); stream.append(bar);
  });
  if (recent.length) {
    const avg = recent.reduce((sum, x) => sum + moodMeta[x.mood].score, 0) / recent.length;
    $("#moodCaption").textContent = avg >= 3 ? "最近的日子总体明亮。也别忘了，所有颜色都值得被留下。" : avg < 1.8 ? "最近似乎有些灰蓝。记录本身，就是在认真照顾自己。" : "最近有晴有阴，是生活自然的纹理。";
  }
  renderNameCloud();
  const memory = [...state.entries].filter(x => x.text?.trim()).sort(() => Math.random() - .5)[0];
  $("#memoryCard").hidden = !memory;
  if (memory) {
    $("#memoryText").textContent = `“${memory.text.trim().replace(/\s+/g," ").slice(0, 75)}${memory.text.length > 75 ? "……" : ""}”`;
    $("#openMemory").onclick = () => openEntry(memory.id);
  }
}

function renderNameCloud() {
  const cloud = $("#nameCloud"); cloud.replaceChildren();
  const counts = new Map();
  state.entries.flatMap(entry => entry.people || []).filter(Boolean).forEach(name => counts.set(name, (counts.get(name) || 0) + 1));
  const ranked = [...counts].sort((a,b) => b[1] - a[1]).slice(0, 18);
  if (!ranked.length) { const span = document.createElement("span"); span.className = "empty-cloud"; span.textContent = "在日记中标记名字后，他们会出现在这里。"; cloud.append(span); return; }
  const max = ranked[0][1];
  ranked.forEach(([name, count]) => { const span = document.createElement("span"); span.textContent = `${name} · ${count}`; span.style.fontSize = `${14 + 16 * count / max}px`; cloud.append(span); });
}

function bindCapture() {
  $("#cameraButton").onclick = $("#quickCapture").onclick = () => $("#cameraInput").click();
  $("#galleryButton").onclick = () => $("#galleryInput").click();
  $("#cameraInput").onchange = event => handleImageFile(event.target.files[0]);
  $("#galleryInput").onchange = event => handleImageFile(event.target.files[0]);
  $("#retryCrop").onclick = () => state.originalImage && processImage(state.originalImage, true);
  $("#retryOcr").onclick = () => runOCR();
}

async function handleImageFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) return showToast("请选择一张照片");
  state.originalImage = file;
  state.editingImage = null;
  state.editorGeneration++;
  $('input[name="mood"][value="neutral"]').checked = true;
  $("#entryDate").value = localToday();
  $("#ocrText").value = ""; $("#peopleText").value = "";
  $("#editorDialog").showModal();
  await processImage(file);
  runOCR();
  $("#cameraInput").value = ""; $("#galleryInput").value = "";
}

async function processImage(file, alternate = false) {
  setScanMessage(alternate ? "正在重新整理纸页…" : "正在寻找纸张边缘…", true);
  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = 1800;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const source = document.createElement("canvas");
    source.width = Math.round(bitmap.width * scale); source.height = Math.round(bitmap.height * scale);
    source.getContext("2d", { willReadFrequently: true }).drawImage(bitmap, 0, 0, source.width, source.height);
    bitmap.close();
    const bounds = alternate ? insetBounds(source, .015) : detectPaperBounds(source);
    const canvas = $("#scanCanvas");
    const maxOutput = 1600;
    const outputScale = Math.min(1, maxOutput / Math.max(bounds.width, bounds.height));
    canvas.width = Math.round(bounds.width * outputScale); canvas.height = Math.round(bounds.height * outputScale);
    const ctx = canvas.getContext("2d");
    ctx.filter = "contrast(1.08) brightness(1.04) saturate(.82)";
    ctx.drawImage(source, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, canvas.width, canvas.height);
    ctx.filter = "none";
    state.editingImage = await canvasToBlob(canvas, .9);
    setScanMessage("", false);
  } catch (error) {
    console.error(error); setScanMessage("照片处理失败，请换一张重试", true, false);
  }
}

function insetBounds(canvas, amount) {
  return { x: canvas.width * amount, y: canvas.height * amount, width: canvas.width * (1 - amount * 2), height: canvas.height * (1 - amount * 2) };
}

function detectPaperBounds(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = canvas;
  const sampleScale = Math.min(1, 500 / Math.max(width, height));
  const sw = Math.max(1, Math.round(width * sampleScale)), sh = Math.max(1, Math.round(height * sampleScale));
  const tiny = document.createElement("canvas"); tiny.width = sw; tiny.height = sh;
  const tctx = tiny.getContext("2d", { willReadFrequently: true }); tctx.drawImage(canvas, 0, 0, sw, sh);
  const data = tctx.getImageData(0, 0, sw, sh).data;
  const edgeSamples = [];
  for (let x = 0; x < sw; x += 8) { edgeSamples.push(luma(data, (x * 4)), luma(data, ((sh - 1) * sw + x) * 4)); }
  for (let y = 0; y < sh; y += 8) { edgeSamples.push(luma(data, (y * sw) * 4), luma(data, (y * sw + sw - 1) * 4)); }
  edgeSamples.sort((a,b) => a-b);
  const edgeMedian = edgeSamples[Math.floor(edgeSamples.length / 2)] || 100;
  const threshold = Math.max(125, edgeMedian + 22);
  const rows = new Array(sh).fill(0), cols = new Array(sw).fill(0);
  for (let y = 0; y < sh; y += 2) for (let x = 0; x < sw; x += 2) {
    const idx = (y * sw + x) * 4;
    const brightness = luma(data, idx);
    const chroma = Math.max(data[idx], data[idx+1], data[idx+2]) - Math.min(data[idx], data[idx+1], data[idx+2]);
    if (brightness > threshold && chroma < 75) { rows[y]++; cols[x]++; }
  }
  const rowNeed = sw * .12, colNeed = sh * .12;
  let top = rows.findIndex(n => n > rowNeed), bottom = rows.length - 1 - [...rows].reverse().findIndex(n => n > rowNeed);
  let left = cols.findIndex(n => n > colNeed), right = cols.length - 1 - [...cols].reverse().findIndex(n => n > colNeed);
  const valid = top >= 0 && left >= 0 && bottom > top && right > left && (right-left)*(bottom-top) > sw*sh*.22;
  if (!valid) return insetBounds(canvas, .015);
  const pad = 5;
  left = Math.max(0, left-pad); top = Math.max(0, top-pad); right = Math.min(sw-1, right+pad); bottom = Math.min(sh-1, bottom+pad);
  return { x: left/sampleScale, y: top/sampleScale, width: (right-left)/sampleScale, height: (bottom-top)/sampleScale };
}

function luma(data, i) { return data[i] * .2126 + data[i+1] * .7152 + data[i+2] * .0722; }
function canvasToBlob(canvas, quality = .9) { return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality)); }

function setScanMessage(text, visible, spinning = true) {
  const message = $("#scanMessage"); message.style.display = visible ? "flex" : "none";
  $("b", message).textContent = text; $(".spinner", message).style.display = spinning ? "block" : "none";
}

async function loadTesseract() {
  if (window.Tesseract) return window.Tesseract;
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    script.onload = () => resolve(window.Tesseract); script.onerror = reject; document.head.append(script);
  });
}

async function runOCR() {
  if (!state.editingImage || state.ocrBusy) return;
  state.ocrBusy = true;
  const generation = state.editorGeneration;
  const image = state.editingImage;
  $('#saveEntry').disabled = true;
  $('#retryOcr').disabled = true;
  setScanMessage("正在辨认你的字迹…", true);
  try {
    const Tesseract = await loadTesseract();
    if (!state.ocrWorker) state.ocrWorker = await Tesseract.createWorker("chi_sim+eng", 1, { logger: msg => {
      if (msg.status === "recognizing text") setScanMessage(`正在识别文字 ${Math.round((msg.progress || 0) * 100)}%`, true);
    }});
    const result = await state.ocrWorker.recognize(image);
    if (generation !== state.editorGeneration) return;
    const text = cleanOCRText(result.data.text);
    $("#ocrText").value = text;
    const mood = analyzeMood(text);
    const radio = $(`input[name="mood"][value="${mood}"]`); if (radio) radio.checked = true;
    const suggested = suggestPeople(text); if (suggested.length && !$("#peopleText").value) $("#peopleText").value = suggested.join("，");
    setScanMessage("", false);
    showToast(text ? "文字识别完成，可以修改" : "没有认出文字，可以手动输入");
  } catch (error) {
    console.error(error); setScanMessage("", false); showToast("文字识别未完成，请联网后重试或手动输入");
  } finally {
    state.ocrBusy = false;
    $('#saveEntry').disabled = false;
    $('#retryOcr').disabled = false;
  }
}

function cleanOCRText(text) { return text.replace(/\|/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(); }
function analyzeMood(text) {
  const great = ["开心","幸福","惊喜","快乐","喜欢","爱","美好","太棒","期待","满足","幸运","兴奋"];
  const good = ["不错","顺利","轻松","安心","平静","舒服","感谢","感激","温暖","有趣","希望"];
  const low = ["难过","伤心","痛苦","焦虑","生气","讨厌","失望","疲惫","累死","糟糕","孤独","害怕","崩溃","哭"];
  const score = great.reduce((s,w) => s + (text.split(w).length-1)*2, 0) + good.reduce((s,w) => s + text.split(w).length-1, 0) - low.reduce((s,w) => s + (text.split(w).length-1)*2, 0);
  return score >= 3 ? "great" : score > 0 ? "good" : score <= -2 ? "low" : "neutral";
}
function suggestPeople(text) {
  const matches = text.match(/(?:和|跟|找|见到|遇到|谢谢|想念|喜欢|问|告诉)([\u4e00-\u9fa5]{2,3})/g) || [];
  const stops = new Set(["我们","他们","自己","今天","昨天","明天","时候","一起","一个","什么","觉得","因为","所以","可以","没有"]);
  return [...new Set(matches.map(x => x.replace(/^(和|跟|找|见到|遇到|谢谢|想念|喜欢|问|告诉)/, "")).filter(x => !stops.has(x)))].slice(0,6);
}

function bindEditor() {
  $("#cancelEditor").onclick = () => {
    $("#editorDialog").close();
    state.editingImage = null;
    state.originalImage = null;
    state.editorGeneration++;
  };
  $("#editorForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.editingImage) return showToast("图片还没有准备好");
    const mood = $("input[name='mood']:checked").value;
    const entry = {
      id: crypto.randomUUID(), date: $("#entryDate").value, mood,
      text: $("#ocrText").value.trim(),
      people: $("#peopleText").value.split(/[，,、]/).map(x => x.trim()).filter(Boolean),
      image: state.editingImage, createdAt: Date.now(), updatedAt: Date.now(), syncState: 'pending'
    };
    $('#saveEntry').disabled = true;
    try {
      await putEntry(entry); state.entries.push(entry); $("#editorDialog").close(); state.editingImage = null; state.originalImage = null;
      state.editorGeneration++;
      renderAll();
      if (getToken()) { showToast('已留本机副本，正在上传 GitHub…'); await syncCloud(true); }
      else {
        showToast('照片已留在本机；连接 GitHub 后才会上传');
        $('#syncStatus').textContent = '有日记待上传，请连接 GitHub';
        $('#settingsDialog').showModal();
      }
    } catch { showToast('本机保存失败，照片仍在编辑器里，请不要关闭'); }
    finally { $('#saveEntry').disabled = false; }
  });
}

function openEntry(id) {
  const entry = state.entries.find(x => x.id === id); if (!entry) return;
  state.activeEntryId = id; $("#detailDate").textContent = formatDate(entry.date, { year:"numeric", month:"long", day:"numeric" });
  const url = URL.createObjectURL(entry.image); $("#detailImage").src = url; $("#detailImage").onload = () => URL.revokeObjectURL(url);
  $("#detailText").textContent = entry.text || "（没有识别文字）";
  $("#detailMood").textContent = moodMeta[entry.mood].label; $("#detailMood").className = `mood-pill mood-${entry.mood}`;
  $("#detailPeople").textContent = entry.people?.length ? `这篇里的人：${entry.people.join("、")}` : "";
  $("#entryDialog").showModal();
}

function bindDialogs() {
  $("#closeEntry").onclick = () => $("#entryDialog").close();
  $("#deleteEntry").onclick = async () => {
    const entry = state.entries.find(x => x.id === state.activeEntryId);
    if (!entry) return;
    if (entry.syncState === 'synced' && !getToken()) return showToast('请先在「更多」连接 GitHub 才能删除云端日记');
    if (!confirm('删除这一页并同步到其他设备？GitHub 提交历史仍可能保留旧版本。')) return;
    $('#deleteEntry').disabled = true;
    try {
      if (state.syncPromise) await state.syncPromise;
      await withCloudLock(async () => {
        if (getToken()) await cloud.remove(entry);
        await removeEntry(entry.id);
      });
      state.entries = await getEntries(); $('#entryDialog').close(); renderAll(); showToast('这一页已删除');
    } catch (error) { showToast(error.message); }
    finally { $('#deleteEntry').disabled = false; }
  };
  const openSettings = () => $("#settingsDialog").showModal();
  $("#openSettings").onclick = $("#navSettings").onclick = openSettings;
  $("#closeSettings").onclick = () => $("#settingsDialog").close();
  $("#prevMonth").onclick = () => { state.calendarDate.setMonth(state.calendarDate.getMonth()-1); renderCalendar(); };
  $("#nextMonth").onclick = () => { state.calendarDate.setMonth(state.calendarDate.getMonth()+1); renderCalendar(); };
  $("#prevYear").onclick = () => { state.year--; renderYear(); };
  $("#nextYear").onclick = () => { state.year++; renderYear(); };
}

async function blobToDataURL(blob) { return new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob); }); }
async function dataURLToBlob(value) { return blobFromDataURL(value); }

function bindBackup() {
  $("#exportData").onclick = async () => {
    showToast("正在整理备份…");
    const entries = await Promise.all(state.entries.map(async entry => ({ ...entry, image: await blobToDataURL(entry.image) })));
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), entries })], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `日记簿备份-${localToday()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#importData").onclick = () => $("#importInput").click();
  $("#importInput").onchange = async event => {
    const file = event.target.files[0]; if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!Array.isArray(backup.entries)) throw new Error("invalid");
      const existing = new Set(state.entries.map(x => x.id));
      const imported = backup.entries.filter(raw => !existing.has(raw.id)).map(raw => ({ ...validateEntry(raw), image: blobFromDataURL(raw.image), syncState: 'pending' }));
      for (const entry of imported) await putEntry(entry);
      state.entries = await getEntries(); renderAll(); showToast(`已导入 ${imported.length} 篇新日记`);
      await syncCloud();
    } catch { showToast("这个备份文件无法读取"); }
    event.target.value = "";
  };
}

function escapeHTML(value) { const div = document.createElement("div"); div.textContent = value; return div.innerHTML; }
function renderAll() { renderRecent(); renderCalendar(); renderYear(); renderInsights(); }

function withCloudLock(action) {
  return navigator.locks ? navigator.locks.request('rijibu-github-sync', action) : action();
}
function updateConnectionUI() {
  const connected = Boolean(getToken());
  $('#connectShortcut').hidden = connected;
  $('#disconnectGithub').hidden = !connected;
  $('#connectionStatus').textContent = connected ? '已配置本机上传凭证。保存后将自动同步。' : '可以读取云端日记；上传需要在这台设备连接一次。';
}
async function syncCloud(notify = false) {
  if (state.syncPromise) {
    await state.syncPromise;
    if (notify) return syncCloud(true);
    return;
  }
  state.syncPromise = withCloudLock(async () => {
    $('#syncNow').disabled = true;
    $('#syncStatus').textContent = '正在同步 GitHub…';
    try {
      state.entries = await getEntries();
      if (getToken()) {
        for (const entry of state.entries.filter(x => x.syncState !== 'synced')) {
          $('#syncStatus').textContent = `正在上传 ${entry.date}…`;
          entry.cloudSha = await cloud.upload(entry);
          entry.syncState = 'synced';
          entry.uploadedAt = Date.now();
          await putEntry(entry);
        }
      }
      const files = await cloud.list();
      const local = new Map(state.entries.map(x => [x.id, x]));
      for (const file of files) {
        const cached = local.get(file.id);
        if (cached && cached.syncState !== 'synced') continue;
        if (cached?.cloudSha === file.sha) continue;
        const entry = await cloud.read(file);
        await putEntry(entry);
      }
      const cloudIds = new Set(files.map(x => x.id));
      // Propagate remote deletions only after a complete successful listing/read.
      for (const entry of state.entries) {
        // Give a just-acknowledged write time to reach GitHub's read caches.
        if (entry.syncState === 'synced' && !cloudIds.has(entry.id) && Date.now() - (entry.uploadedAt || 0) > 300000) await removeEntry(entry.id);
      }
      state.entries = await getEntries();
      const pending = state.entries.filter(x => x.syncState !== 'synced').length;
      $('#syncStatus').textContent = pending ? `${pending} 篇仅在本机 · 连接上传后同步` : `已同步 GitHub · ${state.entries.length} 篇日记`;
      if (notify) showToast(pending ? '还有本机日记待上传，请连接 GitHub' : '同步完成，其他设备可读取');
    } catch (error) {
      $('#syncStatus').textContent = error.message;
      if (notify) showToast(error.message);
      state.entries = await getEntries().catch(() => state.entries);
    } finally {
      state.lastSync = Date.now();
      renderAll(); updateConnectionUI(); $('#syncNow').disabled = false;
    }
  });
  try { await state.syncPromise; } finally { state.syncPromise = null; }
}
function bindCloud() {
  updateConnectionUI();
  $('#syncNow').onclick = () => syncCloud(true);
  $('#connectShortcut').onclick = () => $('#settingsDialog').showModal();
  $('#connectGithub').onclick = async () => {
    const input = $('#githubToken');
    const token = input.value.trim();
    if (!token) return showToast('请先填写 GitHub 上传凭证');
    $('#connectGithub').disabled = true;
    $('#connectionStatus').textContent = '正在验证仓库写入权限…';
    try {
      await cloud.verifyToken(token);
      saveToken(token, $('#rememberToken').checked);
      input.value = '';
      updateConnectionUI();
      await syncCloud(true);
    } catch (error) { $('#connectionStatus').textContent = error.message; }
    finally { $('#connectGithub').disabled = false; }
  };
  $('#disconnectGithub').onclick = () => { clearToken(); $('#githubToken').value = ''; updateConnectionUI(); showToast('本机上传凭证已移除，日记仍保留在 GitHub'); };
  window.addEventListener('online', () => syncCloud());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - state.lastSync > 15000) syncCloud(); });
  setInterval(() => { if (!document.hidden && Date.now() - state.lastSync > (getToken() ? 45000 : 120000)) syncCloud(); }, 15000);
}

async function init() {
  $("#todayLabel").textContent = new Intl.DateTimeFormat("zh-CN", { year:"numeric", month:"long", day:"numeric", weekday:"long" }).format(new Date());
  bindNavigation(); bindCapture(); bindEditor(); bindDialogs(); bindBackup(); bindCloud();
  try { state.entries = await getEntries(); } catch (error) { console.error(error); showToast("浏览器存储暂不可用"); }
  renderAll();
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("./sw.js", { updateViaCache: 'none' }).catch(console.error);
  syncCloud();
}

init();

