"use strict";

const project = document.body.dataset.project;
const config = window.labTracking || {};
const id = (name) => document.getElementById(name);

function loadScript(url) {
  const script = document.createElement("script");
  script.async = true;
  script.src = url;
  document.head.append(script);
}

window.dataLayer = window.dataLayer || [];
if (/^GTM-[A-Z0-9]+$/.test(config.gtm || "")) {
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
  loadScript("https://www.googletagmanager.com/gtm.js?id=" + config.gtm);
}

if (/^\d+$/.test(config.metrika || "")) {
  window.ym = window.ym || function () { (window.ym.a ||= []).push(arguments); };
  window.ym.l = Date.now();
  loadScript("https://mc.yandex.ru/metrika/tag.js?id=" + config.metrika);
  window.ym(Number(config.metrika), "init", { clickmap: true, trackLinks: true, accurateTrackBounce: true });
}

if (/^\d+$/.test(config.vk || "")) {
  window._tmr = window._tmr || [];
  window._tmr.push({ id: config.vk, type: "pageView", start: Date.now() });
  loadScript("https://top-fwz1.mail.ru/js/code.js");
}

const localDebug = new URLSearchParams(location.search).get("lab_debug") === "1";
let localEventLog;
if (localDebug) {
  const panel = document.createElement("details");
  panel.className = "panel lab-debug";
  panel.open = true;
  const title = document.createElement("summary");
  title.textContent = "Проверка событий";
  const note = document.createElement("p");
  const services = [
    ["Метрика", config.metrika],
    ["GTM", config.gtm],
    ["VK", config.vk]
  ].map(([label, code]) => label + (code ? " — код задан" : " — код не задан"));
  note.textContent = "Локальный журнал страницы. " + services.join(" · ");
  localEventLog = document.createElement("ol");
  panel.append(title, note, localEventLog);
  document.querySelector("main").append(panel);
}

function event(name) {
  if (localEventLog) {
    const item = document.createElement("li");
    item.textContent = name;
    localEventLog.append(item);
  }
  window.dataLayer.push({ event: name, project });
  if (typeof window.ym === "function" && config.metrika) {
    window.ym(Number(config.metrika), "reachGoal", name, { demo_project: project });
  }
}

if (project === "raid") {
  let mode = "training";
  let raidStarted = sessionStorage.getItem("lab_first_raid") === "yes";
  let hasLoot = false;
  const stage = id("raid-stage");

  function state(title, message, actions) {
    stage.hidden = false;
    id("raid-title").textContent = title;
    id("raid-note").textContent = message;
    id("raid-actions").replaceChildren(...actions.map(([label, action]) => {
      const button = document.createElement("button");
      button.className = "primary";
      button.textContent = label;
      button.addEventListener("click", action, { once: true });
      return button;
    }));
    stage.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function lobby() {
    state("Игра готова", "Выбери способ входа в зону.", [
      ["Тренировка", () => { event("training_start"); openRaid("training"); }],
      ["Войти в очередь", queue]
    ]);
  }

  function queue() {
    event("queue_enter");
    state("В очереди", "Тестовое подключение готово.", [
      ["Начать рейд", () => openRaid("regular")],
      ["Отменить очередь", lobby]
    ]);
  }

  function openRaid(kind) {
    mode = kind;
    hasLoot = false;
    if (kind === "regular") {
      event("raid_start");
      if (!raidStarted) {
        raidStarted = true;
        sessionStorage.setItem("lab_first_raid", "yes");
        event("first_raid_start");
      }
    }
    state(kind === "regular" ? "Обычный рейд" : "Тренировка", "Тайник впереди. Забери комплект и отправляйся на выход.", [
      ["Забрать добычу", () => {
        hasLoot = true;
        state("Добыча получена", "Теперь доберись до выхода.", [["Эвакуироваться", results]]);
      }]
    ]);
  }

  function results() {
    if (mode === "training") event("training_extract");
    else {
      event("raid_end");
      event("results_view");
    }
    state("Эвакуация успешна", hasLoot ? "Комплект сохранён до конца сессии." : "Рейд завершён.", [["Войти в очередь", queue]]);
  }

  id("rules").addEventListener("toggle", (ev) => { if (ev.target.open) event("rules_view"); });
  id("play").addEventListener("click", () => {
    event("play_click");
    event("game_ready");
    lobby();
  });
  event("landing_view");
}

if (project === "office") {
  const samples = ["Памятка.docx", "План.xlsx", "Слайды.pptx"];
  const demoText = "Проект «Старое название». Материалы учебного пакета.";
  let names = [];
  let replacement = "";
  let archiveSent = false;

  function setFiles(files, rejected) {
    event("batch_upload_start");
    names = files;
    replacement = "";
    archiveSent = false;
    id("preview").disabled = !names.length;
    id("process").disabled = true;
    id("download").hidden = true;
    id("office-result").textContent = "Проверь правило перед обработкой.";
    id("file-result").textContent = (names.length ? "Принято: " + names.length + ". " + names.join(", ") : "Подходящих файлов нет.") +
      (rejected ? " Отклонено: " + rejected + "." : "");
    if (names.length) event("upload_validated");
  }

  id("demo").addEventListener("click", () => setFiles(samples, 0));
  id("files").addEventListener("change", (ev) => {
    const chosen = Array.from(ev.target.files);
    const valid = chosen.filter(file => /\.(docx|xlsx|pptx)$/i.test(file.name) && file.size <= 10_000_000).slice(0,10);
    setFiles(valid.map(file => file.name), chosen.length - valid.length);
  });
  for (const [name, key] of [["limits", "limits_view"], ["policy", "policy_view"]]) {
    id(name).addEventListener("toggle", (ev) => { if (ev.target.open) event(key); });
  }
  for (const name of ["find", "replace"]) {
    id(name).addEventListener("input", () => {
      id("process").disabled = true;
      id("download").hidden = true;
    });
  }
  id("preview").addEventListener("click", () => {
    const query = id("find").value.trim();
    const update = id("replace").value;
    if (!query || !demoText.includes(query)) {
      event("no_hits");
      id("office-result").textContent = "В демонстрационном тексте совпадений нет.";
      id("process").disabled = true;
      return;
    }
    replacement = demoText.replaceAll(query, update);
    id("office-result").textContent = replacement;
    id("process").disabled = false;
    event("preview_ready");
  });
  id("process").addEventListener("click", () => {
    event("batch_start");
    archiveSent = false;
    id("download").hidden = false;
    id("process").disabled = true;
    id("office-result").textContent = "Демонстрационный результат готов для " + names.length + " файлов.";
    event("batch_done");
  });
  id("download").addEventListener("click", () => {
    try {
      const payload = "ПакетОфис — учебный отчёт\nФайлов в пакете: " + names.length + "\n\n" + replacement + "\n";
      const url = URL.createObjectURL(zipReport(payload));
      const link = document.createElement("a");
      link.download = "packet-office-demo.zip";
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!archiveSent) {
        archiveSent = true;
        event("zip_served");
      }
    } catch (error) {
      id("office-result").textContent = "Архив не удалось подготовить. Можно повторить загрузку.";
      event("zip_error");
    }
  });
  event("tool_view");
}

function zipReport(text) {
  const encoder = new TextEncoder();
  const fileName = encoder.encode("demo-report.txt");
  const content = encoder.encode(text);
  let crc = 0xffffffff;
  for (const byte of content) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  crc = (crc ^ 0xffffffff) >>> 0;
  const prepare = (length) => {
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    return { bytes, u16: (offset, value) => view.setUint16(offset, value, true), u32: (offset, value) => view.setUint32(offset, value, true) };
  };
  const entry = prepare(30 + fileName.length);
  entry.u32(0, 0x04034b50);
  entry.u16(4, 20);
  entry.u16(12, 0x0021);
  entry.u32(14, crc);
  entry.u32(18, content.length);
  entry.u32(22, content.length);
  entry.u16(26, fileName.length);
  entry.bytes.set(fileName, 30);

  const directory = prepare(46 + fileName.length);
  directory.u32(0, 0x02014b50);
  directory.u16(4, 20);
  directory.u16(6, 20);
  directory.u16(14, 0x0021);
  directory.u32(16, crc);
  directory.u32(20, content.length);
  directory.u32(24, content.length);
  directory.u16(28, fileName.length);
  directory.bytes.set(fileName, 46);

  const end = prepare(22);
  end.u32(0, 0x06054b50);
  end.u16(8, 1);
  end.u16(10, 1);
  end.u32(12, directory.bytes.length);
  end.u32(16, entry.bytes.length + content.length);
  return new Blob([entry.bytes, content, directory.bytes, end.bytes], { type: "application/zip" });
}
