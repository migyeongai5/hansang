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
      if(form.dataset.endpoint.endsWith("/signup")&&result.confirm_email){status.textContent=en?"Check your email and confirm your account before signing in.":"가입 요청 완료! 이메일 인증 후 로그인해 주세요.";status.hidden=false;return;}
      if(form.dataset.endpoint.endsWith("/signup")){const pending=sessionStorage.getItem("hansang-pending-taste");location.assign("/login?lang="+lang+"&registered=1"+(pending?"&next=taste":""));return;}
      const next=new URLSearchParams(location.search).get("next");
      location.assign(result.role==="admin"&&next==="/admin"?"/admin?lang="+lang:"/my-page?lang="+lang+(next==="taste"?"#member-taste":""));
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
 const target=document.querySelector("#member-cart"), checkout=document.querySelector("#member-checkout"), orders=document.querySelector("#member-orders");
 if(!target||!checkout)return;
 const lang=en?"en":"ko",money=n=>new Intl.NumberFormat(en?"en-US":"ko-KR",{style:"currency",currency:"KRW"}).format(n);
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;};
 const post=async(path,data)=>{const r=await fetch(path,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});const j=await r.json();if(!r.ok||!j.ok)throw new Error((en?j.message_en:j.message)||"Request failed");return j;};
 let orderEnabled=false;
 async function loadOrders(){
  if(!orders)return;
  try{
   const r=await fetch("/account/orders",{credentials:"same-origin"});const j=await r.json();
   if(!r.ok||!j.ok)throw Error((en?j.message_en:j.message)||"Order lookup unavailable");
   orderEnabled=j.enabled;
   orders.replaceChildren();
   if(!j.enabled){orders.append(el("p",en?"Order storage is not connected.":"주문 저장 연동 준비 중입니다."));return;}
   if(!j.orders.length){orders.append(el("p",en?"No test orders yet.":"저장된 테스트 주문이 없습니다."));return;}
   for(const o of j.orders){const details=el("details");details.append(el("summary",o.id.slice(0,8)+" · "+o.quantity+(en?" kits · ":"개 · ")+money(o.total_price_krw)),el("p",o.start_date+" · "+(en?"Test request (not paid)":"테스트 주문 (미결제)")));const ul=el("ul");for(const m of o.meals||[])ul.append(el("li",m.date+" · "+m.name));details.append(ul);orders.append(details);}
  }catch(e){orders.replaceChildren(el("p",e.message));}
 }
 const link=()=>{const a=el("a",en?"Choose / edit meal plan":"밀키트 선택·변경하기","member-edit-link");a.href="/?lang="+lang+"#meal-plan";return a;};
 const button=(text,cls,action)=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",action);return b;};
 function show(plan,expired=false){
  target.replaceChildren();checkout.replaceChildren();
  if(!plan){target.append(el("p",expired?(en?"Choose a new delivery date.":"배송 희망일을 다시 선택해 주세요."):(en?"Your cart is empty.":"장바구니에 담긴 밀키트가 없습니다.")),link());checkout.append(el("p",en?"Add a meal plan to continue.":"밀키트를 장바구니에 담아 주세요."));return;}
  target.append(el("h3",en?"Selected Hansang meal kits":"선택한 한상 밀키트"),el("p",(en?"Meals: ":"총 식사 구성: ")+plan.meal_count+(en?"":"끼")),el("p",(en?"Requested delivery: ":"배송 희망일: ")+plan.start_date));
  const details=el("details");details.append(el("summary",en?"View selected dishes":"선택한 메뉴 보기"));
  const list=el("ul");for(const m of plan.meals)list.append(el("li",m.date+" · "+m.slot_label+" · "+m.name+" · "+money(m.price_krw??10000)));details.append(list);target.append(details);
  const actions=el("div",undefined,"member-cart-actions");actions.append(link());
  const remove=button(en?"Remove":"삭제","button",async()=>{remove.disabled=true;try{await post("/account/cart/remove",{});show(null);}catch(e){target.append(el("p",e.message));remove.disabled=false;}});
  actions.append(remove);target.append(actions);
  const rows=[[en?"Product total":"상품 금액",money(plan.subtotal_price_krw)],[en?"New Year discount":"새해한상 할인","−"+money(plan.discount_krw||0)],[en?"Delivery":"배송비",en?"Free":"무료배송"],[en?"Total":"결제 예정 금액",money(plan.total_price_krw)]];
  const summary=el("dl",undefined,"member-payment-summary");for(const [k,v] of rows)summary.append(el("dt",k),el("dd",v));checkout.append(summary);
  const status=el("p",en?"Test only. No payment or order is processed.":"실제 결제 및 주문은 진행되지 않습니다.");status.setAttribute("role","status");
  const pay=button(en?"Preview payment":"결제 미리보기","order-button",async()=>{pay.disabled=true;try{const r=await post("/account/checkout-preview",{lang});if(!r.preview_only||r.charged!==false||r.order_created!==false)throw new Error("Unexpected response");status.textContent=(en?"Payment preview confirmed: ":"결제 미리보기 완료: ")+money(r.total_price_krw)+(en?". No charge made.":" · 실제 청구 없음");}catch(e){status.textContent=e.message;}finally{pay.disabled=false;}});
  checkout.append(pay,status);
  if(orderEnabled){
   const order=button(en?"Save test order":"테스트 주문 저장","order-button",async()=>{
    if(!confirm(en?"Save this test order to Supabase? No payment or delivery.":"이 식단을 테스트 주문으로 저장할까요? 실제 결제 및 배송은 진행되지 않습니다."))return;
    order.disabled=true;
    const key="hansang-order-request";
    let requestId;
    try{
     const fingerprint=JSON.stringify([plan.start_date,plan.menu_ids,plan.selected_indices]);
     let pending;try{pending=JSON.parse(sessionStorage.getItem(key)||"null");}catch{}
     requestId=pending?.fingerprint===fingerprint?pending.id:crypto.randomUUID();
     sessionStorage.setItem(key,JSON.stringify({id:requestId,fingerprint}));
     const r=await post("/account/orders",{confirmed:true,request_id:requestId});
     status.textContent=(en?"Test order saved: ":"테스트 주문 저장 완료: ")+r.order.id.slice(0,8)+" · "+money(r.order.total_price_krw);
     await loadOrders();
    }catch(e){status.textContent=e.message;order.disabled=false;}
   });
   checkout.append(order);
  }
 }
 try{
  await loadOrders();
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


// Assignment demo uses isolated browser data. Live data remains administrator-only.
(()=>{
 const root=document.querySelector("#admin-dashboard"), panels=document.querySelector("#admin-panels");
 if(!root||!panels)return;
 panels.tabIndex=0;
 const tr=(ko,enText)=>en?enText:ko;
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const btn=(label,cls,fn)=>{const b=el("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;};
 const money=n=>new Intl.NumberFormat(en?"en-US":"ko-KR",{style:"currency",currency:"KRW"}).format(Number(n));
 const demo=root.dataset.mode==="demo";
 const demoKey="hansang-admin-assignment-v1";
 const fixtures=()=>({
   item:[
    {id:"demo-item-1",name:tr("나물 비빔밥 밀키트","Vegetable bibimbap meal kit"),price:10000,rate:1,spec:{hansang_meal:true,active:true,slots:["lunch","dinner"],name_en:"Vegetable bibimbap meal kit"}},
    {id:"demo-item-2",name:tr("연어구이 현미밥 밀키트","Grilled salmon rice meal kit"),price:10000,rate:1,spec:{hansang_meal:true,active:true,slots:["lunch","dinner"],name_en:"Grilled salmon rice meal kit"}},
    {id:"demo-item-3",name:tr("단호박죽 밀키트","Pumpkin porridge meal kit"),price:10000,rate:1,spec:{hansang_meal:true,active:true,slots:["breakfast"],name_en:"Pumpkin porridge meal kit"}}
   ],
   board:[
    {id:"demo-board-1",title:tr("[예시] 한상 이용 안내","[Example] Welcome to Hansang"),content:tr("상품과 게시글 CRUD를 시연해 보세요.","Try creating, editing and deleting sample records."),category:"NOTICE"},
    {id:"demo-board-2",title:tr("[예시] 밀키트 조리법","[Example] Meal kit instructions"),content:tr("조리법을 확인합니다.","Check the preparation instructions."),category:"RECIPE"}
   ]
 });
 let demoData;
 if(demo){
  try{const saved=JSON.parse(sessionStorage.getItem(demoKey)||"null");demoData=saved&&Array.isArray(saved.item)&&Array.isArray(saved.board)?saved:fixtures();}catch{demoData=fixtures();}
  document.querySelector("#admin-demo-reset")?.addEventListener("click",()=>{if(confirm(tr("이 탭의 예시 데이터만 초기화할까요?","Reset only the demo data in this tab?"))){try{sessionStorage.removeItem(demoKey);}catch{}location.reload();}});
 }
 const demoRequest=(path,method,data)=>{
  if(path==="/account/admin/orders"&&method==="GET")return {enabled:true,orders:JSON.parse(root.dataset.demoOrders||"[]")};
  const match=path.match(/^\/(item|board)\/(getall|create|modify|delete)(?:\/([^/]+))?$/);
  if(!match)throw Error(tr("예시 데이터 기능만 사용할 수 있습니다.","Only demo records are available."));
  const [,kind,action,encodedId]=match, rows=demoData[kind], id=encodedId?decodeURIComponent(encodedId):null;
  if(action==="getall"&&method==="GET")return rows;
  if(action==="create"&&method==="POST")rows.push({...data,id:"demo-"+kind+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)});
  else if((action==="modify"&&method==="PUT")||(action==="delete"&&method==="DELETE")){
   const idx=rows.findIndex(r=>r.id===id);
   if(idx<0)throw Error(tr("예시 데이터가 없습니다.","Demo record not found."));
   if(action==="modify")rows[idx]={...rows[idx],...data,id}; else rows.splice(idx,1);
  }else throw Error(tr("지원하지 않는 예시 기능입니다.","Unsupported demo operation."));
  try{sessionStorage.setItem(demoKey,JSON.stringify(demoData));}catch{}
  return {ok:true};
 };
 const request=async(path,method="GET",data)=>{
  if(demo)return demoRequest(path,method,data);
  const r=await fetch(path,{method,credentials:"same-origin",headers:{"Accept":"application/json",...(data?{"Content-Type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})});
  if(!r.ok){throw new Error(r.status===401?tr("다시 로그인해 주세요.","Please sign in again."):r.status===403?tr("관리자 권한이 필요합니다.","Administrator access required."):r.status===404?tr("데이터가 없습니다.","Record not found."):tr("데이터베이스 또는 입력값을 확인하세요. (","Check database or input. (")+r.status+")");}
  return r.json();
 };
 function build(kind){
  const item=kind==="item", singular=item?tr("상품","Product"):tr("게시글","Post");
  const box=el("section",undefined,"cart-box admin-panel");
  const header=el("div",undefined,"admin-panel-head");
  header.append(el("h2",item?(demo?tr("상품 관리 (예시)","Product records (Demo)"):tr("상품 관리 (Supabase)","Product records (Supabase)")):(demo?tr("게시판 관리 (예시)","Board records (Demo)"):tr("게시판 관리 (Supabase)","Board records (Supabase)"))));
  const status=el("p",tr("목록을 불러오는 중…","Loading records…"),"admin-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const note=el("p",demo?tr("등록·조회·수정·삭제를 체험하세요. 실제 DB에는 저장되지 않습니다.","Try create, read, update and delete. No live database changes."):item?tr("고객용 식단 공개를 선택하면 1개 10,000원 상품을 식단에 표시합니다.","Publish a KRW 10,000 product in the customer meal-plan catalog."):tr("공지사항·리뷰·레시피의 제목, 내용 및 분류를 Supabase에 저장합니다.","Manage titles, content and categories in Supabase."),"demo-note");
  const form=el("form",undefined,"admin-editor");form.hidden=true;
  const editing=el("h3");form.append(editing);
  const fields={};
  function field(key,label,tag="input",type="text"){
   const l=el("label",label);const input=el(tag);input.name=key;input.required=true;
   if(tag==="input")input.type=type;
   if(tag==="textarea")input.rows=4;
   l.append(input);form.append(l);fields[key]=input;return input;
  }
  if(item){
   field("name",tr("상품명","Product name")).maxLength=120;
   const price=field("price",tr("DB 상품 가격 (원)","Database unit price (KRW)"),"input","number");price.min="0";price.max="2147483647";price.step="1";
   const rate=field("rate",tr("비율 (기존 DB 필드)","Rate (existing DB field)"),"input","number");rate.min="0";rate.max="999.99";rate.step=".01";
   const publish=field("meal_publish",tr("고객 식단 공개 설정","Meal catalog publication"),"select");publish.required=false;
   for(const [value,label] of [["",tr("공개 안 함","Not published")],["breakfast",tr("아침","Breakfast")],["lunch,dinner",tr("점심·저녁","Lunch and dinner")],["breakfast,lunch,dinner",tr("모든 식사","All meals")],["lunch",tr("점심","Lunch")],["dinner",tr("저녁","Dinner")],["breakfast,lunch",tr("아침·점심","Breakfast and lunch")],["breakfast,dinner",tr("아침·저녁","Breakfast and dinner")]]){const option=el("option",label);option.value=value;publish.append(option);}
   const english=field("meal_name_en",tr("영문 메뉴명 (선택)","English meal name (optional)"));english.required=false;english.maxLength=120;
   const spec=field("spec",tr("상품 상세 정보 (JSON, 선택)","Product details (JSON, optional)"),"textarea");spec.required=false;spec.maxLength=12000;spec.placeholder='{"servings":1}';
  } else {
   field("title",tr("제목","Title")).maxLength=180;
   field("content",tr("내용","Content"),"textarea").maxLength=4000;
   const category=field("category",tr("분류","Category"),"select");category.required=false;
   for(const [value,label] of [["",tr("분류 없음 / 기존 유지","Uncategorized / keep existing")],["NOTICE",tr("공지사항","Notice")],["REVIEW",tr("리뷰","Review")],["RECIPE",tr("레시피","Recipe")]]){const option=el("option",label);option.value=value;category.append(option);}
  }
  const controls=el("div",undefined,"admin-form-actions"),submit=el("button",tr("저장","Save"),"order-button");submit.type="submit";
  controls.append(submit,btn(tr("취소","Cancel"),"add",()=>{form.hidden=true;editingId=null;}));form.append(controls);
  const list=el("div",undefined,"admin-list");let editingId=null,busy=false;
  const refresh=btn(tr("새로고침","Refresh"),"add",load);
  const add=btn(tr("새 "+singular+" 등록","Add "+singular),item?"order-button admin-add-product":"order-button",()=>openEditor(null));
  header.append(refresh,add);box.append(header,note,status,form,list);panels.append(box);
  function openEditor(row){
   editingId=row?String(row.id):null;
   editing.textContent=editingId?tr(singular+" 수정","Edit "+singular):tr(singular+" 등록","Add "+singular);
   for(const key of Object.keys(fields))fields[key].value=row?.[key]??(key==="price"?10000:key==="rate"?1:"");
   if(item){fields.spec.value=row?.spec==null?"":JSON.stringify(row.spec,null,2);fields.meal_publish.value=row?.spec?.hansang_meal&&row?.spec?.active?(row.spec.slots||[]).join(","):"";fields.meal_name_en.value=row?.spec?.name_en||"";}
   form.hidden=false;Object.values(fields)[0].focus();
  }
  async function load(){
   refresh.disabled=true;status.textContent=tr("목록을 불러오는 중…","Loading records…");
   try{
    const rows=await request("/"+kind+"/getall");
    if(!Array.isArray(rows))throw Error(tr("목록 형식 오류","Unexpected list format"));
    document.querySelector("#admin-"+kind+"-count").textContent=String(rows.length);
    list.replaceChildren();
    if(!rows.length)list.append(el("p",tr("등록된 데이터가 없습니다.","No records yet."),"demo-note"));
    for(const row of rows){
     if(row.id==null)continue;
     const r=el("article",undefined,"admin-row");const info=el("div",undefined,"admin-row-info");
     info.append(el("strong",String(item?row.name??"—":row.title??"—")));
     if(item)info.append(el("small",money(row.price)+" · "+(row.spec?.active&&row.spec?.hansang_meal?tr("식단 공개","Meal published"):tr("식단 미공개","Not published"))));
     else {const labels={NOTICE:tr("공지사항","Notice"),REVIEW:tr("리뷰","Review"),RECIPE:tr("레시피","Recipe")};info.append(el("small",labels[row.category]??tr("분류 없음","Uncategorized")));const d=el("details");d.append(el("summary",tr("내용 보기","View content")),el("p",String(row.content??"")));info.append(d);}
     const actions=el("div",undefined,"admin-row-actions");
     actions.append(btn(tr("수정","Edit"),"add",()=>openEditor(row)),btn(tr("삭제","Delete"),"admin-danger",async()=>{
      if(busy||!confirm(demo?tr("이 예시 데이터를 삭제할까요?","Delete this sample record?"):tr("이 "+singular+"을(를) DB에서 삭제할까요? 복구할 수 없을 수 있습니다.","Permanently delete this record?")))return;
      busy=true;
      try{await request("/"+kind+"/delete/"+encodeURIComponent(String(row.id)),"DELETE");form.hidden=true;editingId=null;await load();status.textContent=tr("삭제 완료","Deleted");}catch(e){status.textContent=e.message;}finally{busy=false;}
     }));
     r.append(info,actions);list.append(r);
    }
    status.textContent=demo?tr("예시 데이터 · 총 "+rows.length+"건","Demo data · "+rows.length+" records"):tr("Supabase 연결 확인 · 총 "+rows.length+"건","Supabase connected · "+rows.length+" records");
   }catch(e){status.textContent=e.message;document.querySelector("#admin-"+kind+"-count").textContent="—";}
   finally{refresh.disabled=false;}
  }
  form.addEventListener("submit",async(e)=>{
   e.preventDefault();if(busy)return;
   const data={};for(const [k,v] of Object.entries(fields))data[k]=k==="price"||k==="rate"?Number(v.value):v.value.trim();
   if(item){let spec={};if(data.spec){try{spec=JSON.parse(data.spec);if(!spec||typeof spec!=="object"||Array.isArray(spec))throw Error();}catch(e){status.textContent=tr("상품 상세는 JSON 객체 형식으로 입력해 주세요.","Product details must be a JSON object.");return;}}if(data.meal_publish&&data.price!==10000){status.textContent=tr("고객용 밀키트 가격은 10,000원입니다.","Customer meal kits must cost KRW 10,000.");return;}if(data.meal_publish||spec.hansang_meal){spec={...spec,hansang_meal:true,active:!!data.meal_publish,slots:data.meal_publish?data.meal_publish.split(","):[],name_en:data.meal_name_en};}data.spec=spec;delete data.meal_publish;delete data.meal_name_en;}else if(!data.category){delete data.category;}
   if(Object.values(data).some(x=>typeof x==="string"&&!x)){status.textContent=tr("필수 입력값을 확인해 주세요.","Fill in all required fields.");return;}
   busy=true;submit.disabled=true;
   try{await request("/"+kind+(editingId?"/modify/"+encodeURIComponent(editingId):"/create"),editingId?"PUT":"POST",data);editingId=null;form.hidden=true;await load();status.textContent=tr("저장 완료","Saved");}
   catch(e){status.textContent=e.message;}
   finally{busy=false;submit.disabled=false;}
  });
  load();
 }
 build("item");build("board");
 const pending=el("section",undefined,"cart-box admin-panel");pending.append(el("h2",tr("테스트 주문 관리","Test order management")));panels.append(pending);
 (async()=>{try{
  const result=await request("/account/admin/orders");
   if(demo){
    const rows=result.orders, controls=el("div",undefined,"demo-orders-toolbar"), query=el("input"), age=el("select"), status=el("p",undefined,"demo-note"), list=el("div",undefined,"demo-orders-list"), paging=el("div",undefined,"demo-orders-pages");
    query.type="search";query.placeholder=tr("주문번호·메뉴·예시 회원 검색","Search order, menu, sample member");query.setAttribute("aria-label",query.placeholder);
    age.setAttribute("aria-label",tr("연령대 필터","Age filter"));
    for(const [value,label] of [["",tr("전체 연령","All ages")],...Array.from(new Map(rows.map(r=>[r.age_group,r.age_label])).entries())]){const option=el("option",label);option.value=value;age.append(option);}
    let page=1;const size=10;const prev=btn(tr("이전","Previous"),"add",()=>{page--;render();}),next=btn(tr("다음","Next"),"add",()=>{page++;render();}),pageLabel=el("span");
    pending.append(el("p",tr("가상 주문 "+rows.length+"건 · 예시 주문금액 ","Fictional orders: "+rows.length+" · Sample amount ")+money(rows.reduce((n,r)=>n+r.total_price_krw,0)),"demo-note"));
    controls.append(query,age);paging.append(prev,pageLabel,next);pending.append(controls,status,list,paging);
    function render(){const q=query.value.trim().toLowerCase(),filtered=rows.filter(r=>(!age.value||r.age_group===age.value)&&(!q||[r.id,r.name,r.customer,r.age_label].some(v=>String(v).toLowerCase().includes(q))));const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.max(1,Math.min(page,pages));list.replaceChildren();status.textContent=tr("예시 주문 "+filtered.length+"건","Sample orders: "+filtered.length);pageLabel.textContent=page+" / "+pages;prev.disabled=page===1;next.disabled=page===pages;for(const r of filtered.slice((page-1)*size,page*size)){const a=el("article",undefined,"demo-order-row"),main=el("div"),side=el("div",undefined,"demo-order-price");main.append(el("strong",r.id+" · "+r.name),el("small",r.created_at+" · "+r.customer+" · "+r.age_label));side.append(el("strong",money(r.total_price_krw)),el("small",r.quantity+tr("개 · 예시 접수"," kits · Demo request")));a.append(main,side);list.append(a);}if(!filtered.length)list.append(el("p",tr("검색 결과가 없습니다.","No matching sample orders.")));}
    query.addEventListener("input",()=>{page=1;render();});age.addEventListener("change",()=>{page=1;render();});render();return;
   }

  if(!result.enabled){pending.append(el("p",tr("주문 DB 연동 준비 중입니다.","Order DB is not enabled.")));return;}
  pending.append(el("p",tr("미결제 테스트 주문이며 실제 배송하지 않습니다.","Unpaid test orders; no real deliveries."),"demo-note"));
  if(!result.orders.length)pending.append(el("p",tr("저장된 주문 없음","No orders yet")));
  for(const row of result.orders){const detail=el("details");detail.append(el("summary",row.id.slice(0,8)+" · "+row.quantity+tr("개 · "," kits · ")+money(row.total_price_krw)),el("p",row.start_date+" · "+row.status));const list=el("ul");for(const m of row.meals||[])list.append(el("li",m.date+" · "+m.name));detail.append(list);pending.append(detail);}
 }catch(e){pending.append(el("p",e.message));}})();
})();
