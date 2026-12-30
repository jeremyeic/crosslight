// Where beams cross, case by case
const eq=(a,b,t)=>{ if(JSON.stringify(a)!==JSON.stringify(b)){ print('FAIL '+t+': '+JSON.stringify(a)+' instead of '+JSON.stringify(b)); quit(1); } };
const X=(...l)=>E.crossings(l);
eq(X({p:0},{p:8}),[],'facing lamps share a line'); eq(X({p:0},{p:8},{p:4}),[3],'facing lamps and one across'); eq(X({p:0},{p:4}),[3],'two lamps'); eq(X({p:0},{p:1},{p:4}),[3,4],'two down and one across');
eq(X({p:12},{p:14}),[],'facing corners'); eq(X({p:12},{p:13}),[4],'two diagonals'); eq(X({p:12},{p:1}),[4],'a diagonal and a column'); eq(X({p:12},{p:0},{p:3}),[0],'corner, column and row'); 
eq(X({p:0,m:3,d:'l'},{p:4}),[3],'a mirror turning into the other beam: they cross on its square'); eq(X({p:0,m:0,d:'l'},{p:3}),[0],'a mirror into the first row: only where the first beam comes in');
// base game: never more crossings than boats
let most=0; for(let a=0;a<12;a++) for(let b=a+1;b<12;b++) for(let c=b+1;c<12;c++) most=Math.max(most,X({p:a},{p:b},{p:c}).length); eq(most,2,'most crossings without expansions');
// the squares of a beam: 3 straight, and a mirror never lights a square twice
for(let p=0;p<16;p++) for(let m=0;m<9;m++) for(const d of ['l','r']){ const b=E.beam({p,m,d}); eq(new Set(b).size,b.length,'beam '+p+' '+m+d); }
print('PASS crossings');
