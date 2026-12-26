// Original decorative menu art. Text remains the accessible button label.
const drawings = {
 play: '<path fill="#bb8d62" d="M10 55V28a22 22 0 0144 0v27Z"/><path fill="#203c37" d="M18 54V29a14 14 0 0128 0v25Z"/><path fill="#e0f095" d="m27 24 16 11-16 11Z"/><path fill="none" stroke="#f3d09a" d="M15 28v-5m8-10 4-2m21 13-2-5"/>',
 back: '<path fill="#99d4ba" d="M28 11 6 31l22 19V38h12c8 0 13 5 16 13 5-17-2-28-16-28H28Z"/><path fill="none" stroke="#e0f0c3" d="m14 31 10-9m10 8h8"/>',
 next: '<path fill="#dbd27e" d="m36 11 22 20-22 19V38H24c-8 0-13 5-16 13-5-17 2-28 16-28h12Z"/><path fill="none" stroke="#fff0b7" d="m50 31-10-9m-10 8h-8"/>',
 restart: '<path fill="#e9bb72" d="M50 14v14H36l6-6a16 16 0 10-1 22l7 6A25 25 0 1149 14Z"/><path fill="none" stroke="#ffe4a3" d="M13 33a18 18 0 0015 18"/>',
 pause: '<circle fill="#526b80" cx="32" cy="32" r="25"/><rect fill="#ffe1a0" x="21" y="18" width="8" height="28" rx="2"/><rect fill="#ffe1a0" x="36" y="18" width="8" height="28" rx="2"/><path fill="none" stroke="#a2c7c6" d="M14 23a20 20 0 018-10"/>',
 settings: '<path fill="#8eafae" d="m26 6 12 1 2 8 7 4 8-2 5 11-7 5-1 8 4 7-9 9-8-4-8 1-5 7-11-5 2-8-4-7-8-2 1-12 8-2 4-7-1-8Z"/><circle fill="#e8bd79" cx="32" cy="33" r="11"/><circle fill="#3b5756" cx="32" cy="33" r="4"/>',
 sound: '<path fill="#edc17e" d="M9 24h11l17-13v42L20 40H9Z"/><path fill="#f7dfa3" d="m20 24 9-7v29l-9-6Z"/><path fill="none" stroke="#9adccb" stroke-width="5" d="M45 21q12 11 0 22m8-30q20 19 0 38"/>',
 music: '<path fill="#b9b8df" d="M25 14v33m0-30 27-8v31m-27-14 27-8"/><ellipse fill="#e7bf7c" cx="17" cy="47" rx="10" ry="7" transform="rotate(-18 17 47)"/><ellipse fill="#e7bf7c" cx="44" cy="39" rx="10" ry="7" transform="rotate(-18 44 39)"/><path fill="none" stroke="#e2d7f1" d="m29 18 17-5"/>',
 shake: '<path fill="#ad9273" d="m18 25 11-9 15 4 7 21-11 11-21-5-6-12Z"/><path fill="#d9ba87" d="m19 27 11-7 11 3-4 11-13 1Z"/><path fill="none" stroke="#e5be75" d="m7 12-3 8 6 8m47 9 4 8-5 9M28 5l5 5 8-4"/>',
 controls: '<path fill="#b0c7ad" d="M18 18h28c8 0 15 28 12 33-4 6-14-7-18-7H24c-4 0-14 13-18 7-3-5 4-33 12-33Z"/><path fill="#405e58" d="M15 27h6v6h6v6h-6v6h-6v-6H9v-6h6Z"/><circle fill="#e7b974" cx="44" cy="29" r="4"/><circle fill="#d67f79" cx="51" cy="38" r="4"/><path fill="none" stroke="#e4edd0" d="M24 23h12"/>',
 credits: '<path fill="#d8b779" d="M12 8h40v49H12Z"/><path fill="#466a62" d="M19 14h26v37H19Z"/><path fill="#e4ed9c" d="m32 20 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z"/><path fill="none" stroke="#f1d49b" d="M15 15h1m-1 10h1m-1 10h1m-1 10h1m32-30h1m-1 10h1m-1 10h1m-1 10h1"/>',
 beaker: '<path fill="#afd6d1" d="M23 7h19v7h-4v16l16 23c2 3 0 6-4 6H14c-4 0-6-3-4-6l17-23V14h-4Z"/><path fill="#badb72" d="m20 39-9 14q-1 3 4 3h35q5 0 2-4l-9-13q-11 5-23 0Z"/><circle fill="#e2f49d" cx="30" cy="46" r="4"/><circle fill="#c6a5df" cx="45" cy="15" r="5"/><circle fill="#d0f096" cx="18" cy="24" r="4"/><path fill="none" stroke="#f3f3c8" d="m32 18-1 14"/>',
 wardrobe: '<path fill="#bb986c" d="M11 7h42v50H11Z"/><path fill="#d9b985" d="M15 11h16v42H15Zm20 0h14v42H35Z"/><circle fill="#789c83" cx="27" cy="33" r="2"/><circle fill="#789c83" cx="39" cy="33" r="2"/><path fill="none" stroke="#e9d39c" d="M19 15h8m11 0h7"/>',
 heart: '<path fill="#ed8d86" d="M32 54 9 33C-6 16 16 2 32 18 48 2 70 16 55 33Z"/><path fill="none" stroke="#ffd3b0" stroke-width="5" d="M12 24q-1-9 9-9"/>',
 juice: '<path fill="#a6cbb4" d="M23 6h18v10l6 6v32H17V22l6-6Z"/><path fill="#e89483" d="M20 28h24v23H20Z"/><path fill="#f6d99d" d="m32 45-8-8q-4-8 4-8l4 4 4-4q8 0 4 8Z"/><path fill="#e6d6a8" d="M21 6h22v9H21Z"/><path fill="none" stroke="#edf2c9" d="M23 21v5"/>',
 shield: '<path fill="#8caeb8" d="m10 10 43 2-2 41-43 2Z"/><g fill="#bde7db"><circle cx="20" cy="22" r="7"/><circle cx="40" cy="23" r="7"/><circle cx="19" cy="42" r="7"/><circle cx="39" cy="43" r="7"/></g><path fill="#ead599" d="m32 25 12 5-2 14-10 8-10-8-2-14Z"/><path fill="none" stroke="#729798" d="m27 37 4 4 6-8"/>',
 sauce: '<path fill="#c97357" d="M25 16h14l3 11 7 5v24H15V32l7-5Z"/><path fill="#90b784" d="M23 5h18v11H23Z"/><path fill="#f1c978" d="M18 33h28v18H18Z"/><path fill="#d96d4f" d="M32 49c-9-2-8-10-3-13l3 6 4-9c6 8 4 14-4 16Z"/><path fill="none" stroke="#ecb18a" d="M20 29v-3"/>',
 coin: '<ellipse fill="#a1753f" cx="33" cy="34" rx="24" ry="25"/><circle fill="#efc66f" cx="30" cy="30" r="23"/><circle fill="#dba956" cx="30" cy="30" r="16"/><path fill="none" stroke="#fff0ad" stroke-width="4" d="M20 16q10-7 20 1"/><path fill="#fff0ad" d="m31 18 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"/>',
 snack: '<path fill="#b7d979" d="m15 10 7 4 10-5 10 5 7-4 4 43-10-4-11 6-11-6-10 4Z"/><path fill="#ead295" d="m17 22 30-2 1 23-31 1Z"/><path fill="#ce8f63" d="M27 39q-9-4-5-10 4-7 11-3 11-3 10 5-2 11-16 8Z"/><circle fill="#67523e" cx="29" cy="31" r="2"/><circle fill="#67523e" cx="37" cy="33" r="2"/>',
 hat: '<path fill="#accc7c" d="M16 38V27c0-22 31-22 31 0v11Z"/><path fill="#739561" d="M9 37q23-7 47 2l-2 11Q25 44 7 47Z"/><path fill="none" stroke="#d8e49c" d="M23 18q6-7 13-4"/>',
 outfit: '<path fill="#81b6ab" d="m20 9 12 5 12-5 15 14-10 10-5-6v29H20V27l-5 6L5 23Z"/><path fill="none" stroke="#d2e4b9" d="M24 12q8 13 16 0m-15 9v26"/>',
 trail: '<path fill="#eac87f" d="m43 8 4 11 12 3-12 4-4 12-4-12-12-4 12-3Z"/><circle fill="#a9d7bb" cx="21" cy="39" r="8"/><circle fill="#c6a5dd" cx="10" cy="54" r="5"/><circle fill="#dfba7a" cx="38" cy="50" r="4"/>',
};

function cosmetic(name, variant) {
 if(name==='hat'&&variant==='sunhat')return '<path fill="#e4c087" d="m20 13 23 1 7 26H12Z"/><path fill="#a4b980" d="m17 27 30 1 2 10-36-1Z"/><ellipse fill="#e8d395" cx="32" cy="43" rx="29" ry="9"/>';
 if(name==='hat'&&variant==='starcap')return drawings.hat.replaceAll('#accc7c','#8babc6').replaceAll('#739561','#566e9a')+'<path fill="#f5d783" d="m31 17 3 6 7 1-5 4 1 7-6-3-6 3 1-7-5-4 7-1Z"/>';
 if(name==='hat'&&variant==='crown')return '<path fill="#e6b96b" d="M12 49 6 15l17 13 9-19 10 19 16-13-6 34Z"/><path fill="#f8d88c" d="M12 42h40v9H12Z"/><circle fill="#ce807c" cx="32" cy="34" r="5"/><circle fill="#99cbbf" cx="16" cy="35" r="3"/><circle fill="#99cbbf" cx="48" cy="35" r="3"/>';
 if(name==='outfit') {
  if(variant==='trail')return drawings.outfit.replaceAll('#81b6ab','#bc9d6e')+'<path fill="#ddc28e" d="M27 27h12v12H27Z"/>';
  if(variant==='midnight')return drawings.outfit.replaceAll('#81b6ab','#5c709a')+'<path fill="#d9d8b0" d="M39 28a8 8 0 11-8-8 7 7 0 008 8Z"/>';
  if(variant==='fiesta')return drawings.outfit.replaceAll('#81b6ab','#d68582')+'<path fill="none" stroke="#edd87d" stroke-width="6" d="M21 33h22m-22 12h22"/>';
 }
 if(name==='trail'&&variant==='dust')return '<g fill="#c9b48a"><circle cx="40" cy="25" r="16"/><circle cx="22" cy="37" r="12"/><circle cx="8" cy="51" r="5"/></g><path fill="none" stroke="#ead7aa" d="M33 18q7-6 13 0"/>';
 if(name==='trail'&&variant==='confetti')return '<path fill="#d99880" d="m12 12 10-4 5 10-10 4Zm25 26 12-3 3 13-12 2Z"/><path fill="#9bcdb3" d="m44 10 10 4-4 12-9-4ZM8 45l10-3 4 10-10 3Z"/><path fill="none" stroke="#e6cb7c" stroke-width="5" d="m27 26 5 5m-3 17 1 9m25-18 4 6"/>';
 if(name==='trail'&&variant==='none')return '<path fill="none" stroke="#91aea0" stroke-dasharray="4 7" stroke-width="5" d="M10 49Q38 49 48 14"/><circle fill="#c5d6b2" cx="47" cy="15" r="6"/>';
 return drawings[name];
}

export function menuIcon(name, options = {}) {
 const key=Object.hasOwn(drawings,name)?name:'snack';
 const art=cosmetic(key,options.variant)||drawings[key];
 const off=options.off?'<path fill="none" stroke="#2a3e3b" stroke-width="8" d="m12 9 43 45"/><path fill="none" stroke="#df9585" stroke-width="4" d="m12 9 43 45"/>':'';
 return '<span class="menu-icon menu-icon-'+key+(options.off?' is-off':'')+'" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" focusable="false"><g stroke="#283f3e" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+art+off+'</g></svg></span>';
}
