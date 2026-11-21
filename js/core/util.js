export const STUDIO_FONT='D2Coding';
export const ART_FONTS=[STUDIO_FONT,'Arial','Georgia','Impact','Courier New','Trebuchet MS'];
export function canvasFont(size,weight=400,family=STUDIO_FONT){
  const face=ART_FONTS.includes(family)?family:STUDIO_FONT;
  return `${weight} ${size}px "${face}", monospace`;
}
export const $=s=>document.querySelector(s);
export function uniqueId(){return globalThis.crypto?.randomUUID?.()||'ml-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)}
export function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
export function rand(a=0,b=1){return a+Math.random()*(b-a)}
export function seeded(seed){let s=(Number(seed)||1)>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
export function color(hex,a=1){if(a===1)return hex;const c=hex.replace('#','');const n=parseInt(c.length===3?c.split('').map(x=>x+x).join(''):c,16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
export function controlSection(title,content){return `<section class="section"><button type="button" class="section-title" aria-expanded="true">${title} <span aria-hidden="true">⌄</span></button><div class="section-content">${content}</div></section>`}
export function range(id,label,value,min,max,step=1,suffix=''){return `<div class="field"><label class="field-label" for="${id}">${label}<span class="field-value" id="${id}Val">${(+value).toFixed(step<1?1:0)}${suffix}</span></label><input id="${id}" type="range" value="${value}" min="${min}" max="${max}" step="${step}" data-suffix="${suffix}"></div>`}
export function textfield(id,label,value='',type='text'){return `<div class="field"><label class="field-label" for="${id}">${label}</label><input id="${id}" type="${type}" value="${esc(value)}"></div>`}
export function select(id,label,choices,current){return `<div class="field"><label class="field-label" for="${id}">${label}</label><select id="${id}">${choices.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`}).join('')}</select></div>`}
export function button(id,label,active=false,cls=''){return `<button id="${id}" class="action-button ${active?'active':''} ${cls}">${label}</button>`}
export function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
export function formatTime(ms){return Number(ms).toFixed(2)+' ms'}
export const palettes=[['#d9f45b','#9cb62b','#f2f2ee','#7a858a'],['#ff7049','#ffbd77','#ffe5d9','#311c25'],['#a992ff','#4f80ff','#f3d9ff','#39d2c0'],['#f5e6ce','#141414','#e44f2b','#8eaf9e'],['#77faff','#2e95e3','#fff5b8','#d65fca']];
