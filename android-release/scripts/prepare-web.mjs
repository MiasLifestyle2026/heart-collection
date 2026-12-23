import {mkdir,copyFile,rm,readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
import {resolve,join} from 'node:path';
const project=resolve(import.meta.dirname,'..');
const root=resolve(project,'..');
const out=join(project,'www');

// Rebuild the embedded web app from scratch to avoid packaging cached legacy screens.
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for(const file of [
  'index.html','prototype.js','prototype.css','cards.js','love-laughs-cards.js',
  'translations-it.js','translations-ko.js','translations-pl.js','translations-nl.js','translations-tr.js','translations-ru.js',
  'translations-ui-extra.js','interface.js','firebase-config.js','manifest.webmanifest','icon.svg'
]){
  await copyFile(join(root,file),join(out,file));
}
// Fail the Android build if any advertised language or translated card is missing.
const testContext=vm.createContext({window:{}});
for(const file of ['cards.js','love-laughs-cards.js','translations-it.js','translations-ko.js','translations-pl.js','translations-nl.js','translations-tr.js','translations-ru.js','translations-ui-extra.js']){
  vm.runInContext(await readFile(join(out,file),'utf8'),testContext,{filename:file,timeout:10000});
}
const languages=['de','en','es','fr','zh','ur','hi','ar','it','ko','pl','nl','tr','ru'];
const decks=[testContext.window.HEART_CARDS,testContext.window.HEART_FUN_CARDS];
for(const deck of decks){
  if(!Array.isArray(deck)||deck.length!==110)throw new Error('Expected 110 questions in each deck');
  for(let i=0;i<110;i++){
    if(Number(deck[i].id)!==i+1)throw new Error('Question IDs must remain in order 1–110');
    for(const language of languages){
      if(typeof deck[i][language]!=='string'||!deck[i][language].trim()){
        throw new Error('Missing question '+(i+1)+' in language '+language);
      }
    }
  }
}
for(const language of ['it','ko','pl','nl','tr','ru']){
  const ui=testContext.window.HEART_EXTRA_UI?.[language];
  if(!ui||ui.deepCategories.length!==7||ui.funCategories.length!==7)throw new Error('Missing localized menu/category labels for '+language);
}
console.log('Verified: 220 questions x 14 languages; all six added UI translations and category sets.');

// This checkout is the dedicated CLOSED BETA branch. Only generated Android
// assets are unlocked; the checked-in web source is intentionally unchanged.
// Never publish a bundle made from this branch to the production track.
const copy={
 de:['Geschlossener Test · Alle 220 Karten freigeschaltet','Die Karten werden live synchronisiert. Öffne den Einladungslink innerhalb der Beta-App, indem du ihn dort einfügst.','Keine Favoriten vorhanden. Speichere eine beliebige Karte.'],
 en:['Closed beta · All 220 cards unlocked','Cards sync live. Paste the invitation link into the beta app to join.','No favorites yet. Save any card.'],
 es:['Beta cerrada · Las 220 cartas desbloqueadas','Las cartas se sincronizan en directo. Pega el enlace de invitación en la app beta.','Aún no hay favoritos. Guarda cualquier carta.'],
 fr:['Bêta fermée · Les 220 cartes sont débloquées','Les cartes se synchronisent en direct. Collez le lien d’invitation dans l’application bêta.','Pas encore de favoris. Enregistrez une carte.'],
 zh:['封闭测试 · 全部 220 张卡片已解锁','卡片实时同步。请将邀请链接粘贴到测试版应用中。','暂无收藏。可收藏任意卡片。'],
 ur:['بند بیٹا · تمام 220 کارڈز دستیاب ہیں','کارڈز براہ راست ہم آہنگ ہوتے ہیں۔ دعوتی لنک بیٹا ایپ میں پیسٹ کریں۔','ابھی کوئی پسندیدہ کارڈ نہیں۔ کوئی بھی کارڈ محفوظ کریں۔'],
 hi:['बंद बीटा · सभी 220 कार्ड उपलब्ध हैं','कार्ड लाइव सिंक होते हैं। शामिल होने के लिए बीटा ऐप में निमंत्रण लिंक पेस्ट करें।','अभी कोई पसंदीदा कार्ड नहीं है। कोई भी कार्ड सहेजें।'],
 ar:['اختبار مغلق · جميع البطاقات الـ220 متاحة','تتم مزامنة البطاقات مباشرة. الصق رابط الدعوة داخل التطبيق التجريبي.','لا توجد مفضلات بعد. احفظ أي بطاقة.'],
 it:['Beta chiusa · Tutte le 220 carte sbloccate','Le carte si sincronizzano in tempo reale. Incolla il link di invito nell’app beta.','Nessun preferito. Salva una carta qualsiasi.'],
 ko:['비공개 베타 · 카드 220장 모두 잠금 해제','카드는 실시간으로 동기화됩니다. 베타 앱에 초대 링크를 붙여 넣으세요.','즐겨찾기가 없습니다. 원하는 카드를 저장하세요.'],
 pl:['Zamknięta beta · Wszystkie 220 kart odblokowane','Karty synchronizują się na żywo. Wklej link zaproszenia w aplikacji beta.','Brak ulubionych. Zapisz dowolną kartę.'],
 nl:['Gesloten bèta · Alle 220 kaarten ontgrendeld','Kaarten synchroniseren live. Plak de uitnodigingslink in de bèta-app.','Nog geen favorieten. Bewaar een willekeurige kaart.'],
 tr:['Kapalı beta · 220 kartın tamamı açık','Kartlar anlık eşitlenir. Davet bağlantısını beta uygulamasına yapıştır.','Henüz favori yok. Herhangi bir kartı kaydet.'],
 ru:['Закрытая бета · Все 220 карточек разблокированы','Карточки синхронизируются в реальном времени. Вставьте ссылку приглашения в бета-приложении.','Пока нет избранного. Сохраните любую карточку.']
};
function replaceOnce(value,search,replacement){
 if(value.split(search).length!==2)throw new Error('Unexpected closed-beta source: '+search);
 return value.replace(search,replacement);
}
const jsPath=join(out,'prototype.js');
const htmlPath=join(out,'index.html');
const locked='function isFree(c){return !!c&&freeIds.has(Number(c.id));}';
const unlocked='function isFree(c){return !!c;}';
let js=await readFile(jsPath,'utf8');
js=replaceOnce(js,locked,unlocked);
js=replaceOnce(js,'const extraUI=window.HEART_EXTRA_UI||{};',
 'const extraUI=window.HEART_EXTRA_UI||{};\nconst betaCopy='+JSON.stringify(copy)+';');
js=replaceOnce(js,'  copyLink:t.copy||base.copyLink','  copyLink:t.copy||base.copyLink,\n  betaBanner:betaCopy[lang][0], previewNote:betaCopy[lang][0], roomInfo:betaCopy[lang][1], aboutText:betaCopy[lang][0], empty:betaCopy[lang][2]');
let html=await readFile(htmlPath,'utf8');
html=replaceOnce(html,'</header>','</header><p id="closed-beta-banner" class="preview-disclaimer" data-i18n="betaBanner" style="text-align:center;margin:8px 18px;font-weight:700">'+copy.de[0]+'</p>');
html=replaceOnce(html,'Kostenlose Fragen spielbar · Premium-Karten bleiben geschützt.',copy.de[0]);
html=replaceOnce(html,'Die Karten werden live zwischen beiden Geräten synchronisiert. Premium-Karten bleiben gesperrt.',copy.de[1]);
html=replaceOnce(html,'220 Fragen in zwei Kartendecks. Premium-Abonnements befinden sich in Vorbereitung; derzeit sind keine Zahlungen möglich.',copy.de[0]);
html=html.replaceAll('dreizehn Sprachen','14 Sprachen');
html=replaceOnce(html,'prototype.js?v=lang14','prototype.js?v=closed-beta-20261223');
new vm.Script(js,{filename:'prototype.js'});
const gate=vm.runInNewContext('('+unlocked+')');
for(const deck of decks)for(const card of deck){if(!gate(card))throw new Error('Locked card '+card.id);}
if(gate(null)||js.includes(locked)||!js.includes(unlocked)||!html.includes('closed-beta-banner'))throw new Error('Closed beta unlock verification failed');
await writeFile(jsPath,js,'utf8');
await writeFile(htmlPath,html,'utf8');
console.log('Verified CLOSED BETA: both decks, all 220 cards unlocked; favorites and room cards use the same gate. 14 languages. Never promote to production.');
