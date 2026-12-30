// ===== LESSONS: three short lessons on real games. The words name what to tap and say what happens. Tested by tests/lessons_test.js =====
// glow: spots that light up. shut: spots with a cross. at: what gets a ring.
// want: the move this step asks for. Only the fields given have to match; a list means any of these. reply: the moves Robin makes after it
const LESSONS = (() => {
const pl=p=>({k:'place',p}), wa=q=>({k:'water',q}), any=[0,1,2];
return [
{title:'One night',sub:'Put lamps, take goods, build a house',gid:'lpuaa',seat:'A',start:[],steps:[
  {say:'You play against Robin. Each of you has an island. You put buildings on your island to get points. After 12 nights the player with more points wins.',at:'me'},
  {say:'Here you see your points (the star) and your goods: {wood} wood, {glass} glass, {coral} coral and {pearl} pearls. You pay for buildings with goods.',at:'me'},
  {say:'This is your island. It is still empty. Each box is a space for one building.',at:'isle'},
  {say:'This is the bay. The 9 water squares in the middle hold goods and buildings. The 12 places around the water are the shore.',glow:[0,1,2,3,4,5,6,7,8].map(wa)},
  {say:'Every night you put 3 lamps on the shore. Tap the Wood Pier. The big button at the bottom then says <b>Put the lamp here</b>. Tap it.',want:{t:'lamp',p:0},reply:[{t:'lamp',p:4}]},
  {say:'Your lamp lights 3 water squares in a straight line. This line of light is called a beam. Then Robin put a lamp. You take turns. Your lamps are round and yellow. Robin’s are square and violet.'},
  {say:'Now put a lamp on the Coral Steps. Look where its beam crosses your first beam.',want:{t:'lamp',p:11},reply:[{t:'lamp',p:2}]},
  {say:'Two of your beams cross here. You have 2 boats. After all lamps are placed, one of your boats goes to this square. It can take what is there: 2 coral.',glow:[wa(0)]},
  {say:'Put your last lamp on the Driftwood Bank. Then two of your beams also cross at the Blue House.',want:{t:'lamp',p:1},reply:[{t:'lamp',p:9}]},
  {say:'All lamps are placed. Your 2 boats are at the 2 squares where your beams cross. Now you use your 3 lamps and your 2 boats. You choose the order.',glow:[wa(0),wa(1)]},
  {say:'First a lamp. A lamp also gives you something: every place does something else. The Wood Pier gives you 1 wood. Tap it, then tap the big button.',want:{t:'place',p:0}},
  {say:'The Coral Steps give you 1 coral. Tap them, then tap the big button.',want:{t:'place',p:11}},
  {say:'The Driftwood Bank has a pile of goods cards. You turn over the top card and get what is on it. Tap the Driftwood Bank.',want:{t:'place',p:1}},
  {say:'The card gave you 2 glass. Now a boat. Tap the square with 2 coral and take them.',want:{t:'take',q:0}},
  {say:'The Blue House costs 2 wood and 1 glass. You have enough. Tap the Blue House. Then tap one of your 3 streets (the 3 rows of boxes). Then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the house'},
  {say:'The Blue House is on your island. The small 2 on it means 2 points. You get the points of buildings at the end of the game. You have used all lamps and boats, so tap <b>End your turn</b>.',want:{t:'end'},reply:['a2','a9','t8','t51','a4ww','e']},
  {say:'Robin used 3 lamps and 2 boats too. The squares where the boats were are now empty, so new goods and buildings came. Night 2 begins, and you have your 3 lamps again.'},
  {say:'You went first last night. Tonight Robin goes first, and tomorrow you again. Now you know how a night works. The next lesson is about your island.',at:'nights'}]},

{title:'Your island',sub:'Full streets, the dock and a storm',gid:'mpqaa',seat:'A',start:['l8','l9','la','l2','lb','l1','t30','t0','ab','e','t70','t8','a2','a1','e','l0','l7','lb','l5','la','l6','t01','t3','a0','ab','e','t7','t80','a7','n0s','e','l6','lb','l9','l8','l4','l7'],steps:[
  {say:'This is night 3 of another game. All lamps are placed, and the boats are on their squares. It is your turn to use yours.'},
  {say:'This is your island. It has 3 streets. They have space for 3, 4 and 5 buildings.',at:'isle'},
  {say:'There are 5 kinds of building: {home} Home, {ship} Ship, {workshop} Workshop, {garden} Garden and {tower} Tower.',at:'isle'},
  {say:'A full street gives extra points at the end of the game. All buildings of the same kind: most points. All of different kinds: fewer points. Anything else: no extra points.',at:'isle'},
  {say:'Your first street has 2 Ships. (A Ship is a building. It is not one of your boats.) A third Ship, the Pilot Ship, is on your dock. The dock keeps a building for later.',at:'dock'},
  {say:'You have a lamp at the Builder. There you can pay for the building on your dock and build it. Tap the Builder, tap the street with the 2 Ships, then tap <b>Build it</b>.',want:{t:'place',p:6,r:0},not:'Choose the street with the 2 Ships'},
  {say:'The street is full: 3 buildings of the same kind. That gives you 4 extra points at the end.',at:'isle'},
  {say:'One of your boats is at the square with 1 glass and 1 coral. Tap that square and take them.',want:{t:'take',q:8}},
  {say:'Your other boat is at the Village Hall. It costs 2 wood, 1 glass and 1 pearl. You can’t pay that now. Tap it and choose <b>Dock</b>. Then you can build it another night, with a lamp at the Builder.',want:{t:'take',q:5,r:'s'},not:'Choose the dock'},
  {say:'Every third night ends with a storm. The storm tonight costs each player 2 goods or 2 points.',at:'nights'},
  {say:'If you have a shelter, you can use it and pay nothing. Tap the Storm Wall to get one.',want:{t:'place',p:9}},
  {say:'At the Market you sell goods for points. 2 goods give 1 point. 4 goods give 3 points. Sell 2 glass and 2 coral.',want:{t:'place',p:4,s:['ggcc','ccgg','gcgc','cgcg','gccg','cggc']},not:'Choose 2 glass and 2 coral'},
  {say:'Tap <b>End your turn</b>. Robin plays next. Then the storm comes.',want:{t:'end'},reply:['t0','t1s','e',{t:'drop',s:'cc'}]},
  {say:'This is the storm. Use your shelter. Then you pay nothing.',want:{t:'storm',s:'b'},not:'Choose the shelter',reply:[{t:'storm',s:'c'}]},
  {say:'Your shelter is used up. You can get a new one at the Storm Wall. Robin paid only 1 coral, because Robin has the Stone House. It makes every storm cheaper.'},
  {say:'This line shows the nights with a storm: 3, 6, 9 and 12. In a game you can tap it to see what each storm costs.',at:'nights'}]},

{title:'Where lamps can go',sub:'Fog, the other player, and moving a boat',gid:'l5sda',seat:'A',start:['l4'],steps:[
  {say:'Tonight Robin goes first, and has put a lamp on the Market.',glow:[pl(4)]},
  {say:'You can’t put a lamp where Robin has one. You also can’t put one straight across the water from it. So the Market and the Pearl Diver are closed for you tonight.',shut:[pl(4),pl(10)]},
  {say:'It is the same for Robin: your lamps close places for Robin.'},
  {say:'Fog covers one place each night. Nobody can put a lamp there. Tonight it is the Wood Pier. Tomorrow the fog moves to the next place, clockwise.',shut:[pl(0)]},
  {say:'Put a lamp on the Ferry.',want:{t:'lamp',p:5},reply:[{t:'lamp',p:2}]},
  {say:'Put a lamp on the Post Office.',want:{t:'lamp',p:7},reply:[{t:'lamp',p:8}]},
  {say:'Put your last lamp on the Trading Post. Robin goes first tonight, so Robin uses lamps and boats before you.',want:{t:'lamp',p:3},reply:['a2','a8w','t52','t3s','e']},
  {say:'Now it is your turn. You have a boat at the Captain’s House and one at the Clock Tower.',glow:[wa(1),wa(7)]},
  {say:'The Clock Tower costs 1 pearl, 1 glass and 1 coral. You have no pearl. But your lamp is at the Ferry: there you can move a boat 1 square up, down, left or right.',glow:[wa(7)]},
  {say:'Tap the Ferry. Tap the boat at the Clock Tower. Tap one of the squares that light up. Then tap the big button.',want:{t:'place',p:5,a:7},not:'Choose the boat at the Clock Tower'},
  {say:'Your boat has moved. Take what is in the new square.',want:S=>({t:'take',q:S.P.A.boats.filter(b=>b.q!==1&&!b.u).map(b=>b.q)})},
  {say:'The Captain’s House costs 3 wood, 1 glass and 1 coral. You need 1 more wood. Tap the Trading Post. Give 1 coral and get 1 wood.',want:S=>({t:'place',p:3,s:S.P.A.w>2?undefined:'cw'}),not:'Give 1 coral, get 1 wood'},
  {say:'Now you can pay. Tap the Captain’s House, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the house'},
  {say:'The Post Office shows you 2 more buildings. Tap it to look at them.',want:{t:'place',p:7}},
  {say:'You can build one of these, put one on your dock, or take none. You decide.',want:{t:'new'}},
  {say:'Tap <b>End your turn</b>.',want:{t:'end'}},
  {say:'Robin used the Harbour Bell. Whoever uses the bell gets 1 wood, glass or coral, and goes first the next night. So Robin goes first again.',at:'nights'},
  {say:'That is all you need for your first game. In a game you can tap any place or building to read what it does. If you don’t know what to do, tap <b>Ideas</b> at the bottom right.'}]}];
})();
