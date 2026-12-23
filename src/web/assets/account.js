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
      if(form.dataset.endpoint.endsWith("/signup")){const pending=sessionStorage.getItem("hansang-pending-taste");location.assign("/login?lang="+lang+"&registered=1"+(pending?"&next=taste":""));return;}
      const next=new URLSearchParams(location.search).get("next");
      location.assign("/my-page?lang="+lang+(next==="taste"?"#member-taste":""));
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
  target.append(el("h3",en?"Selected Hansang meal kits":"선택한 한상 밀키트"),el("p",(en?"Meals: ":"총 식사 구성: ")+plan.meal_count+(en?"":"끼")),el("p",(en?"Requested delivery: ":"배송 희망일: ")+plan.start_date));
  const details=el("details");details.append(el("summary",en?"View selected dishes":"선택한 메뉴 보기"));
  const list=el("ul");for(const m of plan.meals)list.append(el("li",m.date+" · "+m.slot_label+" · "+m.name));details.append(list);target.append(details);
  const actions=el("div",undefined,"member-cart-actions");actions.append(link());
  const remove=button(en?"Remove":"삭제","button",async()=>{remove.disabled=true;try{await post("/account/cart/remove",{});show(null);}catch(e){target.append(el("p",e.message));remove.disabled=false;}});
  actions.append(remove);target.append(actions);
  const rows=[[en?"Regular price":"정상가",money(plan.subtotal_price_krw)],[en?"Quantity discount ("+plan.discount_percent+"%)":"수량 할인 ("+plan.discount_percent+"%)","−"+money(plan.discount_krw)],[en?"Delivery":"배송비",en?"Free":"무료배송"],[en?"Total":"결제 예정 금액",money(plan.total_price_krw)]];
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





// Hansangbot-guided member preferences. All choices are stored locally; no external AI request.
(() => {
 const panel=document.getElementById("my-design-panel");if(!panel)return;
 const publicView=Boolean(document.getElementById("my-design"));
 const lang=en?"en":"ko",tr=(ko,eng)=>en?eng:ko,status=panel.querySelector("#my-design-status");
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x;};
 const defaults=()=>({favorites:[],goal:"balanced",spice:"any",avoid:"",slots:["lunch","dinner"]});
 const steps=[
 {key:"favorites",prompt:tr("오늘은 어떤 종류의 음식을 드시고 싶으신가요?","What kinds of food would you like today?"),kind:"checkbox",items:[["korean",tr("한식","Korean food")],["meat",tr("고기","Meat")],["fish",tr("생선","Fish")],["vegetable",tr("채소","Vegetables")]]},
 {key:"goal",prompt:tr("어떤 영양 구성의 식단을 선호하시나요?","What meal style do you prefer?"),kind:"radio",items:[["balanced",tr("균형식","Balanced")],["protein",tr("단백질 중심","Protein-focused")],["vegetable",tr("채소 중심","Vegetable-focused")]]},
 {key:"spice",prompt:tr("어느 정도의 맵기를 좋아하시나요?","How spicy do you like your food?"),kind:"radio",items:[["mild",tr("순한 맛","Mild")],["medium",tr("보통","Medium")],["hot",tr("매운맛","Hot")],["any",tr("상관없음","Any")]]},
 {key:"avoid",prompt:tr("피하고 싶은 식재료가 있으신가요?","Are there foods you prefer to avoid?"),kind:"text"},
 {key:"slots",prompt:tr("어떤 시간대에 식사를 하고 싶으신가요?","Which meal times would you like?"),kind:"checkbox",items:[["breakfast",tr("아침","Breakfast")],["lunch",tr("점심","Lunch")],["dinner",tr("저녁","Dinner")]]}
 ];
 let saved=null,draft=defaults(),step=0,busy=false,started=false,guest=false;
 const chat=el("div",null,"taste-conversation"),form=el("form",null,"taste-step"),controls=el("div",null,"design-actions");
 chat.setAttribute("role","log");chat.setAttribute("aria-live","polite");panel.prepend(chat,form,controls);form.hidden=true;
 const reply=(text,user=false)=>el("p",text,user?"diet-chat-user":"diet-chat-bot");
 const labels=(s)=>{const value=draft[s.key];return s.kind==="text"?value||tr("없어요","None"):s.items.filter(([v])=>Array.isArray(value)?value.includes(v):value===v).map(([,t])=>t).join(" · ")||tr("상관없어요","Any");};
 const button=(text,cls,fn)=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;};
 function render(){document.getElementById("design-recommendations")?.setAttribute("hidden","");chat.replaceChildren(reply(tr("안녕하세요! 한상봇이에요. 나에게 맞는 식단을 함께 설계해 볼까요?","Hello! I’m Hansangbot. Let’s design a meal plan for you.")));form.replaceChildren();controls.replaceChildren();
  const end=step===steps.length;
  for(let i=0;i<Math.min(step+1,steps.length);i++){chat.append(reply(steps[i].prompt));if(i<step)chat.append(reply(labels(steps[i]),true));}
  chat.scrollTop=chat.scrollHeight;
  if(end){chat.append(reply(tr("좋아요! 이 취향을 저장할까요? 언제든 다시 수정할 수 있어요.","Great! Save your preferences? You can edit them anytime.")));chat.scrollTop=chat.scrollHeight;form.hidden=true;controls.append(button(tr("이전 질문","Previous"),"add",()=>{step--;render();}),button(tr("식단 추천 받기","Preview meal plan"),"order-button",preview),button(guest?tr("로그인 후 취향 저장","Sign in to save"):tr("취향 저장","Save preferences"),"add",save));return;}
  form.hidden=false;const s=steps[step];const progress=el("p",`${step+1} / ${steps.length}`,"taste-progress");form.append(progress);
  if(s.kind==="text"){const input=el("input",null,"taste-free-text");input.name=s.key;input.maxLength=100;input.value=draft[s.key];input.placeholder=tr("예: 버섯, 김치 (없으면 비워두세요)","e.g. mushrooms, kimchi (optional)");input.setAttribute("aria-label",s.prompt);input.addEventListener("input",()=>draft[s.key]=input.value);form.append(input,el("small",tr("메뉴명 참고용입니다. 원재료 및 알레르기 안전을 보장하지 않습니다.","Menu name reference only. Ingredient and allergy safety are not verified."),"demo-note"));}
  else {const choices=el("div",null,"design-options");choices.setAttribute("role","group");choices.setAttribute("aria-label",s.prompt);for(const [value,text] of s.items){const l=el("label"),x=el("input");x.type=s.kind;x.name=s.key;x.value=value;x.checked=Array.isArray(draft[s.key])?draft[s.key].includes(value):draft[s.key]===value;x.addEventListener("change",()=>{draft[s.key]=s.kind==="checkbox"?[...choices.querySelectorAll('input:checked')].map(i=>i.value):value;});l.append(x,el("span",text));choices.append(l);}form.append(choices);}
  if(s.key==="spice")form.append(el("small",tr("맵기는 취향 기록용이며 실제 메뉴 맵기는 확인이 필요합니다.","Spice is saved as a preference; actual spice levels must be verified."),"demo-note"));
  const next=el("button",step===steps.length-1?tr("답변 확인","Review answers"):tr("다음 질문 →","Next question →"),"order-button");next.type="submit";if(step>0)controls.append(button(tr("이전 질문","Previous"),"add",()=>{step--;render();}));form.append(next);
 }
 form.addEventListener("submit",e=>{e.preventDefault();if(steps[step].key==="slots"&&!draft.slots.length){status.textContent=tr("식사 시간대를 하나 이상 선택해 주세요.","Select at least one meal time.");return;}status.textContent="";step++;render();});
 async function request(body){const r=await fetch("/account/preferences",{credentials:"same-origin",...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});const result=await r.json();if(!r.ok||!result.ok)throw Error((en?result.message_en:result.message)||tr("다시 시도해 주세요.","Please try again."));return result.preferences;}
 function summary(){chat.replaceChildren(reply(tr("등록된 나의 식단 취향이에요!","Here are your saved meal preferences!")));for(const s of steps){chat.append(reply(s.prompt),reply(labels(s),true));}form.hidden=true;controls.replaceChildren(button(tr("취향 수정","Edit preferences"),"add",()=>{step=0;render();}),button(tr("취향으로 식단 추천","Recommend meals"),"order-button",()=>{location.assign("/?lang="+lang+"&taste=1#my-design");}),button(tr("취향 삭제","Clear preferences"),"add",clear));}
 function preview(){if(publicView){window.dispatchEvent(new CustomEvent("hansang-preview-taste",{detail:{...draft,avoid:draft.avoid.trim()}}));}else{if(saved)location.assign("/?lang="+lang+"&taste=1#my-design");else status.textContent=tr("취향을 먼저 저장해 주세요.","Save preferences first.");}}
 async function save(){if(busy)return;busy=true;try{draft.avoid=draft.avoid.trim();if(guest){sessionStorage.setItem("hansang-pending-taste",JSON.stringify(draft));location.assign("/login?lang="+lang+"&next=taste");return;}saved=await request(draft);draft={...saved};summary();status.textContent=tr("취향이 저장되었습니다.","Preferences saved.");}catch(e){status.textContent=e.message;}finally{busy=false;}}
 async function clear(){if(busy)return;busy=true;try{await request({clear:true});saved=null;draft=defaults();step=0;render();status.textContent=tr("저장한 취향을 삭제했습니다.","Preferences cleared.");}catch(e){status.textContent=e.message;}finally{busy=false;}}
 async function start(){if(started||(publicView&&location.hash!=="#my-design"))return;started=true;status.textContent=tr("취향 불러오는 중…","Loading preferences…");try{
   const response=await fetch("/account/preferences",{credentials:"same-origin"});
   guest=response.status===401;
   if(guest){draft=defaults();render();status.textContent=tr("로그인 없이 식단을 설계해 보세요.","Design your meal plan without signing in.");return;}
   const result=await response.json();if(!response.ok||!result.ok)throw Error(tr("취향을 불러오지 못했어요.","Could not load preferences."));
   saved=result.preferences;draft=saved?{...saved}:defaults();
   if(!publicView){const pending=sessionStorage.getItem("hansang-pending-taste");if(pending){draft=JSON.parse(pending);sessionStorage.removeItem("hansang-pending-taste");step=steps.length;render();status.textContent=tr("이전에 선택한 답변입니다. 확인 후 저장해 주세요.","Review your selected answers and save them.");return;}}
   if(saved)summary();else render();status.textContent="";
 }catch(e){status.textContent=e.message;started=false;}}
 if(publicView)window.addEventListener("hashchange",start);start();
})();
