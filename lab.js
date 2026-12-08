"use strict";

const project = document.body.dataset.project;
const tracking = window.labTracking || {};
const config = tracking.site && location.href.startsWith(tracking.site) ? tracking : {};
const id = (name) => document.getElementById(name);

function loadScript(url) {
  const script = document.createElement("script");
  script.async = true;
  script.src = url;
  document.head.append(script);
}

window.dataLayer = window.dataLayer || [];

const directAnalytics = !!config.ga4Direct && /^G-[A-Z0-9]+$/.test(config.ga4 || "");
if (directAnalytics) {
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", config.ga4, { send_page_view: true });
  loadScript("https://www.googletagmanager.com/gtag/js?id=" + config.ga4);
}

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

const vkEvent = {
  raid: "first_raid_start",
  office: "zip_served"
}[project];
const vkAnalytics = Boolean(vkEvent) && /^\d+$/.test(config.vk || "");
if (vkAnalytics) {
  window._tmr = window._tmr || [];
  window._tmr.push({ id: config.vk, type: "pageView", start: Date.now() });
  loadScript("https://top-fwz1.mail.ru/js/code.js");
}

const localDebug = new URLSearchParams(location.search).get("lab_debug") === "1";
let localEventLog;
if (localDebug) {
  const panel = document.createElement("details");
  panel.className = "lab-debug";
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
  if (directAnalytics) window.gtag("event", name, { demo_project: project });
  if (typeof window.ym === "function" && config.metrika) {
    window.ym(Number(config.metrika), "reachGoal", name, { demo_project: project });
  }
  if (vkAnalytics && name === vkEvent) {
    window._tmr.push({ type: "reachGoal", id: Number(config.vk), goal: name });
  }
}

if (project === "office") {
  let selected = [];
  let previewed = [];
  let output;
  let archived = false;
  let revision = 0;
  let busy = false;

  function resetResult(message) {
    revision++;
    previewed = [];
    id("file-inspector").hidden = true;
    id("preview-list").replaceChildren();
    output = undefined;
    id("process").disabled = true;
    id("download").hidden = true;
    id("office-result").textContent = message;
  }

  function setFiles(files, rejected = 0) {
    selected = files;
    id("preview").disabled = busy || !selected.length;
    resetResult(selected.length ? "Проверьте изменения через предпросмотр." : "Добавьте документы для обработки.");
    id("file-result").textContent = "Файлов в комплекте: " + selected.length + " из 10." +
      (rejected ? " Пропущено: " + rejected + " (формат, размер или лимит комплекта)." : "");
    const rows = selected.map((file, index) => {
      const row = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = file.name;
      const size = document.createElement("small");
      size.textContent = Math.ceil(file.size / 1024) + " КБ";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Убрать";
      remove.setAttribute("aria-label", "Убрать " + file.name);
      remove.addEventListener("click", () => setFiles(selected.filter((_, n) => n !== index)));
      row.append(name,size,remove);
      return row;
    });
    id("file-list").replaceChildren(...rows);
  }

  function addFiles(files, append = true) {
    if (!files.length) return;
    event("batch_upload_start");
    const previous = append ? selected : [];
    const accepted = Array.from(files).filter(file => /\.(docx|xlsx|pptx)$/i.test(file.name) && file.size <= 10_000_000).slice(0, 10 - previous.length);
    setFiles([...previous,...accepted], files.length - accepted.length);
    if (accepted.length) event("upload_validated");
  }

  function samples() {
    return officeSampleFiles.map(({name,content}) => new File([Uint8Array.from(atob(content), c => c.charCodeAt(0))],name));
  }
  id("demo").addEventListener("click", () => {
    id("files").value = "";
    id("find").value = "Отдел снабжения";
    id("replace").value = "Служба логистики";
    addFiles(samples(), false);
  });
  id("originals").addEventListener("click", async () => {
    const entries = [];
    for (const file of samples()) entries.push(storedEntry(file.name,new Uint8Array(await file.arrayBuffer())));
    saveArchive(writeZip(entries),"Исходный-комплект.zip");
    event("sample_download");
  });
  id("files").addEventListener("change", (ev) => { addFiles(ev.target.files); ev.target.value = ""; });
  const dropZone = id("upload-zone");
  for (const type of ["dragover","dragleave","drop"]) {
    dropZone.addEventListener(type, ev => {
      ev.preventDefault();
      dropZone.classList.toggle("is-dragging", type === "dragover");
      if (type === "drop") addFiles(ev.dataTransfer.files);
    });
  }
  for (const [name, key] of [["limits","limits_view"],["policy","policy_view"]]) {
    id(name).addEventListener("toggle", ev => { if (ev.target.open) event(key); });
  }
  for (const name of ["find","replace"]) {
    id(name).addEventListener("input", () => resetResult("Правило изменилось. Обнови предпросмотр."));
  }

  id("preview").addEventListener("click", async () => {
    if (busy) return;
    const search = id("find").value;
    if (!search.trim()) {
      resetResult("Введи текст для поиска.");
      return;
    }
    const replace = id("replace").value;
    resetResult("Проверяю документы…");
    const version = revision;
    busy = true;
    id("preview").disabled = true;
    const proposed = [];
    const errors = [];
    for (const file of selected) {
      try {
        proposed.push(await replaceDocument(file, search, replace));
      } catch {
        errors.push(file.name);
      }
    }
    busy = false;
    id("preview").disabled = !selected.length;
    if (version !== revision) return;
    const inspector = id("preview-list");
    for (const result of proposed) {
      const detail = document.createElement("details");
      const title = document.createElement("summary");
      title.textContent = result.name + " · замен: " + result.count;
      detail.append(title);
      if (!result.count) {
        const note = document.createElement("p"); note.textContent = "Совпадений нет. В итоговый ZIP этот файл не войдёт.";
        detail.append(note);
      }
      for (const [before,after] of result.snippets) {
        const pair = document.createElement("div");
        pair.className = "change-pair";
        for (const [label,text] of [["Было",before],["Стало",after]]) {
          const line = document.createElement("div");
          const key = document.createElement("b"); key.textContent = label;
          const value = document.createElement("span"); value.textContent = text || "Пустая строка";
          line.append(key,value); pair.append(line);
        }
        detail.append(pair);
      }
      if (result.snippets.length === 12) {
        const note = document.createElement("p"); note.textContent = "Показаны первые 12 фрагментов.";
        detail.append(note);
      }
      inspector.append(detail);
    }
    for (const name of errors) {
      const message = document.createElement("p");
      message.textContent = name + " · не удалось прочитать файл.";
      inspector.append(message);
    }
    id("file-inspector").hidden = false;
    previewed = proposed.filter(file => file.count > 0);
    const hits = previewed.reduce((sum, file) => sum + file.count, 0);
    if (!hits) {
      event("no_hits");
      id("office-result").textContent = errors.length
        ? "Часть документов не удалось прочитать: " + errors.join(", ")
        : "Совпадений нет.";
      if (errors.length) event("batch_error");
      return;
    }
    id("office-result").textContent = "Совпадений: " + hits + ". Файлов с изменениями: " + previewed.length +
      ". Фрагменты доступны ниже." + (errors.length ? " Не прочитано: " + errors.length + "." : "");
    id("process").disabled = false;
    event("preview_ready");
  });

  id("process").addEventListener("click", async () => {
    if (!previewed.length || busy) return;
    event("batch_start");
    const version = revision;
    busy = true;
    id("preview").disabled = true;
    id("process").disabled = true;
    try {
      const members = [];
      for (const [i, file] of previewed.entries()) {
        const name = "готово/" + (i + 1) + "-" + file.name.replace(/[\\/]/g, "_");
        members.push(storedEntry(name, new Uint8Array(await writeZip(file.entries).arrayBuffer())));
      }
      if (version !== revision) return;
      const report = previewed.map(file => file.name + " — замен: " + file.count).join("\n");
      members.push(storedEntry("report.txt", new TextEncoder().encode(report + "\n")));
      output = writeZip(members);
      archived = false;
      id("office-result").textContent = "Обработано документов: " + previewed.length + ".\n" + report;
      id("download").hidden = false;
      event("batch_done");
    } catch {
      id("office-result").textContent = "Архив не удалось подготовить.";
      event("batch_error");
    } finally {
      busy = false;
      id("preview").disabled = !selected.length;
    }
  });

  id("download").addEventListener("click", () => {
    if (!output) return;
    saveArchive(output,"packet-office.zip");
    if (!archived) {
      archived = true;
      event("zip_served");
    }
  });
  event("tool_view");
}

function saveArchive(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = name;
  link.href = url;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const nsWord = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const nsExcel = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const nsSlide = "http://schemas.openxmlformats.org/drawingml/2006/main";
const nsXml = "http://www.w3.org/XML/1998/namespace";

function storedEntry(name, content) {
  let crc = 0xffffffff;
  for (const byte of content) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return { name, content, crc: (crc ^ 0xffffffff) >>> 0, size: content.length, method: 0 };
}

function readZip(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const u32 = n => view.getUint32(n, true);
  const u16 = n => view.getUint16(n, true);
  const decoder = new TextDecoder();
  let end = bytes.length - 22;
  const min = Math.max(0, end - 65535);
  while (end >= min && !(u32(end) === 0x06054b50 && end + 22 + u16(end+20) === bytes.length)) end--;
  if (end < min || u16(end+4) !== 0 || u16(end+6) !== 0) throw new Error("Unsupported archive");
  const count = u16(end+10);
  let p = u32(end+16);
  if (count > 1600 || p + u32(end+12) !== end) throw new Error("Invalid archive");
  const members = [];
  for (let i = 0; i < count; i++) {
    if (p + 46 > end || u32(p) !== 0x02014b50 || (u16(p+8) & 1)) throw new Error("Encrypted or invalid archive");
    const method = u16(p+10);
    const packed = u32(p+20);
    const size = u32(p+24);
    const length = u16(p+28);
    const next = p + 46 + length + u16(p+30) + u16(p+32);
    const offset = u32(p+42);
    if (next > end || offset + 30 > end || u32(offset) !== 0x04034b50) throw new Error("Invalid directory");
    const start = offset + 30 + u16(offset+26) + u16(offset+28);
    if (start + packed > end || ![0,8].includes(method)) throw new Error("Unsupported member");
    const name = decoder.decode(bytes.subarray(p+46,p+46+length));
    members.push({name, method, size, crc:u32(p+16), content:bytes.subarray(start,start+packed)});
    p = next;
  }
  return members;
}

async function unpack(entry) {
  if (entry.size > 12_000_000) throw new Error("Part too large");
  if (entry.method === 0) return entry.content;
  const stream = new Blob([entry.content]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const data = new Uint8Array(entry.size);
  let at = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (at + value.length > data.length) throw new Error("Invalid part length");
      data.set(value, at);
      at += value.length;
    }
  } finally { await reader.cancel(); }
  if (at !== data.length) throw new Error("Invalid part length");
  return data;
}

async function replaceDocument(file, search, replacement) {
  const entries = readZip(await file.arrayBuffer());
  const extension = file.name.split(".").at(-1).toLowerCase();
  const scope = {
    docx: [/^word\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml$/,nsWord],
    xlsx: [/^xl\/(?:sharedStrings|worksheets\/sheet\d+)\.xml$/,nsExcel],
    pptx: [/^ppt\/slides\/slide\d+\.xml$/,nsSlide]
  };
  const [pattern, namespace] = scope[extension];
  if (!entries.some(entry => pattern.test(entry.name))) throw new Error("Unsupported document");
  let count = 0;
  const snippets = [];
  const parser = new DOMParser();
  const serialize = new XMLSerializer();
  for (const [i, entry] of entries.entries()) {
    if (!pattern.test(entry.name)) continue;
    const content = await unpack(entry);
    const decoder = (content[0] === 255 && content[1] === 254) ? new TextDecoder("utf-16le")
      : (content[0] === 254 && content[1] === 255) ? new TextDecoder("utf-16be") : new TextDecoder("utf-8",{fatal:true});
    const xml = parser.parseFromString(decoder.decode(content),"application/xml");
    if (xml.querySelector("parsererror")) throw new Error("Invalid XML");
    let changed = false;
    for (const node of xml.getElementsByTagNameNS(namespace,"t")) {
      const text = node.textContent;
      const pieces = text.split(search);
      if (pieces.length < 2) continue;
      const edited = pieces.join(replacement);
      node.textContent = edited;
      if (namespace === nsWord && /^\s|\s$/.test(edited)) node.setAttributeNS(nsXml,"xml:space","preserve");
      if (snippets.length < 12) {
        const start = Math.max(0, text.indexOf(search) - 48);
        const excerpt = value => (start ? "…" : "") + value.slice(start,start+190) + (value.length > start+190 ? "…" : "");
        snippets.push([excerpt(text),excerpt(edited)]);
      }
      count += pieces.length - 1;
      changed = true;
    }
    if (changed) entries[i] = storedEntry(entry.name,new TextEncoder().encode(serialize.serializeToString(xml)));
  }
  return { name: file.name, entries, count, snippets };
}

function writeZip(entries) {
  const encoder = new TextEncoder();
  const prepare = length => {
    const bytes = new Uint8Array(length);
    const view = new DataView(bytes.buffer);
    return {bytes,u16:(offset,value)=>view.setUint16(offset,value,true),u32:(offset,value)=>view.setUint32(offset,value,true)};
  };
  const body = [];
  const directory = [];
  let cursor = 0;
  let directoryLength = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const file = prepare(30 + name.length);
    file.u32(0,0x04034b50);
    file.u16(4,20);
    file.u16(6,0x0800);
    file.u16(8,entry.method);
    file.u16(12,0x0021);
    file.u32(14,entry.crc);
    file.u32(18,entry.content.length);
    file.u32(22,entry.size);
    file.u16(26,name.length);
    file.bytes.set(name,30);
    const desc = prepare(46 + name.length);
    desc.u32(0,0x02014b50);
    desc.u16(4,20);
    desc.u16(6,20);
    desc.u16(8,0x0800);
    desc.u16(10,entry.method);
    desc.u16(14,0x0021);
    desc.u32(16,entry.crc);
    desc.u32(20,entry.content.length);
    desc.u32(24,entry.size);
    desc.u16(28,name.length);
    desc.u32(42,cursor);
    desc.bytes.set(name,46);
    body.push(file.bytes, entry.content);
    directory.push(desc.bytes);
    cursor += file.bytes.length + entry.content.length;
    directoryLength += desc.bytes.length;
  }
  const end = prepare(22);
  end.u32(0,0x06054b50);
  end.u16(8,entries.length);
  end.u16(10,entries.length);
  end.u32(12,directoryLength);
  end.u32(16,cursor);
  return new Blob([...body,...directory,end.bytes],{type:"application/zip"});
}

function drawTerrain(radio = false) {
  const field = id("raid-terrain");
  if (!field) return;
  const ctx = field.getContext("2d");
  const width = field.width;
  const height = field.height;
  ctx.fillStyle = radio ? "#21333a" : "#26342a";
  ctx.fillRect(0,0,width,height);
  for (let i = 0; i < 13; i++) {
    ctx.beginPath();
    for (let x = 0; x <= width; x += 6) {
      const y = 31+i*38+32*Math.sin((x+i*16)/117)+18*Math.cos((x-i*29)/59)+11*Math.sin(x/29+i/3);
      if (!x) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.lineWidth = i%3===0 ? 2 : 1;
    ctx.strokeStyle = i%3===0 ? "#687c59" : "#4b5e43";
    ctx.stroke();
  }
  ctx.strokeStyle = "#8fa78832";
  ctx.lineWidth = 1;
  for(let x=45;x<width;x+=46){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}
  for(let y=42;y<height;y+=46){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
  const points = radio ? [[132,454],[184,343],[308,342],[454,291],[478,195],[652,161],[759,119]] : [[132,454],[235,389],[296,388],[454,291],[533,257],[655,257],[759,119]];
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.setLineDash([12,10]);
  ctx.strokeStyle = "#d9ec9e";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x,y] of [points[0],points[3],points.at(-1)]) {
    ctx.beginPath();
    ctx.arc(x,y,11,0,Math.PI*2);
    ctx.fillStyle = "#d9ec9e";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x,y,21,0,Math.PI*2);
    ctx.strokeStyle = "#d9ec9e99";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
drawTerrain();
