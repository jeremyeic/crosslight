// ===== LESSONS: three short lessons on real games. The words name what to tap and say what happens. Tested by tests/lessons_test.js =====
// glow: spots that light up. shut: spots with a cross. at: what gets a ring.
// want: the move this step asks for. Only the fields given have to match; a list means any of these. reply: the moves Robin makes after it
const LESSONS = (() => {
const pl=p=>({k:'place',p}), wa=q=>({k:'water',q}), any=[0,1,2];
return [
{title:'One night',sub:'Put lamps, take goods, build a house',gid:'lacca',seat:'A',start:[],steps:[
  {say:'You play against Robin. Each of you has an island. You put buildings on your island to get points. After 12 nights the player with more points wins.',at:'me'},
  {say:'Here you see your points (the star) and your goods: {wood} wood, {glass} glass, {coral} coral and {pearl} pearls. You pay for buildings with goods.',at:'me'},
  {say:'This is your island. It is still empty. Each box is a space for one building.',at:'isle'},
  {say:'This is the bay. The 9 water squares in the middle hold goods and buildings. The 12 places around the water are the shore.',glow:[0,1,2,3,4,5,6,7,8].map(wa)},
  {say:'Each <b>?</b> on a square is 1 wood, glass or coral. If your boat goes there, you choose which one you take.',glow:[wa(4)]},
  {say:'Every night you put 3 lamps on the shore. Tap the Wood Pier. The big button at the bottom then says <b>Put the lamp here</b>. Tap it.',want:{t:'lamp',p:0},reply:[{t:'lamp',p:4}]},
  {say:'Your lamp lights 3 water squares in a straight line. This line of light is called a beam. Then Robin put a lamp. You take turns. Your lamps are round and yellow. Robin’s are square and violet.'},
  {say:'Now put a lamp on the Coral Steps. Look where its beam crosses your first beam.',want:{t:'lamp',p:9},reply:[{t:'lamp',p:11}]},
  {say:'Two of your beams cross here. You have 2 boats. After all lamps are placed, one of your boats goes to this square. It can take what is there: 2 glass.',glow:[wa(6)]},
  {say:'Put your last lamp on the Driftwood Bank. Then two of your beams also cross at the Family House.',want:{t:'lamp',p:1},reply:[{t:'lamp',p:2}]},
  {say:'All lamps are placed. Your 2 boats are at the 2 squares where your beams cross. Now you use your 3 lamps and your 2 boats. You choose the order.',glow:[wa(6),wa(7)]},
  {say:'Start with a lamp. Each place gives you something different. The Wood Pier gives you 1 wood. Tap the Wood Pier, then tap <b>Take 1 wood</b>.',want:{t:'place',p:0}},
  {say:'The Coral Steps give you 1 coral. Tap the Coral Steps, then tap <b>Take 1 coral</b>.',want:{t:'place',p:9}},
  {say:'The Driftwood Bank has a pile of goods cards. You turn over the top card and get what is on it. Tap the Driftwood Bank, then tap <b>Turn over the card</b>.',want:{t:'place',p:1}},
  {say:'The card gave you 1 wood and 1 glass. Now use a boat. Tap the square with 2 glass, then tap <b>Take the goods</b>.',want:{t:'take',q:6}},
  {say:'The Family House costs 2 wood and 1 glass. You have enough. Tap the Family House. Then tap one of your 3 streets (the 3 rows of boxes). Then tap <b>Build it</b>.',want:{t:'take',q:7,r:any},not:'Choose a street for the house'},
  {say:'The Family House is on your island. The small 2 on it means 2 points. You get the points of buildings at the end of the game. You have used all lamps and boats, so tap <b>End your turn</b>.',want:{t:'end'},reply:['a4','n02','t5s','t2','a2','ab','e']},
  {say:'Robin used 3 lamps and 2 boats too. New goods and buildings came to the empty squares. Night 2 begins, and you have your 3 lamps again.'},
  {say:'You went first last night. Tonight Robin goes first, and tomorrow you go first again. Now you know how a night works. The next lesson is about your island.',at:'nights'}]},

{title:'Your island',sub:'Full streets, the dock and a storm',gid:'lkixa',seat:'A',start:['l1','l8','l4','lb','l9','l2','a1','t70','a4','n0s','a9','t4','e','ab','t0','a2','a8w','t2','e','l0','l4','lb','l1','l9','la','t02','a0','a9','t6','e','a1','a4','n10','aa47','t7','e','l6','l1','l5','la','lb','l0'],steps:[
  {say:'This is night 3 of another game. All lamps are placed, and the boats are on their squares. It is your turn to use yours.'},
  {say:'This is your island. It has 3 streets. They have space for 3, 4 and 5 buildings.',at:'isle'},
  {say:'There are 5 kinds of building: {home} Home, {ship} Ship, {workshop} Workshop, {garden} Garden and {tower} Tower.',at:'isle'},
  {say:'A full street gives extra points at the end of the game. All buildings of the same kind: most points. All of different kinds: fewer points. Anything else: no extra points.',at:'isle'},
  {say:'Your first street has 2 Ships. (A Ship is a building. It is not one of your boats.) A third Ship, the Sailing Ship, is on your dock. The dock keeps 1 building for later.',at:'dock'},
  {say:'You have a lamp at the Builder. There you can pay for the building on your dock and build it. Tap the Builder, tap the street with the 2 Ships, then tap <b>Build it</b>.',want:{t:'place',p:5,r:0},not:'Choose the street with the 2 Ships'},
  {say:'The street is full: 3 buildings of the same kind. That gives you 4 extra points at the end.',at:'isle'},
  {say:'Many buildings also do something during the game. Your Ferry Ship can move one of your boats each night. You don’t need that tonight. In a game, tap a building to read what it does.',at:'isle'},
  {say:'One of your boats is at the square with 1 wood and 1 glass. Tap that square, then tap <b>Take the goods</b>.',want:{t:'take',q:8}},
  {say:'Your other boat is at the Clock Tower. It costs 1 pearl, 1 glass and 1 coral. You have no pearl. Tap the Clock Tower and choose <b>Dock</b>. You can build it on another night, with a lamp at the Builder.',want:{t:'take',q:2,r:'s'},not:'Choose the dock'},
  {say:'Every third night ends with a storm. The storm tonight costs each player 2 goods or 2 points.',at:'nights'},
  {say:'If you have a shelter, you can use it and pay nothing. You get one at the Storm Wall. Tap the Storm Wall, then tap <b>Take the shelter</b>. An umbrella next to your goods shows that you have it.',want:{t:'place',p:11}},
  {say:'At the Market you sell goods for points. 2 goods give 1 point. 4 goods give 3 points. Tap the Market, choose any 4 of your goods and sell them.',want:S=>({t:'place',p:6,s:E.legal(S).filter(a=>a.t==='place'&&a.p===6&&a.s.length===4).map(a=>a.s)}),not:'Choose 4 goods'},
  {say:'Tap <b>End your turn</b>. Robin plays next. Then the storm comes.',want:{t:'end'},reply:['a1','aa47','t70','a0','t31','e']},
  {say:'This is the storm. Use your shelter. Then you pay nothing.',want:{t:'storm',s:'b'},not:'Choose the shelter',reply:['gwc']},
  {say:'Your shelter is used up. You can get a new one at the Storm Wall. Robin has a shelter too, but kept it for a later storm and paid 1 wood and 1 coral.'},
  {say:'This line shows the 12 nights. Nights 3, 6, 9 and 12 have a storm. In a game you can tap it to see what each storm costs.',at:'nights'}]},

{title:'Where lamps can go',sub:'Fog, the other player, pearls and the Ferry',gid:'lbhma',seat:'A',start:['l7'],steps:[
  {say:'This is a new game. Tonight Robin goes first and has put a lamp on the Harbour Bell.',glow:[pl(7)]},
  {say:'You can’t put a lamp where Robin has one. You also can’t put one straight across the water from it. So the Harbour Bell and the Driftwood Bank are closed for you tonight.',shut:[pl(7),pl(1)]},
  {say:'It is the same for Robin. Your lamps close places for Robin. Your own lamps never close the place straight across for you.'},
  {say:'The cloud is fog. It covers one place each night, and nobody can put a lamp there. Tonight it is on the Market. Tomorrow it moves to the next place, clockwise.',shut:[pl(6)]},
  {say:'Put a lamp on the Ferry.',want:{t:'lamp',p:10},reply:['l1']},
  {say:'Robin put a lamp straight across from the Harbour Bell. Robin’s own lamp is there, so that is allowed. Those 2 beams don’t cross. Now put a lamp on the Pearl Diver.',want:{t:'lamp',p:8},reply:['l9']},
  {say:'Put your last lamp on the Trading Post. Robin goes first tonight, so Robin uses lamps and boats before you.',want:{t:'lamp',p:3},reply:['a1','t7s','a9','a7w','e']},
  {say:'Now it is your turn. One of your boats is at the Pearl Tower. The other one is at the square with 1 wood and 1 point.',glow:[wa(3),wa(0)]},
  {say:'The Pearl Tower costs 1 pearl, 1 glass and 1 coral. You have no pearl. The Pearl Diver swaps 1 of your goods for a pearl. Tap the Pearl Diver, give 1 wood and take the pearl.',want:{t:'place',p:8,s:'w'},not:'Give 1 wood'},
  {say:'Now you can pay. Tap the Pearl Tower, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:3,r:any},not:'Choose a street for the tower'},
  {say:'Your other boat is at the square with 1 wood and 1 point. The Blacksmith is on the next square. You have a lamp at the Ferry. The Ferry moves a boat 1 square up, down, left or right.',glow:[wa(0),wa(1)]},
  {say:'Tap the Ferry. Tap your boat. Tap the square with the Blacksmith. Then tap <b>Move the boat</b>.',want:{t:'place',p:10,a:0,b:1},not:'Choose your boat, then the square with the Blacksmith'},
  {say:'The Blacksmith costs 2 glass and 1 wood. You need 1 more glass. Tap the Trading Post. Give 1 coral and get 1 glass.',want:{t:'place',p:3,s:'cg'},not:'Give 1 coral, get 1 glass'},
  {say:'Now you can pay. Tap the Blacksmith, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the workshop'},
  {say:'You built 2 buildings in one night. Tap <b>End your turn</b>. In a game you may end your turn even if you have not used all lamps and boats.',want:{t:'end'}},
  {say:'Robin used the Harbour Bell. Whoever uses the bell gets 1 wood, glass or coral, and goes first the next night. So Robin goes first again. The small <b>1st</b> next to the name shows it.',at:'other'},
  {say:'That is all you need for your first game. In a game you can tap any place or building to read what it does. There is also a button <b>Ideas</b> at the bottom right. It helps if you don’t know what to do.'}]}];
})();
