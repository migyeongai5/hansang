-- Initial 24 reference menus from src/app/item_app.py (including three tteokguk kits).
-- All base prices are 10000; the backend applies the 3-item seasonal promotion.
-- Existing rows are not overwritten. Run only for a fresh test/new project.
begin;
insert into public.item (id,name,price,rate,spec) values
 ('pumpkin-porridge','단호박죽·삶은 달걀·사과',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Pumpkin porridge, egg and apple"}'::jsonb),
 ('oats-yogurt','오트밀·플레인 요거트·견과',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Oats, plain yogurt and nuts"}'::jsonb),
 ('abalone-porridge','전복죽·데친 채소',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Abalone porridge and vegetables"}'::jsonb),
 ('egg-rice','잡곡밥·채소 달걀찜·김',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Multigrain rice, steamed egg and seaweed"}'::jsonb),
 ('sandwich','통밀 달걀 샌드위치·과일',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Wholegrain egg sandwich and fruit"}'::jsonb),
 ('tofu-porridge','두부 채소죽·바나나',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Tofu vegetable porridge and banana"}'::jsonb),
 ('rice-ball','현미 주먹밥·달걀·토마토',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast"],"name_en":"Brown rice balls, egg and tomatoes"}'::jsonb),
 ('bibimbap-bowl','나물 비빔밥·두부',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Vegetable bibimbap and tofu"}'::jsonb),
 ('chicken-bowl','닭가슴살 채소덮밥·양배추',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Chicken vegetable rice bowl and cabbage"}'::jsonb),
 ('tofu-roll','유부채소 김밥·두부 샐러드',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Tofu gimbap and salad"}'::jsonb),
 ('abalone-rice','전복 버섯 영양밥·채소',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Abalone mushroom rice and vegetables"}'::jsonb),
 ('salmon-rice','연어구이·현미밥·브로콜리',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Salmon, brown rice and broccoli"}'::jsonb),
 ('japchae-tofu','채소 잡채·두부·잡곡밥',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Japchae, tofu and multigrain rice"}'::jsonb),
 ('lentil-rice','렌틸콩 채소 카레·현미밥',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Lentil vegetable curry and brown rice"}'::jsonb),
 ('soft-tofu','순두부찌개·현미밥·나물',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Soft tofu stew, brown rice and greens"}'::jsonb),
 ('mackerel','고등어구이·잡곡밥·무나물',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Mackerel, multigrain rice and radish"}'::jsonb),
 ('soybean-stew','된장찌개·잡곡밥·채소',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Soybean stew, multigrain rice and vegetables"}'::jsonb),
 ('perilla-mushroom','버섯 들깨탕·현미밥·두부',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Perilla mushroom soup, brown rice and tofu"}'::jsonb),
 ('chicken-soup','닭고기 채소국·잡곡밥',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Chicken vegetable soup and multigrain rice"}'::jsonb),
 ('fishcake-soup','어묵 채소탕·잡곡밥',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Fish cake vegetable soup and multigrain rice"}'::jsonb),
 ('seafood-pancake','해물 파전·채소·잡곡밥',10000,0,'{"hansang_meal":true,"active":true,"slots":["lunch","dinner"],"name_en":"Seafood pancake, vegetables and multigrain rice"}'::jsonb),
 ('tteokguk-beef','소고기 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef rice cake soup meal kit"}'::jsonb),
 ('tteokguk-sagol','사골 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Beef bone broth rice cake soup meal kit"}'::jsonb),
 ('tteokguk-oyster','매생이 굴 떡국 밀키트',10000,0,'{"hansang_meal":true,"active":true,"slots":["breakfast","lunch","dinner"],"name_en":"Seaweed and oyster rice cake soup meal kit"}'::jsonb)
on conflict (id) do nothing;
commit;
