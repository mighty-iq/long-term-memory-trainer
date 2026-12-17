// Word for word content (CONTRACTS-4 §4). Lines and scenes written for Machi: CC BY-SA 4.0. Pieces from the public
// domain: Christina Rossetti, "Who Has Seen the Wind?" (Sing-Song, 1872); Emily Dickinson, "Hope is the thing with
// feathers" (Poems, Second Series, 1891); Abraham Lincoln, the Gettysburg Address (1863; the Bliss copy, 1864).
// Japanese passages are not listed here: src/engine/wfw.js draws them from the sentences and story lines (with kana).
// Markup of a line: ' / ' between phrase groups (chunks); {word|alt…} a meaning unit with close paraphrases (the first
// is the word in the line); [word|alt…] a close paraphrase only (used for Spot the original, not a meaning unit); an
// alternative ending in ^ reads as naturally as the original in its line (judged by hand; Spot the original balances on
// it so a reader's sense of the natural wording does not find the original; never shown, never scored).
// A line: 'id|band|speaker|place|cue|markup'; bands by length: 1 = 5–8 words, 2 = 9–13, 3 = 14–20.
(function (M) { 'use strict';
  M.content = M.content || {};
  var LINES = [
    // ---------- band 1 ----------
    'e101|1|ken|station|the morning train|The {train} / is {late|delayed} / [again|once more] {today|this morning}.',
    'e102|1|mika|bakery|the bread|Our {bread} / is {gone|sold out^} / {before|by^} {noon|midday^}.',
    'e103|1|riku|harbour|the boat|The {little|small^} {boat} / {came|got} back / at {dawn|sunrise^}.',
    'e104|1|sora|park|the dog|[My|Our] {dog} / {loves|adores} / the {big|large} {puddle}.',
    'e105|1|jun|library|a borrowed book|[Please|Kindly|Do^] {return|bring back^} / [this|the^] {book} / by {Friday}.',
    'e106|1|mari|market|the price of apples|[The|These^] {apples} / are [really|very^] {cheap|inexpensive} / [today|right now^].',
    'e107|1|emi|garden|the roses|[Our|The^] {roses} / {opened|bloomed^} / [last night|overnight^].',
    'e108|1|hana|cafe|the order|{Bring|Fetch} {two} {cups|mugs} / of {tea}, / [please|thanks].',
    'e109|1|ken|school|the lesson|[The|Our^] {lesson|class^} / {starts|begins^} at {nine} / [sharp|on the dot].',
    'e110|1|mika|post office|the letter|[This|The^] {letter|envelope^} / {needs|wants} / [one more|another^] {stamp}.',
    'e111|1|riku|park|the hat|The {wind} / {stole|took^} my {hat|cap^} / [again|once more|yet again^].',
    'e112|1|sora|station|the ticket|[Wait|Hold on], / I {forgot|lost} / my {ticket|pass}.',
    'e113|1|jun|cafe|the soup|The {soup|broth} / is too {hot|warm} / to {eat|drink}.',
    'e114|1|mari|garden|growing tomatoes|{Tomatoes} {need|like|want^} / {sun|sunshine^} and {patience|time^}.',
    'e115|1|emi|library|the reading room|[The|Our] {quiet|silent} {room} / is {upstairs|on the top floor}.',
    'e116|1|hana|harbour|the gulls|The {gulls|seagulls^} / are {loud|noisy^} / [this morning|today^].',
    'e117|1|ken|market|the fish|[Fresh|Good] {fish}, / {caught|landed} / [this morning|today]!',
    'e118|1|mika|school|the test paper|[Please|Kindly] {write|put^} / your {full} {name} / [at|on^] the {top|top of the page^}.',
    'e119|1|riku|cafe|the old clock|I {fixed|mended} / the {old|ancient} {clock} / [yesterday|last night].',
    'e120|1|sora|market|the corner stall|The {corner} {stall|stand^} / {sells|has^} {lemons} / [again|once more|once again^].',
    // ---------- band 2 ----------
    'e201|2|riku|harbour|the lighthouse keeper|Every {evening|night^} / the {lighthouse} {keeper} / {writes} one {line|sentence^} / about the {sea|ocean^}.',
    'e202|2|mika|bakery|what Hana got|The {baker} / {gave|handed^} {Hana} / two {warm|hot^} {rolls|buns^} / and a {small|little^} paper {bag}.',
    'e203|2|ken|station|the last train|[If|When^] you {miss} / the {last} {train}, / the {night|late} {bus} / still {runs|goes}.',
    'e204|2|sora|park|the umbrella|[Someone|Somebody^] {left|forgot|put^} / a {red} {umbrella} / on the {bench|seat|park bench^} / [by|near^] the {pond}.',
    'e205|2|jun|library|the old map|The {old|ancient} {map} / {shows|marks} / where the {river} / used to {run|flow}.',
    'e206|2|mari|market|the pumpkins|[Luckily|Happily|Fortunately^], we {sold} / every last {pumpkin} / [before|just before^] / the {rain} {started|began^}.',
    'e207|2|emi|garden|the beans and the mint|{Water} the {beans} / [every morning|each morning], / [but|yet] {never|not} the {mint}.',
    'e208|2|hana|cafe|the new waiter|The {new|young} {waiter} / {remembers|recalls} every {order} / without a {notebook|notepad}.',
    'e209|2|ken|school|the museum trip|[Tomorrow|Tomorrow morning^] / we {go|walk^} to the {museum}, / so {bring|wear^} {good|comfortable^} {shoes}.',
    'e210|2|mika|post office|the parcel|Your {parcel|package} {came|arrived}, / but it is too {big|large} / for the {box|slot}.',
    'e211|2|riku|harbour|the fog|The {fog} {rolled|crept^} in / so {fast|quickly^} / that we {lost} the {shore|coast^}.',
    'e212|2|sora|station|the platform clock|The {clock} / [on|at^] {platform} two / [runs|is^] five {minutes} {fast|ahead^}.',
    'e213|2|jun|cafe|the wrong drink|I {ordered|asked for} {coffee}, / but they {brought|gave} me {cocoa} / [instead|by mistake].',
    'e214|2|mari|garden|the snails|The {snails} {ate|chewed} / [half|half of] the {lettuce} / while we {slept|were asleep}.',
    'e215|2|emi|library|a book nobody reads|[Nobody|No one] has {borrowed|taken out} / this {book} / [at all|even once] / since last {winter}.',
    'e216|2|hana|harbour|the low tide|[When|Whenever^|If^] the {tide} is {low}, / you can {walk|stroll^} [out|over^] / to the {rocks}.',
    'e217|2|ken|market|the cheese seller|The {cheese} {seller} / {gives|offers} a free {taste|sample} / to {anyone|everyone} who {smiles}.',
    'e218|2|mika|school|the open window|[Close|Shut] the {window}, / the {wind} is {blowing} / our {papers|pages} / {everywhere|all over}.',
    'e219|2|riku|cafe|the chess players|The {old|elderly^} {chess} {players} / by the {window} / have not {moved|stirred|budged^} / [for|in^] an {hour}.',
    'e220|2|sora|park|the kite|The {kite} {climbed|rose^} / {higher} than the {trees}, / then [suddenly|all at once^] / {dropped|fell^}.',
    // ---------- band 3 ----------
    'e301|3|jun|library|a note in a book|[If|When^] you {find|see} a {note} / {inside|in^} a returned {book}, / please {leave|keep^} it where it is / for the {next|following} {reader}.',
    'e302|3|mari|market|Saturday at the market|[Early|First thing^] on {Saturday} / the {farmers} {bring|carry^} / {honey}, {eggs} and {flowers|blooms} / [down from|from^] the {hills}.',
    'e303|3|riku|harbour|the sea|My {grandfather} {says|claims} / the {sea} is {calm|still} / only when it is {planning|plotting} / something {new}.',
    'e304|3|ken|station|the yellow suitcase|The {woman|lady^} / with the {yellow} {suitcase} / has {asked|checked^} three times / {whether|if^} this {train} / {stops|calls} at the {lake}.',
    'e305|3|emi|garden|the sunflowers|Last {spring} / we {planted|sowed^} {sunflowers} / {along|by^|next to^} the {fence}, / and now they are {taller|higher^} / than the {gate}.',
    'e306|3|hana|cafe|the jar of buttons|The {owner} {keeps|has^} / a {jar} of {buttons} / by the {till|register^}, / and {nobody|no one^} knows why.',
    'e307|3|mika|bakery|the bell|[If|When^] the {bell} {rings|sounds} [twice|two times], / the {cinnamon} {buns|rolls^} / are out of the {oven} / and still {warm|hot^}.',
    'e308|3|sora|park|the ducks|[Every|Each^] {morning} / an {old|elderly^} {man} {feeds} the {ducks} / and {tells|reads^} them the {news} / from the {paper}.',
    'e309|3|jun|school|before the test|[Before|Ahead of] the {test}, / {read} each {question} twice / and {underline|mark^} the {words} / that {matter|count} most.',
    'e310|3|mari|garden|the polite rain|The {rain} [politely|kindly^] {waited|held off^} / until everyone had gone {home}, / [and then|then^] it {poured|pelted down} / all {night}.',
    'e311|3|ken|harbour|the ferry|The {ferry} to the {island} / {leaves|sails^} at ten, / but the {captain} {likes|prefers^} / to leave a [little|bit^] {late}.',
    'e312|3|mika|post office|the address|[Write|Put] the {address} {clearly|neatly^}, / [or|otherwise^] your {letter} may {travel|wander} / to the {wrong} {town|place^} first.',
    'e313|3|riku|cafe|the green scarf|I {left|forgot} my {scarf} here / [yesterday|last night]; / it is {green} / and {smells} [a little|slightly] of {smoke}.',
    'e314|3|emi|library|the library cat|The {reading} {room} {closes|shuts^} at six, / but the {cat} / [that|which^] lives here / {stays|remains|stays put^} all {night}.',
    'e315|3|hana|market|the flower seller|The {flower} {seller} / {sings|hums^} [while|as^] she works, / and {people|customers^} {buy} more / when she does.',
    'e316|3|sora|station|the yellow line|{Stand|Wait^|Please stand^} behind / the {yellow} {line} / {until|till^} the {train} has {stopped} / and the {doors} [are open|have opened].',
    'e317|3|jun|cafe|the morning sky|My {sister} can {guess|tell^} the {weather} / for the {whole|entire^} {day} / [just by|simply by^] {looking|glancing} / at the {morning} {sky}.',
    'e318|3|mari|harbour|the fishing boats|When the {fishing} {boats} {come|get} home, / the {whole|entire^} {dock|harbour^} / {smells|reeks^} of {salt}, / {rope} and {diesel}.',
    'e319|3|ken|school|mistakes|Our {teacher} {says|tells us} / {mistakes} are {fine|okay}, / as long as we make {new} ones / [every|each] {day}.',
    'e320|3|emi|park|the squirrels|[Somebody|Someone] {built|made} / a {tiny|small} {house} for the {squirrels}, / with a {door}, a {window} / and a {little} {roof}.'
  ];
  // Pieces: learned line by line, then recited in parts (recite: line ranges, end exclusive). Scene lines start with the speaker.
  var PIECES = [
    { id: 'wind', kind: 'poem', title: 'Who Has Seen the Wind?', by: 'Christina Rossetti', year: 1872, source: 'Sing-Song: A Nursery Rhyme Book (London, 1872)', recite: [[0, 4], [4, 8], [0, 8]], lines: [
      'Who has {seen|watched} / the {wind}?',
      '[Neither|Not] I / nor {you}:',
      'But when the {leaves} / {hang|hung} {trembling|shaking},',
      'The {wind} / is {passing|moving} {through}.',
      'Who has {seen|watched} / the {wind}?',
      '[Neither|Not] {you} / nor I:',
      'But when the {trees} / {bow|bend} down / their {heads},',
      'The {wind} / is {passing|moving} {by}.'] },
    { id: 'hope', kind: 'poem', title: 'Hope is the thing with feathers', by: 'Emily Dickinson', year: 1891, source: 'Poems by Emily Dickinson, Second Series (Boston, 1891)', recite: [[0, 4], [4, 8], [8, 12], [0, 12]], lines: [
      '{Hope} is the {thing} / with {feathers|wings}',
      'That {perches|sits} / in the {soul|heart},',
      'And {sings} the {tune|song} / {without} the {words},',
      'And {never} {stops|rests} / at all,',
      'And {sweetest} / in the {gale|storm} / is {heard};',
      'And {sore|hard} must be / the {storm|gale}',
      'That could {abash|shame} / the {little|small} {bird}',
      'That {kept} / so many {warm}.',
      'I’ve {heard} it / in the {chillest|coldest} {land},',
      'And on / the {strangest} {sea};',
      'Yet, {never}, / in {extremity},',
      'It {asked} a {crumb} / of {me}.'] },
    { id: 'gettysburg', kind: 'speech', title: 'The Gettysburg Address', by: 'Abraham Lincoln', year: 1863, source: 'Address at the dedication of the Soldiers’ National Cemetery, Gettysburg, 19 November 1863 (text of the Bliss copy, 1864)', recite: [[0, 2], [2, 8], [8, 13], [13, 21]], lines: [
      'Four score and seven {years} ago / our {fathers|forefathers} / {brought forth|founded} on this {continent|land}, / a {new|young} {nation},',
      '{conceived} in {Liberty}, / and {dedicated} to the {proposition|idea} / that all men / are {created} {equal}.',
      'Now we are {engaged} / in a {great} {civil} {war}, / {testing} whether that {nation},',
      'or any {nation} / so {conceived} and so {dedicated}, / can {long} {endure|last}.',
      'We are {met} / on a {great} {battle-field|battleground} / of that {war}.',
      'We have {come} to {dedicate} / a {portion|part} of that {field}, / as a {final} {resting} {place}',
      'for those who here / {gave} their {lives} / that that {nation} / might {live}.',
      'It is {altogether|entirely} / {fitting} and {proper} / that we should do this.',
      'But, in a {larger} {sense}, / we can not {dedicate}— / we can not {consecrate}— / we can not {hallow}— / this {ground}.',
      'The {brave} {men}, / {living} and {dead}, / who {struggled|fought} here, / have {consecrated} it,',
      'far above / our {poor} {power} / to {add} or {detract}.',
      'The {world} will {little} {note}, / nor {long} {remember} / what we {say} here,',
      'but it can {never} {forget} / what they {did} here.',
      'It is for us the {living}, rather, / to be {dedicated} here / to the {unfinished} {work}',
      'which they who {fought} here / have thus far / so {nobly} {advanced}.',
      'It is {rather} for us / to be here {dedicated} / to the {great} {task} / {remaining} before us—',
      'that from these {honored} {dead} / we take {increased} {devotion} / to that {cause}',
      'for which they {gave} / the {last} {full} {measure} / of {devotion}—',
      'that we here {highly} {resolve} / that these {dead} / shall not have {died} / in {vain}—',
      'that this {nation}, / under {God}, / shall have a {new} {birth} / of {freedom}—',
      'and that {government} / of the {people}, / by the {people}, / for the {people}, / shall not {perish} / from the {earth}.'] },
    { id: 'key', kind: 'scene', title: 'The lost key', by: 'Machi', year: 2026, source: 'Written for Machi (CC BY-SA 4.0)', recite: [[0, 6]], lines: [
      'mika: You’re {early|up early}, {Ken}. / The {bread} / isn’t {ready} yet.',
      'ken: I’m not here / for {bread}. / I {lost|dropped} my {key}.',
      'mika: Then {check|search} your {pockets}. / It is always / in the {last} one.',
      'ken: That is the {silliest} {advice} / I have ever {heard}.',
      'mika: And yet / you are {smiling|grinning}. / Which {pocket} was it?',
      'ken: The {last} one. / Please don’t {tell} {anyone}.'] },
    { id: 'knee', kind: 'scene', title: 'The weather report', by: 'Machi', year: 2026, source: 'Written for Machi (CC BY-SA 4.0)', recite: [[0, 6]], lines: [
      'sora: The {radio} {says} / it will {rain} / all {afternoon}.',
      'riku: The {radio} {said} that {yesterday}, / and the {sun} came out.',
      'sora: So what do you {trust}, / if not the {radio}?',
      'riku: My {knee}. / It always {aches|hurts} / before a {storm}.',
      'sora: And what is your {knee} / {saying|telling you} today?',
      'riku: {Bring} an {umbrella}, / and maybe a {cake} / for my {knee}.'] }
  ];
  // Quick lines: short lines generated from these lists (src/engine/wfw.js quickLines); every line is a plain sentence.
  var QUICK = {
    names: ['Ken', 'Mika', 'Riku', 'Sora', 'Jun', 'Mari', 'Emi', 'Hana', 'Taro', 'Nina'],
    adj: ['old', 'new', 'small', 'big', 'red', 'blue', 'green', 'quiet', 'heavy', 'warm', 'bright', 'wooden', 'tiny', 'tall', 'round', 'shiny', 'soft', 'yellow', 'empty', 'clean'],
    nouns: [['box', 'boxes'], ['cup', 'cups'], ['door', 'doors'], ['chair', 'chairs'], ['kite', 'kites'], ['lamp', 'lamps'], ['boat', 'boats'], ['coat', 'coats'], ['bell', 'bells'], ['key', 'keys'],
      ['plate', 'plates'], ['basket', 'baskets'], ['window', 'windows'], ['bottle', 'bottles'], ['ladder', 'ladders'], ['bench', 'benches'], ['drum', 'drums'], ['map', 'maps'], ['bag', 'bags'], ['clock', 'clocks']],
    vt: ['painted', 'carried', 'found', 'fixed', 'washed', 'sold', 'bought', 'dropped', 'hid', 'moved', 'opened', 'cleaned', 'counted', 'lifted', 'wrapped'],
    vi: ['slept', 'waited', 'sang', 'danced', 'laughed', 'sat', 'stood', 'rested', 'read', 'smiled'],
    places: ['by the gate', 'at the station', 'near the river', 'in the garden', 'on the bridge', 'at the market', 'behind the school', 'under the tree', 'by the window', 'in the kitchen'],
    times: ['this morning', 'last night', 'at noon', 'on Sunday', 'after lunch', 'before dinner', 'at dawn', 'yesterday'],
    nums: ['two', 'three', 'four', 'five', 'six']
  };
  // Overheard lines (exercise wfw-over; written for Machi): heard once in passing with nothing to do, asked about without
  // warning a few days later. 'id|speaker|place|topic|markup' (markup as for lines); none repeats a practice line's words.
  var OVER = [
    'o101|hana|bakery|the brown loaf|The {brown loaf} / is still {warm}, / so take {two}.',
    'o102|ken|station|the sleeper train|The {sleeper train} / is {cancelled} / until {Monday}.',
    'o103|mika|cafe|the cups|We ran out / of {blue cups}, / so use the {white} ones.',
    'o104|riku|harbour|the wind|The {wind} / turned {north}, / so the {boats} stay in.',
    'o105|sora|park|the swans|The {swans} are nesting / on the {island} / in the {pond}.',
    'o106|jun|library|the quiet room|The {quiet room} / opens {early} / on {Saturdays}.',
    'o107|mari|market|the strawberries|These {strawberries} / came from the {farm} / by the {river}.',
    'o108|emi|garden|the tomatoes|Pick the {tomatoes} / before the {birds} / find them.',
    'o109|yuki|school|the class trip|Our {class trip} / has moved / to {next Thursday}.',
    'o110|hana|post office|the post box|The {post box} / is {emptied} / at {four} today.',
    'o111|ken|cafe|the special|The {special} today / is {pumpkin} / with {ginger}.',
    'o112|mika|bakery|the lemon cake|The {lemon cake} / sold out / an {hour} ago.',
    'o113|riku|station|the bicycles|{Bicycles} go / in the {last carriage}, / not the {first}.',
    'o114|sora|harbour|the nets|The {nets} came up / full of {seaweed} / and {old boots}.',
    'o115|jun|park|the band|The {band} plays / by the {fountain} / at {six}.',
    'o116|mari|library|the old atlas|The {old atlas} / is too {fragile} / to take {home}.',
    'o117|emi|market|the honey|This {honey} tastes / of {clover} / and a little {smoke}.',
    'o118|yuki|garden|the beans|The {beans} have climbed / all the way / up the {fence}.',
    'o119|hana|school|the school bell|The {school bell} / is {broken}, / so we use a {whistle}.',
    'o120|ken|post office|the queue|The {queue} goes / {around the corner} / today.',
    'o121|mika|station|the airport bus|Change at {Hill Street} / for the {airport bus}.',
    'o122|riku|cafe|the window table|The {window table} / is free / {after lunch}.',
    'o123|sora|bakery|the old oven|The {old oven} / heats up faster / than the {new} one.',
    'o124|jun|market|the melons|Knock on a {melon}: / a {hollow} sound / means it is {ripe}.'
  ];
  // Listeners for the telling-someone frame (contexts), and speakers' display names.
  var CAST = { ken: 'Ken', mika: 'Mika', riku: 'Riku', sora: 'Sora', jun: 'Jun', mari: 'Mari', emi: 'Emi', hana: 'Hana', yuki: 'Yuki' };
  var PLACES = { station: 'the station', bakery: 'the bakery', harbour: 'the harbour', park: 'the park', library: 'the library', market: 'the market',
    garden: 'the garden', cafe: 'the café', school: 'the school', 'post office': 'the post office' };
  M.content.wfw = { lines: LINES, pieces: PIECES, quick: QUICK, over: OVER, cast: CAST, places: PLACES, version: 1 };
})(typeof window !== 'undefined' ? (window.M = window.M || {}) : (globalThis.M = globalThis.M || {}));
