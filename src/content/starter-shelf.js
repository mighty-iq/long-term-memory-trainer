// Starter shelf (PLAN-v2 §4; CONTRACTS-4 §5): eight short original texts written for Machi, so a first visit to the
// Shelf needs nothing from the player and shows what good questions look like. Two are procedures. Every idea is one
// sentence of its text, with its gap words (terms, best first), a definition where it has one, and hand-picked lures
// where the player's other ideas would give poor ones (numbers, names). Checked by tests/unit/shelf-starter.test.js.
// Texts: CC BY-SA 4.0, the Chimera community (https://discord.gg/chmr).
(function (M) { 'use strict';
  M.starterShelf = [
    { id: 'st-fridge', title: 'How a fridge moves heat', topic: 'Science at home', sections: [{ id: 's1', title: 'How a fridge moves heat' }], ideas: [
      { text: 'A fridge does not make cold; it moves heat out of the food and into the kitchen.', terms: ['heat', 'kitchen'] },
      { text: 'The work is done by a fluid called the refrigerant, which flows around a closed loop of pipes.', terms: ['refrigerant', 'loop'] },
      { text: 'The evaporator is the set of cold pipes inside the fridge where the refrigerant boils.', kind: 'definition', def: { term: 'evaporator', body: 'the set of cold pipes inside the fridge where the refrigerant boils' }, terms: ['evaporator', 'boils'] },
      { text: 'Boiling needs heat, so the refrigerant pulls warmth out of the air and the food nearby.', terms: ['warmth', 'Boiling'] },
      { text: 'A pump called the compressor then squeezes the vapour, which makes it hot.', terms: ['compressor', 'vapour'] },
      { text: 'In the condenser coils at the back, the hot vapour gives its heat to the room and turns back into a liquid.', terms: ['condenser', 'liquid'] },
      { text: 'An expansion valve then drops the pressure, the liquid cools sharply, and the loop starts again.', terms: ['valve', 'pressure'] },
      { text: 'This is why the coils at the back of a fridge feel warm to the touch.', terms: ['warm', 'coils'] },
      { text: 'Most fridges keep the inside at about 4 degrees Celsius, cold enough to slow the growth of most bacteria.', terms: ['4 degrees', 'bacteria'], lures: { '4 degrees': ['14 degrees', '0 degrees', '10 degrees'] } },
      { text: 'A thermostat switches the compressor on and off to hold that temperature steady.', terms: ['thermostat', 'steady'], lures: { steady: ['higher', 'lower', 'rising'] } }

    ] },
    { id: 'st-tardigrade', title: 'Water bears', topic: 'Animals', sections: [{ id: 's1', title: 'Water bears' }], ideas: [
      { text: 'Tardigrades are tiny animals, usually less than one millimetre long, with stubby legs ending in claws.', terms: ['millimetre', 'claws'] },
      { text: 'Because of their shape and slow walk, they are often called water bears.', terms: ['water bears', 'walk'] },
      { text: 'They live in damp places such as moss, lichen and the mud at the bottom of lakes.', terms: ['moss', 'lichen'] },
      { text: 'When their home dries out, a tardigrade pulls in its legs and loses almost all the water in its body.', terms: ['water', 'legs'] },
      { text: 'This dried, curled-up state is called a tun, and in it the animal barely uses any oxygen.', terms: ['tun', 'oxygen'], lures: { tun: ['cyst', 'husk', 'pod'] } },
      { text: 'Cryptobiosis is the name for this kind of life on pause, when an animal shows no measurable activity.', kind: 'definition', def: { term: 'Cryptobiosis', body: 'the name for this kind of life on pause, when an animal shows no measurable activity' }, terms: ['Cryptobiosis', 'pause'],
        lures: { Cryptobiosis: ['Hibernation', 'Photosynthesis', 'Metamorphosis'] } },
      { text: 'Dried tardigrades have come back to life after years in dry moss, once water returned.', terms: ['years', 'moss'] },
      { text: 'In 2007 tardigrades were carried into orbit, and some survived being exposed to open space.', terms: ['2007', 'orbit'], lures: { 2007: ['1997', '2017', '1987'] } },
      { text: 'Scientists study their proteins to learn how cells survive drying, which could help to store medicines without a fridge.', terms: ['proteins', 'medicines'] }
    ] },
    { id: 'st-sky', title: 'Why the sky is blue', topic: 'Light', sections: [{ id: 's1', title: 'Why the sky is blue' }], ideas: [
      { text: 'Sunlight looks white, but it is a mix of all the colours of the rainbow.', terms: ['white', 'rainbow'] },
      { text: 'Each colour has its own wavelength: red light has the longest waves and violet the shortest.', terms: ['wavelength', 'violet'] },
      { text: 'When sunlight enters the air, tiny gas molecules scatter some of it in all directions.', terms: ['molecules', 'directions'] },
      { text: 'Rayleigh scattering is the name for this effect, and it is much stronger for short wavelengths than for long ones.', kind: 'definition',
        def: { term: 'Rayleigh scattering', body: 'the name for the way tiny gas molecules spread light in all directions, much more strongly for short wavelengths' }, terms: ['Rayleigh scattering', 'short'],
        lures: { 'Rayleigh scattering': ['Total reflection', 'Doppler shift', 'Light refraction'] } },
      { text: 'Blue light is scattered several times more than red light, so blue reaches our eyes from every part of the sky.', terms: ['Blue', 'red'], lures: { Blue: ['Green', 'Yellow', 'White'] } },
      { text: 'Violet is scattered even more, but sunlight holds less violet and our eyes are less sensitive to it.', terms: ['sensitive', 'Violet'], lures: { Violet: ['Green', 'Yellow', 'Orange'] } },
      { text: 'At sunset the light crosses much more air before it reaches us, so most of the blue is scattered away.', terms: ['sunset', 'air'] },
      { text: 'What is left is mostly red and orange light, which is why evening skies glow warm.', terms: ['orange', 'evening'] },
      { text: 'On the Moon there is almost no air to scatter light, so the sky stays black even in daytime.', terms: ['Moon', 'black'], lures: { Moon: ['Earth', 'Equator', 'Sun'] } }
    ] },
    { id: 'st-interest', title: 'Compound interest', topic: 'Money', sections: [{ id: 's1', title: 'Compound interest' }], ideas: [
      { text: 'Interest is the price of borrowing money, paid as a share of the amount borrowed.', kind: 'definition', def: { term: 'Interest', body: 'the price of borrowing money, paid as a share of the amount borrowed' }, terms: ['Interest', 'price'],
        lures: { Interest: ['Inflation', 'Dividend', 'Tax'] } },
      { text: 'With simple interest you earn the same amount each year, because it is always worked out on the starting sum.', terms: ['simple interest', 'starting sum'] },
      { text: 'Compound interest means that interest is also paid on the interest you have already earned.', kind: 'definition', def: { term: 'Compound interest', body: 'interest that is also paid on the interest you have already earned' }, terms: ['Compound interest', 'earned'] },
      { text: 'If you save 1,000 dollars at 10 percent a year, you have 1,100 after one year and 1,210 after two.', terms: ['1,210', '1,100'], lures: { '1,210': ['1,200', '1,220', '1,110'], '1,100': ['1,010', '1,110', '1,200'] } },
      { text: 'The extra 10 dollars in the second year is interest earned on the first year’s interest.', terms: ['10', 'second'], lures: { 10: ['20', '100', '1'] } },
      { text: 'The longer the money stays, the faster it grows, because each year starts from a bigger sum.', terms: ['faster', 'bigger'] },
      { text: 'A rough guide called the rule of 72 tells you how long money takes to double: divide 72 by the yearly rate.', terms: ['rule of 72', 'double'], lures: { 'rule of 72': ['rule of 100', 'rule of 12', 'rule of 7'] } },
      { text: 'At 6 percent a year, money doubles in about 12 years, since 72 divided by 6 is 12.', terms: ['12', '6'], lures: { 12: ['6', '18', '24'], 6: ['8', '9', '4'] } },
      { text: 'The same maths works against you when you owe money on a credit card that charges compound interest.', terms: ['credit card', 'owe'] }
    ] },
    { id: 'st-roads', title: 'Roman roads', topic: 'History', sections: [{ id: 's1', title: 'Roman roads' }], ideas: [
      { text: 'The Romans built more than 80,000 kilometres of paved roads across their empire.', terms: ['80,000', 'paved'], lures: { '80,000': ['8,000', '20,000', '800,000'] } },
      { text: 'The first great road, the Appian Way, was begun in 312 BC to link Rome with the south of Italy.', terms: ['Appian Way', '312 BC'], lures: { 'Appian Way': ['Silk Road', 'Amber Road', 'Royal Road'], '312 BC': ['112 BC', '512 BC', '212 BC'] } },
      { text: 'A good road was built in layers: large stones at the bottom, then gravel, then tightly fitted paving stones on top.', terms: ['layers', 'gravel'] },
      { text: 'Roads were slightly curved in the middle, so that rainwater ran off into ditches at the sides.', terms: ['ditches', 'curved'] },
      { text: 'Stone pillars called milestones stood along the roads and gave the distance to the next town.', terms: ['milestones', 'distance'] },
      { text: 'A Roman mile was a thousand paces, about 1.48 kilometres.', terms: ['thousand paces', '1.48'], lures: { '1.48': ['1.61', '1.08', '2.48'], 'thousand paces': ['hundred paces', 'thousand feet', 'hundred steps'] } },
      { text: 'Soldiers often did the building, and the roads let armies, traders and messages move quickly.', terms: ['Soldiers', 'traders'], lures: { Soldiers: ['Farmers', 'Priests', 'Merchants'] } },
      { text: 'Inns and stations along the main roads let official messengers swap tired horses for fresh ones.', terms: ['horses', 'messengers'] },
      { text: 'Many modern roads in Europe still follow the routes the Romans chose.', terms: ['routes', 'Europe'], lures: { Europe: ['America', 'Australia', 'Japan'] } },
      { text: 'Some Roman bridges are still in use today, nearly two thousand years after they were built.', terms: ['bridges', 'two thousand years'], lures: { 'two thousand years': ['five hundred years', 'one thousand years', 'three thousand years'] } }
    ] },
    { id: 'st-repot', title: 'How to repot a houseplant', topic: 'Procedure', sections: [{ id: 's1', title: 'How to repot a houseplant' }], ideas: [
      { text: 'A plant needs a bigger pot when its roots grow out of the drainage holes or circle the inside of the pot.', terms: ['drainage holes', 'roots'] },
      { text: 'Water the plant a day before, so the root ball slides out more easily.', kind: 'step', step: 0, terms: ['root ball', 'day'], lures: { day: ['week', 'month', 'hour'] } },
      { text: 'Choose a new pot that is only a little wider than the old one, with a hole in the bottom.', kind: 'step', step: 1, terms: ['wider', 'hole'], lures: { wider: ['deeper', 'narrower', 'heavier'] } },
      { text: 'Put a layer of fresh potting mix in the bottom of the new pot.', kind: 'step', step: 2, terms: ['potting mix', 'layer'] },
      { text: 'Tip the old pot on its side and ease the plant out by the base of its stems.', kind: 'step', step: 3, terms: ['stems', 'side'] },
      { text: 'Loosen the outer roots gently with your fingers and cut away any that are dark and mushy.', kind: 'step', step: 4, terms: ['mushy', 'fingers'], lures: { mushy: ['dry', 'thin', 'pale'] } },
      { text: 'Set the plant in the new pot at the same depth as before and fill around it with mix.', kind: 'step', step: 5, terms: ['depth', 'mix'] },
      { text: 'Water it well and keep it out of strong sun for about a week.', kind: 'step', step: 6, terms: ['week', 'strong sun'] },
      { text: 'Repotting in spring gives the roots a whole growing season to settle in.', terms: ['spring', 'growing season'] }
    ] },
    { id: 'st-pulse', title: 'How to measure your resting heart rate', topic: 'Procedure', sections: [{ id: 's1', title: 'How to measure your resting heart rate' }], ideas: [
      { text: 'Your resting heart rate is the number of times your heart beats in a minute while you are calm and still.', kind: 'definition',
        def: { term: 'resting heart rate', body: 'the number of times your heart beats in a minute while you are calm and still' }, terms: ['resting heart rate', 'minute'],
        lures: { 'resting heart rate': ['blood pressure', 'breathing rate', 'body temperature'] } },
      { text: 'Checking it now and then can show how fitness, sleep or stress affect your body.', terms: ['fitness', 'stress'] },
      { text: 'Sit quietly for five minutes before you start.', kind: 'step', step: 0, terms: ['five minutes'], lures: { 'five minutes': ['one minute', 'ten seconds', 'half an hour'] } },
      { text: 'Place two fingers on the inside of your wrist, just below the base of your thumb.', kind: 'step', step: 1, terms: ['wrist', 'two fingers'] },
      { text: 'Press lightly until you feel the pulse, and do not use your thumb, because it has a pulse of its own.', kind: 'step', step: 2, terms: ['thumb', 'lightly'], lures: { lightly: ['firmly', 'quickly', 'twice'] } },
      { text: 'Count the beats for 30 seconds while you watch a clock.', kind: 'step', step: 3, terms: ['30 seconds', 'clock'], lures: { '30 seconds': ['10 seconds', '5 minutes', '2 minutes'] } },
      { text: 'Multiply the number by two to get the beats per minute.', kind: 'step', step: 4, terms: ['two', 'Multiply'], lures: { two: ['four', 'six', 'ten'], Multiply: ['Divide', 'Add', 'Subtract'] } },
      { text: 'Repeat on another morning and compare the two readings.', kind: 'step', step: 5, terms: ['morning', 'readings'] },
      { text: 'For most adults, a resting rate between 60 and 100 beats per minute counts as normal.', terms: ['60', '100'], lures: { 60: ['40', '80', '30'], 100: ['120', '140', '90'] } },
      { text: 'A pulse that skips, races or feels very weak is worth mentioning to a doctor.', terms: ['doctor', 'weak'], lures: { weak: ['slow', 'warm', 'steady'] } }
    ] },
    { id: 'st-octopus', title: 'The octopus body', topic: 'Animals', sections: [{ id: 's1', title: 'The octopus body' }], ideas: [
      { text: 'An octopus has three hearts: two pump blood through the gills, and one pumps it around the body.', terms: ['three', 'gills'], lures: { three: ['two', 'four', 'five'] } },
      { text: 'Its blood is blue because it carries oxygen with a protein that contains copper instead of iron.', terms: ['copper', 'blue'] },
      { text: 'Haemocyanin is the name of this copper protein, which many molluscs and some crabs use in place of haemoglobin.', kind: 'definition', def: { term: 'Haemocyanin', body: 'the name of the copper protein that carries oxygen in octopus blood' }, terms: ['Haemocyanin', 'molluscs'],
        lures: { Haemocyanin: ['Myoglobin', 'Chlorophyll', 'Melanin'] } },
      { text: 'About two thirds of an octopus’s nerve cells are in its arms rather than in its brain.', terms: ['two thirds', 'arms'], lures: { 'two thirds': ['one tenth', 'one half', 'one third'] } },
      { text: 'Each arm can taste and grip on its own, so it can keep searching a crevice while the octopus looks elsewhere.', terms: ['taste', 'crevice'] },
      { text: 'An octopus changes colour in a fraction of a second, using skin cells called chromatophores.', terms: ['chromatophores', 'fraction'], lures: { chromatophores: ['chloroplasts', 'photoreceptors', 'tentacles'] } },
      { text: 'With no bones, an octopus can squeeze through any gap larger than its hard beak.', terms: ['beak', 'bones'] },
      { text: 'Octopuses have solved puzzles in aquariums, such as unscrewing a jar to reach the food inside.', terms: ['jar', 'puzzles'] },
      { text: 'Most octopuses live for only one or two years, and many die soon after breeding.', terms: ['breeding', 'years'] }
    ] }
  ];
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
