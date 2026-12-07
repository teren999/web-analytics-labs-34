"use strict";

const sectors = {
  depot: {
    name: "Трамвайное депо", image: "assets/route-depot.webp", effort: 2,
    locations: [
      ["Вход в сектор", "Платформа ведёт в ремонтный цех. Начни с ближнего тайника, если хочешь сохранить силы для выхода."],
      ["Ремонтная яма", "В шкафу у рельсов лежит путевой журнал. Кассета самописца спрятана дальше, под настилом."],
      ["Служебные ворота", "Через двор можно уйти коротким путём. Выход вдоль рельсов всегда стоит одно деление сил."]
    ],
    near: ["Путевой журнал", 25], far: ["Кассета самописца", 55], extra: ["Ключ диспетчера", 20]
  },
  radio: {
    name: "Радиопост «Север»", image: "assets/route-radio.webp", effort: 3,
    locations: [
      ["Лесная тропа", "Старт у края леса. До аппаратной ближе по просеке, дальний тайник находится у основания мачты."],
      ["Узел связи", "В аппаратной остался блок питания. У мачты можно найти архив рабочих частот."],
      ["Северная просека", "Короткий выход идёт через ограждение поста. По тропе вдоль леса можно уйти с одним делением сил."]
    ],
    near: ["Блок питания", 35], far: ["Архив частот", 80], extra: ["Катушка связи", 30]
  }
};
const equipment = {
  light: {name:"Походный фонарь", type:"Оптика / разведка", text:"Освещает спуск в дальний тайник. На разведку уходит на одно деление сил меньше.", capacity:2, exit:2},
  pack: {name:"Грузовой рюкзак", type:"Разгрузка / переноска", text:"Третье отделение позволяет последовательно обыскать оба тайника и забрать дополнительную находку, если хватит сил.", capacity:3, exit:2},
  beacon: {name:"Радиомаяк", type:"Связь / эвакуация", text:"Передаёт координаты на выходе. Короткий путь к эвакуации стоит одно деление сил.", capacity:2, exit:1}
};
let sectorKey = "depot";
let gearKey = "light";
let pinIndex = 0;
let run = null;
const runHistoryKey = "quick-raid-journal-v1";
let records = [];
try {
  const saved = JSON.parse(localStorage.getItem(runHistoryKey) || "[]");
  if (Array.isArray(saved)) records = saved.filter(row => row && sectors[row.sector] && typeof row.points === "number").slice(0,8);
} catch { /* Хранилище может быть отключено в приватном режиме. */ }

function markChoice(selector, key, value) {
  document.querySelectorAll(selector).forEach(button => button.setAttribute("aria-pressed", String(button.dataset[key] === value)));
}
function renderPin(index) {
  pinIndex = index;
  const keys = ["entry","cache","exit"];
  const [name, text] = sectors[sectorKey].locations[index];
  markChoice("[data-location]", "location", keys[index]);
  id("location-index").textContent = "Точка 0" + (index + 1) + " / 03";
  id("location-name").textContent = name;
  id("location-text").textContent = text;
}
for (const [index,pin] of [...document.querySelectorAll("[data-location]")].entries()) {
  pin.addEventListener("click", () => { renderPin(index); event("route_point_view"); });
}
document.querySelectorAll("[data-sector]").forEach(button => button.addEventListener("click", () => {
  sectorKey = button.dataset.sector;
  markChoice("[data-sector]", "sector", sectorKey);
  document.querySelectorAll("[data-sector]").forEach(el => {el.textContent = el.dataset.sector === sectorKey ? "Выбрано" : "Выбрать сектор";});
  id("map-sector-label").textContent = sectors[sectorKey].name;
  renderPin(pinIndex);
  drawTerrain(sectorKey === "radio");
  event("sector_select");
  if (!id("raid-stage").hidden && !run) lobby();
}));
document.querySelectorAll("[data-gear]").forEach(button => button.addEventListener("click", () => {
  gearKey = button.dataset.gear;
  const gear = equipment[gearKey];
  markChoice("[data-gear]", "gear", gearKey);
  id("gear-type").textContent = gear.type;
  id("gear-name").textContent = gear.name;
  id("gear-text").textContent = gear.text;
  id("gear-cap").textContent = gear.capacity + " находки";
  id("gear-exit").textContent = gear.exit === 1 ? "1 сила" : "2 силы";
  event("loadout_select");
  if (!id("raid-stage").hidden && !run) lobby();
}));

function renderJournal() {
  if (!records.length) return;
  const table = document.createElement("table");
  const head = table.createTHead().insertRow();
  for (const label of ["Сектор","Режим","Итог","Очки"]) {
    const th = document.createElement("th");
    th.scope = "col"; th.textContent = label; head.append(th);
  }
  const body = table.createTBody();
  for (const row of records) {
    const tr = body.insertRow();
    for (const value of [sectors[row.sector].name,row.training ? "Тренировка" : "Рейд",row.success ? "Эвакуация" : "Связь потеряна",String(row.points)]) tr.insertCell().textContent = value;
  }
  id("raid-history").replaceChildren(table);
}
function scene(title, note, actions) {
  const sector = sectors[run?.sector || sectorKey];
  id("raid-stage").hidden = false;
  id("mission-image").style.backgroundImage = 'url("' + sector.image + '")';
  id("mission-sector").textContent = sector.name;
  id("mission-mode").textContent = run ? (run.training ? "Тренировка" : "Обычный рейд") : "Игровой терминал";
  id("raid-title").textContent = title;
  id("raid-note").textContent = note;
  id("raid-meters").textContent = run ? "Силы " + run.energy + " / " + run.max + "   ·   Рюкзак " + run.loot.length + " / " + equipment[run.gear].capacity : "Комплект: " + equipment[gearKey].name;
  id("raid-actions").replaceChildren(...actions.map(([label,action]) => {
    const button = document.createElement("button");
    button.className = "primary"; button.type = "button"; button.textContent = label;
    button.addEventListener("click", action, { once:true }); return button;
  }));
}
function lobby() {
  scene("К выходу готов", "Выбран сектор «" + sectors[sectorKey].name + "». Для знакомства с маршрутом начни с тренировки.", [
    ["Тренировка", () => startRun(true)], ["Войти в очередь", queue]
  ]);
}
function queue() {
  event("queue_enter");
  scene("Окно выхода открыто", "Обычный рейд готов. После старта у тебя будет пять делений сил.", [["Начать рейд", () => startRun(false)],["Вернуться к подготовке",lobby]]);
}
function startRun(training) {
  const max = training ? 7 : 5;
  run = {sector:sectorKey, gear:gearKey, energy:max, max, training, loot:[], explored:[]};
  if (training) event("training_start");
  else {
    event("raid_start");
    let first = !records.some(row => !row.training);
    try {first = sessionStorage.getItem("lab_first_raid") !== "yes"; sessionStorage.setItem("lab_first_raid","yes");} catch { /* Журнал остаётся доступен в памяти. */ }
    if (first) event("first_raid_start");
  }
  searchArea();
}
function cost(kind) {
  return kind === "far" ? Math.max(1,sectors[run.sector].effort - (run.gear === "light" ? 1 : 0)) : 1;
}
function searchArea() {
  const sector = sectors[run.sector];
  const options = [];
  if (run.loot.length < equipment[run.gear].capacity) {
    for (const [kind,label] of [["near","Ближний тайник"],["far","Дальний тайник"],["extra","Боковой отсек"]]) {
      if (run.explored.includes(kind) || (kind === "extra" && run.explored.length === 0)) continue;
      const price = cost(kind);
      if (run.energy >= price) options.push([label + " · −" + price, () => {
        run.energy -= price; run.explored.push(kind);
        const item = sector[kind];
        scene(item[0], "Находка стоит " + item[1] + " очков при успешном выходе.", [["Забрать добычу", () => {
          run.loot.push(item); event("loot_collect"); searchArea();
        }],["Оставить находку",searchArea]]);
      }]);
    }
  }
  options.push(["К эвакуации",evacuation]);
  const loot = run.loot.map(item=>item[0]).join(", ");
  scene(run.explored.length ? "Проверка маршрута" : "Высадка", loot ? "В рюкзаке: " + loot + ". Оставь силы на обратный путь." : "Выбери тайник. Цифра рядом с названием показывает расход сил. Для выхода потребуется хотя бы одно деление.", options);
}
function evacuation() {
  const required = equipment[run.gear].exit;
  const options = [
    ["Вдоль тропы · −1", () => finish(1,0)],
    ["Короткий выход · −" + required, () => finish(required,15)]
  ];
  if (run.energy) options.push(["К тайникам",searchArea]);
  scene("Точка эвакуации","По тропе нужен запас в 1 силу. Короткий выход даёт 15 очков за сигнал с добычей. Если сил меньше стоимости выхода, связь будет потеряна.",options);
}
function finish(required, bonus) {
  const success = run.energy >= required;
  const points = success && run.loot.length ? run.loot.reduce((sum,item)=>sum+item[1],0) + bonus : 0;
  records.unshift({sector:run.sector, training:run.training, success, points});
  records = records.slice(0,8);
  try {localStorage.setItem(runHistoryKey,JSON.stringify(records));} catch { /* Записано в журнал этой вкладки. */ }
  if (run.training) {event(success ? "training_extract" : "training_failed");}
  else {event("raid_end"); event("results_view");}
  renderJournal();
  const result = success ? "Эвакуация успешна" : "Связь потеряна";
  const detail = success ? "Вынесено находок: " + run.loot.length + ". Очки за выход: " + points + "." : "Сил на этот выход не хватило. В следующий раз оставь запас или возьми радиомаяк.";
  run.energy = Math.max(0,run.energy-required);
  scene(result,detail,[["Войти в очередь",() => {run=null;queue();}],["Сменить сектор",() => {
    run=null; id("raid-stage").hidden = true; id("sectors").scrollIntoView();
  }]]);
  run=null;
}
function play() {
  event("play_click");
  if (!run) {event("game_ready"); lobby();}
  id("raid-stage").scrollIntoView({block:"start"});
  id("raid-title").setAttribute("tabindex","-1"); id("raid-title").focus({preventScroll:true});
}
id("play").addEventListener("click",play);
id("launch-loadout").addEventListener("click",play);
id("rules").addEventListener("toggle",ev=>{if(ev.target.open) event("rules_view");});
renderJournal();
event("landing_view");
