const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
const ids = Object.keys(subjects),
  levels = ["Не знаю", "Плохо", "Средне", "Выше среднего", "Отлично"],
  tabs = ["Главная", "Калькулятор", "Прогресс", "Профиль"];
const admissionIds = ids.filter((id) => id !== "mb");
const counted = () => state.ids.filter((id) => id !== "mb");
const maxScore = (id) => (id === "mb" ? 21 : 100);
const grade = (n) => (n >= 17 ? 5 : n >= 12 ? 4 : n >= 7 ? 3 : 2);
function ensureMath() {
  if (state.ids.includes("ma"))
    state.ids = state.ids.filter((id) => id !== "mb");
  else if (!state.ids.includes("mb")) state.ids.push("mb");
}
function basicSummary() {
  const n = forecast("mb").score;
  return (
    '<section><div class="row"><h3>Базовая математика</h3><strong>' +
    n +
    " / 21</strong></div><p>Прогноз оценки · " +
    grade(n) +
    " из 5. База не входит в сумму для поступления.</p></section>"
  );
}
let state = {
    name: "",
    ids: [],
    records: {},
    goals: [],
    target: 0,
    done: false,
  },
  db,
  page = "start",
  pos = 0,
  current,
  plan = {},
  draft,
  expanded = false;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const icon = (i) => icons[i],
  nameOf = (id) =>
    id === "mb"
      ? "Базовая математика"
      : subjects[id].name + (id === "ma" ? " · профиль" : "");
const rec = (id) =>
  (state.records[id] ??= { tests: [], skills: {}, min: subjects[id].min });
const sum = (a) => a.reduce((x, y) => x + y, 0),
  avg = (a) => sum(a) / a.length;
function forecast(id) {
  const { tests, skills } = rec(id),
    { weights } = subjects[id];
  const raw = Math.round(
    sum(weights.map((w, i) => (w * (skills[i] || 0)) / 4)),
  );
  const skill = secondary(id, raw, id === "is" ? "estimate" : "primary");
  let recent = tests.slice(-3).map((t) => t.score),
    mock = recent.length ? avg(recent) : null;
  return {
    raw,
    skill,
    mock,
    score:
      mock === null
        ? skill
        : Math.round(
            Object.values(skills).some(Boolean)
              ? 0.7 * mock + 0.3 * skill
              : mock,
          ),
  };
}
function save() {
  let tx = db.transaction("local", "readwrite");
  tx.objectStore("local").put(
    state,
    location.pathname.replace(/index\.html$/, ""),
  );
  tx.onabort = storageError;
}
function storageError() {
  alert(
    "Не удалось сохранить данные. Проверь свободное место и разрешение на хранение данных.",
  );
}
const openDB = indexedDB.open("impulse-ege", 1);
openDB.onupgradeneeded = () => openDB.result.createObjectStore("local");
openDB.onerror = storageError;
openDB.onsuccess = () => {
  db = openDB.result;
  let read = db
    .transaction("local")
    .objectStore("local")
    .get(location.pathname.replace(/index\.html$/, ""));
  read.onsuccess = () => {
    if (read.result) {
      state = read.result;
      ensureMath();
      save();
    }
    go(state.done ? 0 : "start");
  };
};
if ("serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(console.warn);
const button = (label, fn, cls = "secondary", attr = "") =>
  `<button type="button" class="${cls}" onclick="${fn}" ${attr}>${label}</button>`;
const next = (label = "Продолжить") =>
  `<button class="primary">${label}${icon("arrow-right")}</button>`;
const back = (fn) =>
  button(icon("arrow-left"), fn, "round", 'aria-label="Назад"');
const field = (key, label, value = "", min = 0, max = 100, required = false) =>
  `<label>${label}<input type="number" inputmode="numeric" id="${key}" min="${min}" max="${max}" value="${value}" placeholder="—" ${required ? "required" : ""}></label>`;
const brand = `<div class="brand">${icon("activity")}Импульс <small>ЕГЭ 2027</small></div>`;
const brain =
  '<canvas aria-label="3D-мозг. Вращай пальцем или мышью. Двойное касание сбрасывает ракурс."></canvas>';
function go(p, id) {
  page = p;
  current = id;
  dialog.close();
  render();
  scrollTo(0, 0);
}
const topbar = (title, fn, extra = "") =>
  `<div class="row">${fn ? back(fn) : ""}<h2>${title}</h2>${extra}</div>`;
function render() {
  const setup = !state.done,
    first = page === "start";
  let body =
    first || page === "edit"
      ? personal()
      : page === "tests"
        ? tests()
        : page === "skills"
          ? skills()
          : page === "goals"
            ? goals()
            : page === 0
              ? home()
              : page === 1
                ? calculator()
                : page === 2
                  ? progress()
                  : page === "detail"
                    ? detail()
                    : profile();
  main.className = first ? "welcome" : setup ? "setup" : "app";
  main.innerHTML = `${first ? `<aside>${brand}${brain}</aside>` : ""}<article>${setup ? `<header>${first ? "" : brand}<div class="steps">${[1, 2, 3].map((i) => `<i class="${i <= (first ? 1 : page === "goals" ? 3 : 2) ? "on" : ""}"></i>`).join("")}</div></header>` : ""}${body}</article>${setup ? "" : `<nav>${tabs.map((t, i) => button(icon(["house", "calculator", "chart-no-axes-column", "user-round"][i]) + t, `go(${i})`, page === i || (i === 2 && page === "detail") || (i === 3 && typeof page === "string" && page !== "detail") ? "active" : "")).join("")}</nav>`}`;
  if ($("canvas"))
    animate(
      $("canvas"),
      first
        ? 0.55
        : avg(state.ids.map((id) => forecast(id).score / maxScore(id))),
    );
}
function personal() {
  const options = [
    "ma",
    "mb",
    ...ids.filter((id) => id !== "ma" && id !== "mb"),
  ];
  return `${state.done ? topbar("Мои данные", "go(3)") : "<h1>Давай знакомиться</h1><p>Настроим подготовку к ЕГЭ под тебя.</p>"}
<form onsubmit="start(event)">
<label>Твоё имя<div class="input">${icon("user-round")}<input id="username" autocomplete="given-name" maxlength="32" value="${esc(state.name)}" placeholder="Введи имя" required pattern=".*\\S.*"></div></label>
<div class="row"><h3>Какие предметы сдаёшь?</h3><small id="count">${state.ids.length || 1} из 15</small></div>
<div class="grid">${options
    .map((id, i) => {
      let s = subjects[id];
      return `${id === "aya" ? "</div><details " + (state.ids.some((x) => x.length === 3 && x !== "inf") ? "open" : "") + "><summary>Иностранные языки" + icon("chevron-down") + '</summary><div class="grid">' : ""}<label style="--c:${s.color}" class="choice"><input type="checkbox" name="subject" value="${id}" onchange="countSelected(this)" ${(id === "mb" ? !state.ids.includes("ma") : state.ids.includes(id)) ? "checked" : ""}>${icon(s.icon)}<span>${s.name}${id === "ma" ? "<small>Профиль</small>" : id === "mb" ? "<small>База</small>" : ""}</span><b>${icon("check")}</b></label>`;
    })
    .join("")}</div></details>
<div id="error" role="alert"></div>${next(state.done ? "Сохранить" : "Продолжить")}</form>`;
}
function selected() {
  return [...document.querySelectorAll("[name=subject]:checked")].map(
    (x) => x.value,
  );
}
function countSelected(el) {
  if (el.value === "ma" || el.value === "mb") {
    let profile = $("[name=subject][value=ma]"),
      basic = $("[name=subject][value=mb]");
    if (el === basic && basic.checked) profile.checked = false;
    basic.checked = !profile.checked;
  }
  $("#count").textContent = selected().length + " из 15";
  $("#error").textContent = "";
}
function start(e) {
  e.preventDefault();
  if (!selected().length) {
    $("#error").textContent = "Выбери хотя бы один предмет";
    return;
  }
  state.name = $("#username").value.trim();
  state.ids = selected();
  state.ids.forEach(rec);
  plan = {};
  save();
  pos = 0;
  go(state.done ? 3 : "tests", state.ids[0]);
}
// Table 6 applies directly to 2026 papers. The 2027 history paper has one extra primary point.
const rawMax = (id) => sum(subjects[id].weights);
const tableMax = (id) => scales[id].length - 1;
function secondary(id, points, mode = "primary") {
  if (id === "mb" || mode === "secondary") return points;
  const index =
    mode === "estimate"
      ? Math.round((points * tableMax(id)) / rawMax(id))
      : points;
  return scales[id][index];
}
function scoreNote() {
  if (current === "mb")
    return "<p>Введи число верных ответов от 0 до 21. За каждое задание дают 1 балл.</p>";
  return `<p class="scoreNote">Перевод по <a href="https://obrnadzor.gov.ru/wp-content/uploads/2026/04/tabliczy-sootvetstviya-pervichnyh-i-testovyh-ballov-ege.pdf" target="_blank" rel="noopener">шкале 2026 года</a>. Для ЕГЭ 2027 это ориентир.${current === "is" ? " Для варианта из 43 баллов пересчитываем результат на 42 с округлением, затем применяем шкалу." : ""}</p>`;
}
function scoreField(key, title, t, required = false) {
  if (current === "mb") return field(key, title, t?.score, 0, 21, required);
  const mode = t?.mode || "secondary",
    v = t?.primary ?? t?.score ?? "";
  const options = [
    ["secondary", "Вторичные · 100"],
    ["primary", "Первичные · " + tableMax(current)],
  ];
  if (current === "is") options.push(["estimate", "Первичные · 43 ≈"]);
  return `<div class="scoreField" oninput="previewScore('${key}')" onchange="previewScore('${key}')"><div class="row"><label for="${key}">${title}</label><output id="out${key}">${mode === "secondary" ? "" : scoreLabel(mode, t.score)}</output></div><div class="entry"><select id="mode${key}" aria-label="Тип баллов · ${title}">${options.map(([m, l]) => `<option value="${m}" ${mode === m ? "selected" : ""}>${l}</option>`).join("")}</select><input id="${key}" type="number" inputmode="numeric" placeholder="—" min="0" max="${limitFor(mode)}" value="${v}" ${required ? "required" : ""}></div></div>`;
}
function limitFor(mode) {
  return mode === "secondary"
    ? 100
    : mode === "estimate"
      ? rawMax(current)
      : tableMax(current);
}
function scoreLabel(mode, value) {
  return (mode === "estimate" ? "≈ " : "→ ") + value + " из 100";
}
function previewScore(key) {
  const el = $("#" + key),
    mode = $("#mode" + key).value;
  el.max = limitFor(mode);
  $("#out" + key).textContent =
    el.value === ""
      ? ""
      : !el.validity.valid
        ? "От 0 до " + el.max
        : mode === "secondary"
          ? ""
          : scoreLabel(mode, secondary(current, +el.value, mode));
}
function readScore(key) {
  const v = +$("#" + key).value,
    mode = $("#mode" + key)?.value || "secondary";
  if (mode === "secondary") return { score: v };
  return { mode, primary: v, score: secondary(current, v, mode) };
}
function validConversion(id, t) {
  if (t.mode === undefined && t.primary === undefined) return true;
  if (
    id === "mb" ||
    !(t.mode === "primary" || (id === "is" && t.mode === "estimate"))
  )
    return false;
  return (
    Number.isInteger(t.primary) &&
    t.primary >= 0 &&
    t.primary <= (t.mode === "primary" ? tableMax(id) : rawMax(id)) &&
    secondary(id, t.primary, t.mode) === t.score
  );
}

function tests() {
  let t = rec(current).tests;
  return (
    topbar("Пробники", pos ? `go('skills',state.ids[--pos])` : "go('start')") +
    `<h1>${nameOf(current)}</h1><small>Предмет ${pos + 1} из ${state.ids.length}</small><p>Введи от одного до трёх результатов по порядку, начиная с самого раннего.</p><form onsubmit="keepTests(event)"><div class="scoreList">${[0, 1, 2].map((i) => scoreField("t" + i, "Пробник " + (i + 1), t[i])).join("")}</div>${scoreNote()}${next()}${button("Не писал пробники", "noTests()", "link")}</form>`
  );
}
function keepTests(e) {
  e.preventDefault();
  let values = ["t0", "t1", "t2"]
    .filter((k) => $("#" + k).value !== "")
    .map(readScore);
  if (!values.length) return noTests();
  rec(current).tests = values;
  save();
  go("skills", current);
}
function noTests() {
  rec(current).tests = [];
  save();
  go("skills", current);
}
function skills() {
  return (
    topbar(nameOf(current), "go('tests',current)") +
    "<h1>Как решаешь задания?</h1>" +
    ratings() +
    `<div class="sticky">${button(pos === state.ids.length - 1 ? "К выбору вуза" : "Следующий предмет", "advance()", "primary")}</div>`
  );
}
function advance() {
  if (pos + 1 < state.ids.length) go("tests", state.ids[++pos]);
  else editGoals();
}
function ratings() {
  return `<p>Выбери уровень для каждого задания. Пропущенные останутся на «Не знаю».</p><div class="legend">${levels.map((l, i) => `<small>${i + 1} · ${l}</small>`).join("")}</div>${subjects[current].tasks.map((t, i) => `<section id="r${i}" class="task">${rating(i)}</section>`).join("")}`;
}
function rating(i) {
  let v = rec(current).skills[i] || 0,
    t = subjects[current].tasks[i];
  return `<div class="row">${button(`№ ${i + 1} · ${t} ${icon("info")}`, `example(${i})`, "info")}<small>${levels[v]}</small></div><div class="dots">${levels.map((l, k) => button("<i></i>", `rate(${i},${k})`, k === v ? "chosen" : k < v ? "filled" : "", `aria-label="№ ${i + 1} · ${l}" aria-pressed="${k === v}"`)).join("")}</div>`;
}
function rate(i, k) {
  rec(current).skills[i] = k;
  plan = {};
  save();
  $("#r" + i).innerHTML = rating(i);
  if ($("#insight")) $("#insight").innerHTML = insight();
}
function modal(html) {
  dialog.innerHTML =
    button(icon("x"), "dialog.close()", "round close", 'aria-label="Закрыть"') +
    html;
  dialog.showModal();
}
function example(i) {
  let s = subjects[current];
  modal(
    `<small>${nameOf(current)} · № ${i + 1}</small><h2>${s.tasks[i]}</h2><p>В архиве ФИПИ открой демоверсию 2027 года и найди задание № ${i + 1}.${current === "ma" ? " Выбери профильный уровень." : current === "mb" ? " Выбери базовый уровень." : ""}${current.endsWith("ya") && i >= (current === "kya" ? 29 : 38) ? " Устная часть, № " + (i - (current === "kya" ? 28 : 37)) + "." : ""}</p><a class="primary" href="${s.url}" target="_blank" rel="noopener">Скачать пример · ZIP ${icon("download")}</a>`,
  );
}
function editGoals() {
  draft = structuredClone(state.goals);
  if (!draft.length) draft.push({});
  go("goals");
}
function exitGoals() {
  if (!state.done) {
    state.done = true;
    save();
    go(0);
  } else go(3);
}
function goals() {
  return (
    topbar(
      "Цели поступления",
      state.done ? "go(3)" : "go('skills',state.ids[pos])",
      button(icon("x"), "exitGoals()", "round", 'aria-label="Закрыть"'),
    ) +
    `<p>Добавь до пяти вузов. Укажи проходные баллы хотя бы для одной формы обучения. Основную цель можно выбрать на главной.</p><form onsubmit="keepGoals(event)"><div id="unis">${draft.map(uni).join("")}</div>${button(icon("plus") + "Добавить вуз", "moreUni()", "secondary", 'id="more" ' + (draft.length === 5 ? "hidden" : ""))}${next(state.done ? "Сохранить" : "На главную")}${state.done ? "" : button("Пропустить", "exitGoals()", "link")}</form>`
  );
}
function uni(g, i) {
  return `<section class="uni"><div class="row"><label>Название вуза<input required maxlength="60" pattern=".*\\S.*" placeholder="Например, МГУ" value="${esc(g.name || "")}"></label>${button(icon("trash-2"), "removeUni(this)", "round", 'aria-label="Удалить вуз"')}</div><div class="fields">${field("paid" + i, "Платное", g.paid, 1, 1500)}${field("free" + i, "Бюджет", g.free, 1, 1500)}</div></section>`;
}
function moreUni() {
  $("#unis").insertAdjacentHTML("beforeend", uni({}, Date.now()));
  $("#more").hidden = $("#unis").children.length >= 5;
}
function removeUni(b) {
  b.closest("section").remove();
  $("#more").hidden = false;
}
function keepGoals(e) {
  e.preventDefault();
  let a = [];
  for (let el of document.querySelectorAll(".uni")) {
    let [n, p, f] = el.querySelectorAll("input");
    if (!p.value && !f.value) return alert("Введи баллы или удали пустой вуз.");
    a.push({ name: n.value.trim(), paid: p.value, free: f.value });
  }
  state.goals = a;
  state.target = 0;
  save();
  let was = state.done;
  state.done = true;
  save();
  go(was ? 3 : 0);
}
function targets() {
  return state.goals.flatMap((g) =>
    ["free", "paid"]
      .filter((k) => g[k])
      .map((k) => ({
        name: g.name + " · " + (k === "paid" ? "платное" : "бюджет"),
        value: +g[k],
      })),
  );
}
function target() {
  return (
    targets()[state.target] || {
      name: "Максимум",
      value: 100 * counted().length,
    }
  );
}
function home() {
  let total = sum(counted().map((id) => forecast(id).score)),
    gap = target().value - total,
    low = counted().filter((id) => forecast(id).score < rec(id).min);
  let msg = !counted().length
    ? "Базовая математика"
    : !total
      ? "Начало пути"
      : low.length
        ? "Есть предметы ниже порога"
        : !state.goals.length
          ? "Твой прогноз"
          : gap <= 0
            ? "Цель достигнута по прогнозу"
            : gap <= 15
              ? "Ты близко к цели"
              : "До цели ещё " + gap + " б.";
  return `<div class="row">${brand}${button(icon("settings"), "go(3)", "round", 'aria-label="Настройки"')}</div><div class="center"><p>Привет, ${esc(state.name)}!</p><h2>${msg}</h2>${brain}${counted().length ? `<small>Суммарный прогноз</small><div class="total">${total} <span>/ ${target().value}</span></div>${button(esc(target().name) + icon("chevron-down"), "chooseTarget()", "target")}` : basicSummary()}</div><div class="cards" style="--n:${Math.min(3, state.ids.length)}">${state.ids.map((id) => button(`<strong>${forecast(id).score}${id === "mb" ? " / 21" : ""}</strong>${id === "mb" ? "Математика · база" : subjects[id].name}`, `go('detail','${id}')`, "card", `style="--c:${subjects[id].color}"`)).join("")}</div>${state.ids.includes("mb") && counted().length ? basicSummary() : ""}${low.length && total ? "<p>Ниже порога в калькуляторе — " + low.map((id) => subjects[id].name).join(", ") + ".</p>" : ""}`;
}
function chooseTarget() {
  modal(
    "<h2>Моя цель</h2>" +
      targets()
        .map((g, i) =>
          button(
            esc(g.name) + " · " + g.value,
            `state.target=${i};plan={};save();go(0)`,
          ),
        )
        .join("") +
      button("Настроить вузы", "editGoals()", "primary"),
  );
}

const keys = () => Object.keys(plan);
const floor = () => sum(keys().map((id) => rec(id).min));
const base = (id) => forecast(id).mock ?? forecast(id).score;
function slider(id, v, min, max, title, color) {
  return `<section style="--c:${color}"><div class="row"><h3>${title}</h3><strong id="v${id}">${v}</strong></div><input type="range" aria-label="${title}" id="s${id}" oninput="adjust('${id}',+this.value)" min="${min}" max="${max}" value="${v}" style="--pct:${(100 * (v - min)) / (max - min)}%"><div class="row"><small>${min}</small><small>${max}</small></div></section>`;
}
function calculator() {
  if (!keys().length) {
    counted().forEach(
      (id) => (plan[id] = Math.max(rec(id).min, Math.round(base(id)))),
    );
    if (!keys().length)
      return (
        "<h1>Калькулятор</h1>" +
        basicSummary() +
        button("Добавить предмет", "extra()")
      );
    if (state.goals.length) distribute(target().value);
  }
  return `<h1>Калькулятор</h1><p>Меняй сумму или баллы предметов. Прогноз и пробники сохранятся без изменений.</p>${slider("all", sum(Object.values(plan)), floor(), 100 * keys().length, "Для поступления", "#b897ff")}<p id="gap">${gapText()}</p>${keys()
    .map((id) =>
      slider(id, plan[id], rec(id).min, 100, nameOf(id), subjects[id].color),
    )
    .join(
      "",
    )}${keys().length < admissionIds.length ? button(icon("plus") + "Добавить предмет", "extra()") : ""}${button("Сбросить расчёт", "plan={};render()", "link")}`;
}
function extra() {
  modal(
    "<h2>Добавить в расчёт</h2>" +
      admissionIds
        .filter((id) => !(id in plan))
        .map((id) =>
          button(
            nameOf(id),
            `plan['${id}']=rec('${id}').min;dialog.close();render()`,
          ),
        )
        .join(""),
  );
}
function distribute(total) {
  let list = keys(),
    rest = Math.min(list.length * 100, Math.max(total, floor())) - floor();
  let mean = avg(list.map(base));
  list.forEach((id) => (plan[id] = rec(id).min));
  while (rest-- > 0) {
    let best = list
      .filter((id) => plan[id] < 100)
      .sort(
        (a, b) =>
          plan[a] - 0.6 * (base(a) - mean) - (plan[b] - 0.6 * (base(b) - mean)),
      )[0];
    plan[best]++;
  }
}
function gapText() {
  let gap = target().value - sum(Object.values(plan));
  return !state.goals.length
    ? "Пороги можно изменить в профиле."
    : esc(target().name) +
        " · " +
        target().value +
        " б. " +
        (gap > 0 ? "Не хватает " + gap + " б." : "Суммы достаточно.");
}
function adjust(id, n) {
  if (id === "all") distribute(n);
  else plan[id] = n;
  for (let [k, v] of Object.entries({
    ...plan,
    all: sum(Object.values(plan)),
  })) {
    let el = $("#s" + k);
    el.value = v;
    el.style.setProperty(
      "--pct",
      (100 * (v - el.min)) / (el.max - el.min) + "%",
    );
    $("#v" + k).textContent = v;
  }
  $("#gap").innerHTML = gapText();
}
function progress() {
  return (
    "<h1>Прогресс</h1><p>Выбери предмет, чтобы посмотреть рекомендации и обновить результаты.</p>" +
    state.ids
      .map((id) => {
        let s = subjects[id];
        return button(
          `${icon(s.icon)}<span>${nameOf(id)}<small>Пробников · ${rec(id).tests.length}</small></span><strong>${forecast(id).score}${id === "mb" ? " / 21" : ""}</strong>${icon("chevron-right")}`,
          `go('detail','${id}')`,
          "subject",
          `style="--c:${s.color}"`,
        );
      })
      .join("")
  );
}
function detail() {
  return (
    topbar(nameOf(current), "go(2)") +
    '<div id="insight">' +
    insight() +
    "</div><h2>Задания</h2>" +
    ratings()
  );
}
function insight() {
  let { tasks, quick, weights } = subjects[current],
    { skills, tests } = rec(current),
    { raw, score, skill, mock } = forecast(current);
  let all = tasks.map((t, i) => i),
    train = all
      .filter((i) => skills[i] > 0 && skills[i] < 4)
      .sort(
        (a, b) => weights[b] * (4 - skills[b]) - weights[a] * (4 - skills[a]),
      ),
    learn = quick
      .map((n) => n - 1)
      .concat(all.filter((i) => !quick.includes(i + 1)))
      .filter((i) => !skills[i]);
  let tip = (a, title) =>
    a.length
      ? `<h3>${title}</h3>` +
        a
          .slice(0, 2)
          .map((i) =>
            button(
              `№ ${i + 1} · ${tasks[i]} ${icon("arrow-down")}`,
              `document.getElementById('r${i}').scrollIntoView({block:'center'})`,
              "tip",
            ),
          )
          .join("")
      : "";
  return `<section class="tips"><small>${icon("sparkles")} Рекомендации</small>${tip(train, "Потренируй ещё") + tip(learn, quick.includes(learn[0] + 1) ? "Начни с коротких заданий" : "Что изучить дальше") || "<p>Все задания на «Отлично». Реши вариант на время.</p>"}</section><h2>Пробники</h2>${tests.length ? `<section class="history">${tests.map((t, i) => `<div class="row"><small>№ ${i + 1} ${t.date || ""}</small><b>${t.primary != null ? t.primary + (t.mode === "estimate" ? " ≈ " : " → ") : ""}${t.score}${current === "mb" ? " / 21 · оценка " + grade(t.score) : " б."}</b>${button(icon("pencil"), `testModal(${i})`, "round", 'aria-label="Изменить результат"')}</div>`).join("")}</section>` : "<p>Здесь появятся твои результаты.</p>"}${button(icon("plus") + "Добавить результат", "testModal()")}<section><div class="row"><h3>Прогноз на ЕГЭ</h3><strong>${score}${current === "mb" ? " / 21" : ""}</strong></div><p>${current === "mb" ? "Прогноз оценки · " + grade(score) + " из 5<br>" : ""}По навыкам · ${current === "mb" ? "" : raw + " из " + rawMax(current) + (current === "is" ? " ≈ " : " → ")}${skill} из ${maxScore(current)}<br>Среднее последних пробников · ${mock === null ? "—" : +mock.toFixed(1)}</p>${current === "mb" ? "" : scoreNote()}<details><summary>Как считается прогноз? ${icon("chevron-down")}</summary><p>Уровни дают 0, 25, 50, 75 или 100% веса задания. Веса ориентировочно соответствуют первичным баллам. ${current === "mb" ? "Каждое задание весит 1 балл. Округляем сумму до целого. Для прогноза используем шкалу 2026 года. От 0 до 6 — оценка 2, от 7 до 11 — 3, от 12 до 16 — 4, от 17 до 21 — 5." : "Округляем сумму первичных баллов до целого и переводим во вторичные по таблице предмета. Готовые вторичные баллы пробников используем без пересчёта."}</p><p>Если есть пробники и хотя бы один навык выше нуля, берём 70% среднего за последние три попытки и 30% оценки навыков. Иначе используем доступный показатель. Итоговый прогноз может оказаться между значениями шкалы.</p></details></section>`;
}
function testModal(i = rec(current).tests.length) {
  let t = rec(current).tests[i];
  modal(
    `<h2>${t ? "Изменить результат" : "Новый пробник"}</h2><form onsubmit="updateTest(event,${i})">${scoreField("result", current === "mb" ? "Верных ответов из 21" : "Результат", t, true)}${scoreNote()}${next("Сохранить")}${t ? button("Удалить результат", `if(confirm('Удалить результат?'))updateTest(event,${i},true)`, "link") : ""}</form>`,
  );
}
function updateTest(e, i, remove = false) {
  e.preventDefault();
  let a = rec(current).tests;
  if (remove) a.splice(i, 1);
  else
    a[i] = {
      date: a[i] ? a[i].date : new Date().toLocaleDateString("ru-RU"),
      ...readScore("result"),
    };
  save();
  plan = {};
  dialog.close();
  $("#insight").innerHTML = insight();
}
function profile() {
  return `<h1>Профиль</h1><div class="row"><h2>${esc(state.name)}</h2>${button(icon("pencil"), "go('edit')", "round", 'aria-label="Редактировать"')}</div><p>${state.ids.map(nameOf).join(", ")}</p>${button("Имя и предметы", "go('edit')")}${button("Мои вузы · " + state.goals.length, "editGoals()")}${button("Пороги калькулятора", "limits()")}<section><label class="row">Анимация мозга<input type="checkbox" ${state.still ? "" : "checked"} onchange="state.still=!this.checked;save()"></label></section><h2>Мои данные</h2><p>Данные хранятся только в этом браузере или установленном приложении. Сохрани копию перед удалением или сменой устройства.</p>${button(icon("download") + "Скачать копию", "backup()")}<label class="secondary">Восстановить из файла<input hidden type="file" accept=".json" onchange="restore(this.files[0])"></label><p>Материалы · <a href="https://fipi.ru/ege/demoversii-specifikacii-kodifikatory" target="_blank">Демоверсии ФИПИ</a><br>3D-модель © Nevit Dilmen · <a href="LICENSE-brain.txt" target="_blank">CC BY-SA 3.0</a></p>`;
}
function limits() {
  modal(
    `<h2>Пороги</h2><p>Стартовые значения — ориентир по <a target="_blank" href="https://www.interfax.ru/russia/1124657">проекту Минобрнауки</a>. Уточни требования своего вуза.</p><form onsubmit="applyLimits(event)">${admissionIds.map((id) => field("m" + id, nameOf(id), rec(id).min, 0, 99, true)).join("")}${next("Сохранить")}</form>`,
  );
}
function applyLimits(e) {
  e.preventDefault();
  admissionIds.forEach((id) => (rec(id).min = +$("#m" + id).value));
  plan = {};
  save();
  dialog.close();
}
function backup() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(state)], { type: "application/json" }),
  );
  a.download = "impulse.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
async function restore(file) {
  if (!file) return;
  try {
    let data = JSON.parse(await file.text()),
      num = (v, max = 100) => Number.isInteger(v) && v >= 0 && v <= max;
    if (
      data.done !== true ||
      typeof data.name !== "string" ||
      !Array.isArray(data.ids) ||
      !data.ids.length ||
      new Set(data.ids).size !== data.ids.length ||
      !data.ids.every((id) => ids.includes(id)) ||
      !Array.isArray(data.goals) ||
      data.goals.length > 5 ||
      !data.goals.every(
        (g) =>
          typeof g.name === "string" &&
          [g.free, g.paid].every(
            (v) => typeof v === "string" && /^\d{0,4}$/.test(v),
          ),
      ) ||
      !num(data.target, 9) ||
      !data.records ||
      Array.isArray(data.records) ||
      typeof data.records !== "object"
    )
      throw Error();
    for (let [id, r] of Object.entries(data.records))
      if (
        !ids.includes(id) ||
        !num(r.min, 99) ||
        !Array.isArray(r.tests) ||
        !r.tests.every(
          (t) =>
            num(t.score, maxScore(id)) &&
            validConversion(id, t) &&
            (!t.date ||
              (typeof t.date === "string" && /^[\d. /-]+$/.test(t.date))),
        ) ||
        typeof r.skills !== "object" ||
        !Object.values(r.skills).every((v) => num(v, 4))
      )
        throw Error();
    if (confirm("Заменить текущие данные копией?")) {
      state = data;
      ensureMath();
      plan = {};
      save();
      go(0);
    }
  } catch {
    alert("Не удалось прочитать копию Импульса.");
  }
}
