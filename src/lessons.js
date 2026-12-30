// ===== LESSONS: three short lessons on real games. The words name what to tap and say what happens. Tested by tests/lessons_test.js =====
// glow: spots that light up (beside the one a move asks for). shut: spots with a cross. at: what gets a ring.
// want: the move this step asks for. Only the fields given have to match; a list means any of these. reply: the moves Robin makes after it
const LESSONS = (() => {
const pl=p=>({k:'place',p}), wa=q=>({k:'water',q}), any=[0,1,2];
return [
{title:'One night',sub:'Put lamps, take goods, build a house',gid:'lacca',seat:'A',start:[],steps:[
  {say:'You play against Robin. Each of you has an island. You put buildings on your island to get points. After 12 nights the player with more points wins.',at:'me'},
  {say:'Here you see your points (the star) and your goods: {wood} wood, {glass} glass, {coral} coral and {pearl} pearls. You pay for buildings with goods. Both players start with 3 points and 6 goods.',at:'me'},
  {say:'This is your island. It is still empty. Each box is a space for one building. The next lesson explains the numbers next to the boxes.',at:'isle'},
  {say:'This is the bay. The 9 water squares in the middle hold goods and buildings. The 12 places around the water are the shore. The cloud is fog. It covers 1 place, and nobody can use that place tonight.',glow:[0,1,2,3,4,5,6,7,8].map(wa)},
  {say:'Each <b>?</b> on a square is 1 wood, 1 glass or 1 coral. The player who takes it chooses which one. A square with 2 stars gives 2 points.',glow:[wa(4),wa(8)]},
  {say:'Every night you put 3 lamps on the shore. Tap the Wood Pier. The big button at the bottom then says <b>Put the lamp here</b>. Tap it.',want:{t:'lamp',p:0},reply:[{t:'lamp',p:4}]},
  {say:'Your lamp lights 3 water squares in a straight line. This line of light is called a beam. Then Robin put a lamp on the Post Office. You take turns. Your lamps are round and yellow. Robin’s are square and violet.'},
  {say:'Now put a lamp on the Coral Steps. Look where its beam crosses your first beam.',want:{t:'lamp',p:9},reply:[{t:'lamp',p:11}]},
  {say:'Two of your beams cross here. You have 2 boats. After all lamps are placed, one of your boats goes to this square. It can take what is there: 2 glass.',glow:[wa(6)]},
  {say:'Put your last lamp on the Driftwood Bank. Then two of your beams also cross at the marked square. The building there is called the Family House.',glow:[wa(7)],want:{t:'lamp',p:1},reply:[{t:'lamp',p:2}]},
  {say:'All lamps are placed. Your 2 boats are yellow, Robin’s are violet. They are at the squares where the beams cross. Now you use your 3 lamps and 2 boats, in any order. Robin does the same at the same time.',glow:[wa(6),wa(7)]},
  {say:'This list shows what you can still use: your 3 lamps and your 2 boats. Start with a lamp. The Wood Pier gives you 1 wood. Tap it in the list or on the shore. Then tap <b>Take 1 wood</b>.',at:'use',want:{t:'place',p:0}},
  {say:'The Coral Steps give you 1 coral. Tap the Coral Steps, then tap <b>Take 1 coral</b>.',want:{t:'place',p:9}},
  {say:'The Driftwood Bank has a pile of goods cards. You turn over the top card and get what is on it. Tap the Driftwood Bank, then tap <b>Turn over the card</b>.',want:{t:'place',p:1}},
  {say:'The card gave you 1 wood and 1 glass. Now use a boat. Tap the square with 2 glass, then tap <b>Take the goods</b>.',want:{t:'take',q:6}},
  {say:'Look at the Family House on the water. The star shows its points: 2. Its price is under the star: 2 wood, 1 glass. You can pay. Tap the house, tap one of your streets (the 3 rows of boxes), then tap <b>Build it</b>.',want:{t:'take',q:7,r:any},not:'Choose a street for the house'},
  {say:'The Family House is on your island. The small 2 on it means 2 points. You get the points of buildings at the end of the game. You have used all lamps and boats, so tap <b>I’m done</b>.',want:{t:'end'},reply:['a4','n02','t5s','t2','a2','ab','e']},
  {say:'Robin is done too. When you are both done, the night ends. New goods and buildings came to the empty squares. Night 2 begins. The fog moved to the next place, and you have your 3 lamps again.'},
  {say:'You went first on night 1. Robin goes first on night 2. Usually this changes every night. The small <b>1st</b> next to a name shows who goes first tonight. The next lesson is about your island.',at:'other'}]},

{title:'Your island',sub:'Full streets, the dock and a storm',gid:'lkixa',seat:'A',start:['l1','l8','l4','lb','l9','l2','a1','t70','a4','n0s','a9','t4','e','ab','t0','a2','a8w','t2','e','l0','l4','lb','l1','l9','la','t02','a0','a9','t6','e','a1','a4','n10','aa47','t7','e','l6','l1','l5','la','lb','l0'],steps:[
  {say:'This is night 3 of another game. All lamps are placed, and the boats are on their squares. Now you use yours.'},
  {say:'This is your island. It has 3 streets. They have space for 3, 4 and 5 buildings.',at:'isle'},
  {say:'There are 5 kinds of building: {home} Home, {ship} Ship, {workshop} Workshop, {garden} Garden and {tower} Tower. The Family House from lesson 1 is a Home.',at:'isle'},
  {say:'A full street gives extra points at the end of the game. The numbers next to it show how many. All of the same kind: the higher number. All of different kinds: the lower number. Anything else: no extra points.',at:'isle'},
  {say:'Your first street has 2 Ships. (A Ship is a building. It is not one of your boats.) A third Ship, the Sailing Ship, is on your dock. The dock keeps a building for later. It has space for only 1.',at:'dock'},
  {say:'You have a lamp at the Builder. There you can pay for the building on your dock and build it. Tap the Builder, tap the street with the 2 Ships, then tap <b>Build it</b>.',want:{t:'place',p:5,r:0},not:'Choose the street with the 2 Ships'},
  {say:'The street is full: 3 buildings of the same kind. That gives you 4 extra points at the end.',at:'isle'},
  {say:'Many buildings also do something during the game. Your second Ship is the Ferry Ship. It can move one of your boats each night. You don’t need that tonight. In a game, tap a building to read what it does.',at:'isle'},
  {say:'One of your boats is at the square with 1 wood and 1 glass. Tap that square, then tap <b>Take the goods</b>.',want:{t:'take',q:8}},
  {say:'Your other boat is at the Clock Tower. It costs 1 pearl, 1 glass and 1 coral. You have no pearl. Tap the tower, the button <b>Dock</b>, then <b>Put it on the dock</b>. This is free. You can pay and build it later.',want:{t:'take',q:2,r:'s'},not:'Choose the dock'},
  {say:'Every third night ends with a storm. The storm tonight costs each player 2 goods or 2 points.',at:'nights'},
  {say:'If you have a shelter, you can use it and pay nothing. You get one at the Storm Wall. Tap the Storm Wall, then tap <b>Take the shelter</b>. An umbrella next to your goods shows that you have it.',want:{t:'place',p:11}},
  {say:'At the Market you sell goods for points. 2 goods give 1 point. 4 goods give 3 points. Tap the Market, choose any 4 of your goods, then tap <b>Sell for 3 points</b>.',want:S=>({t:'place',p:6,s:E.legal(S).filter(a=>a.t==='place'&&a.p===6&&a.s.length===4).map(a=>a.s)}),not:'Choose 4 goods'},
  {say:'Tap <b>I’m done</b>. When Robin is done too, new goods and buildings come to the empty squares. Then the storm comes.',want:{t:'end'},reply:['a1','aa47','t70','a0','t31','e']},
  {say:'This is the storm. Tap <b>Use your shelter</b>. Then tap the big button <b>Pay nothing</b> at the bottom.',want:{t:'storm',s:'b'},not:'Choose the shelter',reply:['gwc']},
  {say:'Your shelter is used up. You can get a new one at the Storm Wall. Robin has a shelter too, but kept it for a later storm and paid 1 wood and 1 coral. Later storms cost more.'},
  {say:'This line shows the 12 nights. Nights 3, 6, 9 and 12 have a storm. In a game you can tap this line to see what each storm costs.',at:'nights'}]},

{title:'Where lamps can go',sub:'Fog, the other player, pearls and the Ferry',gid:'lbhma',seat:'A',start:['l7'],steps:[
  {say:'This is a new game. On night 1, chance decides who goes first. This time it is Robin. Robin has put a lamp on the Harbour Bell.',glow:[pl(7)]},
  {say:'You can’t put a lamp where Robin has one. You also can’t put one straight across the water from it. So the Harbour Bell and the Driftwood Bank are closed for you tonight.',shut:[pl(7),pl(1)]},
  {say:'It is the same for Robin: your lamps close places for Robin. But you may put 2 of your own lamps straight across from each other.'},
  {say:'Nobody can put a lamp in the fog. Tonight it covers the Market. Each night it moves to the next place, clockwise. So tomorrow it covers the Harbour Bell.',shut:[pl(6)]},
  {say:'Put a lamp on the Ferry.',want:{t:'lamp',p:10},reply:['l1']},
  {say:'Robin put a lamp straight across from the Harbour Bell. This is allowed, because the lamp on the Harbour Bell is Robin’s own. But those 2 beams don’t cross. Now put a lamp on the Pearl Diver.',want:{t:'lamp',p:8},reply:['l9']},
  {say:'Robin’s beams cross at only 1 square, so only 1 boat goes out. The same can happen to you. Put your last lamp on the Trading Post.',want:{t:'lamp',p:3},reply:['a1','t7s','a9','a7w','e']},
  {say:'Robin turned over a card and got 2 points. Robin’s boat took a Garden, now on Robin’s own dock. Now use your lamps and boats. One of your boats is at the Pearl Tower. The other one is at 1 wood and 1 point.',glow:[wa(3),wa(0)]},
  {say:'The Pearl Tower costs 1 pearl, 1 glass and 1 coral. You have no pearl. The Pearl Diver swaps 1 of your goods for a pearl. Tap the Pearl Diver, choose 1 wood, then tap <b>Swap it for a pearl</b>.',want:{t:'place',p:8,s:'w'},not:'Give 1 wood'},
  {say:'Now you can pay. Tap the Pearl Tower, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:3,r:any},not:'Choose a street for the tower'},
  {say:'Your other boat is at 1 wood and 1 point. On the next square is the Blacksmith, worth 2 points. Your lamp at the Ferry can move the boat there. Then you don’t get the wood and the point, but you can build.',glow:[wa(0),wa(1)]},
  {say:'The Ferry moves a boat 1 square up, down, left or right. Tap the Ferry. Then tap your boat. Then tap the Blacksmith on the next square. Then tap <b>Move the boat</b>.',glow:[wa(0),wa(1)],want:{t:'place',p:10,a:0,b:1},not:'Choose your boat, then the square with the Blacksmith'},
  {say:'The Blacksmith costs 2 glass and 1 wood. You need 1 more glass. Tap the Trading Post. Give 1 coral, get 1 glass, then tap <b>Swap it</b>.',want:{t:'place',p:3,s:'cg'},not:'Give 1 coral, get 1 glass'},
  {say:'Now you can pay. Tap the Blacksmith, tap a street, then tap <b>Build it</b>.',want:{t:'take',q:1,r:any},not:'Choose a street for the workshop'},
  {say:'You built 2 buildings in one night. Tap <b>I’m done</b>. In a game you may tap it even if you have not used all lamps and boats.',want:{t:'end'}},
  {say:'In a game you both use your lamps and boats at the same time. Only on some nights the player who goes first uses all lamps and boats, and then the other player does. The game tells you when it is like this.'},
  {say:'Usually you would go first on night 2. But Robin used the Harbour Bell. The player who uses it gets 1 wood, glass or coral and goes first the next night. After that it changes every night as usual.',at:'other'},
  {say:'Two more rules. You can keep at most 10 goods from one night to the next. If you have more, you put some back. If you both have the same points at the end, the player with more goods left wins.'},
  {say:'Now you can play. In a game you can tap any place or building to read what it does. If you don’t know what to do, tap <b>Ideas</b> at the bottom right.'}]}];
})();
