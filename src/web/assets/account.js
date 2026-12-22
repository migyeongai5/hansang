"use strict";

const form = document.querySelector(".account-form");
if (form) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    document.querySelector("#account-status").hidden = false;
  });
}

// Render only the latest intentionally created demo receipt from this browser.
(() => {
  const target=document.querySelector("#plan-account-preview");if(!target)return;
  const en=document.documentElement.lang==="en";
  function add(tag,text){const el=document.createElement(tag);el.textContent=text;target.append(el);return el;}
  add("h2",en?"Single-serving plan demo":"1인 건강식단 신청 미리보기");
  add("p",en?"Demo in this browser only. No actual customer order.":"이 브라우저에서만 보이는 실습 내용입니다. 실제 고객 주문은 아닙니다.");
  let r;try{r=JSON.parse(localStorage.getItem("hansang-meal-plan-demo-v2")||"null");}catch{return;}
  if(!r||r.preview_only!==true||r.recorded!==false||!Array.isArray(r.delivery_batches)||![7,30].includes(r.days)||r.version!==2||![1,2,3].includes(r.meals_per_day)||r.meal_count!==r.days*r.meals_per_day||r.total_price_krw!==r.days*r.meals_per_day*10000*(r.days===7?.95:.8))return;
  add("strong",String(r.reference)+" · "+new Intl.NumberFormat(en?"en-US":"ko-KR",{style:"currency",currency:"KRW"}).format(r.total_price_krw));
  for(const b of r.delivery_batches) {
    const p=add("p",(en?"Proposed batch ":"희망 배송 ")+b.batch+" · "+b.delivery_date+" · "+b.kits+(en?" kits":"끼"));
    if(Array.isArray(b.packing_list)) {const ul=document.createElement("ul");for(const kit of b.packing_list){const li=document.createElement("li");li.textContent=String(kit.name)+" × "+kit.quantity;ul.append(li);}target.append(ul);}
  }
})();

// Individual color letters are kept as readable text in the wordmark.
for(const label of document.querySelectorAll('.brand-word small,.hero-video-end small')){
  if(label.textContent.trim()!=='HANSANG'||label.classList.contains('hansang-rainbow'))continue;
  label.classList.add('hansang-rainbow');label.replaceChildren(...Array.from('HANSANG',ch=>{const letter=document.createElement('span');letter.textContent=ch;return letter;}));
}

/* Guest mode is only public meal-plan browsing, never an authenticated account. */
(() => {
  if(location.pathname!=="/login"||!form||document.querySelector(".guest-entry"))return;
  const en=document.documentElement.lang==="en";
  const section=document.createElement("section");section.className="guest-entry";
  const separator=document.createElement("span");separator.className="guest-divider";separator.textContent=en?"or":"또는";
  const link=document.createElement("a");link.className="guest-login-button";link.href="/?lang="+(en?"en":"ko")+"#meal-plan";link.textContent=en?"Continue as a guest":"비회원으로 계속하기";
  const note=document.createElement("small");note.textContent=en?"Browse and build a meal plan without signing up.":"회원가입 없이 식단을 선택하고 신청 미리보기를 이용할 수 있어요.";
  section.append(separator,link,note);form.after(section);
})();
