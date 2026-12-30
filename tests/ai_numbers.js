// The proposed numbers, as a patch for tools/match.py: python3 tools/match.py -n 500 --patch tests/ai_numbers.js --sub tests/ai_numbers.json
// (the .json holds the one rule that isn't a number: with the power `face`, only the last lamp of the night may face the other player's)
function EARLY(){
  ['wood','drift','glass','trade','look','build','sell','bell','pearl','coral','ferry','shelter'].forEach((k,i)=>{ E.SHORE[i]=k; }); E.RULE.second='';
  const h=(id,cost,pts,pw)=>{ E.HOUSES[id].cost=cost; E.HOUSES[id].pts=pts; if(pw) E.HOUSES[id].pw=pw; };
  h('t1','pgw',1,{more:['bell','g']}); h('b3','wwccg',0); h('t9','pgc',2); h('t3','pgg',2); h('b5','wc',1); h('h5','ww',1);
  h('h2','wwc',1,{built:['h','ww']}); h('w5','ggw',1,{built:['w','gg']}); h('g3','ccw',1,{built:['g','cc']});
  h('tb','pgg',0); h('tc','pwgg',1); h('hd','wwcg',1,{plain:1}); h('ta','pg',1,{dock:1,now:'g'}); h('wb','ggwc',1);
  const k=(id,start,pw)=>{ const x=E.KEEPERS.find(z=>z.id===id); x.start=start; if(pw) x.pw=pw; };
  k('a',''); k('3',''); k('1',''); k('5','cw'); k('0','ppc'); k('7','wgc'); k('4','wgcp'); k('8','wgcp',{shelter:9}); k('9','p',{all:6}); }
