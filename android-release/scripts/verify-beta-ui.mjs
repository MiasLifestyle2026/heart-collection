// Exercise the actual generated app script in a small DOM test double. No Firebase
// calls are made here; real-device room sync and APK testing remain release checks.
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const out=resolve(import.meta.dirname,'../www');
const html=await readFile(join(out,'index.html'),'utf8');
class Element {
 constructor(){this.textContent='';this.value='';this.hidden=false;this.disabled=false;this.children=[];this.dataset={};this.handlers={};this.classList={add(){},toggle(){},remove(){}};this.firstChild={textContent:''};this.lastElementChild={textContent:''};}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn);}
 click(){if(!this.disabled)this.dispatch('click');}
 dispatch(type){for(const fn of this.handlers[type]||[])fn({target:this});}
 appendChild(node){this.children.push(node);return node;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 setAttribute(){} removeAttribute(){} focus(){} select(){}
}
const elements=new Map();const groups={};
for(const match of html.matchAll(/<([a-z][\w-]*)\b([^>]*?)>/gi)){
 const attrs=Object.fromEntries([...match[2].matchAll(/([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]));
 const el=new Element();if(attrs.id)elements.set(attrs.id,el);
 for(const a of ['data-screen','data-deck','data-select-deck','data-i18n'])if(attrs[a]){el.dataset[a.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=attrs[a];(groups['['+a+']']??=[]).push(el);}
 if(attrs.class?.split(' ').includes('nav-item'))(groups['.nav-item']??=[]).push(el);
}
const $=id=>{assert(elements.has(id),'missing DOM id '+id);return elements.get(id);};
const document={getElementById:$,querySelectorAll:s=>groups[s]??[],createElement:()=>new Element(),body:new Element(),documentElement:{}};
const saved=new Map();const window={scrollTo(){}};const context=vm.createContext({window,document,location:{hostname:'localhost',protocol:'https:',href:'https://localhost/',search:''},localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},URL,URLSearchParams,console,setTimeout:()=>0,clearTimeout(){}});
for(const file of ['cards.js','love-laughs-cards.js','translations-it.js','translations-ko.js','translations-pl.js','translations-nl.js','translations-tr.js','translations-ru.js','translations-ui-extra.js','interface.js','firebase-config.js','prototype.js'])vm.runInContext(await readFile(join(out,file),'utf8'),context,{filename:file,timeout:10000});
const selectDeck=d=>groups['[data-deck]'].find(el=>el.dataset.deck===d).click();
let count=0;
for(const lang of ['de','en','es','fr','zh','ur','hi','ar','it','ko','pl','nl','tr','ru']){
 $('languagePicker').value=lang;$('languagePicker').dispatch('change');assert.match($('closed-beta-banner').textContent,/220/);
 for(const d of ['deep','fun']){selectDeck(d);$('playNow').click();const deck=d==='deep'?window.HEART_CARDS:window.HEART_FUN_CARDS;for(const card of deck){assert.equal($('cardNumber').textContent,String(card.id).padStart(2,'0'));assert.equal($('cardQuestion').textContent,card[lang],d+' '+card.id+' '+lang);assert.equal($('cardLockLabel').textContent,'');assert.equal($('favCard').disabled,false);count++;$('nextCard').click();}}
}
for(const d of ['deep','fun']){selectDeck(d);$('playNow').click();for(let i=0;i<3;i++)$('nextCard').click();$('favCard').click();}
groups['[data-screen]'].find(el=>el.dataset.screen==='favorites').click();assert.equal($('favoritesList').children.length,2,'formerly locked cards must be favoritable in both decks');
console.log(`PASS simulated UI: ${count} card/language combinations show the original question with no lock; formerly locked card #4 in both decks can be saved as a favorite.`);
