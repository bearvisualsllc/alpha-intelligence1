// The Drowned Bell, Act I. Adding a chapter means adding data here.
// A step ends when the player picks a choice at one of its spots. Choices with `reply` or `wrong` only talk back.
// `all` needs every spot visited, `count` needs that many presses, `mob` is resolved by the game itself.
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
  { id: 'rain', n: 2, title: 'A field of warm rain', place: 'Mere Meadows', xp: 180, gold: 18, gift: 'Chalk lens', steps: [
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
  { id: 'rope', n: 3, title: 'One length of rope', place: 'Tuskwood', xp: 350, gold: 25, weapon: 8, gift: 'Millwright’s weapon', steps: [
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
];

export const newStory = () => ({ ch: 0, step: 0, n: 0, seen: [], flags: {} });
export const stepOf = s => CHAPTERS[s.ch]?.steps[s.step] || null;
export const textOf = (o, flags) => typeof o.text === 'function' ? o.text(flags) : o.text;

// What people say between chapters. It depends on what this player did, never on anyone else.
export const REMARKS = {
  trader: f => f.rope === 'seed' ? 'The millers sent flour. Linn sent nothing. I’d go and see her, if I were you.' : f.rope === 'linn' ? 'Thin loaves this winter, with the seed gone. Linn’s alive, though. I’ll take thin loaves.'
    : f.linen === 'osk' ? 'I keep the linen by the till. I look at it more than I should.' : f.linen === 'maren' ? 'You showed Maren first? It was a word in my sister’s stitching. You might have said.' : 'Potions, and fair prices for whatever you dragged home.',
  elder: f => f.rope ? 'You went west. Then you have seen the mill. Rest a while. There is more to say about water, and I would rather say it well.'
    : f.linen === 'maren' ? 'The south gate stays shut after dusk. Better the town asks why than finds out.' : f.linen === 'osk' ? 'Osk tells me you found a word in the bread. I would have liked to hear it from you.' : 'You’re the new ferry hand. Osk has your work. Mind the well, it steams lately.',
  linn: f => f.rope === 'linn' ? 'Still here, thanks to you. I’ve got my eye on a skiff. Flat bottom, two oars, only leaks a bit.' : 'The wrist will mend crooked, they say. The seed was the right call. I still wish you’d looked at me when you made it.',
};
