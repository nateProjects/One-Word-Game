// The Lantern Deep — an original cave adventure
// Shows: inventory choice, an oil clock and a tide clock ({set}/{if}),
// conditional choices, random(), timed choices, RSVP choices, effects, score

const GAME_TEXT = `
# The Lantern Deep

%% ── VARIABLES ──────────────────────────────────────────────── %%
%% oil: lantern gauge; most moves cost 1, 0 = lamp out           %%
%% moves: moves made; 13 or more on reaching the Deep = flooded  %%
%% relics / score: 25 per relic, +15 for getting out, +10 quiet  %%
%% noise: times the thing in the lake heard you                  %%
%% Every move passage starts with the same oil/moves/lamp check. %%

###intro###
{speed: 280, place: Skelling Fell}
{set: oil = 15}
{set: moves = 0}
{set: relics = 0}
{set: score = 0}
{set: noise = 0}
{set: has_rope = false}
{set: has_chalk = false}
{set: has_flask = false}
{set: relic_compass = false}
{set: relic_journal = false}
{set: relic_tin = false}

Great-aunt Wren left you three things.

A brass lantern. Half a map.

And a note, folded small, in a hand that sloped uphill:

**'Three things I left down there.**

**Fetch them before the spring tide shuts the Deep.**

**Cold air always goes towards the way out. Don't forget that, whatever else you forget.'**

___

Wren spent a summer surveying the caves under Skelling Fell, forty years ago.

She never finished the map.

The old drainage adit is a ragged hole in the side of the fell, half hidden by bracken.

The spring tide turns tonight.

You light the lantern and step inside.

<<store>>


%% ── ACT 1: THE ADIT ─────────────────────────────────────────── %%

###store###
{speed: 280, place: Wren's Store}

Fifty paces in, the adit widens into a cut-stone room.

Wren's store, her initials still chalked on the lintel.

A flat cap hangs on a nail by the door. It has not aged well.

On a shelf, under a thick fur of dust, three things are waiting:

a coil of **rope**, a box of **chalk** and a tin flask of **lamp oil**.

Your pack will only hold two.

{choices}
[Leave the rope]<<leave-rope>>
[Leave the chalk]<<leave-chalk>>
[Leave the oil flask]<<leave-flask>>
{/choices}


###leave-rope###
{place: Wren's Store}
{set: has_chalk = true}
{set: has_flask = true}

You leave the rope coiled on the shelf.

Chalk in one pocket, flask in the other.

<<adit>>


###leave-chalk###
{place: Wren's Store}
{set: has_rope = true}
{set: has_flask = true}

You leave the chalk where it is.

Rope over your shoulder, flask in your pocket.

<<adit>>


###leave-flask###
{place: Wren's Store}
{set: has_rope = true}
{set: has_chalk = true}

You leave the flask on the shelf.

Rope over your shoulder, chalk in your pocket.

<<adit>>


###adit###
{speed: 290, place: The Adit}
{set: oil -= 1}
{set: moves += 1}

The adit runs downhill, and the air gets colder.

Wren's lantern has a brass gauge on its side, cut into notches. One notch burns in about the time it takes to cross a cavern. The needle sits at **{{oil}}**.

Every crossing costs a notch, and when the needle hits nought you're in the dark.

Ahead, the adit gives out into a hole in the rock, and beyond it the dark opens out.

___

<<gallery>>


%% ── ACT 2: THE RIBBED GALLERY ──────────────────────────────── %%

###gallery###
{speed: 300, place: The Ribbed Gallery}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

The Ribbed Gallery.

Stone arches curve overhead like the inside of a whale. Wren's half-map calls it exactly that, in faded pencil.

High on the far wall a glint of brass shows on a narrow ledge.

At your feet the floor simply stops.

**The Drop.** A black shaft, straight down.

To the left, a low crawl winds away and down. The long way round.

<<gallery-choose>>


###gallery-choose###
{speed: 300, place: The Ribbed Gallery}

The gauge reads **{{oil}}**.
{if: has_flask}
{if: oil <= 5}
You could top up from the flask.
{/if}
{/if}

{choices}
[Climb to the ledge]<<ledge>>{if: !relic_compass}
[Rope down the Drop]<<drop>>{if: has_rope}
[Take the long crawl]<<crawl>>
[Top up the lantern]<<refill-gallery>>{if: has_flask}
{/choices}


###refill-gallery###
{place: The Ribbed Gallery}
{set: oil += 6}
{set: has_flask = false}

You unscrew the flask and fill the reservoir.

The flame stands up tall and yellow, and the needle jumps to **{{oil}}**.

<<gallery-choose>>


###ledge###
{speed: 300, place: The Ledge}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}
{if: has_rope}
You loop the rope over a knob of rock and walk yourself up the wall.
{/if}
{if: !has_rope}
{set: slip = random(1, 3)}
No rope. You climb with your fingertips and your nerve.
{if: slip == 1}
A handhold ??snaps.??

You drop a body's length and catch the ledge with one arm. The lantern swings and slops oil.

That cost you a notch.
{set: oil -= 1}
{/if}
{/if}

On the ledge, wrapped in oilcloth, is Wren's survey **compass**.

The needle still swings true.

{set: relic_compass = true}
{set: relics += 1}
{set: score += 25}

One down, two to go.

<<gallery-choose>>


###drop###
{speed: 320, place: The Drop}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

You tie off to an iron pin that someone hammered in long ago. Probably Wren.

The rope runs hot through your gloves.

The lamplight shrinks above you, and then your boots hit gravel.

Quick, at least.

<<honeycomb>>


###crawl###
{speed: 300, place: The Crawl}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

You go down on your elbows and push the lantern ahead of you.

The roof presses closer, then closer. A pale cave cricket seems to watch you pass, all legs and no eyes.

The crawl goes on, and down, and on.

<<crawl-2>>


###crawl-2###
{speed: 300, place: The Crawl}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

Your knees are raw by the time the roof lifts.

You stand, stiffly, at the bottom of the Drop.

That was the long way. You're here, though.

<<honeycomb>>


%% ── ACT 3: THE HONEYCOMB ───────────────────────────────────── %%
%% Right way: left (cold air), ahead (water), right (low mark).  %%
%% A wrong turn costs oil; without chalk it also sends you back  %%
%% to the first chamber.                                         %%

###honeycomb###
{speed: 300, place: The Honeycomb}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

The Honeycomb.

Wren's map gives up here. Across this whole corner she has written only:

**'Draught first, then water. My marks are always low down.**

**I get a crick in the neck looking up.'**

Squeezed into the margin underneath: **'Wide and dry means no.'**

Chambers open into chambers, round and wet, each with three ways out. Every one looks like the last.
{if: has_chalk}

You thumb the chalk in your pocket. At least you can mark where you've been.
{/if}

<<honey-1>>


###honey-1###
{speed: 300, place: The Honeycomb}
{set: step = 1}

A round chamber with three ways out.

The right-hand one smells of mud and old leaves, the one straight ahead is wide, dry and perfectly still, and from the left there's a thin draught across your face.

{choices}
[Go right]<<honey-wrong>>
[Go ahead]<<honey-wrong>>
[Go left]<<honey-2>>
[Top up the lantern]<<refill-honey>>{if: has_flask}
{/choices}


###refill-honey###
{place: The Honeycomb}
{set: oil += 6}
{set: has_flask = false}

You fill the lantern from the flask.

The gauge now reads **{{oil}}**.

<<honey-1>>


###honey-2###
{speed: 300, place: The Honeycomb}
{set: step = 2}

Another chamber, rounder and wetter.

The left-hand way is broad and tempting, with a smooth sandy floor. The right-hand way slopes upward, towards nothing you can see.

Ahead, very faintly, there's the sound of running water.

{choices}
[Go left]<<honey-wrong>>
[Go ahead]<<honey-3>>
[Go right]<<honey-wrong>>
{/choices}


###honey-3###
{speed: 300, place: The Honeycomb}
{set: step = 3}

A third chamber. The water is louder here, all around you now.

At head height on the left, someone has scratched a big, confident arrow. It looks too fresh to be Wren's.

Low on the right wall, almost at the floor, is a smudge of old lamp soot.

Look closer. It's shaped like an arrow too.

{choices}
[Follow the scratched arrow, left]<<honey-wrong>>
[Go straight ahead]<<honey-wrong>>
[Follow the soot mark, right]<<lake>>
{/choices}


###honey-wrong###
{speed: 300, place: The Honeycomb}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

The passage bends, and bends again, and opens into a chamber you've seen before.

The gauge reads **{{oil}}**.
{if: has_chalk}

Your own chalk mark looks back at you from the wall. At least you know where you are.
{if: step == 2}
<<honey-2>>
{/if}
{if: step == 3}
<<honey-3>>
{/if}
{/if}
{if: !has_chalk}

Or one just like it. With no marks on the walls, there's no way to tell.

You'll have to find your way from the first chamber again.
{/if}

<<honey-1>>


%% ── ACT 4: THE STILL LAKE ──────────────────────────────────── %%

###lake###
{speed: 280, place: The Still Lake}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

The soot arrow leads you down a ramp of wet clay and out onto a shore of loose shingle.

The Still Lake.

The water is so flat that it looks like a second cave, upside down.

Thirty yards out, the ribs of a small wooden boat stick up from the shallows. Wren's boat.

Pencilled on the map beside the lake:

**'Journal went down with the boat. Couldn't go back for it.'**

___

Then you hear it.

A **click**, and another further off, and then a long, wet slither.

Out on the water, something is moving.

Under the first note, in a shakier hand:

**'It follows sound, not light. Pale stones clack, dark ones don't. Learned that the wet way.'**

<<lake-choose>>


###lake-choose###
{speed: 280, place: The Still Lake}

The gauge reads **{{oil}}**.
{if: has_flask}
{if: oil <= 5}
You could top up from the flask.
{/if}
{/if}

{choices}
[Wade out to the boat]<<boat>>{if: !relic_journal}
[Creep round the shore]<<shore>>
[Top up the lantern]<<refill-lake>>{if: has_flask}
{/choices}


###refill-lake###
{place: The Still Lake}
{set: oil += 6}
{set: has_flask = false}

As quietly as you can, you fill the lantern from the flask.

The needle creeps up to **{{oil}}**.

<<lake-choose>>


###boat###
{speed: 320, place: The Still Lake}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

You lower yourself into the water, which is cold enough to hurt, and wade out a step at a time, stopping whenever the clicking gets closer.

The boat's ribs rise around you.

Wedged under the seat is a bag sealed with wax: the journal.

Your hand closes on it, and the clicking ??stops.??

Out in the dark, a ripple is coming towards you.

Fast.

@@6@@
{choices}
[Freeze]<<freeze>>
[Throw a pebble to the far shore]<<pebble>>
[Grab the journal and run]<<grab-run>>
{/choices}


###freeze###
{speed: 300, place: The Still Lake}
{set: luck = random(1, 2)}

You don't breathe.

{if: luck == 1}
The ripple slows and circles you once, then slides away into the dark.
{/if}
{if: luck == 2}
{set: noise += 1}
Something cold and smooth slides along the backs of your legs.

You bite down on a shout, but a whimper gets out anyway.

It hears that, and circles you twice more before it loses interest.
{/if}

<<journal-get>>


###pebble###
{speed: 300, place: The Still Lake}

You fish a pebble off the lake bed and lob it, high and far.

It lands on the distant shingle with a bright **tock**.

The ripple swerves off after the sound.

You breathe out, slowly, through your teeth.

<<journal-get>>


###grab-run###
{speed: 380, place: The Still Lake}
{set: noise += 2}
{set: luck = random(1, 3)}

You run.

Water ^^roars^^ ^^round^^ ^^your^^ ^^knees.^^

{if: luck == 1}
You hit the shingle and keep going, and somehow nothing follows.

<<journal-get>>
{/if}

<<taken-end>>


###journal-get###
{speed: 280, place: The Still Lake}
{set: relic_journal = true}
{set: relics += 1}
{set: score += 25}

Back on the shingle, you break the wax.

Wren's field journal, a whole summer of notes in that uphill scrawl.

The pages are dry, which is more than you can say for yourself.
{if: relics == 1}

One down, two to go.
{/if}
{if: relics == 2}

Two down, one to go.
{/if}

<<lake-choose>>


###shore###
{speed: 300, place: The Still Lake}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

You edge round the lake with the water on your left.

The shingle is a mix of stones, some pale as bone, some dark as slate. Out on the water, the clicking comes and goes.

Halfway round, the shore narrows to a single line of stepping stones.

The next two are side by side, one pale, one dark.

{choices: rsvp}
[Step on the pale stone]<<pale-stone>>
[Step on the dark stone]<<far-shore>>
{/choices}


###pale-stone###
{speed: 360, place: The Still Lake}
{set: noise += 1}
{set: luck = random(1, 2)}

The pale stone ^^rocks^^ under your boot.

??CLACK.??

The clicking stops.

{if: luck == 1}
You stand absolutely still for a long, long minute.

Then, far off, the clicking starts again.

<<far-shore>>
{/if}

<<taken-end>>


###far-shore###
{speed: 290, place: The Far Shore}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

The far shore. A passage slopes down and away from the lake.

As you go, a slow, heavy sound comes up from below, like something breathing.

It takes you a minute to place it.

The tide is coming in under the fell.

___

<<deep>>


%% ── ACT 5: THE DEEP ────────────────────────────────────────── %%

###deep###
{speed: 300, place: The Deep}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}
{if: moves >= 13}
<<deep-flooded>>
{/if}

The Deep.

A long chamber, half full of seawater that wasn't here an hour ago. It slides in through a crack at the far end, and the level is rising as you watch.

At the back, on a shelf above the water, sits a small, square **tin**.

<<deep-choose>>


###deep-choose###
{speed: 320, place: The Deep}

Two ways lead up and out.

A dry **chimney** of rock, long and steep, or the **sump**, a flooded tunnel that comes up near the adit. Short, if you can hold your breath.

@@10@@
{choices}
[Wade for the tin]<<tin>>
[Leave it. Get out.]<<climb-out>>
{/choices}


###deep-flooded###
{speed: 320, place: The Deep}

The Deep.

You're too late for most of it.

The seawater is already chest-high and climbing.

Under it, on a shelf you can no longer reach, is the third thing Wren left.

You'll have to let it go.

<<climb-out>>


###tin###
{speed: 320, place: The Deep}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

Waist-deep, then chest-deep.

The cold squeezes the breath out of you.

Your fingers close on the tin. It's lighter than you expected, and sealed with wax.

{set: relic_tin = true}
{set: relics += 1}
{set: score += 25}
{if: relics == 3}
That's all three.
{/if}
{if: relics < 3}
Better than nothing.
{/if}

Now get out.

<<climb-out>>


###climb-out###
{speed: 320, place: The Deep}

The water is at your waist and rising.

The gauge reads **{{oil}}**.

The chimney is long, and it will cost you two notches of oil.

The sump is quick, but it's all underwater and you can't see the end.

@@8@@
{choices}
[Climb the chimney]<<chimney>>
[Swim the sump]<<sump>>
{/choices}


###chimney###
{speed: 300, place: The Chimney}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

Back against one wall, boots against the other, you shuffle upward, the lantern hanging from your teeth by its handle.

Below you, the sea pours into the Deep.

<<chimney-2>>


###chimney-2###
{speed: 300, place: The Chimney}
{set: oil -= 1}
{set: moves += 1}
{if: oil <= 0}
<<lamp-out>>
{/if}

Your legs shake and your jaw aches.

Then there's cold air on your face, from above, just as Wren said.

You climb towards it.

<<surface-end>>


###sump###
{speed: 360, place: The Sump}
{set: luck = random(1, 4)}

You fill your lungs three times, and go under.

Black water, rock scraping your back, and you kick and kick.

{if: luck == 1}
Your pack catches on something.

You tear at the straps, lungs burning,

and the dark gets darker.

<<tide-end>>
{/if}

Your head breaks the surface into cold, moving air.

The adit. You can hear the wind at its mouth.

<<surface-end>>


%% ── THE DARK ───────────────────────────────────────────────── %%

###lamp-out###
{speed: 260, place: Darkness}

The flame shrinks to a blue bead, and then it's gone.

The dark is total. It presses on your eyes like thumbs.

Far off, water drips.

You think of Wren's note.

{choices}
[Follow the sound of water]<<dark-lost>>
[Turn until you feel cold air on your face, and follow it]<<dark-escape>>
[Sit tight and wait to be found]<<dark-lost>>
{/choices}


###dark-escape###
{speed: 260, place: Darkness}
{set: score += 5}

You turn slowly, a full circle, hands out in front of you.

There. A thread of cold air across your cheek.

You follow it on hands and knees for what feels like hours, over stone, through water, over more stone.

The air gets colder. Then it smells of grass.

___

You crawl out of Skelling Fell under a sky full of stars.

??OUT.??

<<tally>>


###dark-lost###
{speed: 260, place: Darkness}

You wait, and listen, and move towards the only sound there is.

It leads you down, not out.

Far below, the tide fills the Deep.

Nobody knows you came here.

??LOST.??

<<tally>>


%% ── ENDINGS ────────────────────────────────────────────────── %%

###surface-end###
{speed: 270, place: Skelling Fell}
{set: score += 15}
{if: noise == 0}
{set: score += 10}
{/if}

You come out of the fell into the night.

Rain on your face, wind, the smell of the sea.

Behind you, deep in the hill, the tide closes the Deep.
{if: noise == 0}

And the thing in the lake never heard you once.
{/if}
{if: relic_tin}

You sit on a wet rock and break the wax on the tin.

Inside, folded dry, is a single sheet of survey paper: the last of the map, the Honeycomb and the lake and the Deep, all in Wren's neat pencil.

In the corner, where a surveyor signs, she has put your ??name.??
{/if}

??ESCAPED.??

<<tally>>


###taken-end###
{speed: 300, place: The Still Lake}

The water ^^opens.^^

Something huge and white lifts out of the lake. It has no eyes, and it turns towards the noise you made anyway.

The lantern hits the shingle and goes out.

??TAKEN.??

<<tally>>


###tide-end###
{speed: 280, place: The Deep}

The tide takes the Deep,

and everything in it.

??DROWNED.??

<<tally>>


###tally###
{speed: 280, place: The End}

Wren's three things: you found **{{relics}}**.
{if: relics == 3}

That's everything she left.
{/if}

Score: **{{score}}** out of 100.

{stats}

{choices}
[Go back down]<<intro>>
{/choices}
`;
