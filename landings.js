"use strict";

const examples = {
  word: ["Приказ.docx","Документ Word","W","Отдел снабжения","Служба логистики"," передаёт экземпляры в архив."],
  excel: ["Реестр.xlsx","Текстовая ячейка Excel","X","I квартал 2026","II квартал 2026",""],
  slides: ["Брифинг.pptx","Текст на слайде PowerPoint","P","Набережная, 12","Садовая, 7",""]
};
const buttons = document.querySelectorAll("[data-format]");
let activeFormat = "word";
for (const button of buttons) {
  button.addEventListener("click", () => {
    activeFormat = button.dataset.format;
    const [name,type,letter,before,after,tail] = examples[activeFormat];
    for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
    const icon = id("format-icon");
    icon.className = "file-emblem " + activeFormat;
    icon.textContent = letter;
    id("sample-name").textContent = name;
    id("sample-kind").textContent = type;
    id("sample-old").textContent = before;
    id("sample-new").textContent = after;
    for (const element of document.querySelectorAll(".sample-tail")) element.textContent = tail;
  });
}
function openSample(key) {
  const values = examples[key];
  id("demo").click();
  id("find").value = values[3];
  id("replace").value = values[4];
  id("workbench").scrollIntoView({block:"start"});
  id("preview").focus({preventScroll:true});
  event("example_select");
}
for (const button of document.querySelectorAll("[data-preset]")) {
  const formats = {department:"word",period:"excel",address:"slides"};
  button.addEventListener("click", () => openSample(formats[button.dataset.preset]));
}
id("try-sample").addEventListener("click", () => openSample(activeFormat));
