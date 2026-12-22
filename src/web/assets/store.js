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
let exportEntries = [];

const phoneDock = document.querySelector("#phone-support-dock");
const modalDock = document.querySelector("#helper-support-dock");
const supportPanel = document.querySelector(".helper-support");
const phoneLanguage = document.querySelector("#phone-language");

function presentHelper() {
  if (supportPanel && modalDock) modalDock.append(supportPanel);
  helper.showModal();
}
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


openHelper.addEventListener("click", () => {
  helperEmpty.hidden = true;
  exportDetails.hidden = true;
  copyStatus.textContent = "";
  presentHelper();
});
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
  presentHelper();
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
  const buttons = [...section.querySelectorAll("[data-community]")];
  const status = section.querySelector("#community-status");
  const list = section.querySelector("#community-list");
  let sequence = 0;
  async function selectCategory(button) {
    const request = ++sequence;
    const category = button.dataset.community;
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    list.replaceChildren(); status.textContent = section.dataset.loading;
    try {
      const response = await fetch("/board/category/" + encodeURIComponent(category), {headers: {"Accept":"application/json"}});
      if (!response.ok) throw new Error("Category unavailable");
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new Error("Invalid response");
      if (request !== sequence) return;
      const safeRows = rows.filter(row => row && row.category === category && typeof row.title === "string" && typeof row.content === "string");
      const nodes = safeRows.map((row, i) => {
        const li = document.createElement("li"), details = document.createElement("details"), summary = document.createElement("summary");
        const number = document.createElement("span"), title = document.createElement("span"), body = document.createElement("div");
        number.className = "inquiry-number"; number.textContent = String(i + 1).padStart(2, "0");
        title.className = "inquiry-subject"; title.textContent = row.title;
        body.className = "inquiry-detail";
        const label = document.createElement("strong"), p = document.createElement("p");
        label.textContent = section.dataset.detail; p.textContent = row.content;
        summary.append(number,title); body.append(label,p); details.append(summary,body); li.append(details); return li;
      });
      list.replaceChildren(...nodes);
      status.textContent = safeRows.length ? String(safeRows.length) + " " + section.dataset.count : section.dataset.empty;
    } catch {
      if (request === sequence) status.textContent = section.dataset.error;
    }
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
  support.querySelectorAll("[data-support-quick]").forEach(button => button.addEventListener("click", () => {
    if (send.disabled) return;
    question.value = strings()[button.dataset.supportQuick]; question.focus();
  }));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const q = question.value.trim();
    if (!q || !product.value || send.disabled) return;
    const lang = language();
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
    loading:"Building your recommended plan…", ready:"Choose a replacement for any day. The price stays the same.",
    error:"Could not load the plan. Check your date and try again.", week:"Batch", day:"Day", change:"Replace menu",
    meal:" meals", batch:" proposed deliveries", total:"Meal kit total", date:"Proposed", submitted:"Demo request prepared: ",
    noOrder:"No actual order or delivery was created. View the preview in My account or Admin in this browser.",
    review:"Check the confirmation box first.", saveError:"Browser storage is unavailable; the preview is shown here only."
  } : {
    loading:"추천 식단을 구성하고 있어요…", ready:"원하는 날짜의 메뉴를 바꿔 보세요. 하루 가격은 그대로입니다.",
    error:"식단을 불러오지 못했어요. 날짜를 확인하고 다시 시도해 주세요.", week:"배송", day:"일차", change:"메뉴 교체",
    meal:"끼", batch:"회 나눔 배송", total:"밀키트 상품 합계", date:"희망일", submitted:"실습 신청 미리보기 번호: ",
    noOrder:"실제 주문·결제·배송은 생성되지 않았습니다. 같은 브라우저에서 마이페이지·관리자페이지 미리보기를 확인할 수 있어요.",
    review:"먼저 확인 체크박스를 선택해 주세요.", saveError:"브라우저 저장을 사용할 수 없어 신청서를 이 화면에만 표시합니다."
  };
  const fmt = n => new Intl.NumberFormat(en ? "en-US" : "ko-KR",{style:"currency",currency:"KRW",maximumFractionDigits:0}).format(n);
  const grid=$("plan-grid"), status=$("plan-status"), weeks=$("plan-weeks"), dialog=$("plan-dialog");
  const review=$("plan-review"), submit=$("plan-submit");
  const state={catalog:[],plan:null,ids:[],active:0,revision:0,reviewed:null};
  function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
  const slotLabels={breakfast:en?"Breakfast":"아침",lunch:en?"Lunch":"점심",dinner:en?"Dinner":"저녁"};
  const combos={1:[["breakfast"],["lunch"],["dinner"]],2:[["breakfast","lunch"],["breakfast","dinner"],["lunch","dinner"]],3:[["breakfast","lunch","dinner"]]};
  const count=()=>Number($("plan-meals-per-day").value);
  function updateSlots(){const select=$("plan-slots");select.replaceChildren();for(const slots of combos[count()]){const opt=element("option",slots.map(s=>slotLabels[s]).join(" + "));opt.value=slots.join(",");select.append(opt);}select.selectedIndex=select.options.length-1;}
  function updatePrices(){for(const [key,days,discount] of [["week",7,5],["month",30,20]]){const original=days*count()*10000;$("plan-"+key+"-original").textContent=fmt(original);$("plan-"+key+"-price").textContent=fmt(original*(100-discount)/100);$("plan-"+key+"-info").textContent=days*count()+words.meal+" · "+discount+"% "+(en?"off":"할인")+(days===30?(en?" · Free delivery":" · 무료배송"):"");}}
  function quoteText(plan){return (en?"Normal ":"정상가 ")+fmt(plan.subtotal_price_krw)+" · "+plan.discount_percent+"% "+(en?"off ":"할인 ")+fmt(plan.discount_krw);}
  function payload(ids){return {days:Number(section.querySelector('input[name="plan-duration"]:checked').value),meals_per_day:count(),meal_slots:$("plan-slots").value.split(","),style:$("plan-style").value,start_date:$("plan-start").value||null,menu_ids:ids||null,lang:en?"en":"ko"};}
  function visual(menu){const box=element("div",undefined,"plan-meal-visual");setVisual(box,menu);return box;}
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
    entries.forEach((card,i)=>{card.classList.add("hero-weekly-card");card.hidden=i!==0;});
    slides.replaceChildren(...entries);
    const prev=makeButton("‹",label[0],"hero-weekly-arrow"),next=makeButton("›",label[1],"hero-weekly-arrow");
    const pause=makeButton("Ⅱ",label[2],"hero-weekly-pause");
    const dots=element("div",undefined,"hero-weekly-days");
    const buttons=days.map((d,i)=>{const b=makeButton(d,en?entries[i].querySelector("strong").textContent:d+"요일","hero-weekly-day");b.addEventListener("click",()=>{show(i);schedule();});dots.append(b);return b;});
    function show(n){
      index=(n+entries.length)%entries.length;
      entries.forEach((card,i)=>{card.hidden=i!==index;});
      buttons.forEach((b,i)=>b.setAttribute("aria-current",i===index?"true":"false"));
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
  async function weekly(){try {const week=await request("preview",{days:7,meals_per_day:3,lang:en?"en":"ko"});const track=$("menu-carousel");track.replaceChildren();const labels=en?["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]:["월요일","화요일","수요일","목요일","금요일","토요일","일요일"];for(let day=1;day<=7;day++){const group=week.meals.filter(m=>m.day===day);const a=element("a",undefined,"feature-meal");a.href="#meal-plan";const pic=visual(group[1]);pic.classList.add("weekly-visual");const text=element("div",undefined,"feature-meal-copy");text.append(element("strong",labels[day-1]));for(const m of group)text.append(element("span",m.slot_label+" · "+m.name));a.append(pic,text);track.append(a);}renderHomeWeek(track);const prev=$("carousel-prev"),next=$("carousel-next");prev.disabled=true;next.disabled=false;track.addEventListener("scroll",()=>{prev.disabled=track.scrollLeft<=2;next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;},{passive:true});}catch{$("menu-carousel").textContent=words.error;const slides=$("hero-weekly-slides");if(slides)slides.textContent=words.error;}}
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
        inner.append(element("span",slotLabels[slot],"plan-slot"),element("h3",menu.name));
        const label=element("label",words.change),select=element("select");select.setAttribute("aria-label",day+" "+slotLabels[slot]+" "+words.change);select.dataset.day=String(day);select.dataset.slot=slot;
        state.catalog.filter(m=>m.slots.includes(slot)).forEach(m=>{const opt=element("option",m.name);opt.value=m.id;opt.selected=m.id===menu.id;select.append(opt);});
        select.addEventListener("change",()=>{state.ids[i]=select.value;resetReview();const chosen=state.catalog.find(m=>m.id===select.value);setVisual(pic,chosen);inner.querySelector("h3").textContent=chosen.name;});
        label.append(select);inner.append(label);tile.append(pic,inner);group.append(tile);
      }card.append(group);grid.append(card);
    }
    $("plan-price").textContent=words.total+" · "+fmt(plan.total_price_krw);
    $("plan-discount-summary").textContent=quoteText(plan);$("plan-shipping-note").textContent=plan.shipping_fee_krw===0?(en?"Monthly delivery: ₩0":"월간 무료배송 · 배송비 0원"):(en?"Weekly shipping quoted separately":"주간 배송비 별도 확인");
    $("plan-batch-summary").textContent=plan.meal_count+words.meal+" · "+plan.delivery_batches.length+words.batch;
    $("plan-summary").hidden=false;review.disabled=false;
  }
  async function generate(preserve=false) {
    const rev=++state.revision;
    review.disabled=true; $("plan-generate").disabled=true; resetReview(); status.textContent=words.loading;
    try {
      const data=payload(preserve&&state.ids.length===count()*Number(section.querySelector('input[name="plan-duration"]:checked').value)?state.ids:null);
      const plan=await request("preview",data);
      if(rev!==state.revision)return;
      state.plan=plan; state.ids=[...plan.menu_ids]; state.active=Math.min(preserve?state.active:0,plan.delivery_batches.length-1);
      $("plan-start").value=plan.start_date;status.textContent=words.ready; draw();
    } catch {if(rev===state.revision){state.plan=null;grid.replaceChildren();weeks.replaceChildren();$("plan-summary").hidden=true;status.textContent=words.error;}}
    finally {if(rev===state.revision)$("plan-generate").disabled=false;}
  }
  function packing(plan) {
    $("plan-review-total").textContent=words.total+" "+fmt(plan.total_price_krw)+" · "+plan.meal_count+words.meal+" · "+quoteText(plan);
    const target=$("plan-packing");target.replaceChildren();target.append(element("p",plan.shipping_fee_krw===0?(en?"Free delivery · ₩0":"무료배송 · 0원"):(en?"Shipping quoted separately":"배송비 별도 확인")));
    for(const batch of plan.delivery_batches) {
      const box=element("section",undefined,"plan-pack");
      box.append(element("strong",words.week+" "+batch.batch+" · "+words.date+" "+batch.delivery_date+" · "+batch.kits+words.meal));
      const ul=element("ul");for(const kit of batch.packing_list)ul.append(element("li",kit.name+" × "+kit.quantity));
      box.append(ul);target.append(box);
    }
  }
  updateSlots();updatePrices();weekly();
  $("plan-meals-per-day").addEventListener("change",()=>{updateSlots();updatePrices();generate();});
  $("plan-slots").addEventListener("change",()=>generate());
  section.querySelectorAll('input[name="plan-duration"]').forEach(r=>r.addEventListener("change",()=>generate()));
  $("plan-style").addEventListener("change",()=>generate());
  $("plan-start").addEventListener("change",()=>generate(true));
  $("plan-generate").addEventListener("click",()=>generate());
  review.addEventListener("click",async()=>{
    if(!state.plan)return;review.disabled=true;resetReview();
    const rev=state.revision;const chosen=payload(state.ids.slice());
    try {
      const plan=await request("preview",chosen);if(rev!==state.revision)return;
      state.reviewed={...chosen,menu_ids:plan.menu_ids,start_date:plan.start_date};packing(plan);submit.disabled=false;dialog.showModal();
    } catch {status.textContent=words.error;}
    finally {review.disabled=false;}
  });
  submit.addEventListener("click",async()=>{
    if(!state.reviewed||!$("plan-confirm").checked){$("plan-receipt").textContent=words.review;return;}
    submit.disabled=true;
    try {
      const receipt=await request("request-preview",{...state.reviewed,confirmed:true});
      if(receipt.recorded!==false||receipt.delivery_confirmed!==false||!receipt.preview_only)throw new Error("Unexpected receipt");
      packing(receipt);
      let note=words.noOrder;
      try{localStorage.setItem("hansang-meal-plan-demo-v2",JSON.stringify(receipt));}catch{note=words.saveError;}
      $("plan-receipt").textContent=words.submitted+receipt.reference+"\n"+note;
      state.reviewed=null;
    } catch {$("plan-receipt").textContent=words.error;submit.disabled=false;}
  });
  (async()=>{
    try {
      const response=await fetch("/item/meal-plan/catalog?lang="+(en?"en":"ko"));
      if(!response.ok)throw new Error("Catalog unavailable");
      state.catalog=(await response.json()).menus;
      await generate();
    } catch {status.textContent=words.error;}
  })();
})();

// Dock the larger mascot beside the hero title; float outside the opening view.
(() => {
  const title=document.getElementById('hero-title'), robot=document.getElementById('open-helper');
  if(!title||!robot)return;
  const original=document.createComment('helper-launcher-home');robot.before(original);
  const row=document.createElement('div');row.className='hero-title-robot-row';title.before(row);row.append(title);
  const slot=document.createElement('div');slot.className='hero-robot-slot';row.append(slot);
  let scheduled=false;
  function place(){
    scheduled=false;
    const home=(!document.body.dataset.activeStoreView||document.body.dataset.activeStoreView==='home');
    const dock=home&&row.getBoundingClientRect().bottom>100;
    robot.classList.remove('robot-under-login');robot.classList.toggle('robot-beside-title',dock);
    robot.style.removeProperty('left');robot.style.removeProperty('top');
    if(dock&&robot.parentElement!==slot)slot.append(robot);
    else if(!dock&&robot.parentElement===slot)original.after(robot);
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(place);}}
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('hashchange',schedule);
  place();
})();

/* View navigation: show exactly one storefront section; preserve selected meal plan and chat state. */
(() => {
  const views=[...document.querySelectorAll('main>[data-store-view]')];
  if(!views.length)return;
  const registered=new Set(views.map(v=>v.dataset.storeView));
  const aliases={'support-question':'phone-assistant','meals':'meal-plan','inquiries':'community','spec-guide':'phone-assistant','recommend':'meal-plan','main':'home'};
  function selectedView(){const hash=location.hash.slice(1);return registered.has(hash)?hash:aliases[hash]||'home';}
  function showPage(){
    const page=selectedView();
    document.body.dataset.activeStoreView=page;
    for(const view of views)view.hidden=view.dataset.storeView!==page;
    for(const link of document.querySelectorAll('[data-store-nav]')){if(link.dataset.storeNav===page)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');}
    for(const link of document.querySelectorAll('.header-actions .language a'))link.href='/?lang='+link.lang+(page==='home'?'':'#'+page);
    if(location.hash==='#support-question') {
      requestAnimationFrame(()=>document.getElementById('support-question')?.focus({preventScroll:true}));
    }
    window.scrollTo({top:0,left:0,behavior:'instant'});
    requestAnimationFrame(()=>{window.scrollTo({top:0,left:0,behavior:'instant'});window.dispatchEvent(new Event('resize'));});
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

// Apply the same vector lemon mark to each mascot, without changing the original art.
for(const img of document.querySelectorAll('img[src*="hansang-table-robot.png"]')){
  if(img.parentElement.classList.contains('hansang-mascot-frame'))continue;
  const frame=document.createElement('i');frame.className='hansang-mascot-frame';img.before(frame);frame.append(img);
  const badge=document.createElementNS('http://www.w3.org/2000/svg','svg');badge.setAttribute('class','hansang-mascot-badge');badge.setAttribute('viewBox','0 0 72 56');badge.setAttribute('aria-hidden','true');badge.setAttribute('focusable','false');
  badge.innerHTML='<ellipse cx="36" cy="28" rx="35" ry="27" fill="#F7ECD6"/><path d="M10 31C7 24 11 15 20 9s23-7 35 1l8 2-2 8c6 13-3 26-15 31-11 5-24 3-32-3l-8-3 3-8z" fill="#F4CD38"/><path d="M43 9C47 1 58 0 65 4c-4 8-11 12-22 5z" fill="#327948"/><path d="M16 28c0-6 4-11 9-14" fill="none" stroke="#FFF4AF" stroke-width="4" stroke-linecap="round"/>';frame.append(badge);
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

// Quick question from the home hero, using the existing single support form.
(() => {
  const row=document.querySelector('.hero-title-robot-row');const supportForm=document.getElementById('support-form');const question=document.getElementById('support-question');
  if(!row||!supportForm||!question)return;
  const en=document.documentElement.lang==='en';const bar=document.createElement('form');bar.className='hero-quick-question';bar.setAttribute('role','search');bar.setAttribute('aria-label',en?'Ask Hansangbot':'한상봇에게 질문하기');
  bar.innerHTML='<svg class="hero-question-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="search" maxlength="500" required autocomplete="off"><button type="submit"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>';
  const input=bar.querySelector('input');input.placeholder=en?'Ask me anything':'궁금한 것을 질문해줘';input.setAttribute('aria-label',en?'Your question':'궁금한 내용');bar.querySelector('button').setAttribute('aria-label',en?'Send question':'질문 보내기');row.before(bar);const actions=document.querySelector('#home .hero-actions');if(actions){actions.querySelector('.hero-assistant')?.remove();bar.after(actions);}
  // The hero field is a direct launcher; typing happens inside the same chat dialog.
  input.readOnly=true;input.required=false;input.setAttribute('aria-haspopup','dialog');input.setAttribute('aria-controls','order-helper');input.setAttribute('aria-expanded','false');
  const submit=bar.querySelector('button');submit.type='button';submit.setAttribute('aria-haspopup','dialog');submit.setAttribute('aria-controls','order-helper');submit.setAttribute('aria-label',en?'Open Hansangbot':'한상봇 상담 열기');
  let launching=false;
  const launch=()=>{if(launching||helper.open)return;launching=true;input.setAttribute('aria-expanded','true');openHelper.click();question.focus();};
  input.addEventListener('focus',launch);
  input.addEventListener('pointerdown',event=>{event.preventDefault();if(!helper.open){launching=false;launch();}});
  input.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();launch();}});
  submit.addEventListener('click',launch);
  bar.addEventListener('submit',event=>{event.preventDefault();launch();});
  helper.addEventListener('close',()=>{input.setAttribute('aria-expanded','false');requestAnimationFrame(()=>{launching=false;});});
})();

// All AI 상담 entrances open the single existing Hansangbot conversation.
for(const link of document.querySelectorAll('[data-store-nav="phone-assistant"],.footer-links a[href="#phone-assistant"]')){
  link.setAttribute('aria-haspopup','dialog');link.setAttribute('aria-controls','order-helper');link.addEventListener('click',event=>{event.preventDefault();if(!helper.open)openHelper.click();document.getElementById('support-question')?.focus();});
}

/* The owner's new four-line home message, using the existing translated page language. */
(() => {
  const desc=document.querySelector("#home .hero-description");
  if(!desc)return;
  const en=document.documentElement.lang==="en";
  const lines=en?["Even when dining alone,","KRW 10,000 per meal","Give yourself","the gift of a healthy meal!"]:["혼밥도 외롭지 않게","한 끼 10,000원","건강식을 자신에게","선물하세요!"];
  desc.classList.add("hero-gift-message");
  desc.replaceChildren(...lines.map((line,i)=>{const span=document.createElement("span");span.textContent=line;span.className="hero-gift-line"+(i===1?" hero-gift-price":"")+(i===3?" hero-gift-final":"");return span;}));
})();

/* Recipient address entry leads to the existing login screen; preview never stores addresses. */
(() => {
  const desc=document.querySelector("#home .hero-description");
  if(!desc)return;
  const en=document.documentElement.lang==="en";
  const form=document.createElement("form");form.id="hero-recipient-address";form.className="hero-recipient-address";form.autocomplete="off";
  const label=document.createElement("label");label.htmlFor="recipient-address";label.textContent=en?"Enter the recipient's delivery address":"이 음식을 받으실 분의 주소를 입력하세요";
  const row=document.createElement("div");row.className="recipient-address-row";
  const input=document.createElement("input");input.id="recipient-address";input.type="text";input.required=true;input.maxLength=250;input.autocomplete="off";input.placeholder=en?"Recipient's address":"배송받을 주소 입력";input.setAttribute("aria-describedby","recipient-address-note");
  const btn=document.createElement("button");btn.type="submit";btn.textContent=en?"Log in →":"로그인 →";
  const note=document.createElement("small");note.id="recipient-address-note";note.textContent=en?"Your address is not saved yet.":"주소는 아직 저장되지 않아요.";
  row.append(input,btn);form.append(label,row,note);desc.after(form);
  form.addEventListener("submit",event=>{event.preventDefault();if(!input.value.trim()){input.setCustomValidity(en?"Enter an address.":"주소를 입력해 주세요.");input.reportValidity();return;}input.value="";location.assign("/login?lang="+(en?"en":"ko"));});
  input.addEventListener("input",()=>input.setCustomValidity(""));
})();

/* A friendly, clickable speech bubble for the home mascot. */
(() => {
  const slot=document.querySelector("#home .hero-robot-slot"), robot=document.querySelector("#open-helper");
  if(!slot||!robot)return;
  const en=document.documentElement.lang==="en";
  const bubble=document.createElement("button");bubble.type="button";bubble.className="hero-robot-speech";
  bubble.textContent=en?"Wondering what to eat for dinner tonight?":"오늘 저녁 뭐 먹을지 고민되시나요?";
  bubble.setAttribute("aria-haspopup","dialog");bubble.setAttribute("aria-controls","order-helper");
  bubble.addEventListener("click",()=>{if(!helper.open)robot.click();document.getElementById("support-question")?.focus();});
  slot.prepend(bubble);
})();
