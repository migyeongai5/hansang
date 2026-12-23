"use strict";

const form = document.querySelector(".account-form");
const en = document.documentElement.lang === "en";
if (form && form.dataset.endpoint) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status=document.querySelector("#account-status");
    const button=form.querySelector('button[type="submit"]');
    button.disabled=true;
    status.hidden=true;
    const data=Object.fromEntries(new FormData(form));
    data.consent=form.elements.consent?.checked===true;
    try{
      const response=await fetch(form.dataset.endpoint,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:JSON.stringify(data)});
      const result=await response.json();
      if(!response.ok || !result.ok) throw new Error((en?result.message_en:result.message)||(en?"Please try again.":"다시 시도해 주세요."));
      const lang=en?"en":"ko";
      if(form.dataset.endpoint.endsWith("/signup")){location.assign("/login?lang="+lang+"&registered=1");return;}
      location.assign("/my-page?lang="+lang);
    }catch(error){status.textContent=error.message;status.hidden=false;}
    finally{button.disabled=false;}
  });
  if(new URLSearchParams(location.search).get("registered")==="1"){
    const status=document.querySelector("#account-status");
    status.textContent=en?"Account created. Please sign in.":"회원가입 완료! 아이디와 비밀번호로 로그인해 주세요.";
    status.hidden=false;
  }
}
const logout=document.querySelector("#member-logout");
if(logout)logout.addEventListener("click",async()=>{
  logout.disabled=true;
  try{
    const response=await fetch("/account/logout",{method:"POST",headers:{"Content-Type":"application/json"},credentials:"same-origin",body:"{}"});
    if(!response.ok)throw new Error();
    location.assign("/login?lang="+(en?"en":"ko"));
  }catch{logout.disabled=false;alert(en?"Sign-out failed. Try again.":"로그아웃에 실패했습니다. 다시 시도해 주세요.");}
});

// Authenticated weekly cart and demo payment.
(async()=>{
 const target=document.querySelector("#member-cart"), checkout=document.querySelector("#member-checkout");
 if(!target||!checkout)return;
 const lang=en?"en":"ko",money=n=>new Intl.NumberFormat(en?"en-US":"ko-KR",{style:"currency",currency:"KRW"}).format(n);
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
 const post=async(path,data)=>{const r=await fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});const j=await r.json();if(!r.ok||!j.ok)throw new Error((en?j.message_en:j.message)||"Request failed");return j;};
 const link=()=>{const a=el("a",en?"Choose / edit meal plan":"밀키트 선택·변경하기","member-edit-link");a.href="/?lang="+lang+"#meal-plan";return a;};
 const button=(text,cls,action)=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",action);return b;};
 function show(plan,expired=false){
  target.replaceChildren();checkout.replaceChildren();
  if(!plan){target.append(el("p",expired?(en?"Choose a new delivery date.":"배송 희망일을 다시 선택해 주세요."):(en?"Your cart is empty.":"장바구니에 담긴 밀키트가 없습니다.")),link());checkout.append(el("p",en?"Add a meal plan to continue.":"밀키트를 장바구니에 담아 주세요."));return;}
  target.append(el("h3",en?"7-day Hansang meal plan":"한상 일주일 밀키트"),el("p",(en?"Meals: ":"총 식사 구성: ")+plan.meal_count+(en?"":"끼")),el("p",(en?"Requested delivery: ":"배송 희망일: ")+plan.start_date));
  const details=el("details");details.append(el("summary",en?"View selected dishes":"선택한 메뉴 보기"));
  const list=el("ul");for(const m of plan.meals)list.append(el("li",m.date+" · "+m.slot_label+" · "+m.name));details.append(list);target.append(details);
  const actions=el("div",undefined,"member-cart-actions");actions.append(link());
  const remove=button(en?"Remove":"삭제","button",async()=>{remove.disabled=true;try{await post("/account/cart/remove",{});show(null);}catch(e){target.append(el("p",e.message));remove.disabled=false;}});
  actions.append(remove);target.append(actions);
  const rows=[[en?"Regular price":"정상가",money(plan.subtotal_price_krw)],[en?"7-day discount (10%)":"일주일 할인 (10%)","−"+money(plan.discount_krw)],[en?"Delivery":"배송비",en?"Free":"무료배송"],[en?"Total":"결제 예정 금액",money(plan.total_price_krw)]];
  const summary=el("dl",undefined,"member-payment-summary");for(const [k,v] of rows)summary.append(el("dt",k),el("dd",v));checkout.append(summary);
  const status=el("p",en?"Test only. No payment or order is processed.":"실제 결제 및 주문은 진행되지 않습니다.");status.setAttribute("role","status");
  const pay=button(en?"Preview payment":"결제 미리보기","order-button",async()=>{pay.disabled=true;try{const r=await post("/account/checkout-preview",{lang});if(!r.preview_only||r.charged!==false||r.order_created!==false)throw new Error("Unexpected response");status.textContent=(en?"Payment preview confirmed: ":"결제 미리보기 완료: ")+money(r.total_price_krw)+(en?". No charge made.":" · 실제 청구 없음");}catch(e){status.textContent=e.message;}finally{pay.disabled=false;}});
  checkout.append(pay,status);
 }
 try{
  const pending=sessionStorage.getItem("hansang-pending-cart");
  if(pending){const result=await post("/account/cart",{...JSON.parse(pending),lang});sessionStorage.removeItem("hansang-pending-cart");show(result.cart);return;}
  const r=await fetch("/account/cart?lang="+lang,{credentials:"same-origin"});const result=await r.json();if(!r.ok||!result.ok)throw new Error(en?"Cart unavailable.":"장바구니를 불러올 수 없습니다.");show(result.cart,result.expired);
 }catch(e){target.replaceChildren(el("p",e.message),link());}
})();

// Individual color letters are kept as readable text in the wordmark.
for(const label of document.querySelectorAll('.brand-word small,.hero-video-end small')){
  if(label.textContent.trim()!=='HANSANG'||label.classList.contains('hansang-rainbow'))continue;
  label.classList.add('hansang-rainbow');label.replaceChildren(...Array.from('HANSANG',ch=>{const letter=document.createElement('span');letter.textContent=ch;return letter;}));
}

// Remove the previous guest entry while a cached backend is still running.
document.querySelectorAll(".guest-entry").forEach(el=>el.remove());
if(form){
 const field=form.querySelector('input[type="email"]');
 if(field){
  field.type="text"; field.name="username";field.autocomplete="username";
  field.parentElement.firstChild.textContent=document.documentElement.lang==="en"?"Username":"아이디";
 }
}

{const template=document.querySelector("#member-coverage-template"),checkout=document.querySelector(".member-checkout");if(template&&checkout){const coverage=template.content.cloneNode(true);checkout.before(coverage);}}

// Local nationwide delivery coverage illustration; no address or third-party request.
for(const panel of document.querySelectorAll(".delivery-coverage")){
 const status=panel.querySelector(".coverage-status");
 panel.querySelectorAll(".coverage-region").forEach(btn=>btn.addEventListener("click",()=>{
  const index=btn.dataset.coverageIndex;
  panel.querySelectorAll(".coverage-region").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
  panel.querySelectorAll(".coverage-pin").forEach(p=>p.classList.toggle("selected",p.dataset.coveragePin===index));
  const en=document.documentElement.lang==="en";
  status.textContent=en?btn.dataset.coverageEn+" · free delivery planned":btn.dataset.coverageKo+" · 무료배송 예정";
 }));
}
