// The Drowned Bell, Acts I to III. Adding a chapter means adding data here.
// A step ends when the player picks a choice at one of its spots. Choices with `reply` or `wrong` only talk back.
// `all` needs every spot visited, `count` needs that many presses, `mob` is one of LEADS below.
// `order` is a signal: press spots whose `tone` matches it. `run` visits its spots in turn, each within that many seconds.
// A choice can also `hurt` (a share of health, never fatal) or carry the player `to` a site.
const byLinen = (osk, maren) => f => f.linen === 'osk' ? osk : maren;

export const CHAPTERS = [
  { id: 'loaf', n: 1, title: 'The thirteenth loaf', place: 'Hollowmere', xp: 70, gold: 12, cloak: 'ferry', gift: 'Plain ferry cloak', steps: [
    { id: 'job', goal: 'Ask Osk about the ferry job', spots: [{ at: 'trader', label: 'Talk to Osk', who: 'Osk',
      text: 'Ferry’s short a hand, and nobody wants this part of it. Thirteen loaves, down the well, every morning. Count them when you put them in. Don’t count them when they come back.',
      choices: [
        { id: 'who', label: 'Who eats them?', reply: 'The watch. Thirteen of them, drowned nineteen winters ago. I know how it sounds. The baker still bakes it, so somebody still carries it.' },
        { id: 'take', label: 'Take the basket' }] }] },
    { id: 'lower', goal: 'Lower thirteen loaves into the well', count: 13, spots: [{ at: 'well', label: 'Lower a loaf' }] },
    { id: 'back', goal: 'Look at the loaf that came back', spots: [{ at: 'well', label: 'Pick up the wet loaf', who: 'The well', art: 'loaf',
      text: 'The bucket comes up steaming. One loaf has floated back, split down the middle, with a bite out of the crust. Three brass shift tokens hang on the well post, each with old tooth marks. Which one matches the bite?',
      choices: [
        { id: 'a', label: 'Token 4', teeth: 'wnwwn', wrong: 'The gaps don’t line up. This one had a narrow tooth where the crust shows a wide one.' },
        { id: 'b', label: 'Token 9', teeth: 'wwnnw', wrong: 'Close, but the narrow teeth sit side by side here. In the crust they are apart.' },
        { id: 'c', label: 'Token 13', teeth: 'wwnwn', says: 'It fits exactly. Folded inside the loaf is a strip of waxed linen. Someone has stitched one word on it: Relief.' }] }] },
    { id: 'linen', goal: 'Give the linen to Osk or to Elder Maren', spots: [
      { at: 'trader', label: 'Show Osk the linen', who: 'Osk', text: 'Osk stops counting change. “Where did you get that?”', choices: [
        { id: 'osk', label: 'Give Osk the linen', set: { linen: 'osk' }, says: '“That’s Sella’s stitch. My sister. She always doubled the last letter.” He folds it into his apron, very carefully. “She went down with the watch. Take a cloak, you’ll be wet before this is done.”' }] },
      { at: 'elder', label: 'Show Maren the linen', who: 'Elder Maren', text: 'Maren reads the word twice, and then looks at the well instead of at you.', choices: [
        { id: 'maren', label: 'Give Maren the linen', set: { linen: 'maren' }, says: '“That is a distress signal. Nobody living should know it.” He calls to the gatekeeper to shut the south gate at dusk. “Take a cloak. And tell me what you find before you tell the square.”' }] }] },
  ] },
  { id: 'rain', n: 2, title: 'A field of warm rain', place: 'Mere Meadows', xp: 180, gold: 18, gift: 'Chalk lens', keep: 'Shows wet tracks on dry stone.', steps: [
    { id: 'marker', goal: 'Follow the south road to the meadow marker', spots: [{ at: 'marker', label: 'Inspect the marker', who: 'The meadow marker',
      text: byLinen('Osk heard the fields were steaming. He was right. The stone is warm under your hand, and the ditch beside it runs hot.', 'The gatekeeper let you out on Maren’s word. The stone is warm under your hand, and the ditch beside it runs hot.'),
      choices: [{ id: 'look', label: 'Look into the ditch', says: 'Something is climbing out. It seems more curious than angry. It will follow you, if you let it, and a chalk patch lies just up the slope. Wet things leave clear tracks on chalk.' }] }] },
    { id: 'slime', goal: 'Lead the slime over the chalk, or fight it for its sample jar', mob: 'ditch' },
    { id: 'pipe', goal: 'Find where the warm water comes from', spots: [{ at: 'pipe', label: 'Inspect the pipe', who: 'The return pipe',
      text: f => (f.slime === 'jar' ? 'The jar in the slime was a miller’s sample, stamped with this pipe’s number. ' : 'The wet trail ends here. ') + 'Hot water pushes through a long crack. A flow arrow is cast into the iron, half under moss. Which way was this water meant to run?',
      choices: [
        { id: 's', label: 'South, to the Cinderfall', wrong: 'That is where the heat comes from, but it’s the tail of the arrow. Look at the point.' },
        { id: 'e', label: 'East, to the ruins', wrong: 'The moss covers that side, but there is no arrow under it.' },
        { id: 'n', label: 'North-west, back to town', says: 'The arrow points home. This is a return pipe. Cold water should come back this way, and it has stopped.' }] }] },
    { id: 'plug', goal: 'Decide what to do about the pipe', spots: [{ at: 'pipe', label: 'Decide about the pipe', who: 'The return pipe', text: 'You could mark the crack so a crew can find it. Or you could pull the stamped plug and take it to the people who made it.',
      choices: [
        { id: 'mark', label: 'Mark the pipe for repair', set: { pipe: 'mark' }, says: 'You chalk a ring around the crack. By evening a crew is on the ditch, grumbling that the valve they need went west, to the mill.' },
        { id: 'plug', label: 'Take the plug to the mill', set: { pipe: 'plug' }, says: 'A miller’s runner knows the stamp at once. “We bought that valve,” he admits. “Maren signed for it.” The mill is out on the west road.' }] }] },
  ] },
  { id: 'rope', n: 3, title: 'One length of rope', place: 'Tuskwood', xp: 350, gold: 25, weapon: 8, gift: 'Millwright’s weapon', hunts: true, steps: [
    { id: 'cart', goal: 'Take the west road into Tuskwood', spots: [{ at: 'race', label: 'Run to the bridge', who: 'Linn, a carter',
      text: 'A mill cart has gone through the rotten bridge. A woman hangs from the rail above the race, one arm hooked through the wheel. “Don’t run! It’ll all go. There’s a rope on the bank. One. Find something that will hold it.”',
      choices: [{ id: 'who', label: 'What’s in the cart?', reply: '“Winter seed. All of it. Please don’t ask me what it’s worth.”' }, { id: 'go', label: 'Look for something to tie to' }] }] },
    { id: 'anchors', goal: 'Inspect both anchors', all: true, spots: [
      { at: 'oak', label: 'Inspect the oak post', who: 'The oak post', text: 'It is thick, and close to the cart. You push a thumb against the base, and the thumb goes in.', choices: [{ id: 'oak', label: 'Remember that' }] },
      { at: 'ring', label: 'Inspect the iron ring', who: 'The iron ring', text: 'It is rusty, and further than you would like. You kick it, hard. It is set in bedrock and doesn’t move.', choices: [{ id: 'ring', label: 'Remember that' }] }] },
    { id: 'tie', goal: 'Tie the rope', spots: [{ at: 'race', label: 'Tie the rope', who: 'One length of rope', text: 'There is only enough for one anchor.', choices: [
      { id: 'oak', label: 'Tie it to the oak post', wrong: 'The knot bites, and the post leans with it. You get the rope back just in time. Not that one.' },
      { id: 'ring', label: 'Tie it to the iron ring', says: 'The rope goes tight and stays tight. The bridge does not. You have one pull before the rest of it goes.' }] }] },
    { id: 'pull', goal: 'Decide who the rope is for', spots: [{ at: 'race', label: 'Pull', who: 'Linn, a carter', art: 'rope', text: '“I can hold on,” Linn says. She doesn’t sound certain. Behind her the seed sacks start to slide.', choices: [
      { id: 'linn', label: 'Haul up Linn', set: { rope: 'linn' }, says: 'She comes over the edge as the cart goes under. Neither of you says anything while the sacks float off. “I know boats,” she tells you at last. “When you need one, ask for me.”' },
      { id: 'seed', label: 'Save the seed', set: { rope: 'seed' }, says: 'You land every sack. A forester drags Linn clear downstream, with her wrist broken. The town will eat this winter. By nightfall the millers have laid planks across the gap, and nobody uses them without thinking of her.' }] }] },
  ] },
  // ---- Act II: the water debt ----
  { id: 'salt', n: 4, title: 'Salt under the roots', place: 'Tuskwood', xp: 550, gold: 30, gift: 'Brace recipe', keep: 'Two timbers, one wedge. Holds a dam or a doorway.', steps: [
    { id: 'roots', goal: 'Follow the mill race up to the oak dam', spots: [{ at: 'dam', label: 'Look at the dam', who: 'The oak dam',
      text: f => (f.rope === 'linn' ? 'Linn told you where the race begins. ' : 'The millers’ new planks lead up beside the race. ') + 'The dam is built from living oak roots, and something has torn them open. Boar tracks everywhere. A sow stands in the middle of it with her brood behind her. She isn’t digging for food.',
      choices: [
        { id: 'why', label: 'What is she after?', reply: 'You wait, and watch. She licks a white seam in the mud, over and over. Salt. It should not be here at all, unless the water that carried it has changed course.' },
        { id: 'go', label: 'Draw her away from the dam', says: 'There is more salt on the bank to the west, dry and clean. If she follows you there, the brood will follow her. If she won’t, she’ll have to be fought.' }] }] },
    { id: 'sow', goal: 'Lead the sow west to the dry salt, or fight her', mob: 'sow' },
    { id: 'brace', goal: 'Set both braces before the race drains', run: 14, lost: 'The water shifts and the first brace slips. Start again from the west side.', spots: [{ at: 'braceA', label: 'Set the west brace' }, { at: 'braceB', label: 'Set the east brace' }] },
    { id: 'beam', goal: 'Replace the old beam', spots: [{ at: 'dam', label: 'Look at the old beam', who: 'The old beam', text: 'The braces hold. Behind the torn roots is the beam that turned this water: new oak, sawn clean, with a mill seal burned into the end. Someone changed the river’s mind, and lately.',
      choices: [
        { id: 'cut', label: 'Cut out the seal and keep it', set: { seal: 'yes' }, says: 'It takes a while, and your hands ache. The seal is dated this autumn. That is one proof. The new beam goes in after it, and the race runs quietly.' },
        { id: 'leave', label: 'Just replace the beam', set: { seal: 'no' }, says: 'The new beam goes in and the race runs quietly. The old one floats off toward the salvage yard with its seal still on it. You could have looked closer.' }] }] },
  ] },
  { id: 'sack', n: 5, title: 'The last sack', place: 'West Mill', xp: 800, gold: 40, gift: 'Mill key', keep: 'Opens the splitter house at the West Mill.', steps: [
    { id: 'hask', goal: 'Talk to the miller at the West Mill', spots: [{ at: 'miller', label: 'Talk to Hask', who: 'Hask the miller',
      text: f => (f.pipe === 'plug' ? '“You’re the one with my plug.” ' : '“You’re the one who chalked the pipe.” ') + 'He doesn’t look up from the stone. “I can grind your grain or cool your pipes. Show me the wheel that turns twice.”',
      choices: [
        { id: 'cool', label: 'Cool which pipes?', reply: '“The ones under the hill. That water was never mine. It’s meant for something down south that runs hot. I don’t ask what.”' },
        { id: 'go', label: 'Let me see the gates' }] }] },
    { id: 'gates', goal: 'Try the water in both channels', all: true, spots: [
      { at: 'hopper', label: 'Send water to the hopper', who: 'The grain hopper', text: 'The wheel bites, the stone turns, flour falls. Behind you the needle on the cooling gauge sinks into the red.', choices: [{ id: 'hop', label: 'Remember that' }] },
      { at: 'gauge', label: 'Send water to the gauge', who: 'The cooling gauge', text: 'The needle climbs back out of the red. The millstone groans, slows and stops. Hask watches it like a man watching a purse.', choices: [{ id: 'gau', label: 'Remember that' }] }] },
    { id: 'split', goal: 'Find out why the water can’t do both', spots: [{ at: 'splitter', label: 'Inspect the splitter', who: 'The splitter box', text: 'All the water passes through here first. Each channel works alone. What stops them working together?',
      choices: [
        { id: 'low', label: 'The lake is too low', wrong: 'The box is brimming. There is plenty of water. It just doesn’t divide.' },
        { id: 'gate', label: 'The gates are jammed', wrong: 'You turned them both yourself a minute ago. They move well enough.' },
        { id: 'vane', label: 'The splitter vane is broken', says: 'The vane has snapped off at the pin, so the box can only choose a side. A slip is nailed above it: “Cooling to be sent to the wheel until the winter stores are ground. By order, Maren.” He knew.' }] }] },
    { id: 'turn', goal: 'Choose where the next turn of water goes', spots: [{ at: 'splitter', label: 'Set the splitter', who: 'The splitter box', text: 'A new vane is a week’s work. Until then the water goes one way. The soup queue in the square is long. So is the crack in the meadow pipe.',
      choices: [
        { id: 'flour', label: 'Send it to the flour', set: { turn: 'flour' }, says: 'The stone runs all night. There will be bread in the square. Somewhere under the moor, something that needed cold water doesn’t get it.' },
        { id: 'cooling', label: 'Send it to the cooling', set: { turn: 'cooling' }, says: 'The needle comes up and stays up. Steam thins over the moor. In the square, Osk starts cutting the loaves in half.' }] }] },
  ] },
  { id: 'wolf', n: 6, title: 'The wolf that waited', place: 'Heather Moor', xp: 1100, gold: 50, item: { slot: 'armor', rar: 1, lvl: 7, pow: 15, name: 'Moorwool coat' }, gift: 'Fine moorwool coat', steps: [
    { id: 'kite', goal: 'Go up to the signal kite on the moor', spots: [{ at: 'kite', label: 'Read the kite', who: 'The signal kite',
      text: f => (f.turn === 'flour' ? 'The pass is boiling. Steam bursts through the heather as you climb, and one catches your arm. ' : 'The pass is clear. Where the steam used to burst there is only wet heather. ') + 'Ahead, a grey wolf walks the same circle around a collapsed vent. She has been doing it for days. The kite pulls hard toward the west. From which side should you come, so she doesn’t catch your scent?',
      choices: [
        { id: 'e', label: 'From the east', wrong: 'The kite pulls west, so the wind blows from the east. She would smell you from here to the sea.' },
        { id: 'n', label: 'Straight up from the south', wrong: 'Across the wind. She would have you half way.' },
        { id: 'w', label: 'Round to the west, facing the wind', hurt: f => f.turn === 'flour' ? .25 : 0, says: 'With the wind in your face you smell her, and she doesn’t smell you. There are two stands of tall grass between here and the vent. Move from one to the next while the gust lasts.' }] }] },
    { id: 'grass', goal: 'Cross from cover to cover before the gust drops', run: 12, lost: 'The gust drops and the wolf’s head comes up. Go back to the first stand of grass.', spots: [{ at: 'hideA', label: 'Hide in the first grass' }, { at: 'hideB', label: 'Hide in the second grass' }, { at: 'grate', label: 'Reach the grate' }] },
    { id: 'lift', goal: 'Lift the grate', spots: [{ at: 'grate', label: 'Listen at the grate', who: 'The collapsed vent', text: 'Something is whimpering underneath. The grate is heavy, and it will scream when it moves. The wind is still loud.',
      choices: [
        { id: 'now', label: 'Lift it now', wrong: 'You get it an inch up. A gust slams it down again, and the wolf turns to look. Not while it’s blowing.' },
        { id: 'wait', label: 'Wait for the gust to stop', says: 'The air goes still. The grate comes up as if it wanted to. A pup scrambles over your arm and is gone. Beneath where it lay there is a brass whistle, stamped for the watch.' }] }] },
    { id: 'whistle', goal: 'Decide about the whistle', spots: [{ at: 'grate', label: 'Look at the whistle', who: 'The watchman’s whistle', text: 'The pack stands along the ridge, not coming closer. They are giving you room to climb out. Three marks are scratched on the whistle: short, short, long.',
      choices: [
        { id: 'blow', label: 'Blow the whistle', set: { whistle: 'blow' }, says: 'Short, short, long. The all-clear. The pack goes over the ridge in one line. Then, from a long way off and from under the water, a tower answers you.' },
        { id: 'quiet', label: 'Let them leave quietly', set: { whistle: 'quiet' }, says: 'You sit still until the last of them is over the ridge. The grey one looks back once. Far to the east a light blinks from below the waterline: short, short, long. Someone is on shift.' }] }] },
  ] },
  // ---- Act III: the shift that never ends ----
  { id: 'light', n: 7, title: 'A light below the road', place: 'Heather Moor', xp: 1450, gold: 65, gift: 'Signal kite', keep: 'Says which way the steam will blow.', steps: [
    { id: 'climb', goal: 'Wind up the old windlass on the moor', count: 6, tick: 'turns', spots: [{ at: 'windlass', label: 'Turn the windlass' }] },
    { id: 'signal', goal: 'Answer the light: short, short, long', order: ['short', 'short', 'long'], lost: 'Wrong signal. A gust slams the shutters. It goes short, short, long.', spots: [{ at: 'shutA', tone: 'short', label: 'Open the left shutter (short)' }, { at: 'shutB', tone: 'long', label: 'Open the tall shutter (long)' }, { at: 'shutC', tone: 'short', label: 'Open the right shutter (short)' }] },
    { id: 'mirror', goal: 'Aim the mirror under the hatch', spots: [{ at: 'hatch', label: 'Look into the hatch', who: 'The service hatch', text: 'The hatch lifts by itself. Inside is a mirror as tall as you are, on a brass pivot. It can throw daylight a very long way. Where do you point it?',
      choices: [
        { id: 'w', label: 'At the mill', wrong: 'Hask shades his eyes and waves. Friendly, but not who was signalling.' },
        { id: 's', label: 'At the Cinderfall', wrong: 'Something down there turns toward the light, slowly. You move the mirror, quickly.' },
        { id: 'e', label: 'At the drowned roofs in the east', says: 'The beam goes down through green water and finds a window. There is a room behind it. A figure in a watch coat stands up, sets down a lantern, and salutes. That room has been underwater for nineteen winters.' }] }] },
    { id: 'drum', goal: 'See to the windlass drum', spots: [{ at: 'windlass', label: 'Look at the drum', who: 'The windlass drum', text: 'The drum has jammed. A plan of the whole works is pasted inside the housing: windlass, mill, furnace, and one line drawn straight down to something with wings.',
      choices: [
        { id: 'copy', label: 'Oil the drum and copy the plan', set: { plan: 'yes' }, says: 'It takes the rest of the light. The plan shows a way to lift the water without heat. That is another proof. Wren promises to keep the drum turning.' },
        { id: 'go', label: 'Oil the drum and go east at once', set: { plan: 'no' }, says: 'The drum turns. The plan stays where it is, and Wren says she’ll keep it dry. Somebody has been waiting nineteen years. The paper can wait.' }] }] },
  ] },
  { id: 'watch', n: 8, title: 'The drowned watch', place: 'Sunken Quarter', xp: 1800, gold: 80, item: { slot: 'charm', rar: 1, lvl: 9, pow: 18, name: 'Watch lantern charm' }, gift: 'Fine watch lantern charm', steps: [
    { id: 'cross', goal: 'Cross from the end of the east road', spots: [{ at: 'crossing', label: 'Cross the water', who: 'The end of the road',
      text: f => f.rope === 'linn' ? 'Linn is already there, sitting in a skiff that leaks only a bit. “I know boats,” she says. “I did tell you.” Past her the roofs of a whole district stand out of the water.' : 'The millers have lashed planks from roof to roof. It moves when you step on it. Linn holds the first rope in her good hand. “I still wish you’d looked at me,” she says. “Go on. I’ve got it.”',
      choices: [{ id: 'go', label: 'Cross to the Sunken Quarter', to: 'landing', says: 'The street on the far side is dry, and swept. Somebody has been sweeping it. Two armoured patrols are walking the same few steps, over and over, a long way from their posts.' }] }] },
    { id: 'patrol', goal: 'Lead the patrol back to its post, or fight it', mob: 'patrol' },
    { id: 'lamps', goal: 'Light the shutters to call the second patrol in', run: 13, lost: 'The first lamp gutters out and the patrol turns back. Start again at the first shutter.', spots: [{ at: 'lampA', label: 'Light the first shutter' }, { at: 'lampB', label: 'Light the second shutter' }, { at: 'lampC', label: 'Light the third shutter' }] },
    { id: 'stair', goal: 'Mark a dry stair for the way back', spots: [{ at: 'stair', label: 'Chalk the stair', who: 'The dry stair', text: 'You will want to find this again when the water rises. You draw a white line on every third step, the way you were shown in the meadow.', choices: [{ id: 'mark', label: 'Go up to the watch house' }] }] },
    { id: 'salute', goal: 'Speak to the watch captain', spots: [{ at: 'captain', label: 'Face the captain', who: 'The watch captain', text: 'Eleven of them stand in two lines. You can see the wall through their coats. The captain holds out a hand. He is waiting for something.',
      choices: [
        { id: 'who', label: 'Do you know what year it is?', reply: 'The captain’s hand stays out. Behind him someone checks a pocket watch full of water, and nods, satisfied.' },
        { id: 'word', label: 'Say the word: “Relief.”', set: { salute: 'word' }, says: 'Both lines salute at once, and the sound goes through the floor. Then they wait for you to start your shift. The captain points at a row of thirteen hooks, and a fourteenth. It is empty. The brass plate says Maren.' },
        { id: 'token', label: 'Show him shift token 13', set: { salute: 'token' }, says: 'He turns the token over, finds the tooth marks, and very nearly smiles. Both lines salute. He points at a row of thirteen hooks, and a fourteenth. It is empty. The brass plate says Maren.' }] }] },
  ] },
  { id: 'dead', n: 9, title: 'Bread for the dead', place: 'The Lower Belfry', xp: 2600, gold: 100, item: { slot: 'weapon', rar: 2, lvl: 10, pow: 26, name: 'Belfry' }, gift: 'Rare belfry weapon', steps: [
    { id: 'loaf', goal: 'Take a dry loaf down from the belfry', spots: [{ at: 'belfry', label: 'Open the basket', who: 'The belfry door', text: 'This is where the bucket comes down. Nineteen years of baskets are stacked against the wall, every one of them empty. Today’s loaf is still dry. The way down goes through three pools, and the water is rising.',
      choices: [{ id: 'take', label: 'Carry the loaf down', says: 'Each pool has a winch and a ratchet. Hoist the basket, cross, and reach the next winch before the ratchet lets go. If the loaf gets wet, start again.' }] }] },
    { id: 'pools', goal: 'Hoist the loaf over all three pools', run: 13, lost: 'The ratchet lets go and the loaf goes under. Take a dry one at the first winch.', spots: [{ at: 'poolA', label: 'Hoist at the first pool' }, { at: 'poolB', label: 'Hoist at the second pool' }, { at: 'poolC', label: 'Hoist at the third pool' }] },
    { id: 'sella', goal: 'Bring the loaf to Sella', spots: [{ at: 'sella', label: 'Give Sella the loaf', who: 'Sella',
      text: '“That crust’s too hard for my brother’s oven.” She breaks it into thirteen without looking, and passes it down the line. “How long has he been baking?”',
      choices: [
        { id: 'soft', label: '“Every morning.”', reply: '“That isn’t what I asked.” She waits. She has had practice.' },
        { id: 'true', label: '“Nineteen winters.”', set: { told: 'true' }, says: 'Nobody drops their bread. Sella looks at the crust for a while. “Then he’ll have gone grey,” she says. “He always said he would.”' },
        { id: 'ask', label: '“Ask him yourself. I’m here to bring you home.”', set: { told: 'home' }, says: '“You’re not on the roster,” says Sella, and then, more quietly, “but nobody else came.” She looks at the crust for a while. “Is he well? Is he grey?”' }] }] },
    { id: 'ledger', goal: 'Look at Sella’s ledger', spots: [{ at: 'sella', label: 'Open the ledger', who: 'Sella’s ledger', text: 'Every hour of the shift is written here in the same square hand, nineteen winters of it, and thirteen names at the foot of every page.',
      choices: [
        { id: 'aloud', label: 'Read all thirteen names aloud', set: { roll: 'yes' }, says: 'Each of them answers. It takes a long time, and no one hurries you. Sella signs the roll and gives it to you: the third proof. The last line is in another hand. “Relief crew at sunrise. I will lead it myself. Maren.”' },
        { id: 'last', label: 'Turn to the last page', set: { roll: 'no' }, says: 'The last line is in another hand. “Relief crew at sunrise. I will lead it myself. Maren.” Sella closes the book over your fingers, gently. “The rest of us are in there too,” she says.' }] }] },
  ] },
];

// Creatures that belong to one player's story: where they appear, where to lead them, and what each ending records.
export const LEADS = {
  ditch: { kind: 'slime', from: 'ditch', to: 'chalk', led: { id: 'trail', set: { slime: 'trail' } }, fought: { id: 'jar', set: { slime: 'jar' } } },
  sow: { kind: 'boar', from: 'sow', to: 'lick', led: { id: 'led', set: { sow: 'led' } }, fought: { id: 'fought', set: { sow: 'fought' } } },
  patrol: { kind: 'bones', from: 'patrol', to: 'post', led: { id: 'led', set: { patrol: 'led' } }, fought: { id: 'fought', set: { patrol: 'fought' } } },
};
export const ACTS = [[1, 3, 'Act I: The missing delivery'], [4, 6, 'Act II: The water debt'], [7, 9, 'Act III: The shift that never ends']];
export const proofs = f => ['seal', 'plan', 'roll'].filter(k => f[k] === 'yes');

export const newStory = () => ({ ch: 0, step: 0, n: 0, seen: [], flags: {} });
export const stepOf = s => CHAPTERS[s.ch]?.steps[s.step] || null;
export const textOf = (o, flags) => typeof o.text === 'function' ? o.text(flags) : o.text;

// What people say between chapters. It depends on what this player did, never on anyone else.
export const REMARKS = {
  trader: f => f.told ? (f.told === 'true' ? 'She asked if I’d gone grey? ... Tell her I have. Tell her it suits me.' : 'You told her you’d bring her home. I’ve put her cup out. I know. I’ve put it out anyway.')
    : f.salute ? 'A fourteenth hook. All this time he’s stood in my shop and asked after my health.' : f.turn === 'cooling' ? 'Half a loaf each until the mill turns again. They’re angry with me. I told them it was my idea.' : f.turn === 'flour' ? 'Full loaves today! First in a month. Funny how the lamps on the moor went out the same night.'
    : f.rope === 'seed' ? 'The millers sent flour. Linn sent nothing. I’d go and see her, if I were you.' : f.rope === 'linn' ? 'Thin loaves this winter, with the seed gone. Linn’s alive, though. I’ll take thin loaves.'
    : f.linen === 'osk' ? 'I keep the linen by the till. I look at it more than I should.' : f.linen === 'maren' ? 'You showed Maren first? It was a word in my sister’s stitching. You might have said.' : 'Potions, and fair prices for whatever you dragged home.',
  elder: f => f.roll ? 'You have been to the belfry. No. Not here, and not yet. Let me look at the well a while longer.' : f.salute ? 'You saw the hooks. Then you know how many there are.' : f.turn ? 'Hask showed you the slip. I signed it. There were children in that queue.'
    : f.rope ? 'You went west. Then you have seen the mill. Rest a while. There is more to say about water, and I would rather say it well.'
    : f.linen === 'maren' ? 'The south gate stays shut after dusk. Better the town asks why than finds out.' : f.linen === 'osk' ? 'Osk tells me you found a word in the bread. I would have liked to hear it from you.' : 'You’re the new ferry hand. Osk has your work. Mind the well, it steams lately.',
  linn: f => f.rope === 'linn' ? 'Still here, thanks to you. I’ve got my eye on a skiff. Flat bottom, two oars, only leaks a bit.' : 'The wrist will mend crooked, they say. The seed was the right call. I still wish you’d looked at me when you made it.',
  miller: f => f.turn === 'flour' ? 'She’s run three nights straight. I’ve flour in my ears.' : f.turn === 'cooling' ? 'Quiet, isn’t it? I hate it. You were right, and I hate it.' : f.rope === 'seed' ? 'You’re the one who landed the seed. There’s work here, if you want it.' : 'If it’s about the cart, talk to the river. If it’s about work, talk to me.',
  wren: f => f.plan === 'yes' ? 'I oil the drum every morning. It sings a bit. I think it’s pleased.' : f.plan === 'no' ? 'The plan’s safe and dry. Come and copy it when you’ve a minute.' : f.whistle ? 'The grey one brought her pup right past my door. She’s never done that.' : 'Mind your hat. The wind up here has opinions.',
  tobin: f => f.salute ? 'You went over? And they saluted? I’ve been selling their door handles. I feel ill.' : 'Everything out there belonged to somebody. I try to remember that when I’m pricing it.',
  ilse: () => 'Stand on the boards, not the ground. The boards I trust.',
  roe: () => 'Welcome to the Black Strand. It doesn’t want you here. Don’t take it personally, it’s like that with everyone.',
};
