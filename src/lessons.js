// ===== LESSONS: three short lessons on real games. The words name what to tap and say what happens. Tested by tests/lessons_test.js =====
// want: the move this step asks for. Only the fields given have to match; a list means any of these. reply: the moves Robin makes after it
const LESSONS = (() => {
const pl=p=>({k:'place',p}), wa=q=>({k:'water',q}), any=[0,1,2];
return [
{title:'One night',sub:'Put lamps, take goods, build a house',gid:'lpuaa',seat:'A',start:[],steps:[
  {say:'You and Robin each have an island. You put buildings on it to get points. After 12 nights the player with more points wins.',at:'me'},
  {say:'This is the bay. The 9 water squares hold goods and buildings. The places around the water are the shore.',glow:[0,1,2,3,4,5,6,7,8].map(wa)},
  {say:'Every night you put 3 lamps on the shore. Tap the Wood Pier. Then tap <b>Put the lamp here</b>.',want:{t:'lamp',p:0},reply:[{t:'lamp',p:4}]},
  {say:'Your lamp lights 3 water squares in a straight line. This line of light is called a beam. Robin has put a lamp too. Robin’s lamps are purple.'},
  {say:'Now put a lamp on the Coral Steps. Look where its beam crosses your first beam.',want:{t:'lamp',p:11},reply:[{t:'lamp',p:2}]},
  {say:'Two of your beams cross here. After all lamps are placed, one of your boats goes to this square and can take what is in it: 2 coral.',glow:[wa(0)]},
  {say:'Put your last lamp on the Driftwood Bank. Then two of your beams also cross at the Blue House.',want:{t:'lamp',p:1},reply:[{t:'lamp',p:9}]},
  {say:'All lamps are placed. Your 2 boats are at the 2 squares where your beams cross. Now you use your 3 lamps and your 2 boats. The order is up to you.',glow:[wa(0),wa(1)]},
  {say:'Start with a lamp. Tap the Wood Pier. It gives you 1 wood.',want:{t:'place',p:0}},
  {say:'Next, tap the Coral Steps. They give you 1 coral.',want:{t:'place',p:11}},
  {say:'The Driftwood Bank has a pile of goods cards. You get what is on the top card. Tap it.',want:{t:'place',p:1}},
  {say:'Now a boat. Tap the square with 2 coral and take them.',want:{t:'take',q:0}},
  {say:'Tap the Blue House. It costs 2 wood and 1 glass, and you have enough. Tap any of your 3 streets, then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the house'},
  {say:'The Blue House is on your island. It is worth 2 points at the end. You have used all your lamps and boats, so tap <b>End your turn</b>.',want:{t:'end'},reply:['a2','a9','t8','t51','a4ww','e']},
  {say:'Robin used 3 lamps and 2 boats too. Then the empty squares got new goods and buildings, and night 2 began. Your lamps are back.'},
  {say:'Tonight Robin goes first. You take turns with that. Now you know how a night works. The next lesson is about your island.',at:'nights'}]},

{title:'Your island',sub:'Full streets, the dock and a storm',gid:'mpqaa',seat:'A',start:['l8','l9','la','l2','lb','l1','t30','t0','ab','e','t70','t8','a2','a1','e','l0','l7','lb','l5','la','l6','t01','t3','a0','ab','e','t7','t80','a7','n0s','e','l6','lb','l9','l8','l4','l7'],steps:[
  {say:'This is night 3 of another game. The lamps are placed and the boats are out. It is your turn to use yours.'},
  {say:'Here is your island. It has 3 streets, with space for 3, 4 and 5 buildings.',at:'isle'},
  {say:'A full street gives extra points at the end. It gives most if all its buildings are of one kind. It gives fewer if they are all of different kinds. If only some are alike, it gives nothing.',at:'isle'},
  {say:'Your first street has 2 Boats. A third Boat, the Pilot Boat, is on your dock. The dock is for a building that you want to build later.',at:'dock'},
  {say:'You have a lamp at the Boatyard. There you can build what is on your dock. Tap the Boatyard, tap the street with the 2 Boats, then tap <b>Build it</b>.',want:{t:'place',p:6,r:0},not:'Choose the street with the 2 Boats'},
  {say:'The street is full, with 3 Boats. That is 4 extra points at the end.'},
  {say:'Tap your boat in the corner and take 1 glass and 1 coral.',want:{t:'take',q:8}},
  {say:'Your other boat is at the Village Hall. It costs a pearl, and you have none. Tap it and choose <b>Dock</b>. You can build it later, with a lamp at the Boatyard.',want:{t:'take',q:5,r:'s'},not:'Choose the dock'},
  {say:'There is a storm at the end of this night. It will cost each player 2 goods or 2 points.',at:'nights'},
  {say:'A shelter protects you from one storm. Tap the Storm Wall to get one.',want:{t:'place',p:9}},
  {say:'At the Market you sell goods for points. Sell 2 glass and 2 coral. You get 3 points.',want:{t:'place',p:4,s:['ggcc','ccgg','gcgc','cgcg','gccg','cggc']},not:'Choose 2 glass and 2 coral'},
  {say:'Tap <b>End your turn</b>. Robin plays next. Then the storm comes.',want:{t:'end'},reply:['t0','t1s','e',{t:'drop',s:'cc'}]},
  {say:'This is the storm. Use your shelter, so that you pay nothing.',want:{t:'storm',s:'b'},not:'Choose the shelter',reply:[{t:'storm',s:'c'}]},
  {say:'Your shelter is used up. You can get a new one at the Storm Wall. This line shows the nights with a storm: 3, 6, 9 and 12.',at:'nights'}]},

{title:'Where lamps can go',sub:'Fog, the other player, and moving a boat',gid:'l5sda',seat:'A',start:['l4'],steps:[
  {say:'Tonight Robin goes first, and has put a lamp on the Market.',glow:[pl(4)]},
  {say:'You can’t put a lamp where Robin has one. You also can’t put one straight across the water from it. So the Pearl Diver is closed to you tonight.',glow:[pl(10)]},
  {say:'It works the other way too: your lamps close places for Robin.'},
  {say:'Fog covers one place each night. Nobody can put a lamp there. Tonight it is the Wood Pier. Tomorrow the fog moves to the next place.',glow:[pl(0)]},
  {say:'Put a lamp on the Ferry.',want:{t:'lamp',p:5},reply:[{t:'lamp',p:2}]},
  {say:'Put a lamp on the Post Office.',want:{t:'lamp',p:7},reply:[{t:'lamp',p:8}]},
  {say:'Put your last lamp on the Trading Post. Then Robin, who goes first tonight, uses all lamps and boats before you.',want:{t:'lamp',p:3},reply:['a2','a8w','t52','t3s','e']},
  {say:'Now it is your turn. You have a boat at the Captain’s House and one at the Clock Tower.',glow:[wa(1),wa(7)]},
  {say:'The Clock Tower costs a pearl, and you have none. Your lamp at the Ferry can move a boat to the next square. Tap the Ferry, then the boat at the Clock Tower, then a square next to it.',want:{t:'place',p:5,a:7},not:'Choose the boat at the Clock Tower'},
  {say:'Take what is in the new square.',want:S=>({t:'take',q:S.P.A.boats.filter(b=>b.q!==1&&!b.u).map(b=>b.q)})},
  {say:'The Captain’s House costs 3 wood, 1 glass and 1 coral. You need 1 more wood. Tap the Trading Post. Give 1 coral and get 1 wood.',want:S=>({t:'place',p:3,s:S.P.A.w>2?undefined:'cw'}),not:'Give 1 coral, get 1 wood'},
  {say:'Now you can pay. Tap the Captain’s House, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the house'},
  {say:'The Post Office shows you 2 more buildings. Tap it to look at them.',want:{t:'place',p:7}},
  {say:'You may build one of these, put one on your dock, or take neither. You decide.',want:{t:'new'}},
  {say:'Tap <b>End your turn</b>.',want:{t:'end'}},
  {say:'Robin used the Harbour Bell, so Robin goes first again. The Harbour Bell gives you 1 good, and you go first the next night.',at:'nights'},
  {say:'That is all you need for your first game. In a game you can tap any place or building to read what it does. Tap <b>Ideas</b> if you don’t know what to do.'}]}];
})();
