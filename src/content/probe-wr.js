// Memory-check material written for Machi (CC BY-SA 4.0): the Story check (probe 'wr') and the Line span (probe 'sp').
// Story check: six short everyday stories in alternate forms, matched by design (6 sentences, 98–104 words, 20 idea
// units: a day, a name, places, objects, a number and colours; no unit word shared between forms, so one story cannot
// prompt another), read once and told back after a short filled pause and again a week later. A unit lists the words
// that count for it (the first is the story's own word); gist = units told, exact words = the story's words told back
// in order (M.wfw.score). The forms are checked for equal length, sentence count, word length and common words by
// tests/unit/probes-wr.test.js; the community's pooled exports carry the form so the forms can be equated from data.
// Line span: words for lines of a set length, built from a seed (src/engine/probe-tasks.js), never from training.
(function (M) { 'use strict';
  const STORIES = [
    { id: 'wr1', cue: 'the lost key',
      text: 'On a windy Tuesday morning, Ada Brook walked to the bakery on Mill Street to buy bread for her grandmother. At the door she found that the small brass key to her bicycle lock was gone. She searched her red coat, her bag and the wet pavement, but she found only two coins and a bus ticket. A boy selling newspapers had seen something shiny near the fountain. Together they walked back across the square and found the key beside a blue bench. To thank him, Ada bought the boy a warm apple roll before she rode home.',
      units: [['windy', 'wind', 'windswept'], ['tuesday'], ['ada'], ['bakery', 'baker', 'bakers'], ['mill'], ['bread', 'loaf'], ['grandmother', 'grandma', 'granny', 'nan'], ['brass'], ['key', 'keys'], ['bicycle', 'bike', 'cycle'], ['red'], ['coat', 'jacket'], ['two'], ['coins', 'coin', 'money', 'change'], ['ticket'], ['newspapers', 'newspaper', 'papers', 'paper'], ['fountain'], ['blue'], ['bench'], ['apple', 'apples']] },
    { id: 'wr2', cue: 'the night train',
      text: 'Late on a rainy Friday, Omar Vale waited at the station in Ashford for the last train to the coast. His phone was almost empty, and he had promised to call his sister when he left. The ticket office was closed, so he asked a woman with a green umbrella if he could borrow her charger. She was a nurse going home after a long shift, and she shared her table in the small cafe. They talked about her garden full of tomatoes while his phone charged to sixty percent. When the train came, Omar called his sister and waved goodbye to the nurse.',
      units: [['rainy', 'rain', 'raining', 'wet'], ['friday'], ['omar'], ['station'], ['ashford'], ['train', 'trains'], ['coast', 'sea', 'seaside'], ['phone', 'mobile'], ['sister'], ['office'], ['closed', 'shut'], ['green'], ['umbrella'], ['charger', 'cable'], ['nurse'], ['shift'], ['cafe', 'café', 'coffee'], ['garden'], ['tomatoes', 'tomato'], ['sixty', '60']] },
    { id: 'wr3', cue: 'the garden gate',
      text: 'Early one sunny Sunday, Lena Hart found that the wooden gate of the town garden had fallen off its hinges. The garden was hers to look after, and a school class was coming at ten to plant onions. She had no tools except a hammer, three nails and an old rope from her car. A tall man jogging past with a white dog stopped to help her hold the gate. He was a carpenter, and he fixed the top hinge with a screw from his pocket. When the children arrived, they painted the gate yellow and called it the jogger’s gate.',
      units: [['sunny', 'sun', 'sunshine'], ['sunday'], ['lena'], ['wooden', 'wood'], ['gate'], ['school', 'class', 'pupils'], ['ten'], ['onions', 'onion'], ['hammer'], ['three'], ['nails', 'nail'], ['rope'], ['car'], ['jogging', 'jogger', 'running', 'runner', 'jog'], ['white'], ['dog'], ['carpenter', 'joiner'], ['screw'], ['pocket'], ['yellow']] },
    { id: 'wr4', cue: 'the museum visit',
      text: 'On a cold Thursday afternoon, Felix Rowe took his little brother to the old museum by the river. They wanted to see the famous whale skeleton, but the big hall was closed for cleaning. A guard with grey hair told them about a hidden room upstairs full of maps and ship models. In that room Felix found a model of a sailing ship with nine silver sails. His brother counted forty small cannons and asked the guard if they ever fired. On the way home, the boys bought hot chocolate and planned to build their own ship from boxes.',
      units: [['cold', 'chilly', 'freezing'], ['thursday'], ['felix'], ['brother'], ['museum'], ['river'], ['whale'], ['skeleton', 'bones'], ['cleaning', 'cleaned'], ['guard', 'guide'], ['grey', 'gray'], ['maps', 'map'], ['ship', 'ships', 'boat'], ['nine'], ['silver'], ['sails', 'sail'], ['forty', '40'], ['cannons', 'cannon', 'guns'], ['chocolate', 'cocoa'], ['boxes', 'box', 'cardboard']] },
    { id: 'wr5', cue: 'the market stall',
      text: 'Before sunrise on a foggy Monday, Rosa Klein drove her van of flowers to the market in Eastgate. Her usual stall was taken by a man selling honey, who said he had paid for the spot. Rosa showed him her card, and they found that the clerk had written the same number twice. A potter from the next stall offered to share his corner, which was dry under a striped awning. Rosa sold every pot of tulips by eleven, and the potter sold more bowls than ever. Since that day they share the corner, and the honey man brings them tea.',
      units: [['foggy', 'fog', 'mist', 'misty'], ['monday'], ['rosa'], ['van'], ['flowers', 'flower'], ['market'], ['eastgate'], ['stall', 'stand'], ['honey'], ['card', 'permit'], ['clerk'], ['twice', 'double'], ['potter', 'pottery'], ['corner'], ['awning', 'canopy'], ['tulips', 'tulip'], ['eleven'], ['bowls', 'bowl'], ['tea'], ['share', 'shared', 'sharing']] },
    { id: 'wr6', cue: 'the mountain hut',
      text: 'On a bright Saturday in May, Jonas Weir and his friend Mia hiked up the hill to a stone hut above the lake. Halfway up, Mia noticed that her water bottle had a crack and was nearly empty. They met a shepherd with eight black sheep who pointed them to a spring behind a pine tree. The water was so icy that Jonas laughed and splashed it on his face. At the hut they ate cheese sandwiches and watched an eagle circle over the lake. They walked down before dark and promised to bring the shepherd some biscuits next time.',
      units: [['saturday'], ['may'], ['jonas'], ['mia'], ['stone'], ['hut', 'cabin'], ['lake'], ['bottle'], ['crack', 'cracked', 'broken'], ['shepherd', 'farmer'], ['eight'], ['black'], ['sheep'], ['spring', 'stream'], ['pine'], ['splashed', 'splash', 'splashing'], ['cheese'], ['sandwiches', 'sandwich'], ['eagle', 'bird'], ['biscuits', 'biscuit', 'cookies']] }
  ];
  // Line span: lines of 6, 8, 10, 12 and 14 words from these words (generated per run from its seed)
  const SPAN = {
    lengths: [6, 8, 10, 12, 14],
    names: ['Nora', 'Theo', 'Iris', 'Malik', 'Greta', 'Sami', 'Petra', 'Hugo', 'Leila', 'Oskar', 'Wren', 'Dario'],
    people: ['teacher', 'farmer', 'painter', 'sailor', 'doctor', 'driver', 'gardener', 'neighbour'],
    padj: ['tall', 'young', 'old', 'quiet', 'clever', 'tired'],
    nouns: [['lamp', 'lamps'], ['letter', 'letters'], ['basket', 'baskets'], ['candle', 'candles'], ['ladder', 'ladders'], ['blanket', 'blankets'], ['kettle', 'kettles'],
      ['drawer', 'drawers'], ['mirror', 'mirrors'], ['pencil', 'pencils'], ['button', 'buttons'], ['parcel', 'parcels'], ['carpet', 'carpets'], ['window', 'windows']],
    adj: ['quiet', 'heavy', 'narrow', 'bright', 'dusty', 'tiny', 'empty', 'shiny', 'wooden', 'ancient', 'gentle', 'crooked'],
    verbs: ['carried', 'painted', 'counted', 'cleaned', 'moved', 'opened', 'mended', 'wrapped', 'hid', 'sorted', 'polished', 'found'],
    places: ['kitchen', 'attic', 'harbour', 'library', 'hallway', 'workshop', 'cellar', 'balcony', 'garage', 'station'],
    preps: ['in', 'near', 'beside'],
    times: [['after', 'dinner'], ['before', 'breakfast'], ['last', 'winter'], ['every', 'evening'], ['early', 'today'], ['all', 'afternoon']],
    nums: ['three', 'four', 'five', 'six', 'seven', 'nine'],
    adv: ['slowly', 'carefully', 'quietly', 'happily', 'gently', 'quickly']
  };
  M.content = M.content || {};
  M.content.probeWr = { stories: STORIES, span: SPAN };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
