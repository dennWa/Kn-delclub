function paintLounge(canvas, lit, treeLights = true, roomLight = 100, kitchen = "idle") {
  const ctx = canvas.getContext('2d');
  const box = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const path = (points, color) => {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    points.slice(1).forEach(point => ctx.lineTo(...point));
    ctx.closePath();
    if (color) {
      ctx.fillStyle = color;
      ctx.fill();
    }
  };
  const oval = (x, y, rx, ry, color) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const glow = (x, y, radius, color) => {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, color);
    light.addColorStop(1, '#ffb76500');
    box(x - radius, y - radius, radius * 2, radius * 2, light);
  };
  let seed = 42;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const backdrop = ctx.createLinearGradient(0, 0, 0, canvas.height);
  backdrop.addColorStop(0, '#302939');
  backdrop.addColorStop(1, '#1e192c');
  box(0, 0, 640, canvas.height, backdrop);
  for (let i = 0; i < 165; i++) {
    box(Math.floor(random() * 640), Math.floor(random() * canvas.height), 1, 1, '#d6a5a81e');
  }
  oval(320, 337, 313, 12, '#171421');

  const floor = [[65, 144], [575, 144], [632, 325], [623, 337], [17, 337], [8, 325]];
  path(floor.map(([x, y]) => [x, y + 9]), '#352235');
  path([[8, 325], [632, 325], [623, 337], [17, 337]], '#9b624c');
  box(18, 337, 604, 3, '#4d302e');
  path(floor, '#ab7257');
  ctx.save();
  ctx.clip();
  const boards = ['#a76850', '#ad6f53', '#ba7d5d', '#a96e55', '#b57a5a', '#b17558'];
  for (let y = 144, row = 0; y < 339; y += 14, row++) {
    const offset = (row % 3) * 29 - 70;
    for (let x = offset; x < 640; x += 87) {
      box(x, y, 87, 14, boards[Math.floor(random() * boards.length)]);
      box(x, y, 1, 14, '#6d493e9c');
      box(x + 1, y + 1, 86, 1, '#e1a47c59');
      box(x + 7, y + 7, 17 + Math.floor(random() * 33), 1, '#7b4c4652');
      box(x + 32, y + 10, 29, 1, '#e5a98438');
    }
    box(0, y, 640, 1, '#6e473a');
  }
  ctx.restore();

  const wall = ctx.createLinearGradient(0, 35, 0, 150);
  wall.addColorStop(0, '#805053');
  wall.addColorStop(1, '#a0645a');
  path([[64, 40], [576, 40], [576, 153], [64, 153]], wall);
  path([[64, 40], [26, 66], [26, 192], [64, 153]], '#684449');
  path([[576, 40], [614, 66], [614, 192], [576, 153]], '#604052');
  for (let x = 70; x < 576; x += 10) {
    box(x, 44, 1, 73, '#ecc6a01b');
    box(x + 2, 46, 1, 70, '#281e302d');
    for (let y = 54; y < 112; y += 19) box(x + 5, y + (x % 3) * 3, 1, 2, '#ffcda626');
  }
  box(62, 111, 516, 5, '#d09870');
  box(64, 116, 512, 35, '#704740');
  for (let x = 69; x < 574; x += 21) {
    box(x, 118, 17, 28, '#875642');
    box(x + 1, 119, 1, 25, '#a96b51');
  }
  box(62, 147, 516, 6, '#593832');
  path([[26, 147], [64, 111], [64, 117], [26, 153]], '#a66e59');
  path([[576, 111], [614, 147], [614, 153], [576, 117]], '#995f55');
  path([[25, 187], [64, 147], [64, 153], [25, 194]], '#4b3040');
  path([[576, 147], [615, 187], [615, 194], [576, 153]], '#4a2d3b');
  path([[23, 64], [62, 37], [578, 37], [617, 64], [617, 69], [576, 44], [64, 44], [23, 69]], '#c0886d');
  box(62, 38, 516, 2, '#e2a982');
  box(23, 69, 4, 125, '#9e655d');
  box(613, 69, 4, 125, '#905b58');

  // Window, night sky and curtains.
  box(86, 53, 89, 68, '#553544');
  box(92, 57, 78, 60, '#c08967');
  const sky = ctx.createLinearGradient(0, 61, 0, 114);
  sky.addColorStop(0, '#333654');
  sky.addColorStop(1, '#67738c');
  box(97, 61, 68, 51, sky);
  oval(145, 75, 8, 8, '#f2dcb2');
  oval(148, 72, 7, 7, '#454764');
  for (const [x, y] of [[105, 69], [115, 77], [153, 85], [136, 91], [108, 91], [158, 66], [124, 66]]) {
    box(x, y, 2, 2, '#e3dcdf');
  }
  path([[97, 108], [110, 97], [124, 108], [146, 97], [165, 105], [165, 112], [97, 112]], '#40465f');
  path([[97,104],[110,95],[124,105],[146,94],[165,103],[165,112],[97,112]],'#aabad6');
  for (const [x,y] of [[105,93],[117,89],[138,97],[156,90]]) {
    for (let i=0;i<3;i++) {
      const w = 3+i*2;
      const top = y+i*4;
      path([[x,top],[x-w,top+8],[x+w,top+8]],'#34445f');
      path([[x,top],[x-w+1,top+5],[x+w-1,top+5]],'#d9e3f3');
    }
  }
  box(97,109,68,3,'#dde4f4');
  box(129, 60, 3, 53, '#b27c5e');
  box(97, 87, 68, 3, '#b27c5e');
  path([[86, 55], [107, 55], [106, 73], [98, 88], [101, 109], [85, 112]], '#6a486f');
  path([[174, 55], [154, 55], [157, 73], [164, 88], [161, 109], [177, 112]], '#6a486f');
  path([[89, 56], [96, 56], [93, 88], [92, 110], [88, 110]], '#91628e');
  path([[164, 56], [169, 56], [174, 109], [169, 109], [167, 88]], '#91628e');
  box(83, 53, 95, 4, '#dfad74');
  box(88, 114, 85, 5, '#d6a17b');

  // String lights above the lounge.
  path([[69, 46], [124, 51], [184, 55], [249, 57], [319, 55], [385, 51], [451, 46], [385, 53], [319, 57], [249, 59], [184, 57], [124, 53]], '#633d4a');
  for (const [x, y] of [[74, 47], [118, 51], [162, 54], [206, 56], [249, 58], [293, 56], [337, 55], [380, 52], [424, 49], [449, 47]]) {
    glow(x + 1, y + 4, 10, '#ffc57755');
    box(x, y, 2, 2, '#744955');
    box(x, y + 2, 3, 3, '#ffdc9a');
  }

  // Wall print and lamp.
  box(313, 59, 32, 38, '#563645');
  box(315, 60, 28, 34, '#ce966b');
  box(318, 63, 22, 28, '#f1ccac');
  path([[321, 73], [325, 71], [329, 74], [333, 71], [337, 73], [337, 77], [329, 84], [321, 77]], '#aa5c72');
  glow(199, 80, 31, 'rgba(255,202,119,'+roomLight*.0041+')');
  oval(199, 157, 17, 4, '#51374070');
  box(198, 82, 4, 71, '#5a3b43');
  box(199, 85, 2, 67, '#d19368');
  oval(200, 154, 12, 4, '#65454b');
  box(190, 152, 20, 2, '#c28e6b');
  path([[191, 71], [208, 71], [213, 86], [186, 86]], '#efb776');
  box(187, 84, 25, 2, '#ffdc9b');
  box(194, 73, 2, 10, '#ffdb99');

  // Bookcase and its mismatched books.
  box(367, 57, 72, 95, '#523340');
  box(371, 60, 64, 87, '#805247');
  box(376, 64, 54, 80, '#5e3d43');
  const covers = ['#b68283', '#dcac73', '#8875a2', '#9caa85', '#bc725f'];
  for (const shelf of [88, 116, 143]) {
    for (let x = 379; x < 424; x += 7) {
      const height = 11 + Math.floor(random() * 11);
      box(x, shelf - height, 5, height, covers[Math.floor(random() * covers.length)]);
      box(x + 1, shelf - height + 3, 3, 1, '#ffdab480');
    }
    box(373, shelf, 61, 3, '#bb815f');
    box(374, shelf + 3, 59, 2, '#6b4139');
  }
  box(365, 56, 76, 5, '#b48166');

  // Rug with stitched border.
  oval(261, 229, 147, 43, '#5e384064');
  oval(259, 226, 146, 41, '#643b54');
  oval(259, 226, 142, 38, '#ad6577');
  oval(259, 226, 128, 31, '#e0a390');
  oval(259, 226, 124, 29, '#9a536c');
  oval(259, 226, 112, 23, '#a75d75');
  path([[198, 226], [259, 205], [320, 226], [259, 247]], '#c4818b');
  path([[218, 226], [259, 212], [300, 226], [259, 240]], '#a46078');
  path([[241, 226], [259, 217], [277, 226], [259, 235]], '#e6ab9a');
  path([[249, 226], [259, 221], [269, 226], [259, 231]], '#79435c');
  for (let step = 0; step < 32; step++) {
    const angle = step * Math.PI / 16;
    const x = Math.round(259 + Math.cos(angle) * 134);
    const y = Math.round(226 + Math.sin(angle) * 34);
    box(x - 1, y, 3, 1, '#f4c4a4');
  }

  // Stone hearth and mantel.
  box(215, 83, 90, 69, '#493037');
  path([[219, 84], [301, 84], [303, 148], [217, 148]], '#8b655f');
  for (let y = 88; y < 147; y += 10) {
    for (let x = 220; x < 300; x += 13) {
      box(x + (y % 3), y, 10, 8, ['#aa8170', '#9d7569', '#b38b72'][Math.floor(random() * 3)]);
    }
  }
  path([[230, 143], [230, 111], [238, 100], [247, 96], [273, 96], [282, 100], [290, 111], [290, 143]], '#5b3e40');
  path([[234, 143], [234, 113], [241, 104], [248, 101], [272, 101], [279, 104], [286, 113], [286, 143]], '#2e232d');
  box(211, 81, 98, 7, '#51353a');
  box(213, 79, 94, 5, '#cf9a70');
  box(214, 146, 92, 4, '#c4967c');
  path([[214, 149], [306, 149], [315, 159], [205, 159]], '#936d65');
  box(205, 157, 110, 4, '#694a4a');
  box(244, 136, 30, 3, lit ? '#d07a54' : '#674647');
  box(249, 132, 22, 3, '#8a5547');
  if (lit) {
    glow(260, 141, 77, '#ffa95d68');
    glow(260, 127, 34, '#ffb36b76');
  }
  for (const [x, y, height] of [[224, 68, 11], [231, 72, 7], [289, 65, 14]]) {
    glow(x + 2, y - 2, 12, '#ffc36f55');
    box(x, y, 4, height, '#e9b888');
    box(x + 1, y - 3, 2, 3, '#ffd494');
  }
  box(255, 68, 13, 11, '#8a637a');
  box(253, 67, 17, 3, '#bd8b92');
  path([[260, 67], [254, 61], [255, 58], [259, 60], [262, 65], [266, 58], [270, 58], [267, 65], [264, 67]], '#9fa484');

  // Pine garlands, berries and two stockings.
  for (const [left,right,top,sag] of [[213,306,81,5],[367,439,57,6],[85,176,53,4]]) {
    for (let x=left; x<=right; x+=3) {
      const y = top+Math.round(sag*Math.abs(Math.sin((x-left)/(right-left)*2*Math.PI)));
      oval(x,y,4,3,'#21463f');
      path([[x-4,y+2],[x+1,y-4],[x+3,y]],'#56855f');
      if ((x-left)%15===0) {
        oval(x,y,2,2,'#c03948');
        box(x,y-1,1,1,'#ffb290');
        glow(x+4,y+2,7,'#ffba4380');
        box(x+3,y+1,2,2,'#fff3ba');
      }
    }
  }
  for (const [x,side] of [[227,-1],[293,1]]) {
    path([[x-4,89],[x+4,89],[x+4,100],[x+side*9,102],[x+side*9,107],[x-4,107]],'#ae3242');
    box(x-5,88,11,5,'#ffebc9');
    oval(x+side*7,104,4,3,'#f6d5aa');
    box(x-1,96,3,3,'#f4af83');
  }

  // Tufted sofa.
  oval(126, 181, 57, 13, '#5134415c');
  box(82, 178, 7, 9, '#5a3b3b');
  box(161, 178, 7, 9, '#5a3b3b');
  path([[78, 166], [79, 140], [85, 132], [164, 132], [171, 137], [174, 166], [167, 178], [84, 178]], '#4f344c');
  path([[82, 157], [84, 141], [90, 136], [161, 136], [167, 140], [169, 157]], '#80547c');
  box(90, 137, 71, 2, '#aa719c');
  for (const x of [98, 114, 132, 150]) {
    box(x, 146, 2, 2, '#593d5b');
    box(x, 152, 2, 2, '#6e4969');
  }
  box(81, 166, 88, 14, '#794c71');
  box(86, 174, 76, 3, '#623f5d');
  path([[86, 157], [164, 157], [170, 167], [82, 167]], '#a0688f');
  box(85, 166, 81, 2, '#c286a5');
  for (const x of [74, 164]) {
    path([[x, 172], [x, 156], [x + 4, 153], [x + 11, 153], [x + 15, 157], [x + 15, 173]], '#593a55');
    box(x + 2, 157, 11, 13, '#8e5c81');
    box(x + 4, 155, 7, 2, '#be83a0');
  }
  path([[94, 143], [109, 141], [112, 155], [97, 157]], '#d89c82');
  path([[142, 144], [157, 146], [154, 159], [139, 156]], '#c38ba2');
  box(101, 147, 2, 2, '#f2c7a2');
  box(149, 149, 2, 2, '#edb4bf');

  // A low basket by the sofa and a runner near the entrance.
  oval(82, 201, 15, 5, '#53364061');
  path([[69, 187], [94, 187], [92, 201], [72, 201]], '#926046');
  box(72, 191, 20, 2, '#bf8864');
  box(73, 195, 19, 2, '#ab7556');
  path([[73, 188], [77, 183], [86, 183], [89, 190], [85, 196], [78, 195], [79, 190]], '#b78c9e');
  ctx.save();
  ctx.translate(0, 30);
  path([[219, 277], [303, 277], [311, 300], [211, 300]], '#734d62');
  path([[221, 280], [301, 280], [305, 296], [215, 296]], '#9a6777');
  for (const x of [234, 260, 286]) {
    path([[x - 6, 288], [x, 284], [x + 6, 288], [x, 292]], '#d19a8c');
  }

  ctx.restore();

  // Reading nook along the lower wall, beside the walking area.
  oval(77, 228, 28, 12, '#5e364e65');
  oval(76, 226, 27, 11, '#794e75');
  oval(76, 224, 25, 9, '#b37a9c');
  oval(76, 223, 19, 6, '#c795ad');
  box(75, 222, 3, 2, '#86587b');
  path([[55, 207], [72, 206], [76, 215], [58, 217]], '#65485d');
  path([[56, 205], [73, 204], [77, 213], [59, 215]], '#9a7498');
  path([[58, 206], [71, 205], [74, 211], [60, 213]], '#e6bf9e');
  path([[69, 205], [70, 205], [72, 212], [71, 212]], '#b47976');

  // Little floor mat in the right nook.
  path([[450, 218], [474, 218], [484, 237], [453, 237]], '#784b66');
  path([[452, 220], [473, 220], [480, 235], [454, 235]], '#c88793');
  path([[461, 225], [467, 223], [473, 228], [466, 232]], '#f0bba3');

  // Fir with tiered, snow-tipped branches and a string of warm bulbs.
  oval(460, 177, 32, 7, '#39253277');
  box(456, 147, 8, 24, '#613d37');
  path([[449,165],[471,165],[468,178],[452,178]], '#a54247');
  box(448, 165, 24, 4, '#df8760');
  if (treeLights) glow(460, 128, 69, '#ffb94466');
  for (const [y, radius] of [[162,32],[144,27],[127,22],[111,16]]) {
    for (const side of [-1,1]) {
      const edge = offset => 460 + side * offset;
      path([[460,y-34],[edge(radius*.55),y-17],[edge(radius*.47),y-17],
        [edge(radius*.85),y-8],[edge(radius*.7),y-9],[edge(radius),y-1],
        [edge(radius*.55),y+1],[edge(radius*.61),y+4],[460,y+2]], '#173d3a');
      path([[460,y-35],[edge(radius*.58),y-18],[edge(radius*.4),y-18],
        [edge(radius*.85),y-9],[edge(radius*.59),y-11],[edge(radius*.94),y-4],
        [edge(radius*.45),y-5],[edge(radius*.52),y-1],[460,y-4]], side<0?'#37775b':'#27634f');
      for (let j=1; j<=3; j++) {
        const x = edge(Math.round(radius*j/4));
        path([[x,y-12],[x+side*5,y-6],[x,y-8]],'#78a673');
      }
    }
  }
  for (const [x,y] of [[455,98],[469,107],[449,119],[462,128],[476,133],[443,142],[468,151],[452,157]]) {
    box(x-1,y-5,2,3,'#ffcb71');
    oval(x,y,3.5,3.5,'#802c3d');
    oval(x,y-1,3,3,'#cf4651');
    box(x-2,y-2,2,2,'#ffaa84');
  }
  for (const [y,w] of [[103,9],[121,15],[137,20],[154,25]]) {
    for (let i=-w; i<=w; i++) {
      const x = 460+i;
      const h = Math.round(y+3*Math.sin(i/w*2+y));
      box(x,h,1,1,'#c6994c');
      if ((i+w)%9) continue;
      if (treeLights) glow(x,h,10,'#ffc035e8');
      oval(x,h,1.8,1.8,treeLights?'#fffad1':'#887353');
    }
  }
  if (treeLights) glow(460,81,20,'#ffc451c9');
  path([[460,70],[463,78],[471,78],[465,84],[467,92],[460,87],[453,92],
    [455,84],[449,78],[457,78]],treeLights?'#ffde72':'#be8446');
  if (treeLights) oval(460,81,3,3,'#fffada');
  for (const [x,y,w,h,color] of [[433,169,16,12,'#b03c50'],[446,174,13,10,'#538683'],[436,161,10,8,'#c68f49']]) {
    box(x,y,w,h,color);
    box(x-1,y,w+2,3,'#ffffff33');
    box(x+w/2-1,y,2,h,'#ffdaa0');
    oval(x+w/2-2,y-1,3,1.5,'#f8b555');
    oval(x+w/2+2,y-1,3,1.5,'#ffddb1');
  }
  box(480,153,1,13,'#392937');
  box(476,163,9,12,'#422a31');
  box(477,164,7,10,'#b2845e');
  box(478,treeLights?165:169,5,4,treeLights?'#ffed9d':'#4c3738');
  if (treeLights) glow(480,167,7,'#ffcc6d99');

  // Coffee table.
  oval(412, 192, 32, 9, '#5d3c3e60');
  box(394, 174, 4, 18, '#6b413e');
  box(423, 174, 4, 18, '#6b413e');
  oval(411, 174, 31, 10, '#6d4445');
  oval(411, 170, 31, 10, '#cd936e');
  oval(411, 170, 27, 7, '#b47b60');
  for (const [x, y, color, drink] of [[402, 165, '#edc2ae', '#643d36'], [416, 169, '#d4b8dd', '#aa7054']]) {
    box(x - 3, y - 6, 9, 7, color);
    box(x - 2, y - 5, 6, 1, drink);
    box(x + 6, y - 5, 2, 4, color);
  }
  box(403, 153, 1, 4, '#ffe2b962');
  box(417, 158, 1, 4, '#ffe2b962');

  // Low TV stand facing the sofa, with the back and right side visible.
  oval(126, 264, 52, 11, '#422a3c77');
  box(87, 250, 7, 15, '#523132');
  box(158, 250, 7, 15, '#523132');
  path([[78,244],[159,235],[173,244],[173,255],[86,266],[78,258]], '#593336');
  path([[78,244],[159,235],[173,244],[86,255]], '#dba271');
  path([[86,255],[173,244],[173,255],[86,266]], '#9a6249');
  path([[88,223],[153,216],[167,224],[163,248],[91,257],[84,248]], '#563739');
  path([[88,223],[153,216],[167,224],[100,231]], '#d5a176');
  path([[100,231],[167,224],[163,248],[96,256]], '#8b5a48');
  path([[88,223],[100,231],[96,256],[84,248]], '#b77758');
  path([[103,232],[160,226],[157,246],[101,253]], '#664840');
  for (let y=234;y<245;y+=3) {
    path([[109,y],[149,y-5],[149,y-3],[109,y+2]], '#3d2c33');
  }
  box(141, 242, 7, 3, '#ccb091');
  box(110, 249, 3, 2, '#c8916e');
  path([[118,222],[129,221],[134,225],[121,227]], '#4c3538');
  for (const [x,y] of [[105,201],[144,195]]) {
    path([[123,224],[x,y],[x+2,y],[126,224]], '#41333b');
    oval(x+1,y,2,2,'#d7ad88');
  }

  // Festive ribbons and parcels at the edge of the room.
  for (let x=456;x<=573;x+=13) {
    const y = Math.round(47+6*Math.sin((x-456)/117*Math.PI));
    glow(x,y,10,'#ffc57766');
    box(x,y,3,3,'#ffdc9a');
  }
  for (const [x,y] of [[164,56],[397,63],[480,55],[557,58]]) {
    path([[x-8,y-4],[x,y-1],[x+8,y-5],[x+7,y+3],[x+1,y+1],
      [x+6,y+9],[x+2,y+8],[x,y+3],[x-3,y+10],[x-6,y+7],[x-2,y+1],[x-8,y+3]], '#a72e47');
    box(x-1,y-2,3,4,'#e66c67');
    box(x-6,y-2,3,1,'#e78678');
  }
  // Kitchenette on the right, with a copper pot and serving counter.
  oval(542, 192, 46, 9, '#51374070');
  box(501, 154, 80, 35, '#4d323c');
  box(504, 157, 41, 28, '#a77560');
  box(549, 157, 29, 28, '#63847a');
  box(552, 160, 23, 10, '#7b9b87');
  box(552, 173, 23, 10, '#729284');
  box(559, 164, 10, 2, '#d6ac80');
  box(559, 177, 10, 2, '#d6ac80');
  box(508, 163, 32, 19, '#403743');
  box(510, 165, 28, 12, '#5c5665');
  box(513, 166, 22, 2, '#9d8b8c');
  box(515, 179, 18, 2, '#cda78e');
  path([[501,151],[507,139],[577,139],[582,151],[582,156],[501,156]], '#624246');
  path([[501,151],[507,139],[577,139],[582,151]], '#e1b599');
  path([[505,150],[510,141],[544,141],[547,150]], '#51434c');
  oval(516,145,6,3,'#2c2630');
  oval(535,145,7,3,kitchen === 'cooking' ? '#e87649' : '#2c2630');
  if (kitchen === 'cooking') glow(535,145,12,'#ffb25d88');
  box(511,134,25,11,'#aa654c');
  box(509,135,3,5,'#e1aa78');
  box(536,135,3,5,'#e1aa78');
  oval(523,134,13,4,'#e1ad76');
  oval(523,134,10,3,'#74453e');
  box(520,129,6,2,'#d7ad88');
  if (kitchen !== 'cooking') oval(523,132,12,4,'#c38b65');
  // Cutting board and hanging utensils.
  box(549,140,11,8,'#a16c4e');
  box(550,141,8,6,'#cf986e');
  box(512,113,51,3,'#b17f65');
  for (const x of [519,533,545]) {
    box(x,116,2,11,'#d0ab90'); oval(x+1,128,3,4,'#c19777');
  }
  box(553,117,6,11,'#edc3a2');
  box(552,116,8,2,'#8c665a');
  if (kitchen === 'ready' || kitchen === 'collecting') {
    oval(568, 145, 11, 5, '#ab8278');
    oval(568, 144, 10, 4, '#fff1d2');
    for (const [x,y] of [[563,143],[569,141],[572,144]]) {
      oval(x,y,3.8,3.5,'#d7a665'); oval(x-.5,y-1,3,2.4,'#ffdc97');
    }
    box(567,144,2,1,'#74936a');
  }

  // Darken the room first, then restore the warm pools of light.
  const darkness = (100 - roomLight) / 100;
  if (darkness) {
    box(0,0,canvas.width,canvas.height,'rgba(22,16,40,'+darkness*.62+')');
    if (lit) glow(260,131,92,'rgba(255,154,74,'+darkness*.46+')');
    if (treeLights) glow(460,129,73,'rgba(255,190,75,'+darkness*.30+')');
    const lights = [[74,49],[118,53],[162,56],[206,58],[249,60],[293,58],[337,57],[380,54],[424,51],[449,49],[487,51],[522,53],[560,48]];
    for (const [x,y] of lights) {
      glow(x+1,y+1,12,'rgba(255,180,92,'+darkness*.45+')');
      box(x,y,2,2,'#ffe2ab');
    }
    if (treeLights) {
      for (const [y,w] of [[103,9],[121,15],[137,20],[154,25]]) {
        for (let i=-w; i<=w; i+=9) {
          oval(460+i,Math.round(y+3*Math.sin(i/w*2+y)),1.6,1.6,'#fff2bd');
        }
      }
      glow(460,81,18,'#ffbc68a4');
      box(459,79,3,4,'#fff3b4');
    }
  }

  // Brass rocker beside the side wall.
  box(589,116,12,17,'#38283b');
  box(590,117,10,15,'#a87959');
  box(592,119,6,11,'#edd3a4');
  box(592,roomLight ? 119 : 127,6,3,'#a7836d');
}

