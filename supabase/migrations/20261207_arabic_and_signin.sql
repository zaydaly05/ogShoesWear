-- Arabic product text, and orders only from signed-in customers.

-- ---------------------------------------------------------------------------
-- 1. Orders need a signed-in customer
-- ---------------------------------------------------------------------------
do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.place_order(jsonb, jsonb, text, text)'::regprocedure);
  out := replace(src, E'begin\n  if p_payment_method not in',
    E'begin\n  if auth.uid() is null then\n    raise exception ''SIGN_IN_REQUIRED'' using errcode = ''P0001'';\n  end if;\n  if p_payment_method not in');
  if out = src then raise exception 'place_order sign-in patch did not apply'; end if;
  execute out;
end $$;

revoke execute on function public.place_order(jsonb, jsonb, text, text) from anon;

-- ---------------------------------------------------------------------------
-- 2. Arabic text for shoes and colours (empty = show the English text)
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists name_ar text,
  add column if not exists description_ar text,
  add column if not exists features_ar text[] not null default '{}';
alter table public.product_colorways add column if not exists color_name_ar text;

do $$
declare src text; out text;
begin
  src := pg_get_functiondef('public.admin_save_product(jsonb)'::regprocedure);

  out := replace(src, E'description = left(trim(coalesce(p->>''description'', '''')), 2000),',
    E'description = left(trim(coalesce(p->>''description'', '''')), 2000),\n'
    || E'    name_ar = nullif(left(trim(coalesce(p->>''nameAr'', '''')), 80), ''''),\n'
    || E'    description_ar = nullif(left(trim(coalesce(p->>''descriptionAr'', '''')), 2000), ''''),\n'
    || E'    features_ar = coalesce((select array_agg(left(trim(f), 120)) from jsonb_array_elements_text(coalesce(p->''featuresAr'', ''[]'')) f where trim(f) <> ''''), ''{}''),');
  if out = src then raise exception 'admin_save_product text patch did not apply'; end if;
  src := out;

  out := replace(src, E'insert into public.product_colorways (product_id, color_name, color_hex, palette, sort_order)\n      values (pid, trim(cw->>''name''), pal->>''upper'', pal, n)',
    E'insert into public.product_colorways (product_id, color_name, color_name_ar, color_hex, palette, sort_order)\n      values (pid, trim(cw->>''name''), nullif(left(trim(coalesce(cw->>''nameAr'', '''')), 40), ''''), pal->>''upper'', pal, n)');
  if out = src then raise exception 'admin_save_product colour insert patch did not apply'; end if;
  src := out;

  out := replace(src, E'set color_name = trim(cw->>''name''),',
    E'set color_name = trim(cw->>''name''), color_name_ar = nullif(left(trim(coalesce(cw->>''nameAr'', '''')), 40), ''''),');
  if out = src then raise exception 'admin_save_product colour update patch did not apply'; end if;
  execute out;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Arabic text for the current shoes
-- ---------------------------------------------------------------------------
update public.products p set description_ar = v.d, features_ar = v.f
from (values
  ('og-one-high', 'الحذاء الموجود في شعارنا. حذاء عالي الرقبة ومبطّن، بجزء علوي من الجلد المخيط، ونعل مطاطي ثابت، ورقبة تحتضن الكاحل دون أن تجرحه.',
    array['جزء علوي من الجلد الطبيعي', 'رقبة مبطّنة حول الكاحل', 'نعل مطاطي متين', 'فرش داخلي إسفنجي قابل للإزالة']),
  ('og-street-low', 'حذاء منخفض للاستخدام اليومي يناسب الجينز والشورت والسويت بانتس. طبقات من الشامواه الناعم، وفرش مريح، ونعل مطاطي مسطح بلون العسل.',
    array['جزء علوي من الشامواه والشبك', 'فرش داخلي مريح', 'نعل خارجي من المطاط الطبيعي', 'مقدمة مقوّاة']),
  ('og-runner-x', 'حذاء تدريب يومي خفيف بنعل أوسط إسفنجي مرن وجزء علوي محبوك يسمح بمرور الهواء. مصمَّم للجري الهادئ والأيام الطويلة على قدميك.',
    array['جزء علوي محبوك', 'نعل أوسط إسفنجي سريع الاستجابة', 'حلقة سحب عند الكعب', 'الوزن: 255 جم (مقاس 42)']),
  ('og-court-pro', 'حذاء كرة سلة عالي الرقبة يثبّت الكعب، بقاعدة عريضة للحركات السريعة ونعل بنقشة متعرجة للملاعب الداخلية.',
    array['كعب مقوّى يثبّت القدم', 'نعل بنقشة متعرجة للتماسك', 'نعل أوسط يمتص الصدمات', 'قاعدة أمامية عريضة']),
  ('og-trail-grip', 'للممرات الترابية والأرصفة المبتلة. نتوءات عميقة، وواقٍ لمقدمة القدم، وشبك مقاوم للماء يجف بسرعة.',
    array['شبك مقاوم للماء', 'نتوءات تماسك بعمق 4 مم', 'واقٍ لمقدمة الحذاء', 'طبقة حماية من الصخور أسفل القدم']),
  ('og-slip-lite', 'حذاء بدون رباط بجوانب مطاطية ونعل ناعم ومرن. سهل اللبس والخلع، وخفيف لدرجة أنك تأخذه معك في أي مكان.',
    array['جوانب مطاطية مرنة', 'نعل مطاطي مرن', 'فرش داخلي قابل للغسل', 'الوزن: 190 جم (مقاس 38)']),
  ('og-mini-high', 'حذاؤنا عالي الرقبة بمقاسات الأطفال، مع شريط لاصق ليلبسه طفلك بنفسه، ومقدمة مطاطية قوية تتحمل اللعب.',
    array['شريط لاصق سهل الفتح والغلق', 'واقٍ مطاطي لمقدمة الحذاء', 'نعل لا يترك أثرًا على الأرض', 'المقاسات من 28 إلى 35']),
  ('og-mini-runner', 'حذاء جري خفيف لأيام المدرسة والإجازات، برباط مطاطي فلا حاجة لربط أي شيء.',
    array['رباط مطاطي', 'شبك يسمح بمرور الهواء', 'وسائد مطاطية مانعة للانزلاق', 'المقاسات من 28 إلى 35']),
  ('og-classic-low', 'حذاء جلدي كلاسيكي أنيق يناسب كل الملابس. تصميم نحيف، وبطانة ناعمة، ونعل يدوم طويلًا.',
    array['جزء علوي من الجلد الناعم', 'بطانة نسيجية ناعمة', 'نعل مخيط', 'مقدمة مثقّبة']),
  ('og-flight-mid', 'حذاء كرة سلة متوسط الرقبة يصلح أيضًا خارج الملعب. يدعم الكاحل دون ثقل، مع كعب مبطّن يمتص الهبوط القوي.',
    array['رقبة متوسطة الارتفاع', 'وحدة تبطين في الكعب', 'جزء علوي من الجلد الصناعي', 'نعل بدائرة ارتكاز للدوران']),
  ('og-tempo', 'حذاء تدريب أسرع لأيام التمارين المتقطعة، بمقدمة أكثر صلابة للدفع وكعب ناعم للهبوط.',
    array['نعل أوسط بكثافتين', 'شبك خفيف الوزن', 'تفاصيل عاكسة للضوء', 'الوزن: 215 جم (مقاس 38)']),
  ('og-weekend', 'حذاء منخفض من القماش للأيام الدافئة. يسمح بمرور الهواء، وقابل للغسل، ومستعد لبعض الخدوش.',
    array['جزء علوي من قماش القطن', 'نعل مطاطي مُعالج', 'فتحات رباط معدنية', 'قابل للغسل'])
) as v(slug, d, f)
where p.slug = v.slug and p.description_ar is null;

update public.product_colorways c set color_name_ar = v.ar
from public.products p, (values
  ('og-one-high', 'Original', 'الأصلي'), ('og-one-high', 'Night shift', 'سهرة الليل'), ('og-one-high', 'Chalk', 'طباشيري'),
  ('og-street-low', 'Gum', 'عسلي'), ('og-street-low', 'Volt pop', 'فولت'), ('og-street-low', 'Slate', 'رمادي أردوازي'),
  ('og-runner-x', 'Signal', 'إشارة'), ('og-runner-x', 'Coral rush', 'مرجاني'), ('og-runner-x', 'Ghost', 'ثلجي'),
  ('og-court-pro', 'Home', 'الأرض'), ('og-court-pro', 'Away', 'الضيوف'),
  ('og-trail-grip', 'Moss', 'طحلبي'), ('og-trail-grip', 'Dune', 'كثبان'),
  ('og-slip-lite', 'Lilac', 'ليلكي'), ('og-slip-lite', 'Sky', 'سماوي'), ('og-slip-lite', 'Coal', 'فحمي'),
  ('og-mini-high', 'Original', 'الأصلي'), ('og-mini-high', 'Bubblegum', 'علكة'),
  ('og-mini-runner', 'Lime', 'ليموني'), ('og-mini-runner', 'Ocean', 'محيط'),
  ('og-classic-low', 'Triple white', 'أبيض بالكامل'), ('og-classic-low', 'Blush', 'وردي فاتح'),
  ('og-flight-mid', 'Grape', 'عنبي'), ('og-flight-mid', 'Blaze', 'لهب'),
  ('og-tempo', 'Volt', 'فولت'), ('og-tempo', 'Mist', 'ضباب'),
  ('og-weekend', 'Navy', 'كحلي'), ('og-weekend', 'Sun', 'شمسي')
) as v(slug, en, ar)
where c.product_id = p.id and p.slug = v.slug and c.color_name = v.en and c.color_name_ar is null;
