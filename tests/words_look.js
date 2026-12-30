// Prints every text WORDS makes, to be read by a person; fails on a power without words
for(const id of E.HIDS){ const H=E.HOUSES[id], t=WORDS.power(id,0); if(H.pw&&!t) { print('FAIL no words: '+id); quit(1); } print(id+' '+H.name+' ['+H.cost+' '+H.pts+'] '+t.replace(/<\/?b>/g,'')); }
for(const k of E.KEEPERS) print(k.name+', '+k.job+': '+WORDS.keeper(k.id,0).replace(/<\/?b>/g,''));
E.DRIFT.forEach((_,i)=>print(i+' '+WORDS.card(i))); for(const o of WORDS.OPTIONS) print(o.name+': '+o.say); for(const s of Object.keys(E.STORMS)) print(E.stormWords(s));
