"use strict";

const cards = [...document.querySelectorAll(".meal-card")];
const meals = new Map(cards.map((card) => [
  card.dataset.id,
  {
    name: card.querySelector("h3").textContent,
    names: { en: card.dataset.nameEn, ko: card.dataset.nameKo },
    priceCents: Number(card.dataset.priceCents),
  },
]));
const storageKey = "ongi-table-cart-v1";
const dialog = document.querySelector("#cart");
const items = document.querySelector("#cart-items");
const toast = document.querySelector("#toast");
const isEnglish = document.documentElement.lang === "en";
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const copy = isEnglish ? {
  decrease: (name) => "Decrease quantity of " + name,
  increase: (name) => "Increase quantity of " + name,
  added: (name) => name + " added to your cart.",
  limit: "You can add up to 99 of this item.",
  unavailable: "Browser storage is unavailable. Your cart will only be kept on this page.",
} : {
  decrease: (name) => name + " 수량 줄이기",
  increase: (name) => name + " 수량 늘리기",
  added: (name) => name + "을 장바구니에 담았어요.",
  limit: "이 상품은 99개까지 담을 수 있어요.",
  unavailable: "브라우저 저장을 사용할 수 없습니다. 현재 페이지에서만 장바구니가 유지됩니다.",
};
const maxQuantity = 99;
let quantities = new Map();
const unselected = new Set();
const selectCart = document.querySelector("#select-cart");
const removeSelected = document.querySelector("#remove-selected");
const prepareOrder = document.querySelector("#prepare-order");
let toastTimer;

function restoreCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {};
    quantities = new Map([...meals.keys()]
      .filter((id) => Number.isInteger(saved[id]) && saved[id] > 0)
      .map((id) => [id, Math.min(saved[id], maxQuantity)]));
  } catch {
    quantities = new Map();
  }
}

function formatPrice(cents) {
  return currency.format(cents / 100);
}

function notify(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = window.setTimeout(() => { toast.textContent = ""; }, 2600);
}

function quantityButton(id, label, symbol, delta) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = symbol;
  button.setAttribute("aria-label", label);
  button.dataset.id = id;
  button.dataset.delta = delta;
  return button;
}

function renderCart() {
  let count = 0;
  let total = 0;
  items.replaceChildren();
  for (const [id, quantity] of quantities) {
    const meal = meals.get(id);
    count += quantity;
    if (!unselected.has(id)) total += meal.priceCents * quantity;
    const row = document.createElement("li");
    row.className = "cart-row";
    const description = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = meal.name;
    const price = document.createElement("small");
    price.textContent = formatPrice(meal.priceCents * quantity);
    description.append(name, price);
    const controls = document.createElement("div");
    controls.className = "quantity";
    const value = document.createElement("span");
    value.textContent = quantity;
    const decrease = quantityButton(id, copy.decrease(meal.name), "−", -1);
    const increase = quantityButton(id, copy.increase(meal.name), "+", 1);
    increase.disabled = quantity >= maxQuantity;
    controls.append(decrease, value, increase);
    const selection = document.createElement("label");
    selection.className = "cart-selection";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = !unselected.has(id);
    checkbox.dataset.selection = id;
    selection.append(checkbox, description);
    row.append(selection, controls);
    items.append(row);
  }
  document.querySelector("#empty-cart").hidden = count > 0;
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#cart-total").textContent = formatPrice(total);
  const selected = [...quantities.keys()].filter((id) => !unselected.has(id)).length;
  selectCart.checked = selected > 0 && selected === quantities.size;
  selectCart.indeterminate = selected > 0 && selected < quantities.size;
  selectCart.disabled = quantities.size === 0;
  removeSelected.disabled = prepareOrder.disabled = selected === 0;
}

function changeQuantity(id, delta) {
  const current = quantities.get(id) ?? 0;
  const next = Math.max(0, Math.min(maxQuantity, current + delta));
  if (current === next) return false;
  if (next === 0) {
    quantities.delete(id);
    unselected.delete(id);
  }
  else quantities.set(id, next);
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(quantities)));
  } catch {
    document.querySelector(".demo-note").textContent = copy.unavailable;
  }
  renderCart();
  return true;
}

function addMeal(id) {
  const added = changeQuantity(id, 1);
  notify(added ? copy.added(meals.get(id).name) : copy.limit);
}

function updateLanguageLinks() {
  const hash = window.location.hash;
  document.querySelector('.language a[hreflang="ko"]').href = "/?lang=ko" + hash;
  document.querySelector('.language a[hreflang="en"]').href = "/?lang=en" + hash;
}

for (const card of cards) {
  card.querySelector(".add").addEventListener("click", () => addMeal(card.dataset.id));
}

document.querySelector(".filters").addEventListener("change", (event) => {
  const filter = event.target.value;
  for (const card of cards) {
    card.hidden = filter !== "all" && card.dataset.servings !== filter;
  }
});

const addRecommendation = document.querySelector("#add-recommendation");
document.querySelector("#preferences").addEventListener("change", (event) => {
  const choice = event.target;
  addRecommendation.dataset.id = choice.value;
  document.querySelector("#recommend-result").hidden = false;
  document.querySelector("#recommendation").textContent =
    meals.get(choice.value).name + " · " + choice.dataset.reason;
});
addRecommendation.addEventListener("click", () => addMeal(addRecommendation.dataset.id));

const helper = document.querySelector("#order-helper");
const helperEmpty = document.querySelector("#helper-empty");
const exportDetails = document.querySelector("#export-details");
const exportList = document.querySelector("#export-list");
const copyStatus = document.querySelector("#copy-status");
const openHelper = document.querySelector("#open-helper");
const languageControl = document.querySelector("#helper-language");
const helperTranslations = JSON.parse(helper.dataset.translations);
helperTranslations.ko.helper_support_greeting="안녕하세요! 한상봇이에요. 무엇을 도와드릴까요? 😊";
helperTranslations.en.helper_support_greeting="Hello! I am Hansangbot. How can I help you? 😊";
helperTranslations.ko.helper_intro="문의 유형을 선택하거나 궁금한 내용을 직접 입력해 주세요.";
helperTranslations.en.helper_intro="Choose an inquiry category or type your own question.";
helper.querySelector('[data-helper-text="helper_intro"]').textContent=helperTranslations[helper.lang==="en"?"en":"ko"].helper_intro;
let exportEntries = [];

const phoneDock = document.querySelector("#phone-support-dock");
const modalDock = document.querySelector("#helper-support-dock");
const supportPanel = document.querySelector(".helper-support");
const phoneLanguage = document.querySelector("#phone-language");

function presentHelper() {
  if(helper.open)helper.close();
  if(location.hash && location.hash!=="#home")location.hash="home";
  requestAnimationFrame(()=>document.getElementById("home-consult-input")?.focus());
}
helper.addEventListener("click",event=>{const link=event.target.closest("a[href^='#']");if(link&&helper.open)helper.close();});
helper.addEventListener("close", () => {
  if (!helper.open && supportPanel && phoneDock) phoneDock.append(supportPanel);
});
if (phoneLanguage) {
  phoneLanguage.addEventListener("change", () => {
    languageControl.value = phoneLanguage.value;
    languageControl.dispatchEvent(new Event("change"));
  });
  languageControl.addEventListener("change", () => { phoneLanguage.value = languageControl.value; });
}


document.querySelector("#helper-browse").addEventListener("click", () => helper.close());
document.querySelector("#helper-cart").addEventListener("click", () => {
  helper.close();
  dialog.showModal();
});
function showExport(entries) {
  exportEntries = entries;
  helperEmpty.hidden = entries.length > 0;
  exportDetails.hidden = entries.length === 0;
  copyStatus.textContent = "";
  if (!entries.length) return;
  const language = helper.lang;
  const lines = entries.map(([id, quantity]) => {
    const unit = language === "ko" ? "개" : "";
    return meals.get(id).names[language] + " × " + quantity + unit;
  });
  exportList.value = [helperTranslations[language].helper_export_title, "", ...lines].join("\n");
}
languageControl.addEventListener("change", () => {
  const language = languageControl.value;
  const strings = helperTranslations[language];
  helper.lang = openHelper.lang = language;
  for (const element of document.querySelectorAll("[data-helper-text]")) {
    element.textContent = strings[element.dataset.helperText];
  }
  helper.querySelector(".close").setAttribute("aria-label", strings.helper_close);
  copyStatus.textContent = "";
  if (!exportDetails.hidden) showExport(exportEntries);
});
document.querySelector("#helper-export").addEventListener("click", () => {
  showExport([...quantities]);
});
prepareOrder.addEventListener("click", () => {
  dialog.close();
  helper.showModal();
  showExport([...quantities].filter(([id]) => !unselected.has(id)));
});
selectCart.addEventListener("change", () => {
  unselected.clear();
  if (!selectCart.checked) {
    for (const id of quantities.keys()) unselected.add(id);
  }
  renderCart();
});
removeSelected.addEventListener("click", () => {
  for (const [id, quantity] of [...quantities]) {
    if (!unselected.has(id)) changeQuantity(id, -quantity);
  }
  dialog.querySelector(".close").focus();
});
items.addEventListener("change", (event) => {
  const checkbox = event.target;
  const id = checkbox.dataset.selection;
  if (!id) return;
  if (checkbox.checked) unselected.delete(id);
  else unselected.add(id);
  renderCart();
  items.querySelector(`[data-selection="${id}"]`).focus();
});
document.querySelector("#copy-export").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(exportList.value);
    copyStatus.textContent = helperTranslations[helper.lang].helper_copied;
  } catch {
    exportList.focus();
    exportList.select();
    copyStatus.textContent = helperTranslations[helper.lang].helper_copy_manually;
  }
});

document.querySelector("#open-cart").addEventListener("click", () => dialog.showModal());
items.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-id]");
  if (!button) return;
  const { id, delta } = button.dataset;
  changeQuantity(id, Number(delta));
  const controls = [...items.querySelectorAll("button")].filter((control) => control.dataset.id === id);
  const focusTarget = controls.find((control) => control.dataset.delta === delta && !control.disabled)
    ?? controls[0] ?? items.querySelector("button") ?? dialog.querySelector(".close");
  focusTarget.focus();
});

restoreCart();
renderCart();
updateLanguageLinks();
window.addEventListener("hashchange", updateLanguageLinks);

/* Read-only sample customer support board. Never collects personal information. */
(() => {
  const section = document.querySelector("#inquiries");
  if (!section) return;
  const list = section.querySelector("#inquiry-list");
  const status = section.querySelector("#inquiry-status");
  const search = section.querySelector("#inquiry-search");
  const reload = section.querySelector("#inquiry-reload");
  let records = [];
  let busy = false;
  let loaded = false;
  function renderInquiries() {
    const term = search.value.trim().toLocaleLowerCase();
    const matches = records.filter((row) => [row.title, row.category, row.content]
      .some((value) => String(value).toLocaleLowerCase().includes(term)));
    const nodes = matches.map((row) => {
      const li = document.createElement("li");
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      const number = document.createElement("span");
      number.className = "inquiry-number";
      number.textContent = String(row.number).padStart(2, "0");
      const title = document.createElement("span");
      title.className = "inquiry-subject";
      title.textContent = row.title;
      const category = document.createElement("span");
      category.className = "inquiry-category";
      category.textContent = row.category;
      summary.append(number, title, category);
      const body = document.createElement("div");
      body.className = "inquiry-detail";
      const label = document.createElement("strong");
      label.textContent = section.dataset.detail;
      const content = document.createElement("p");
      content.textContent = row.content;
      body.append(label, content);
      details.append(summary, body);
      li.append(details);
      return li;
    });
    list.replaceChildren(...nodes);
    status.textContent = matches.length ? String(matches.length) + " " + section.dataset.count : section.dataset.empty;
  }
  async function loadInquiries() {
    if (busy) return;
    busy = true;
    loaded = false;
    reload.disabled = true;
    search.disabled = true;
    status.textContent = section.dataset.loading;
    list.replaceChildren();
    try {
      const lang = document.documentElement.lang === "ko" ? "ko" : "en";
      const response = await fetch("/board/demo-inquiries?lang=" + lang, {headers: {"Accept": "application/json"}});
      if (!response.ok) throw new Error("Sample request failed");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Unexpected sample response");
      records = data.filter((row) => row && typeof row.title === "string" && typeof row.content === "string");
      loaded = true;
      renderInquiries();
    } catch {
      records = [];
      status.textContent = section.dataset.error;
    } finally {
      busy = false;
      reload.disabled = false;
      search.disabled = !loaded;
    }
  }
  search.addEventListener("input", () => { if (loaded) renderInquiries(); });
  reload.addEventListener("click", loadInquiries);
  loadInquiries();
})();

/* Product specification Q&A: no order, payment, customer data or LLM request. */
(() => {
  const section = document.querySelector("#spec-guide");
  if (!section) return;
  const product = section.querySelector("#spec-product");
  const question = section.querySelector("#spec-question");
  const submit = section.querySelector("#spec-submit");
  const result = section.querySelector("#spec-result");
  const answer = section.querySelector("#spec-answer");
  const source = section.querySelector("#spec-source");
  for (const [id, meal] of meals) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = meal.name;
    product.append(option);
  }
  for (const button of section.querySelectorAll("[data-spec-example]")) {
    button.addEventListener("click", () => { question.value = button.dataset.specExample; question.focus(); });
  }
  section.querySelector("#spec-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = question.value.trim();
    if (!value || !product.value || submit.disabled) return;
    submit.disabled = true; result.hidden = false; source.hidden = true;
    answer.textContent = section.dataset.loading;
    try {
      const response = await fetch("/aichat/spec", {
        method: "POST", headers: {"Content-Type": "application/json", "Accept": "application/json"},
        body: JSON.stringify({product_id: product.value, question: value, lang: isEnglish ? "en" : "ko"})
      });
      if (!response.ok) throw new Error("Specification unavailable");
      const data = await response.json();
      if (typeof data.answer !== "string") throw new Error("Invalid response");
      answer.textContent = data.answer;
      if (typeof data.source === "string" && data.source) {
        source.textContent = section.dataset.source + ": " + data.source;
        source.hidden = false;
      }
    } catch {
      answer.textContent = section.dataset.error;
    } finally {
      submit.disabled = false;
    }
  });
})();

/* Read-only categorized community; category values are validated by FastAPI. */
(() => {
  const section = document.querySelector("#community");
  if (!section) return;
  const en = document.documentElement.lang === "en";
  const tabs = section.querySelector(".community-tabs");
  const all = document.createElement("button");all.type="button";all.className="add";all.dataset.community="ALL";all.textContent=en?"All":"전체";tabs.querySelector('[data-community="REVIEW"]').after(all);
  const buttons = [...section.querySelectorAll("[data-community]")];
  const mockPosts = [
    ["NOTICE","한상에 오신 것을 환영합니다!","혼자서도 맛있고 든든한 한 끼를 준비해 보세요. 한상에서 일주일 건강식단을 살펴보고 내 식단을 구성할 수 있어요.","Welcome to Hansang!","Explore healthy Korean meals for one and build your own menu."],
    ["NOTICE","한상봇 상담 이용 안내","가격, 메뉴, 배송, 계정 문의를 선택하면 한상봇이 관련 내용을 안내해 드립니다.","How to use Hansangbot","Choose pricing, menu, delivery or account help for a quick guide."],
    ["REVIEW","혼밥도 즐거운 식사 시간","예시 후기: 나물 비빔밥과 두부로 차린 식탁이 알록달록해서 기분이 좋았어요.","Enjoyable meals for one","Sample review: the colorful bibimbap and tofu made my meal feel special."],
    ["REVIEW", "닭가슴살 채소덮밥이 든든했어요", "예시 후기: 닭가슴살과 색색의 채소를 함께 먹으니 한 끼가 알차게 느껴졌어요.", "A satisfying chicken and vegetable bowl", "Sample review: The chicken and colorful vegetables made a satisfying meal."],
    ["REVIEW", "바쁜 아침에 오트밀 한 그릇", "예시 후기: 플레인 요거트와 견과류를 곁들여 간편하게 아침을 준비했어요.", "Oatmeal for a busy morning", "Sample review: Yogurt and nuts made a convenient breakfast."],
    ["REVIEW", "유부채소 김밥이 마음에 들어요", "예시 후기: 채소가 가득한 유부 김밥을 간단한 점심으로 즐겼어요.", "Loved the tofu vegetable rolls", "Sample review: I enjoyed the vegetable rolls for a simple lunch."],
    ["REVIEW", "연어구이와 현미밥 조합", "예시 후기: 연어와 현미밥을 함께 먹으니 깔끔하고 든든했어요.", "Salmon with brown rice", "Sample review: The salmon and brown rice felt light yet filling."],
    ["REVIEW", "따뜻한 순두부찌개 한 끼", "예시 후기: 따뜻한 찌개와 밥을 함께 차리니 집밥이 생각났어요.", "Warm soft tofu stew", "Sample review: The warm stew and rice reminded me of home cooking."],
    ["REVIEW", "전복 버섯 영양밥 추천", "예시 후기: 전복과 버섯의 조합이 고소해서 식사 시간을 즐겼어요.", "Abalone mushroom rice", "Sample review: The abalone and mushroom combination was enjoyable."],
    ["REVIEW", "된장찌개가 편안한 맛이에요", "예시 후기: 채소와 두부를 곁들인 된장찌개로 저녁을 준비했어요.", "Comforting soybean stew", "Sample review: Soybean stew with vegetables and tofu made a comforting dinner."],
    ["REVIEW", "버섯 들깨탕으로 따뜻한 저녁", "예시 후기: 고소한 들깨탕과 현미밥을 차려 따뜻하게 먹었어요.", "Warm perilla mushroom soup", "Sample review: I enjoyed a warm dinner of perilla soup and brown rice."],
    ["REVIEW", "메뉴를 바꿔 먹는 재미", "예시 후기: 일주일 식단에서 원하는 메뉴를 골라보니 식사 계획을 세우기 편했어요.", "Fun to choose different meals", "Sample review: Choosing different meals made weekly meal planning easy."],
    ["RECIPE","맛있는 나물 비빔밥 만들기","밥 위에 준비한 채소와 두부를 올리고 기호에 맞게 양념을 더해 비벼 보세요.","Making vegetable bibimbap","Top rice with prepared vegetables and tofu, then season and mix to taste."],
    ["RECIPE","간단한 아침, 오트밀 한 그릇","오트밀에 플레인 요거트와 견과류를 곁들여 바쁜 아침을 간편하게 준비해 보세요.","Simple oatmeal breakfast","Pair oatmeal with plain yogurt and nuts for a simple morning meal."]
  ].map(([category,koTitle,koBody,enTitle,enBody])=>({category,title:(en?"[Sample] ":"[예시] ")+(en?enTitle:koTitle),content:en?enBody:koBody,rating:category==="REVIEW"?5:null})).sort((a,b)=>Number(b.category==="REVIEW")-Number(a.category==="REVIEW"));
  const status = section.querySelector("#community-status");
  const list = section.querySelector("#community-list");
  let sequence = 0;
  async function selectCategory(button) {
    const request = ++sequence;
    const category = button.dataset.community;
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    list.replaceChildren(); status.textContent = section.dataset.loading;
    const safeRows = category==="ALL"?mockPosts:mockPosts.filter(row=>row.category===category);
    // Sample posts are fictional preview data only, not actual buyer reviews or Supabase records.
    if (request !== sequence) return;
      const nodes = safeRows.map((row, i) => {
        const li = document.createElement("li"), details = document.createElement("details"), summary = document.createElement("summary");
        const number = document.createElement("span"), title = document.createElement("span"), body = document.createElement("div");
        number.className = "inquiry-number"; number.textContent = String(i + 1).padStart(2, "0");
        title.className = "inquiry-subject"; title.textContent = row.title;
        body.className = "inquiry-detail";
        const label = document.createElement("strong"), p = document.createElement("p");
        label.textContent = section.dataset.detail; p.textContent = row.content;
        if(row.rating===5){const stars=document.createElement("span");stars.className="review-stars";stars.textContent="★★★★★ 5.0";stars.setAttribute("aria-label",en?"Sample rating 5 out of 5":"예시 별점 5점 만점");title.append(" ",stars);}
        if(row.category==="REVIEW"){
          const photo=document.createElement("span"),badge=document.createElement("span"),idx=mockPosts.filter(post=>post.category==="REVIEW").indexOf(row);
          summary.classList.add("review-with-photo");
          photo.className="review-meal-photo";photo.setAttribute("role","img");
          photo.setAttribute("aria-label",en?"AI-generated sample meal photo":"AI-generated example photo");
          photo.style.backgroundPosition=(idx%2?100:0)+"% "+(Math.floor(idx/2)*25)+"%";
          badge.className="review-photo-label";badge.textContent=en?"AI SAMPLE":"AI 예시";
          photo.append(badge);summary.append(number,photo,title);
        }else{summary.append(number,title);}
        body.append(label,p); details.append(summary,body); li.append(details); return li;
      });
      list.replaceChildren(...nodes);
      status.textContent = safeRows.length ? String(safeRows.length) + " " + section.dataset.count : section.dataset.empty;
  }
  buttons.forEach(button => button.addEventListener("click", ()=>selectCategory(button)));
  if (buttons.length) selectCategory(buttons[0]);
})();

/* First-line support: questions never submit wholesale inquiries. */
(() => {
  const support = supportPanel;
  if (!support) return;
  const audience = support.querySelector("#support-audience");
  const product = support.querySelector("#support-product");
  const log = support.querySelector("#support-log");
  const form = support.querySelector("#support-form");
  const question = support.querySelector("#support-question");
  const send = support.querySelector("#support-send");
  const buyerButton = support.querySelector("#wholesale-open");
  const panel = support.querySelector("#wholesale-panel");
  const buyerForm = support.querySelector("#wholesale-form");
  const submit = support.querySelector("#wholesale-submit");
  const status = support.querySelector("#wholesale-status");
  let offered = false, pendingId = null, pendingFingerprint = "";
  const strings = () => helperTranslations[helper.lang === "ko" ? "ko" : "en"];
  const language = () => helper.lang === "ko" ? "ko" : "en";
  function productOptions() {
    const selected = product.value;
    const options = [...meals].map(([id, meal]) => {
      const option = document.createElement("option"); option.value = id;
      option.textContent = meal.names[language()] || meal.name; return option;
    });
    product.replaceChildren(...options);
    if (meals.has(selected)) product.value = selected;
    question.placeholder = strings().helper_question;
  }
  function appendMessage(role, text) {
    const p = document.createElement("p"); p.className = "support-message "+role;
    const name = document.createElement("small");
    name.textContent = role === "user" ? strings().helper_chat_you : strings().helper_chat_agent;
    const body = document.createElement("span"); body.textContent = text;
    p.append(name,body); log.append(p);
    while (log.children.length > 30) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  function updateBuyerButton() {
    buyerButton.hidden = true;
    if (buyerButton.hidden) {
      panel.hidden = true; buyerButton.setAttribute("aria-expanded", "false");
    }
  }
  productOptions(); updateBuyerButton();
  languageControl.addEventListener("change",productOptions);
  audience.addEventListener("change", () => {offered = false; updateBuyerButton();});
  product.addEventListener("change", () => {pendingId = null; pendingFingerprint = "";});
  // Four instant guides and one free-text inquiry, shared by every chatbot entrance.
  const quick = support.querySelector(".support-quick");
  const guides = {
    ko: {
      greeting: "안녕하세요! 한상봇이에요. 무엇을 도와드릴까요? 😊",
      topics: [
        ["price", "가격문의", "밀키트 1개 10,000원입니다.\n수량과 관계없이 개당 가격은 동일합니다.\n한상은 배송비가 무료입니다.", [["일주일 식단 보기", "#meal-plan"]]],
        ["menu", "메뉴문의", "한식 건강식단을 일주일 단위로 구성할 수 있어요. 나만의 밀키트에서 아침·점심·저녁을 살펴보고 원하는 메뉴로 교체해 보세요. 실제 원재료·알레르기·영양 정보는 추후 확인이 필요합니다.", [["나만의 밀키트 보기", "#meal-plan"]]],
        ["delivery", "배송문의", "한상 밀키트는 무료배송입니다. 실제 배송 지역과 일정은 확정 전 확인이 필요합니다.", [["일주일 식단 보기", "#meal-plan"]]],
        ["account", "계정문의", "회원가입, 로그인, 마이페이지는 아래에서 확인할 수 있어요. 현재 로컬 테스트 가입·로그인은 이용할 수 있으며 실제 주문·결제는 준비 중입니다. 비밀번호나 개인정보는 여기에 입력하지 마세요.", [["로그인", "/login?lang=ko"], ["회원가입", "/signup?lang=ko"], ["마이페이지", "/my-page?lang=ko"]]],
        ["other", "기타문의", "", []]
      ],
      prompt: "궁금한 내용을 직접 입력해 주세요."
    },
    en: {
      greeting: "Hello! I am Hansangbot. How can I help you? 😊",
      topics: [
        ["price", "Pricing", "KRW 10,000 per kit.\nThe unit price is the same regardless of quantity.\nFree delivery.", [["View the weekly meal plan", "#meal-plan"]]],
        ["menu", "Menus", "Build a weekly Korean-style meal plan. Browse and customize breakfast, lunch and dinner in your meal plan. Actual ingredients, allergies and nutrition require confirmation.", [["View my meal kit", "#meal-plan"]]],
        ["delivery", "Delivery", "Delivery is free for Hansang meal kits. Actual delivery locations and dates require confirmation.", [["View the weekly meal plan", "#meal-plan"]]],
        ["account", "Account", "Use the links below for login, sign-up or My Page. Local test registration and sign-in are available; actual orders and payments are not yet connected. Do not enter passwords or private information here.", [["Log in", "/login?lang=en"], ["Sign up", "/signup?lang=en"], ["My Page", "/my-page?lang=en"]]],
        ["other", "Other", "", []]
      ],
      prompt: "Type your own question here."
    }
  };
  let selectedTopic=null;
  const topicPrompts={
    ko:{price:"가격에 대한 문의를 입력하세요",menu:"메뉴에 대한 문의를 입력하세요",delivery:"배송에 대한 문의를 입력하세요",account:"계정에 대한 문의를 입력하세요",other:"기타 문의를 입력하세요"},
    en:{price:"Enter your pricing question",menu:"Enter your menu question",delivery:"Enter your delivery question",account:"Enter your account question",other:"Enter your other question"}
  };
  function updateTopicInput(){
    question.placeholder=selectedTopic?topicPrompts[language()][selectedTopic]:strings().helper_question;
    question.setAttribute("aria-label",question.placeholder);
    quick.querySelectorAll("[data-support-topic]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.supportTopic===selectedTopic)));
  }
  function appendGuide(topic){
    const [,label,answer,links]=topic;
    appendMessage("agent",answer);
    const actions=document.createElement("div");actions.className="support-guide-links";
    for(const [title,url] of links){
      const a=document.createElement("a");a.href=url;a.textContent=title;
      if(url.startsWith("#"))a.addEventListener("click",()=>{if(helper.open)helper.close();});
      actions.append(a);
    }
    if(actions.children.length)log.lastElementChild.append(actions);
    log.scrollTop=log.scrollHeight;
  }
  function renderTopics() {
    const guide=guides[language()];
    log.querySelector('[data-helper-text="helper_support_greeting"]')?.replaceChildren(guide.greeting);
    quick.replaceChildren(...guide.topics.map(([key,label])=>{
      const button=document.createElement("button");
      button.type="button";button.className="add";button.dataset.supportTopic=key;button.textContent=label;
      return button;
    }));
    updateTopicInput();
  }
  renderTopics();
   const homeField=document.getElementById("home-consult-input"),homeLog=document.getElementById("home-consult-replies"),homeButtons=[...document.querySelectorAll("[data-home-support-topic]")];
   const homeLocale=document.documentElement.lang==="en"?"en":"ko";
   const homeGuides=guides[homeLocale];
   function homeSelect(key){
     const topic=homeGuides.topics.find(t=>t[0]===key);
     if(!topic||!homeField)return;
     const previous=homeGuides.topics.find(t=>homeField.value.trimStart().startsWith(t[1]));
     const rest=previous?homeField.value.trimStart().slice(previous[1].length).trimStart():homeField.value.trim();
     homeField.value=topic[1]+" "+rest;
     homeButtons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.homeSupportTopic===key)));
     homeField.focus();homeField.setSelectionRange(homeField.value.length,homeField.value.length);
   }
   homeButtons.forEach(button=>button.addEventListener("click",()=>homeSelect(button.dataset.homeSupportTopic)));
   homeField?.addEventListener("input",()=>{const topic=homeGuides.topics.find(t=>homeField.value.trimStart().startsWith(t[1]));homeButtons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.homeSupportTopic===topic?.[0])));});
   function homeMessage(role,text,links=[]){
    const p=document.createElement("p");p.className="home-consult-message "+role;const body=document.createElement("span");body.textContent=text;p.append(body);
    if(links.length){const actions=document.createElement("div");actions.className="support-guide-links";links.forEach(([label,url])=>{const a=document.createElement("a");a.textContent=label;a.href=url;actions.append(a);});p.append(actions);}
    homeLog.hidden=false;homeLog.append(p);while(homeLog.children.length>10)homeLog.firstElementChild.remove();return p;
   }
   let homeBusy=false;
   window.addEventListener("hansang-home-support",async event=>{
     event.preventDefault();
     if(homeBusy||!homeLog)return;
     const q=event.detail.query;
     let panel=document.getElementById("design-recommendations");if(panel?.closest("#home"))panel.hidden=true;
     homeMessage("customer",q);
     homeBusy=true;const submitHome=document.querySelector("#home-consult-form button");submitHome.disabled=true;
     homeField.value="";
     const waiting=homeMessage("agent",homeLocale==="en"?"Hansangbot is thinking…":"한상봇이 답변을 준비하고 있어요…");
     try{
       const r=await fetch("/aichat/home",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({question:q,lang:homeLocale})});
       if(r.status===429)throw new Error("limit");
       if(r.status===422)throw new Error("private");
       if(!r.ok)throw new Error("unavailable");
       const data=await r.json();
       if(typeof data.answer!=="string"||!Array.isArray(data.menu_ids))throw new Error("unavailable");
       waiting.remove();
       const message=homeMessage("agent",data.answer);
       const badge=document.createElement("small");badge.className="home-ai-model";badge.textContent="OpenAI · "+data.model;message.prepend(badge);
       if(data.menu_ids.length)window.dispatchEvent(new CustomEvent("hansang-home-ai-menus",{detail:{query:q,ids:data.menu_ids}}));
     }catch(err){
       waiting.remove();
       if(err.message==="private"){homeMessage("agent",homeLocale==="en"?"Please remove personal information and try again.":"개인정보를 제외하고 다시 입력해 주세요.");}
       else {homeMessage("agent",err.message==="limit"?(homeLocale==="en"?"The demo AI usage limit has been reached. Please try later.":"과제용 AI 호출 한도에 도달했어요. 잠시 후 다시 시도해 주세요."):(homeLocale==="en"?"The AI connection is temporarily unavailable. Please try again.":"AI 연결이 잠시 원활하지 않아요. 다시 시도해 주세요."));}
     }finally{homeBusy=false;submitHome.disabled=false;homeField.focus();}
   });
  languageControl.addEventListener("change",renderTopics);
  quick.addEventListener("click",event=>{
    const button=event.target.closest("[data-support-topic]");
    if(!button||send.disabled)return;
    const guide=guides[language()];
    const topic=guide.topics.find(x=>x[0]===button.dataset.supportTopic);
    if(!topic)return;
    selectedTopic=topic[0];
    updateTopicInput();
    question.focus();
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const q = question.value.trim();
    if (!q || send.disabled) return;
    const lang = language();
    if(!selectedTopic&&/(식단|추천|원하는 메뉴|아침|점심|저녁|끼니|연어|닭가슴살|채소|meal|recommend|breakfast|lunch|dinner|salmon|vegetable)/i.test(q)&&!/(가격|배송|주문|계정|로그인|결제|price|delivery|account|payment|order)/i.test(q)){
      appendMessage("user",q);question.value="";
      appendMessage("agent",lang==="en"?"Here are three meal kits for you.":"원하시는 조건에 맞는 밀키트 3가지를 추천해 드릴게요.");
      window.dispatchEvent(new CustomEvent("hansang-modal-meal-design",{detail:{query:q}}));return;
    }
    const topic=guides[lang].topics.find(x=>x[0]===selectedTopic);
    if(topic&&selectedTopic!=="other"){
      appendMessage("user",q);question.value="";appendGuide(topic);question.focus();return;
    }
    if(!product.value)return;
    const productName = product.selectedOptions[0]?.textContent || product.value;
    appendMessage("user", q);
    question.value = ""; send.disabled = true;
    const waiting = document.createElement("p"); waiting.className = "support-message agent";
    waiting.textContent = strings().helper_support_loading; log.append(waiting); log.scrollTop = log.scrollHeight;
    try {
      const response = await fetch("/item/meal-plan/support", {method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({product_id:product.value,question:q,audience:audience.value,lang})});
      if (!response.ok) throw new Error("Support unavailable");
      const data = await response.json();
      if (typeof data.answer !== "string") throw new Error("Invalid answer");
      waiting.remove();
      appendMessage("agent",data.answer + (typeof data.source==="string" && data.source ? "\n\n" + (lang==="ko"?"상품정보 출처: ":"Product information source: ") + data.source : ""));
      offered = Boolean(data.offer_wholesale); updateBuyerButton();
    } catch {
      waiting.remove(); appendMessage("agent",strings().helper_support_error);
    } finally {send.disabled = false; question.focus();}
  });
  buyerButton.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    buyerButton.setAttribute("aria-expanded",String(!panel.hidden));
    if (!panel.hidden) buyerForm.querySelector('[name="requested_boxes"]').focus();
  });
  support.querySelector("#wholesale-cancel").addEventListener("click", () => {
    if (submit.disabled) return;
    panel.hidden = true; buyerButton.setAttribute("aria-expanded","false"); buyerButton.focus();
  });
  buyerForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || !buyerForm.checkValidity() || !buyerForm.elements.confirmed.checked) return;
    const data = {
      product_id:product.value, requested_boxes:Number(buyerForm.elements.requested_boxes.value),
      destination_country:buyerForm.elements.destination_country.value.trim(),
      company_name:buyerForm.elements.company_name.value.trim(),
      business_email:buyerForm.elements.business_email.value.trim(), confirmed:true
    };
    const fingerprint = JSON.stringify(data);
    if (!pendingId || pendingFingerprint !== fingerprint) {
      if (typeof crypto.randomUUID !== "function") {status.textContent = strings().helper_wholesale_error; return;}
      pendingId = crypto.randomUUID(); pendingFingerprint = fingerprint;
    }
    submit.disabled = true; status.textContent = strings().helper_wholesale_sending;
    try {
      const response = await fetch("/aichat/wholesale",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({...data,request_id:pendingId})});
      if (!response.ok) throw new Error("Inquiry not confirmed");
      const reply = await response.json();
      if (reply.recorded !== true || reply.order_type !== "WHOLESALE" || reply.request_id !== pendingId) throw new Error("Unexpected receipt");
      status.textContent = strings().helper_wholesale_success + " " + strings().helper_wholesale_receipt + ": " + reply.request_id;
      buyerForm.reset(); pendingId = null; pendingFingerprint = "";
      panel.hidden = true; buyerButton.setAttribute("aria-expanded","false");
    } catch {status.textContent = strings().helper_wholesale_error;}
    finally {submit.disabled = false;}
  });
})();

/* Initialize the shared assistant in the storefront language; both selectors stay synchronized. */
languageControl.value = document.documentElement.lang === "ko" ? "ko" : "en";
languageControl.dispatchEvent(new Event("change"));

/* On narrow screens the inline chat is the launcher; avoid overlapping its input. */
const homePhoneSection = document.querySelector("#phone-assistant");
if (homePhoneSection && "IntersectionObserver" in window) {
  const phoneVisibility = new IntersectionObserver(([entry]) => {
    document.body.classList.toggle("phone-in-view", entry.isIntersecting);
  }, {threshold: 0});
  phoneVisibility.observe(homePhoneSection);
}

// Explore meal cards without changing the existing cart or checkout.
(() => {
  const track = document.querySelector("#menu-carousel");
  const prev = document.querySelector("#carousel-prev");
  const next = document.querySelector("#carousel-next");
  if (!track || !prev || !next) return;
  const update = () => {
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  };
  const shift = (direction) => track.scrollBy({left:direction * (track.firstElementChild.getBoundingClientRect().width + 14), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  prev.addEventListener("click", () => shift(-1));
  next.addEventListener("click", () => shift(1));
  track.addEventListener("scroll", update, {passive:true});
  window.addEventListener("resize", update);
  for (const feature of track.querySelectorAll("[data-feature-sku]")) {
    feature.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const all = document.querySelector('input[name="filter"][value="all"]');
      if (all && !all.checked) {
        all.checked = true;
        all.dispatchEvent(new Event("change", {bubbles:true}));
      }
    });
  }
  update();
})();

/* Personal meal plan: server is authoritative for selection, totals and packing preview. */
(() => {
  const section = document.querySelector("#meal-plan");
  if (!section) return;
  const $ = id => document.getElementById(id);
  const en = document.documentElement.lang === "en";
  const words = en ? {
    loading:"Building your recommended plan…", ready:"Choose a replacement for any day. New Year discounts apply to eligible meals.",
    error:"Could not load the plan. Check your date and try again.", week:"Batch", day:"Day", change:"Replace menu",
    meal:" meals", batch:" proposed deliveries", total:"Meal kit total", date:"Proposed", submitted:"Demo request prepared: ",
    noOrder:"No actual order or delivery was created. View the preview in My account or Admin in this browser.",
    review:"Check the confirmation box first.", saveError:"Browser storage is unavailable; the preview is shown here only."
  } : {
    loading:"추천 식단을 구성하고 있어요…", ready:"원하는 메뉴를 체크해 주세요.",
    error:"식단을 불러오지 못했어요. 날짜를 확인하고 다시 시도해 주세요.", week:"배송", day:"일차", change:"메뉴 교체",
    meal:"끼", batch:"회 나눔 배송", total:"밀키트 상품 합계", date:"희망일", submitted:"실습 신청 미리보기 번호: ",
    noOrder:"실제 주문·결제·배송은 생성되지 않았습니다. 같은 브라우저에서 마이페이지·관리자페이지 미리보기를 확인할 수 있어요.",
    review:"먼저 확인 체크박스를 선택해 주세요.", saveError:"브라우저 저장을 사용할 수 없어 신청서를 이 화면에만 표시합니다."
  };
  const fmt = n => new Intl.NumberFormat(en ? "en-US" : "ko-KR",{style:"currency",currency:"KRW",maximumFractionDigits:0}).format(n);
  const grid=$("plan-grid"), status=$("plan-status"), weeks=$("plan-weeks"), dialog=$("plan-dialog");
  const review=$("plan-review"), submit=$("plan-submit");
  const state={catalog:[],plan:null,ids:[],active:0,revision:0,reviewed:null,preference:"balanced",selected:new Set()};
  function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
  // DESIGN DEMO values (grams per illustrative kit), NOT product facts or dietary prescriptions.
  const demoNutrition={
    "pumpkin-porridge":[58,16,13],"oats-yogurt":[49,20,16],"abalone-porridge":[53,23,11],
    "egg-rice":[56,24,15],"sandwich":[47,25,17],"tofu-porridge":[44,21,14],"rice-ball":[61,21,14],
    "bibimbap-bowl":[69,26,19],"chicken-bowl":[58,39,16],"tofu-roll":[60,24,17],
    "abalone-rice":[67,28,14],"salmon-rice":[55,36,24],"japchae-tofu":[62,24,20],
    "lentil-rice":[65,27,17],"soft-tofu":[48,33,17],"mackerel":[55,34,23],
    "soybean-stew":[53,25,15],"perilla-mushroom":[57,26,20],"chicken-soup":[56,36,15],
    "fishcake-soup":[59,23,14],"seafood-pancake":[67,28,23]
  };
  const vegetableFocus=new Set(["pumpkin-porridge","oats-yogurt","tofu-porridge","bibimbap-bowl","tofu-roll","japchae-tofu","lentil-rice","soft-tofu","soybean-stew","perilla-mushroom"]);
  function nutrition(id){const n=demoNutrition[id];return n?{carb:n[0],protein:n[1],fat:n[2],kcal:n[0]*4+n[1]*4+n[2]*9}:null;}
  function nutritionText(id){const n=nutrition(id);return !n?"":en?"Sample "+n.kcal+" kcal · protein "+n.protein+" g":"예시 "+n.kcal+" kcal · 단백질 "+n.protein+"g";}
  function updateNutrition(){
    const panel=$("diet-nutrition");if(!panel||!state.ids.length)return;
    const rows=[...state.selected].map(i=>nutrition(state.ids[i]));if(!rows.length){panel.hidden=true;return;}if(rows.some(x=>!x)){panel.hidden=true;return;}
    const sums=rows.reduce((a,n)=>({kcal:a.kcal+n.kcal,carb:a.carb+n.carb,protein:a.protein+n.protein,fat:a.fat+n.fat}),{kcal:0,carb:0,protein:0,fat:0});
    const values=$("nutrition-values");values.replaceChildren();
    const cards=[[en?"Weekly total":"일주일 열량",Math.round(sums.kcal).toLocaleString()+" kcal"],[en?"Daily kit average":"하루 평균(키트)",Math.round(sums.kcal/7).toLocaleString()+" kcal"]];
    for(const [label,value] of cards){const box=element("div",undefined,"nutrition-card");box.append(element("small",label),element("strong",value));values.append(box);}
    const bar=$("nutrition-macro-bar"),legend=$("nutrition-breakdown");bar.replaceChildren();legend.replaceChildren();
    for(const [key,label,factor,cls] of [["carb",en?"Carbs":"탄수화물",4,"carb"],["protein",en?"Protein":"단백질",4,"protein"],["fat",en?"Fat":"지방",9,"fat"]]){
      const percent=sums[key]*factor/sums.kcal*100;
      const seg=element("span",undefined,"nutrition-segment "+cls);seg.style.width=percent+"%";seg.title=label+" "+Math.round(percent)+"%";bar.append(seg);
      const box=element("div",undefined,"nutrition-legend "+cls);box.append(element("b",label),element("span",Math.round(sums[key]/7)+" g / "+(en?"day":"일")+" · "+Math.round(percent)+"%"));legend.append(box);
    }
    bar.setAttribute("aria-label",en?"Illustrative calorie proportions from carbohydrates, protein and fat":"예시 탄수화물·단백질·지방 열량 비율");panel.hidden=false;
  }
  const favoriteMenus={meat:new Set(["chicken-bowl","chicken-soup"]),fish:new Set(["abalone-porridge","abalone-rice","salmon-rice","mackerel","fishcake-soup","seafood-pancake"]),vegetable:vegetableFocus,tofu:new Set(["tofu-porridge","tofu-roll","japchae-tofu","soft-tofu","soybean-stew"])};
  let savedTaste=null, pendingTaste=null;
  function preferenceIds(){
    if(savedTaste&&state.catalog.length){
      const slots=$("plan-slots").value.split(","),ids=[];
      const terms=savedTaste.avoid.toLowerCase().split(/[,，;\s]+/).filter(Boolean);
      for(let day=0;day<7;day++)for(const slot of slots){
        const all=state.catalog.filter(m=>m.slots.includes(slot));
        const matching=all.filter(m=>!terms.some(t=>m.name.toLowerCase().includes(t)));
        if(!matching.length){chatLine(en?"No menu names match all exclusions. Please review your selections manually.":"제외할 메뉴명 조건에 맞는 메뉴가 부족해요. 직접 메뉴를 확인해 주세요.","bot");return null;}
        const score=m=>savedTaste.favorites.reduce((n,f)=>n+(f==="korean"||favoriteMenus[f]?.has(m.id)?25:0),0)+(savedTaste.goal==="protein"?(nutrition(m.id)?.protein||0):savedTaste.goal==="vegetable"&&vegetableFocus.has(m.id)?25:0);
        matching.sort((a,b)=>score(b)-score(a));
        const best=matching.filter(m=>score(m)===score(matching[0]));ids.push(best[day%best.length].id);
      }
      return ids;
    }
    if(!["protein","vegetable"].includes(state.preference)||!state.catalog.length)return null;
    const slots=$("plan-slots").value.split(",");const ids=[];
    for(let day=0;day<7;day++)for(const slot of slots){
      const pool=state.catalog.filter(m=>m.slots.includes(slot));
      if(state.preference==="protein")pool.sort((a,b)=>(nutrition(b.id)?.protein||0)-(nutrition(a.id)?.protein||0));
      else pool.sort((a,b)=>Number(vegetableFocus.has(b.id))-Number(vegetableFocus.has(a.id)));
      const featured=state.preference==="vegetable"?pool.filter(m=>vegetableFocus.has(m.id)):pool.slice(0,Math.min(5,pool.length));
      const picks=featured.length?featured:pool;ids.push(picks[(day+(slot==="dinner"?2:0))%picks.length].id);
    }
    return ids;
  }
  const slotLabels={breakfast:en?"Breakfast":"아침",lunch:en?"Lunch":"점심",dinner:en?"Dinner":"저녁"};
  const combos={1:[["breakfast"],["lunch"],["dinner"]],2:[["breakfast","lunch"],["breakfast","dinner"],["lunch","dinner"]],3:[["breakfast","lunch","dinner"]]};
  const count=()=>Number($("plan-meals-per-day").value);
  function updateSlots(){const select=$("plan-slots");select.replaceChildren();for(const slots of combos[count()]){const opt=element("option",slots.map(s=>slotLabels[s]).join(" + "));opt.value=slots.join(",");select.append(opt);}select.selectedIndex=select.options.length-1;}
  function updatePrices(){ $("plan-week-original").hidden=true;$("plan-week-price").textContent=fmt(70000*count());$("plan-week-info").textContent=en?"10% off selected specials · Free delivery":"특가 메뉴 10% 할인 · 선택 수량만큼 결제 · 무료배송"; }
  function quoteText(plan){return (plan.discount_krw?(en?"New Year savings ":"새해한상 할인 ")+fmt(plan.discount_krw)+" · ":"")+(en?"Free delivery":"무료배송");}
  function payload(ids){return {days:Number(section.querySelector('input[name="plan-duration"]:checked').value),meals_per_day:count(),meal_slots:$("plan-slots").value.split(","),style:$("plan-style").value,start_date:$("plan-start").value||null,menu_ids:ids||null,lang:en?"en":"ko"};}
  function visual(menu){const box=element("div",undefined,"plan-meal-visual");setVisual(box,menu);return box;}
  const priceFor=id=>state.catalog.find(m=>m.id===id)?.price_krw??10000;
  const specialGrid=$("new-year-special-grid");
  const specialNotice=$("new-year-special-status");
  const specialReview=$("new-year-special-review");
  function specialPrice(menu){
    const row=element("div",undefined,"new-year-price");
    if(menu.sale_percent){row.append(element("del",fmt(menu.original_price_krw)),element("strong",fmt(menu.price_krw)),element("b",menu.sale_percent+"%"));}
    else row.append(element("strong",fmt(menu.price_krw??10000)));
    return row;
  }
  function addSeasonalMenus(menus, isSet=false){
    if(!state.plan||$("plan-generate").disabled)return;
    const reserved=new Set(state.selected);
    const choices=[];
    for(const menu of menus){
      const eligible=i=>!reserved.has(i)&&menu.slots.includes(state.plan.meals[i].slot);
      let i=state.ids.findIndex((id,i)=>id===menu.id&&eligible(i));
      if(i<0)i=state.ids.findIndex((id,i)=>eligible(i));
      if(i<0){specialNotice.textContent=en?"Not enough available meal slots. Deselect meals first.":"비어 있는 식사 시간이 부족해요. 담을 메뉴를 먼저 선택 해제해 주세요.";return;}
      reserved.add(i);choices.push([i,menu]);
    }
    for(const [i,menu] of choices){state.ids[i]=menu.id;state.selected.add(i);}
    state.revision++;resetReview();draw();
    if(isSet){specialNotice.textContent=en?"Added three rice cake soup meal kits.":"떡국 밀키트 3종 세트 담기 완료!";return;}
    const [i,menu]=choices[0],m=state.plan.meals[i];
    specialNotice.textContent=(en?"Added: ":"담기 완료: ")+menu.name+" · "+m.day+(en?" day ":"일차 ")+m.slot_label;
  }
  function seasonalCard(menu){
    const card=element("article",undefined,"new-year-special-card");
    const pic=visual(menu),copy=element("div",undefined,"new-year-special-copy");
    const btn=element("button",menu.sale_percent===10?(en?"Add special":"특가 담기"):(en?"Add kit":"밀키트 담기"),"new-year-add");
    btn.type="button";btn.disabled=!state.plan;
    btn.addEventListener("click",()=>addSeasonalMenus([menu]));
    copy.append(element("h3",menu.name),specialPrice(menu),btn);
    card.append(pic,copy);return card;
  }
  function renderSpecials(){
    if(!specialGrid)return;
    specialGrid.replaceChildren();
    for(const menu of state.catalog.filter(m=>m.sale_percent===10&&!m.new_year_tteokguk))specialGrid.append(seasonalCard(menu));
    if(!specialGrid.children.length)specialGrid.append(element("p",en?"Special menus are unavailable right now.":"현재 특가 메뉴를 불러오지 못했어요."));
    const collection=$("tteokguk-collection"), grid=$("tteokguk-grid"), setButton=$("tteokguk-set-add");
    const menus=state.catalog.filter(m=>m.new_year_tteokguk);
    if(!collection||!grid||!setButton)return;
    collection.hidden=!menus.length;
    grid.replaceChildren(...menus.map(seasonalCard));
    setButton.disabled=!state.plan||menus.length!==3;
    setButton.textContent=(en?"Add all 3 · ":"3종 세트 담기 · ")+fmt(menus.reduce((n,m)=>n+m.price_krw,0));
    setButton.onclick=()=>addSeasonalMenus(menus,true);
  }
  specialReview?.addEventListener("click",()=>review.click());

  function setVisual(box,menu){box.replaceChildren();box.style.backgroundImage="";box.style.backgroundSize="";box.style.backgroundPosition="";if(menu.image&&Number.isInteger(menu.image_tile)){box.style.backgroundImage='url("'+menu.image+'")';box.style.backgroundSize="300% 300%";box.style.backgroundPosition=(menu.image_tile%3)*50+"% "+Math.floor(menu.image_tile/3)*50+"%";}else if(menu.image){const img=element("img");img.src=menu.image;img.alt="";img.loading="lazy";box.append(img);}else box.append(element("span","🍽","plan-fallback"));}

  // Support the current running server's cached template until the next restart.
  const oldHeroArt=document.querySelector("#home .hero-art");
  if(oldHeroArt&&!$("hero-weekly")){
    oldHeroArt.classList.add("hero-weekly-art");
    const panel=element("section",undefined,"hero-weekly");panel.id="hero-weekly";
    const label=en?"Weekly menu":"일주일 메뉴";panel.setAttribute("aria-label",label);
    const title=element("h2",label), kicker=element("p","HANSANG WEEKLY MENU","hero-weekly-kicker");
    const slides=element("div",words.loading,"hero-weekly-slides");slides.id="hero-weekly-slides";
    const controls=element("div",undefined,"hero-weekly-controls");controls.id="hero-weekly-controls";controls.hidden=true;
    panel.append(kicker,title,slides,controls);oldHeroArt.replaceChildren(panel);
  }
  function renderHomeWeek(track){
    const panel=$("hero-weekly"), slides=$("hero-weekly-slides"), controls=$("hero-weekly-controls");
    if(!panel||!slides||!controls)return;
    const entries=[...track.querySelectorAll(".feature-meal")].map(card=>card.cloneNode(true));
    if(entries.length!==7)return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    const days=en?["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]:["월","화","수","목","금","토","일"];
    const label=en?["Previous day","Next day","Pause slideshow","Play slideshow"]:["이전 요일","다음 요일","자동 넘김 일시정지","자동 넘김 재생"];
    let index=0,paused=reduced.matches,timer=0;
    const makeButton=(text,aria,cls)=>{
      const b=element("button",text,cls);b.type="button";b.setAttribute("aria-label",aria);return b;
    };
    const mealThumbs=entries.map(card=>card.querySelector(".weekly-visual").cloneNode(true));
    const captions=en?["Before work","Lunch break","A meal with my dog","Relax after work","Dinner with TV","A slow Saturday","Peaceful Sunday"]:["출근 전 든든한 한 끼","직장인의 건강한 점심","반려견과 함께하는 식사","퇴근 후 편안한 저녁","TV와 함께 즐기는 식사","여유로운 토요일","편안한 일요일"];
    entries.forEach((card,i)=>{
      card.classList.add("hero-weekly-card");card.hidden=i!==0;
      const pic=card.querySelector(".weekly-visual");
      pic.replaceChildren();pic.classList.add("weekly-lifestyle-photo");
      pic.style.backgroundImage='url("/web-assets/hansang-weekly-lifestyle.jpg?v=closeup2")';
      pic.style.backgroundSize="200% 400%";
      pic.style.backgroundPosition=(i%2?100:0)+"% "+(Math.floor(i/2)*100/3)+"%";
      pic.setAttribute("role","img");pic.setAttribute("aria-label",captions[i]);
      const caption=element("span",captions[i],"weekly-lifestyle-caption");
      pic.append(caption);
    });
    slides.replaceChildren(...entries);
    const prev=makeButton("‹",label[0],"hero-weekly-arrow"),next=makeButton("›",label[1],"hero-weekly-arrow");
    const pause=makeButton("Ⅱ",label[2],"hero-weekly-pause");
    const dots=element("div",undefined,"hero-weekly-days");
    const buttons=days.map((d,i)=>{const b=makeButton(d,en?entries[i].querySelector("strong").textContent:d+"요일","hero-weekly-day");b.addEventListener("click",()=>{show(i);paused=true;schedule();});dots.append(b);return b;});
    const home=document.querySelector("#home");
    let strip=document.querySelector("#home-weekly-strip");
    if(!strip&&home){strip=element("section",undefined,"home-weekly-strip");strip.id="home-weekly-strip";home.append(strip);}
    const photoButtons=days.map((d,i)=>{
      const b=makeButton("",en?entries[i].querySelector("strong").textContent+" meal kit shopping":d+"요일 밀키트 담기","home-weekly-tile");
      const thumb=mealThumbs[i];thumb.classList.remove("weekly-visual");thumb.classList.add("home-weekly-thumb");
      const name=entries[i].dataset.menuName;
      b.append(thumb,element("strong",d),element("small",en?"Shop ›":"담기 ›","home-weekly-shop-label"),element("span",name,"home-weekly-menu-name"));
      b.addEventListener("click",()=>{show(i);location.hash="meal-plan";schedule();});return b;
    });
    if(strip){const heading=element("h2",en?"Weekly menu":"일주일 메뉴","home-weekly-strip-title");heading.append(element("span",en?"Select a day to shop":"요일을 눌러 밀키트 담기","home-weekly-strip-hint"));const grid=element("div",undefined,"home-weekly-strip-grid");grid.tabIndex=0;grid.setAttribute("aria-label",en?"Weekly lunch menu":"요일별 대표 점심 메뉴");grid.append(...photoButtons);strip.replaceChildren(heading,grid);}
    function show(n){
      index=(n+entries.length)%entries.length;
      entries.forEach((card,i)=>{card.hidden=i!==index;});
      buttons.forEach((b,i)=>b.setAttribute("aria-current",i===index?"true":"false"));
      photoButtons.forEach((b,i)=>b.setAttribute("aria-current",i===index?"true":"false"));
      panel.dataset.day=String(index+1);
    }
    function schedule(){
      clearInterval(timer);
      if(!paused)timer=setInterval(()=>{
        if(!document.hidden&&document.body.dataset.activeStoreView==="home"&&!slides.contains(document.activeElement)&&!panel.matches(":hover"))show(index+1);
      },1000);
      pause.textContent=paused?"▶":"Ⅱ";
      pause.setAttribute("aria-label",paused?label[3]:label[2]);
      pause.setAttribute("aria-pressed",String(paused));
    }
    prev.addEventListener("click",()=>{show(index-1);schedule();});
    next.addEventListener("click",()=>{show(index+1);schedule();});
    pause.addEventListener("click",()=>{paused=!paused;schedule();});
    reduced.addEventListener("change",()=>{if(reduced.matches){paused=true;schedule();}});
    controls.replaceChildren(prev,dots,next,pause);
    controls.hidden=false;show(0);schedule();
  }
  async function weekly(){try {const week=await request("preview",{days:7,meals_per_day:3,lang:en?"en":"ko"});const track=document.createElement("div");const labels=en?["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]:["월요일","화요일","수요일","목요일","금요일","토요일","일요일"];for(let day=1;day<=7;day++){const group=week.meals.filter(m=>m.day===day);const a=element("a",undefined,"feature-meal");a.href="#meal-plan";a.dataset.menuName=group[1].name.split("·")[0].trim();const pic=visual(group[1]);pic.classList.add("weekly-visual");const text=element("div",undefined,"feature-meal-copy");text.append(element("strong",labels[day-1]));for(const m of group){const row=element("span",undefined,"weekly-meal-row");row.append(element("small",m.slot_label,"weekly-meal-slot"),element("b",m.name,"weekly-meal-name"));text.append(row);}a.append(pic,text);track.append(a);}renderHomeWeek(track);}catch{const slides=$("hero-weekly-slides");if(slides)slides.textContent=words.error;}}
  async function request(path, data) {
    const response=await fetch("/item/meal-plan/"+path,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify(data)});
    if(!response.ok)throw new Error("Plan unavailable");
    return response.json();
  }
  function resetReview(){state.reviewed=null;$("plan-confirm").checked=false;$("plan-receipt").textContent="";}
  function draw() {
    const plan=state.plan; if(!plan)return;
    const batch=plan.delivery_batches[state.active];
    weeks.replaceChildren();
    for(const b of plan.delivery_batches) {
      const button=element("button",words.week+" "+b.batch+" · "+b.kits+words.meal);
      button.type="button";button.setAttribute("aria-pressed",String(b.batch===batch.batch));
      button.addEventListener("click",()=>{state.active=b.batch-1;draw();});weeks.append(button);
    }
    grid.replaceChildren();
    for(let day=batch.day_from;day<=batch.day_to;day++){
      const card=element("article",undefined,"plan-day"),first=(day-1)*plan.meals_per_day;
      card.append(element("p",(en?words.day+" "+day:day+words.day)+" · "+plan.meals[first].date,"plan-day-date"));
      const group=element("div",undefined,"plan-day-meals");
      for(let j=0;j<plan.meals_per_day;j++){
        const i=first+j,slot=plan.meals[i].slot,menu=state.catalog.find(x=>x.id===state.ids[i]);if(!menu)continue;
        const tile=element("section",undefined,"plan-meal"),pic=visual(menu),inner=element("div",undefined,"plan-day-copy");
         tile.classList.toggle("meal-selected",state.selected.has(i));
         const pick=element("label",undefined,"plan-pick"),check=element("input");check.type="checkbox";check.checked=state.selected.has(i);check.dataset.pickIndex=String(i);check.setAttribute("aria-label",day+" "+slotLabels[slot]+" "+menu.name+" "+(en?"add":"담기"));
         pick.append(check,element("span",en?"Add":"담기"));inner.append(pick);
         check.addEventListener("change",()=>{if(check.checked)state.selected.add(i);else state.selected.delete(i);tile.classList.toggle("meal-selected",check.checked);state.revision++;resetReview();updateSelection();});
        inner.append(element("span",slotLabels[slot],"plan-slot"),element("h3",menu.name));const mealPrice=specialPrice(menu);inner.append(mealPrice);
        const nutrient=element("small",nutritionText(menu.id),"plan-meal-nutrition");inner.append(nutrient);
        const label=element("label",words.change),select=element("select");select.setAttribute("aria-label",day+" "+slotLabels[slot]+" "+words.change);select.dataset.day=String(day);select.dataset.slot=slot;
        state.catalog.filter(m=>m.slots.includes(slot)).forEach(m=>{const opt=element("option",m.name);opt.value=m.id;opt.selected=m.id===menu.id;select.append(opt);});
        select.addEventListener("change",()=>{state.ids[i]=select.value;state.revision++;resetReview();const chosen=state.catalog.find(m=>m.id===select.value);setVisual(pic,chosen);inner.querySelector("h3").textContent=chosen.name;check.setAttribute("aria-label",day+" "+slotLabels[slot]+" "+chosen.name+" "+(en?"add":"담기"));nutrient.textContent=nutritionText(chosen.id);mealPrice.replaceChildren(...specialPrice(chosen).children);updateSelection();});
        label.append(select);inner.append(label);
        const chooseBtn=element("button",en?"Choose meal":"메뉴 직접 선택","menu-picker-button");chooseBtn.type="button";
        chooseBtn.addEventListener("click",()=>{
          const dlg=$("menu-choice-dialog"),options=$("menu-choice-grid");if(!dlg||!options)return;
          $("menu-choice-title").textContent=(en?"Day "+day+" · ":day+"일차 · ")+slotLabels[slot];
          options.replaceChildren();
          for(const option of state.catalog.filter(m=>m.slots.includes(slot))){
            const btn=element("button",undefined,"menu-choice-card");btn.type="button";btn.setAttribute("aria-pressed",String(state.ids[i]===option.id));
            btn.append(visual(option),element("strong",option.name),element("small",nutritionText(option.id),"plan-meal-nutrition"),specialPrice(option));
            btn.addEventListener("click",()=>{select.value=option.id;select.dispatchEvent(new Event("change",{bubbles:true}));dlg.close();chooseBtn.focus();});
            options.append(btn);
          }
          dlg.showModal();
        });
        inner.append(chooseBtn);tile.append(pic,inner);group.append(tile);
      }card.append(group);grid.append(card);
    }
    $("plan-summary").hidden=false;renderSpecials();updateSelection();
  }
  function updateSelection(){
    if(!state.plan)return;
    const plan=state.plan,n=state.selected.size,unit=plan.unit_price_krw||10000;
    const total=[...state.selected].reduce((sum,i)=>sum+priceFor(state.ids[i]),0);
    const saving=n*unit-total;
    $("plan-selection-count").textContent=(en?"Selected ":"선택한 밀키트 ")+n+(en?" kits":"개")+" · "+fmt(total);
    $("plan-price").textContent=(en?"Selected total":"선택 금액")+" · "+fmt(total);
    $("plan-discount-summary").textContent=saving?(en?"New Year discount −":"새해한상 할인 −")+fmt(saving):(en?"Regular kit ":"일반 밀키트 개당 ")+fmt(unit);
    const specialTotal=$("new-year-special-total");if(specialTotal)specialTotal.textContent=(en?"Selected ":"총 선택 ")+n+(en?" kits · ":"개 · ")+fmt(total);
    if(specialReview)specialReview.disabled=n===0||$("plan-generate").disabled;
    $("plan-shipping-note").textContent=en?"Free delivery: ₩0":"무료배송 · 배송비 0원";
    $("plan-batch-summary").textContent=n+(en?" kits selected":"개 선택");
    review.disabled=n===0||$("plan-generate").disabled;updateNutrition();
  }
  async function generate(preserve=false) {
    const rev=++state.revision;
    review.disabled=true; $("plan-generate").disabled=true; resetReview(); status.classList.remove("plan-ready");status.textContent=words.loading;
    try {
      const data=payload(preserve&&state.ids.length===count()*Number(section.querySelector('input[name="plan-duration"]:checked').value)?state.ids:preferenceIds());
      const plan=await request("preview",data);
      if(rev!==state.revision)return;
      state.plan=plan; if(!preserve)state.selected.clear(); state.ids=[...plan.menu_ids]; state.active=Math.min(preserve?state.active:0,plan.delivery_batches.length-1);
      $("plan-start").value=plan.start_date;status.textContent=words.ready;status.classList.add("plan-ready"); draw();
    } catch {if(rev===state.revision){state.plan=null;grid.replaceChildren();weeks.replaceChildren();$("plan-summary").hidden=true;status.textContent=words.error;}}
    finally {if(rev===state.revision){$("plan-generate").disabled=false;updateSelection();}}
  }
  function packing(plan) {
    $("plan-review-total").textContent=words.total+" "+fmt(plan.total_price_krw)+" · "+plan.meal_count+words.meal+" · "+quoteText(plan);
    const target=$("plan-packing");target.replaceChildren();target.append(element("p",plan.shipping_fee_krw===0?(en?"Free delivery · ₩0":"무료배송 · 0원"):(en?"Shipping quoted separately":"배송비 별도 확인")));
    for(const batch of plan.delivery_batches) {
      const box=element("section",undefined,"plan-pack");
      box.append(element("strong",words.week+" "+batch.batch+" · "+words.date+" "+batch.delivery_date+" · "+batch.kits+words.meal));
      const ul=element("ul");for(const kit of batch.packing_list)ul.append(element("li",kit.name+" × "+kit.quantity+" · "+fmt(kit.price_krw*kit.quantity)));
      box.append(ul);target.append(box);
    }
  }
  submit.textContent=en?"Add to cart":"장바구니 담기";
  updateSlots();updatePrices();weekly();
  $("plan-meals-per-day").addEventListener("change",()=>{updateSlots();updatePrices();generate();});
  $("plan-slots").addEventListener("change",()=>generate());
  section.querySelectorAll('input[name="plan-duration"]').forEach(r=>r.addEventListener("change",()=>generate()));
  $("plan-style").addEventListener("change",()=>generate());
  $("plan-start").addEventListener("change",()=>generate(true));
  $("plan-generate").addEventListener("click",()=>generate());
  $("plan-select-all").addEventListener("click",()=>{if(!state.plan||$("plan-generate").disabled)return;state.selected=new Set(state.ids.map((_,i)=>i));state.revision++;resetReview();draw();});
  $("plan-clear-all").addEventListener("click",()=>{if(!state.plan||$("plan-generate").disabled)return;state.selected.clear();state.revision++;resetReview();draw();});
  review.addEventListener("click",async()=>{
    if(!state.plan||!state.selected.size)return;review.disabled=true;resetReview();
    const rev=state.revision;const chosen={...payload(state.ids.slice()),selected_indices:[...state.selected].sort((a,b)=>a-b)};
    try {
      const plan=await request("preview",chosen);if(rev!==state.revision)return;
      state.reviewed={...chosen,menu_ids:plan.menu_ids,start_date:plan.start_date};packing(plan);submit.disabled=false;dialog.showModal();
    } catch {status.textContent=words.error;}
    finally {review.disabled=!state.selected.size;}
  });
  submit.addEventListener("click",async()=>{
    if(!state.reviewed||!$("plan-confirm").checked){$("plan-receipt").textContent=words.review;return;}
    submit.disabled=true;
    try {
      const response=await fetch("/account/cart",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(state.reviewed)});
      const lang=en?"en":"ko";
      if(response.status===401){
        sessionStorage.setItem("hansang-pending-cart",JSON.stringify(state.reviewed));
        location.assign("/login?lang="+lang);return;
      }
      const result=await response.json();
      if(!response.ok||!result.ok)throw new Error("Cart unavailable");
      sessionStorage.removeItem("hansang-pending-cart");
      state.reviewed=null;
      location.assign("/my-page?lang="+lang);
    } catch {$("plan-receipt").textContent=words.error;submit.disabled=false;}
  });
  const chat=$("diet-conversation"),questionForm=$("diet-question-form"),questionInput=$("diet-question");
  const goalNames=en?{balanced:"Balanced variety",protein:"Protein-focused",vegetable:"Vegetable-focused",manual:"Build my own"}:{balanced:"균형 잡힌 식단",protein:"단백질 중심 식단",vegetable:"채소 중심 식단",manual:"원하는 메뉴 직접 구성"};
  const greeting=en?"Hello! Choose a meal style or tell me your preferred meals per day.":"안녕하세요! 어떤 식단을 원하시나요? 원하는 메뉴 스타일과 끼니 수를 말씀해 주세요.";
  function chatLine(text,who){if(!chat)return;chat.append(element("p",text,who==="user"?"diet-chat-user":"diet-chat-bot"));chat.scrollTop=chat.scrollHeight;}
  function chooseDiet(goal,display,meals=null){
    if(!chat||!state.catalog.length){chatLine(en?"The menu is loading. Try again in a moment.":"메뉴를 불러오는 중이에요. 잠시 후 다시 선택해 주세요.","bot");return;}
    chatLine(display||goalNames[goal],"user");
    if(meals){$("plan-meals-per-day").value=String(meals);updateSlots();updatePrices();}
    savedTaste=null;
    state.preference=goal==="manual"?"balanced":goal;
    section.querySelectorAll("[data-diet-goal]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.dietGoal===goal)));
    $("custom-mode")?.click();
    if(goal==="manual"&&!meals&&state.plan){chatLine(en?"Select a meal card to change the current plan. Sample nutrition updates below.":"현재 식단의 메뉴 카드를 직접 바꿔 주세요. 아래 예시 영양 그래프도 같이 바뀝니다.","bot");return;}
    chatLine(en?"Preparing your "+goalNames[goal]+" plan. Choose other dishes anytime. Nutrition values are illustrative.":goalNames[goal]+"으로 일주일 식단을 구성할게요. 아래에서 메뉴를 바꾸고 예시 영양 수치를 비교해 보세요.","bot");
    generate();
  }
  section.querySelectorAll("[data-diet-goal]").forEach(b=>b.addEventListener("click",()=>chooseDiet(b.dataset.dietGoal)));
  if(questionInput)questionInput.placeholder=en?"e.g. Protein-focused, 2 meals per day":"예: 단백질 위주로 하루 2끼";
  if(questionForm)questionForm.addEventListener("submit",e=>{
    e.preventDefault();const q=questionInput.value.trim();if(!q)return;questionInput.value="";
    const t=q.toLowerCase();
    if(/알레르|당뇨|질환|진단|치료|임신|저체중|고혈압|신장|allerg|diabet|pregnan|kidney|disease|treat/i.test(t)){chatLine(en?"Actual ingredients and nutrition must be verified before planning for a medical condition or allergy. Please use the ordinary menu choices.":"질환이나 알레르기에 맞춘 식단은 실제 원재료와 영양성분 확인이 필요해요. 현재는 일반 식단의 메뉴 선택만 지원합니다.","bot");return;}
    const match=t.match(/(?:하루\s*)?([123])\s*(?:끼|meal)/i);
    let meals=match?Number(match[1]):/한\s*끼|one meal/.test(t)?1:/두\s*끼|two meals/.test(t)?2:/세\s*끼|three meals/.test(t)?3:null;
    let goal=/단백질|protein/.test(t)?"protein":/채소|야채|vegetable/.test(t)?"vegetable":/직접|manual|own/.test(t)?"manual":/균형|골고루|balanced|variety/.test(t)?"balanced":null;
    if(goal||meals){chooseDiet(goal||"balanced",q,meals);if(/칼로리|kcal|calorie/.test(t))chatLine(en?"Exact calorie targets are not supported until nutrition is verified.":"정확한 칼로리 목표 맞춤은 실제 영양성분 확인 후 지원할 예정이에요.","bot");}
    else{chatLine(q,"user");chatLine(en?"This preview supports balanced, protein-focused, vegetable-focused or manual plans, plus 1–3 meals per day.":"현재 베타는 균형·단백질·채소·직접 구성과 하루 1~3끼 선택을 지원해요. 원하시는 유형을 골라 주세요.","bot");}
  });
  async function applySavedTaste(pref){
    if(!state.catalog.length){chatLine(en?"Menu is loading. Please try again.":"메뉴를 불러오는 중이에요. 잠시 후 다시 시도해 주세요.","bot");return;}
    savedTaste=pref;state.preference=pref.goal;
    $("plan-meals-per-day").value=String(pref.slots.length);updateSlots();$("plan-slots").value=pref.slots.join(",");updatePrices();
    $("custom-mode")?.click();
    chatLine(en?"Using your saved meal preferences":"등록한 나의 설계 취향으로 추천해 주세요.","user");
    chatLine(en?"I prioritize your favorite menu types and meal times. Spice and ingredients need separate verification; nutrition is illustrative.":"선호 메뉴와 식사 시간대를 반영해 추천합니다. 맵기와 원재료는 별도 확인이 필요하며 영양 수치는 예시입니다.","bot");
    await generate();
  }
  function showTasteRecommendations(pref){
    const panel=$("design-recommendations"),grid=$("design-rec-grid"),note=$("design-rec-note"),add=$("design-rec-add"),total=$("design-rec-total");if(!panel)return;
    const recDock=pref.modal?$("helper-recommendations-dock"):pref.home?$("home-recommendations-dock"):$("my-design");if(recDock&&panel.parentElement!==recDock)recDock.append(panel);panel.hidden=false;grid.replaceChildren();
    const terms=pref.avoid.toLowerCase().split(/[,，;\s]+/).filter(Boolean),allowed=state.catalog.filter(m=>pref.slots.some(slot=>m.slots.includes(slot))&&!terms.some(t=>m.name.toLowerCase().includes(t))&&(!pref.maxCalories||(nutrition(m.id)?.kcal||Infinity)<=pref.maxCalories));
    const genericTerms=new Set(["채소","밥","현미","잡곡","죽","국","vegetable","rice","soup","stew"]);
    const nameMatches=m=>(pref.searchTerms||[]).reduce((n,t)=>n+(m.name.toLowerCase().includes(t)?(genericTerms.has(t)?1:3):0),0);
    const score=m=>100*nameMatches(m)+pref.favorites.reduce((n,f)=>n+(f==="korean"||favoriteMenus[f]?.has(m.id)?25:0),0)+(pref.goal==="protein"?(nutrition(m.id)?.protein||0):pref.goal==="vegetable"&&vegetableFocus.has(m.id)?25:0);
    const ranked=pref.aiIds?pref.aiIds.map(id=>allowed.find(m=>m.id===id)).filter(Boolean):[...allowed].sort((a,b)=>score(b)-score(a));const picks=[];
    for(let i=0;i<3;i++){const slot=pref.slots[i%pref.slots.length];const unused=ranked.filter(m=>!picks.some(x=>x.menu.id===m.id));const item=pref.query&&!pref.explicitSlots?unused[0]:(unused.find(m=>m.slots.includes(slot))||unused[0]);if(!item)break;picks.push({menu:item,slot:item.slots.includes(slot)?slot:pref.slots.find(s=>item.slots.includes(s))});}
    note.textContent=picks.length===3?(en?"Three meal kits based on your choices. Nutrition is illustrative; verify ingredients and spice separately.":"입력하신 취향을 바탕으로 기존 밀키트 3가지를 추천해 드려요. 영양은 예시이며 맵기·원재료는 확인이 필요합니다."):(en?"Fewer options match the menu names and meal times. Edit your choices for more.":"선택한 시간대 및 제외 메뉴명 조건에 맞는 메뉴가 적어요. 취향을 수정하면 더 확인할 수 있어요.");
    if(pref.query){
      const parts=[];if(pref.searchTerms?.length)parts.push((en?"Menu keywords: ":"메뉴 조건: ")+pref.searchTerms.join(" · "));if(pref.avoid)parts.push((en?"Exclude menu names: ":"제외 메뉴명: ")+pref.avoid);if(pref.maxCalories)parts.push((en?"Sample calories ≤ ":"예시 열량 ")+pref.maxCalories+(en?" kcal":" kcal 이하"));
      if(parts.length)note.textContent=parts.join(" / ")+". "+note.textContent;
      if(pref.searchTerms?.length&&!picks.some(x=>nameMatches(x.menu)))note.textContent=(en?"No exact menu-name matches. Showing related catalog choices. ":"정확히 일치하는 메뉴명은 없어 가까운 기존 메뉴를 보여드려요. ")+note.textContent;
      if(pref.unsupported)note.textContent=(en?"Some conditions could not be verified. ":"일부 조건은 현재 확인할 수 없어요. ")+note.textContent;
    }
    const checks=[];
    for(const [index,item] of picks.entries()){
      const card=element("article",undefined,"design-rec-card"),photo=visual(item.menu);photo.classList.add("design-rec-photo");
      const label=element("label",undefined,"design-rec-check"),check=element("input");check.type="checkbox";check.checked=true;check.setAttribute("aria-label",item.menu.name+(en?" select":" 선택"));label.append(check,element("span",en?"Select":"담기"));
      const badge=element("small",(en?"Pick ":"추천 ")+(index+1)+" · "+slotLabels[item.slot],"design-rec-badge");
      card.append(photo,badge,element("h4",item.menu.name),element("small",nutritionText(item.menu.id),"plan-meal-nutrition"),element("strong",fmt(10000)),label);grid.append(card);checks.push({check,...item});
    }
    function update(){const n=checks.filter(x=>x.check.checked).length;total.textContent=(en?"Selected ":"선택한 메뉴 ")+n+(en?" kits · ":"개 · ")+fmt(n*10000);add.disabled=n===0;}
    for(const x of checks)x.check.addEventListener("change",update);update();
    add.onclick=async()=>{
      const chosen=checks.filter(x=>x.check.checked);if(!chosen.length)return;add.disabled=true;
      await applySavedTaste(pref);
      if(!state.plan){note.textContent=words.error;update();return;}
      state.selected.clear();for(const x of chosen){const i=state.plan.meals.findIndex((m,i)=>m.slot===x.slot&&!state.selected.has(i));if(i<0)continue;state.ids[i]=x.menu.id;state.selected.add(i);}
      if(!state.selected.size){note.textContent=words.error;update();return;}
      state.revision++;resetReview();draw();if(pref.modal&&helper.open)helper.close();location.hash="meal-plan";review.click();update();
    };
    if(!pref.home)requestAnimationFrame(()=>panel.scrollIntoView({behavior:"smooth",block:"start"}));
  }
  window.addEventListener("hansang-preview-taste",e=>{if(state.catalog.length)showTasteRecommendations(e.detail);else pendingTaste=e.detail;});
  window.addEventListener("hansang-modal-meal-design",e=>{const pref={...parseDesignQuery(e.detail.query),modal:true};if(state.catalog.length)showTasteRecommendations(pref);else pendingTaste=pref;});
  window.addEventListener("hansang-home-ai-menus",e=>{const pref={...parseDesignQuery(e.detail.query),home:true,aiIds:e.detail.ids};if(state.catalog.length)showTasteRecommendations(pref);else pendingTaste=pref;});
  const designSearch=$("design-search-form"),designInput=$("design-search-input"),designStatus=$("design-search-status");
  if(designInput&&en){designInput.placeholder="e.g. Salmon and vegetables for dinner";designInput.setAttribute("aria-label","Describe your ideal meal");designSearch.querySelector("button").setAttribute("aria-label","Recommend meals");}
  const homeConsult=$("home-consult-form"),homeInput=$("home-consult-input");
   if(homeConsult&&homeInput&&designSearch&&designInput){
    if(en){homeInput.placeholder="e.g. Salmon and vegetables for dinner";homeInput.setAttribute("aria-label","Describe your ideal meal");homeConsult.querySelector("button").setAttribute("aria-label","Start meal consultation");}
    homeConsult.addEventListener("submit",e=>{e.preventDefault();const q=homeInput.value.trim();if(!q)return;const supportEvent=new CustomEvent("hansang-home-support",{detail:{query:q},cancelable:true});if(!window.dispatchEvent(supportEvent))return;const pref={...parseDesignQuery(q),home:true};const log=$("home-consult-replies");if(log)log.hidden=true;if(state.catalog.length){showTasteRecommendations(pref);}else{pendingTaste=pref;}});
   }
   function parseDesignQuery(query){
    const q=query.toLowerCase().trim();
    // This is a local catalog matcher, not a medical or generative nutrition service.
    const vocabulary=["순두부","두부","닭가슴살","닭고기","연어","고등어","전복","버섯","비빔밥","김밥","유부","샌드위치","오트밀","요거트","견과","단호박","현미","잡곡","계란","달걀","카레","된장","어묵","파전","잡채","들깨","주먹밥","브로콜리","나물","채소","야채","샐러드","사과","바나나","죽","국","밥","면","떡볶이","스테이크","salmon","chicken","mackerel","abalone","mushroom","tofu","bibimbap","gimbap","oats","yogurt","egg","broccoli","rice","salad","curry","stew","soup","sandwich","vegetable","noodles","steak"];
    const exclusions=vocabulary.filter(t=>{const i=q.indexOf(t);if(i<0)return false;const tail=q.slice(i+t.length,i+t.length+11),before=q.slice(Math.max(0,i-9),i);return /^\s*(?:은|는|을|를|이|가|도)?\s*(?:빼|제외|싫|없|말고|no\b|free)/.test(tail)||/(?:without|exclude|no)\s*$/.test(before);});
    let searchTerms=vocabulary.filter(t=>q.includes(t)&&!exclusions.includes(t));
    searchTerms=searchTerms.filter(t=>!searchTerms.some(v=>v!==t&&v.includes(t))); // Do not double count generic substrings.
    searchTerms=searchTerms.map(t=>t==="계란"?"달걀":t==="야채"?"채소":t);
    const explicit=Object.entries({breakfast:/아침|breakfast/,lunch:/점심|lunch/,dinner:/저녁|dinner/}).filter(([,re])=>re.test(q)).map(([k])=>k);
    const count=q.match(/(?:하루\s*)?([123])\s*(?:끼|meals?)/);const slots=explicit.length?explicit:count?(count[1]==="1"?["dinner"]:count[1]==="2"?["lunch","dinner"]:["breakfast","lunch","dinner"]):["breakfast","lunch","dinner"];
    const favorites=[];if(/한식|korean/.test(q))favorites.push("korean");if(/고기|닭|meat|chicken/.test(q)&&!/고기\s*(?:빼|제외|없이)/.test(q))favorites.push("meat");if(/생선|해산물|연어|고등어|전복|fish|seafood|salmon/.test(q))favorites.push("fish");if(/채소|야채|vegetable/.test(q))favorites.push("vegetable");if(/두부|tofu/.test(q))favorites.push("tofu");
    const goal=/단백질|protein/.test(q)?"protein":/채소\s*(?:위주|중심)|vegetable.focus|채식/.test(q)?"vegetable":"balanced";
    const kcal=q.match(/(\d{2,4})\s*(?:kcal|칼로리)\s*(?:이하|미만|이내|under|less)/i);
    return {query,goal,favorites,spice:/순한|맵지|mild/.test(q)?"mild":"any",slots,avoid:exclusions.join(", "),searchTerms,explicitSlots:Boolean(explicit.length||count),maxCalories:kcal?Number(kcal[1]):null,unsupported:/알레르|당뇨|질환|치료|임신|allerg|diabet|disease|pregnan|저염|나트륨|sodium|gluten|비건|vegan|칼로리|kcal/.test(q)};
  }
  if(designSearch)designSearch.addEventListener("submit",e=>{e.preventDefault();const q=designInput.value.trim();if(!q)return;designStatus.textContent=en?"Searching existing meal kits…":"기존 밀키트에서 조건에 맞는 메뉴를 찾고 있어요…";const pref=parseDesignQuery(q);if(state.catalog.length){showTasteRecommendations(pref);designStatus.textContent=en?"Recommendations below":"아래에 추천 메뉴를 준비했어요.";}else{pendingTaste=pref;}});
  $("diet-new")?.addEventListener("click",()=>{chat.replaceChildren(element("p",greeting,"diet-chat-bot"));section.querySelectorAll("[data-diet-goal]").forEach(b=>b.setAttribute("aria-pressed","false"));});
  (async()=>{
    try {
      const response=await fetch("/item/meal-plan/catalog?lang="+(en?"en":"ko"));
      if(!response.ok)throw new Error("Catalog unavailable");
      state.catalog=(await response.json()).menus;renderSpecials();
      if(pendingTaste){const pref=pendingTaste;pendingTaste=null;showTasteRecommendations(pref);await generate();return;}
      const url=new URL(location.href);
      if(url.searchParams.get("taste")==="1"&&["#meal-plan","#my-design"].includes(location.hash)){
        url.searchParams.delete("taste");history.replaceState(null,"",url.pathname+url.search+url.hash);
        try{const r=await fetch("/account/preferences",{credentials:"same-origin"});const data=await r.json();if(r.ok&&data.preferences){if(location.hash==="#my-design"){showTasteRecommendations(data.preferences);await generate();}else await applySavedTaste(data.preferences);return;}}catch{}
      }
      await generate();
    } catch {status.textContent=words.error;}
  })();
})();

// Static mascot image beside the home brand; only the search form sends AI questions.
(() => {
  const title=document.getElementById('hero-title'), robot=document.getElementById('open-helper');
  if(!title||!robot)return;
  const row=document.createElement('div');row.className='hero-title-robot-row';title.before(row);row.append(title);
  const slot=document.createElement('div');slot.className='hero-robot-slot';row.append(slot);slot.append(robot);
  const brand=document.querySelector("#home .home-brand-tagline"),question=document.querySelector("#home .home-consult-question");
  if(brand&&question){const copy=document.createElement("div");copy.className="home-brand-copy";copy.append(brand,question);row.append(copy);}
})();

/* View navigation: show exactly one storefront section; preserve selected meal plan and chat state. */
(() => {
  document.querySelector('#delivery')?.remove(); // Remove the retired view even in an older cached template.
  const views=[...document.querySelectorAll('main>[data-store-view]')];
  if(!views.length)return;
  const registered=new Set(views.map(v=>v.dataset.storeView));
  const aliases={'weekly-menu':'meal-plan','delivery':'home','support-question':'phone-assistant','meals':'meal-plan','inquiries':'community','spec-guide':'phone-assistant','recommend':'meal-plan','main':'home'};
  function selectedView(){const hash=location.hash.slice(1);return registered.has(hash)?hash:aliases[hash]||'home';}
  function showPage(){
    const page=selectedView();
    document.body.dataset.activeStoreView=page;
    for(const view of views)view.hidden=view.dataset.storeView!==page;
    for(const link of document.querySelectorAll('[data-store-nav]')){if(link.dataset.storeNav===page)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
    for(const link of document.querySelectorAll('.header-inner .language a'))link.href='/?lang='+link.lang+(page==='home'?'':'#'+page);
    if(location.hash==='#support-question') {
      requestAnimationFrame(()=>document.getElementById('support-question')?.focus({preventScroll:true}));
    }
    {
      window.scrollTo({top:0,left:0,behavior:'instant'});
      requestAnimationFrame(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});window.dispatchEvent(new Event('resize'));});
    }
  }
  window.addEventListener('hashchange',showPage);
  document.addEventListener('click',event=>{
    const link=event.target.closest('[data-plan-duration]');
    if(!link)return;
    const radio=[...document.querySelectorAll('input[name="plan-duration"]')].find(r=>r.value===link.dataset.planDuration);
    if(radio&&!radio.checked){radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));}
  });
  showPage();
})();

// Preserve the hanbok mascot art and its existing layout frame.
for(const img of document.querySelectorAll('img[src*="hansang-table-robot.png"]')){
  if(img.parentElement.classList.contains('hansang-mascot-frame'))continue;
  const frame=document.createElement('i');frame.className='hansang-mascot-frame';img.before(frame);frame.append(img);

}

// Individual color letters are kept as readable text in the wordmark.
for(const label of document.querySelectorAll('.brand-word small,.hero-video-end small')){
  if(label.textContent.trim()!=='HANSANG'||label.classList.contains('hansang-rainbow'))continue;
  label.classList.add('hansang-rainbow');label.replaceChildren(...Array.from('HANSANG',ch=>{const letter=document.createElement('span');letter.textContent=ch;return letter;}));
}

// Consistent colorful bot identity in the launcher and phone assistant.
helperTranslations.ko.helper='한상봇';helperTranslations.en.helper='Hansangbot';
for(const label of document.querySelectorAll('[data-helper-text="helper"]'))label.textContent=helperTranslations[helper.lang==='en'?'en':'ko'].helper;
for(const label of document.querySelectorAll('#open-helper > span strong,.phone-app-header strong')){
  label.classList.add('hansang-rainbow','hansang-bot-word');label.replaceChildren(...Array.from('HANSANGBOT',ch=>{const letter=document.createElement('span');letter.textContent=ch;return letter;}));
}

// Clean video presentation, with honest reference-media description outside the video.

// All AI 상담 entrances open the single existing Hansangbot conversation.
for(const link of document.querySelectorAll('[data-store-nav="phone-assistant"],.footer-links a[href="#phone-assistant"]')){
  link.removeAttribute('aria-haspopup');link.setAttribute('aria-controls','home-consult-input');link.addEventListener('click',event=>{event.preventDefault();presentHelper();});
}

/* The owner's new four-line home message, using the existing translated page language. */
(() => {
  const desc=document.querySelector("#home .hero-description");
  if(!desc)return;
  const en=document.documentElement.lang==="en";
  const lines=en?["Even when dining alone,","KRW 10,000 per kit","Give yourself","the gift of a healthy meal!"]:["혼밥도 외롭지 않게","한 끼 10,000원","건강식을 자신에게","선물하세요!"];
  desc.classList.add("hero-gift-message");
  desc.replaceChildren(...lines.map((line,i)=>{const span=document.createElement("span");span.textContent=line;span.className="hero-gift-line"+(i===1?" hero-gift-price":"")+(i===3?" hero-gift-final":"");return span;}));
})();



/* Header registration link, also for the currently cached template. */
(() => {
  const menu=document.querySelector(".account-menu");if(!menu)return;
  menu.querySelector(".nav-guest")?.remove();
  if(menu.querySelector(".nav-signup"))return;
  const login=menu.querySelector(".nav-login");if(!login)return;
  const en=document.documentElement.lang==="en";
  const signup=document.createElement("a");signup.className="nav-signup";signup.href="/signup?lang="+(en?"en":"ko");signup.textContent=en?"Sign up":"회원가입";login.after(signup);
})();

/* Setup selectors are temporarily hidden; explain only the visible controls. */
{const intro=document.querySelector("#meal-plan .plan-intro .section-subtitle");if(intro)intro.textContent=document.documentElement.lang==="en"?"Browse the weekly menu and customize your meals.":"일주일 식단을 살펴보고 원하는 메뉴로 교체해 보세요.";}

/* Blue highlight on the percentage only. */
{const value=document.querySelector("#home .hero-benefits>span:nth-child(2) strong");if(value){const raw=value.textContent;const pos=raw.indexOf("10%");if(pos>=0){const blue=document.createElement("span");blue.className="hero-discount-blue";blue.textContent="10%";value.replaceChildren(raw.slice(0,pos),blue,raw.slice(pos+3));}}}

/* Doorstep delivery illustration beside the gift message. */
(() => {
  const line=document.querySelector("#home .hero-gift-final");
  if(!line)return;
  const badge=document.createElement("span");badge.className="hero-door-delivery";
  badge.innerHTML='<svg viewBox="0 0 112 58" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="#D96B43" stroke-linecap="round" stroke-width="3"><path d="M3 20h22M8 30h13M2 40h25"/></g><rect x="26" y="10" width="53" height="36" rx="7" fill="#F4CD38" stroke="#244a35" stroke-width="1.7"/><path d="M79 18h13l13 13v15H77V18Z" fill="#327948" stroke="#244a35" stroke-width="1.7" stroke-linejoin="round"/><path d="M83 22h8l8 10H83Z" fill="#f6faff"/><path d="M28 45h76" stroke="#244a35" stroke-width="2" stroke-linecap="round"/><circle cx="43" cy="46" r="8" fill="#263c31"/><circle cx="43" cy="46" r="3.1" fill="#f5f2e8"/><circle cx="91" cy="46" r="8" fill="#263c31"/><circle cx="91" cy="46" r="3.1" fill="#f5f2e8"/><rect x="39" y="21" width="23" height="17" rx="2.5" fill="#fff8e4"/><path d="M50.5 20v18M39 26h23" stroke="#d95537" stroke-width="3.3"/><path d="M50 21q-13-8-8-10 5-2 8 10m1 0q13-8 8-10-5-2-8 10" fill="none" stroke="#d95537" stroke-width="2.5" stroke-linecap="round"/><circle cx="73" cy="15" r="2.5" fill="#fff3ba"/></svg>';
  const label=document.createElement("span");label.textContent=document.documentElement.lang==="en"?"Free delivery":"배송비 무료";badge.append(label);line.append(badge);
})();

{const label=document.querySelector("#home .hero-benefits>span:nth-child(3) small");if(label)label.textContent=document.documentElement.lang==="en"?"Free delivery":"전 상품 무료배송";}



// Seoul district picker with official Kakao Map search URL; no fabricated branch addresses.
(()=>{
 const select=document.querySelector("#seoul-district-select"),map=document.querySelector(".seoul-district-map");if(!select||!map)return;
 const en=document.documentElement.lang==="en",name=document.querySelector("#seoul-branch-name"),status=document.querySelector("#seoul-branch-status"),kakao=document.querySelector("#seoul-kakao-link"),plan=document.querySelector("#seoul-plan-link"),regionNote=document.querySelector("#build-region-note");
 for(const opt of select.options)opt.textContent=en?opt.dataset.en:opt.dataset.ko;
 const paths=[...map.querySelectorAll(".seoul-district.branch-enabled")];
 const branchButtons=[...document.querySelectorAll(".seoul-branch-choice")];
  const exampleAddresses={"11680":"서울 강남구 학동로 426","11500":"서울 강서구 화곡로 302","11305":"서울 강북구 도봉로89길 13","11740":"서울 강동구 성내로 25"};
  const sdkPanel=document.querySelector("#branch-sdk-map"), fallback=document.querySelector(".seoul-kakao-frame");
  let sdkMap=null,sdkBounds=null,sdkStarted=false;
  const positions=new Map(),overlays=new Map();
  function syncSdk(code){
   if(!sdkMap)return;
   for(const [k,overlay] of overlays)overlay.getContent().classList.toggle("selected",k===code);
   if(positions.has(code)){sdkMap.setLevel(5);sdkMap.panTo(positions.get(code));}
   else if(!code&&positions.size)sdkMap.setBounds(sdkBounds);
  }
  function startSdk(){
   const key=sdkPanel?.dataset.kakaoKey;
   if(!key||sdkStarted||document.querySelector("#seoul-branches")?.hidden)return;
   sdkStarted=true;
   const script=document.createElement("script");
   script.src="https://dapi.kakao.com/v2/maps/sdk.js?appkey="+encodeURIComponent(key)+"&autoload=false&libraries=services";
   script.onerror=()=>{sdkPanel.hidden=true;fallback.hidden=false;};
   script.onload=()=>{if(!window.kakao?.maps)return;window.kakao.maps.load(()=>{
    try{
     const K=window.kakao.maps;sdkPanel.hidden=false;
     sdkMap=new K.Map(sdkPanel,{center:new K.LatLng(37.5665,126.978),level:8});
     sdkBounds=new K.LatLngBounds();const geocoder=new K.services.Geocoder();
     let remaining=Object.keys(exampleAddresses).length;
     for(const [code,address] of Object.entries(exampleAddresses)){
      geocoder.addressSearch(address,(results,status)=>{
       if(status===K.services.Status.OK&&results.length){
        const pos=new K.LatLng(Number(results[0].y),Number(results[0].x));positions.set(code,pos);sdkBounds.extend(pos);
        const marker=document.createElement("button");marker.type="button";marker.className="hansang-map-pin";marker.textContent="H";marker.title=(en?"Demo location: ":"예시 지점: ")+address;marker.setAttribute("aria-label",marker.title);marker.addEventListener("click",()=>choose(code));
        const ov=new K.CustomOverlay({map:sdkMap,position:pos,content:marker,yAnchor:1,clickable:true});overlays.set(code,ov);
       }
       remaining--;if(remaining===0){if(!positions.size){sdkPanel.hidden=true;fallback.hidden=false;return;}fallback.hidden=true;sdkMap.relayout();syncSdk(select.value);}
      });
     }
    }catch{sdkPanel.hidden=true;fallback.hidden=false;}
   });};
   document.head.append(script);
  }
  window.addEventListener("hashchange",()=>{startSdk();if(sdkMap&&!document.querySelector("#seoul-branches")?.hidden)requestAnimationFrame(()=>sdkMap.relayout());});
  startSdk();

 function choose(code){
  if(![...select.options].some(o=>o.value===code))return;select.value=code;const opt=select.selectedOptions[0];if(!opt)return;
  paths.forEach(p=>{p.classList.toggle("selected",p.dataset.district===code);p.setAttribute("aria-pressed",String(p.dataset.district===code));});
  branchButtons.forEach(b=>{const selected=b.dataset.branchCode===code;b.classList.toggle("selected",selected);b.setAttribute("aria-pressed",String(selected));});
  const ko=opt.dataset.ko,local=en?opt.dataset.en:ko;
  name.textContent=code?(en?"Hansang "+local+" · planned":"한상 "+local.replace(/구$/u,"")+"지점 (예정)"):(en?"Four planned Hansang locations":"서울 한상 지점 4곳 (예정)");
  status.textContent=code?(en?"Sample reference address: "+exampleAddresses[code]+" (not an actual store).":"예시 주소: "+exampleAddresses[code]+" (실제 매장 아님)"):(en?"Choose a district.":"지역을 선택해 주세요.");
  kakao.href="https://map.kakao.com/link/search/"+encodeURIComponent(code?exampleAddresses[code]:"서울특별시");syncSdk(code);
  const large=document.querySelector("#seoul-kakao-large");if(large)large.href=kakao.href;
   const selectedNote=document.querySelector("#seoul-map-selection");if(selectedNote)selectedNote.textContent=code?(en?"Selected: Seoul · "+local+". Open Kakao Map to see this area.":"선택 지역: 서울 "+ko+" · 카카오맵에서 지역 보기를 눌러 확인하세요."):(en?"Seoul overview":"서울 전체 지도");
  if(regionNote){regionNote.hidden=!code;regionNote.textContent=code?(en?"Selected area (preview): ":"선택 지역 (미리보기): ")+local:"";}
 }
 for(const p of paths){p.addEventListener("click",()=>choose(p.dataset.district));p.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(p.dataset.district);}});}
 branchButtons.forEach(b=>b.addEventListener("click",()=>choose(b.dataset.branchCode)));
 select.addEventListener("change",()=>choose(select.value));
 plan.addEventListener("click",()=>{document.querySelector("#custom-mode")?.click();});
})();
(()=>{
 const section=document.querySelector("#meal-plan"),rec=document.querySelector("#recommended-mode"),custom=document.querySelector("#custom-mode"),note=document.querySelector("#build-mode-note");
 if(!section||!rec||!custom||!note)return;
 const en=document.documentElement.lang==="en";
 function mode(direct){section.classList.toggle("custom-build",direct);rec.setAttribute("aria-pressed",String(!direct));custom.setAttribute("aria-pressed",String(direct));note.textContent=direct?(en?"1. Meals and time · 2. Delivery date · 3. Pick dishes · 4. Review cart":"1. 끼니·시간 선택  →  2. 배송 희망일  →  3. 메뉴 직접 선택  →  4. 장바구니"):(en?"Replace dishes in the recommended plan.":"추천 식단에서 원하는 메뉴를 바꿀 수 있어요.");}
 rec.addEventListener("click",()=>mode(false));custom.addEventListener("click",()=>mode(true));mode(false);
})();



// Allow keyboard users to scroll the same compact ranking rows.
for(const row of document.querySelectorAll("#age-popularity .popularity-overall .popularity-list,#age-popularity .popularity-age-grid")){
  row.tabIndex=0;
}
