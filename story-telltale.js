// The Tell-Tale Heart — Edgar Allan Poe (1843) — Public Domain
// Adapted for the RSVP Story Engine with comprehension questions
// (skipped in reading mode: see {if: !quiz_mode} before each question)

const GAME_TEXT = `
# The Tell-Tale Heart

###intro###
{speed: 300, anchor: yes, chapter: The Eye}
{set: score = 0}
{set: asked = 0}
{set: q1_done = false}
{set: q2_done = false}
{set: q3_done = false}
{set: q4_done = false}
{set: q5_done = false}

==TRUE!==

Nervous —

very, very dreadfully nervous I had been and am.

But why will you say that I am **mad**?

___

The disease had sharpened my senses —

not destroyed —

not dulled them.

Above all was the sense of hearing ==acute==.

I heard all things in the heaven and in the earth.

I heard many things in !!hell!!.

___

How, then, am I **mad**?

!!Hearken!!

And observe how healthily —

how ==calmly== —

I can tell you the whole story.

___

It is impossible to say how first the idea entered my brain.

But once conceived, it haunted me —

day and **night**.

___

Object there was none.

Passion there was none.

I loved the old man.

He had never wronged me.

He had never given me insult.

For his gold I had no desire.

___

I think it was his ==eye==.

Yes — it was **this!**

He had the eye of a ==vulture== —

a pale blue eye, with a film over it.

___

Whenever it fell upon me,

my blood ran **cold**.

And so by degrees —

very gradually —

I made up my mind

to take the life of the old man,

and thus rid myself of the eye ^^for^^ ^^ever.^^

___

Now, you may think me mad.

But consider.

{if: !quiz_mode}
<<chapter-2>>
{/if}
{choices}
[What first troubled the narrator?]<<q1-prompt>>
{/choices}


%% ── QUESTION 1 ────────────────────────────── %%

###q1-prompt###
{speed: 320}

What **first** troubled the narrator

about the old man?

{choices}
[His pale, filmed eye]<<q1-correct>>
[His rasping, hollow cough]<<q1-wrong>>
[His cold and mocking laugh]<<q1-wrong>>
{/choices}

###q1-correct###
{if: !q1_done}
{set: score += 1}
{set: asked += 1}
{set: q1_done = true}
{/if}
<<q1-feedback>>

###q1-wrong###
{if: !q1_done}
{set: asked += 1}
{set: q1_done = true}
{/if}
<<q1-feedback>>

###q1-feedback###
{speed: 300}

*The ==vulture eye== —*

*pale blue, with a film over it.*

*Whenever it fell upon the narrator,*

*his **blood ran cold**.*

<<chapter-2>>


%% ── CHAPTER 2: THE VIGIL ──────────────────── %%

###chapter-2###
{speed: 320, anchor: yes, chapter: The Vigil}

You fancy me mad.

Madmen know nothing.

But you should have seen me.

You should have seen how ==wisely== I proceeded —

with what **caution** —

with what foresight —

with what dissimulation I went to work!

___

I was never kinder to the old man

than during the whole week before I killed him.

___

And every night, about **midnight**,

I turned the latch of his door

and opened it —

oh, so ==gently==!

___

And then, when I had made an opening sufficient for my head,

I put in a dark lantern,

all closed,

so that no light shone out,

and then I thrust in my head.

___

I moved it slowly —

very, very **slowly** —

so that I might not disturb the old man's sleep.

It took me an hour to place my whole head within the opening

so far that I could see him as he lay upon his bed.

___

Ha! —

would a madman have been so wise as this?

___

And then, when my head was well in the room,

I undid the lantern cautiously —

oh, so ==cautiously== —

just so much that a single thin ray

fell upon the ==vulture eye==.

___

And this I did for **seven long nights** —

every night just at midnight —

but I found the eye always ==closed==.

And so it was impossible to do the work.

For it was not the old man who vexed me,

but his **Evil Eye**.

___

And every morning, when the day broke,

I went boldly into the chamber

and spoke courageously to him,

calling him by name in a hearty tone,

and enquiring how he had passed the night.

___

So you see he would have been a very profound old man, indeed,

to suspect that every night, just at **midnight**,

I looked in upon him while he slept.

{if: !quiz_mode}
<<chapter-3>>
{/if}
{choices}
[A question about the vigil]<<q2-prompt>>
{/choices}


%% ── QUESTION 2 ────────────────────────────── %%

###q2-prompt###
{speed: 320}

For how many nights did the narrator watch

before the old man **woke**?

{choices}
[Seven]<<q2-correct>>
[Three]<<q2-wrong>>
[Nine]<<q2-wrong>>
{/choices}

###q2-correct###
{if: !q2_done}
{set: score += 1}
{set: asked += 1}
{set: q2_done = true}
{/if}
<<q2-feedback>>

###q2-wrong###
{if: !q2_done}
{set: asked += 1}
{set: q2_done = true}
{/if}
<<q2-feedback>>

###q2-feedback###
{speed: 300}

**Seven** long nights —

every night just at ==midnight==.

But the Evil Eye was always closed.

And so the work could not be done.

<<chapter-3>>


%% ── CHAPTER 3: THE EIGHTH NIGHT ──────────── %%

###chapter-3###
{speed: 340, anchor: yes, chapter: The Eighth Night}

Upon the eighth night I was more than usually **cautious**

in opening the door.

A watch's minute hand moves more quickly than did mine.

Never before that night had I felt the extent of my own powers —

of my ==sagacity==.

I could scarcely contain my feelings of triumph.

___

To think that there I was,

opening the door, little by little,

and he not even to dream of my secret deeds or thoughts.

I fairly **chuckled** at the idea.

___

And perhaps he heard me.

For he moved on the bed suddenly,

as if startled.

Now you may think that I drew back —

but **no**.

His room was as black as pitch

with the thick darkness,

and so I knew that he could not see the opening of the door,

and I kept pushing it on steadily, steadily.

___

I had my head in, and was about to open the lantern,

when my thumb slipped upon the tin fastening,

and the old man sprang up in bed, crying out —

**"Who's there?"**

___

I kept quite still and said nothing.

For a whole hour I did not move a muscle.

___

Presently I heard a slight groan.

It was ==not== a groan of pain or of grief.

It was the low, stifled sound that arises

from the bottom of the soul

when overcharged with **awe**.

I knew it well.

___

Many a night, just at midnight,

when all the world slept,

it had welled up from my own bosom,

deepening, with its dreadful echo,

the terrors that distracted me.

___

I knew what the old man felt, and pitied him,

although I chuckled at heart.

I knew that he had been lying awake

ever since the first slight noise.

His fears had been ever since **growing** upon him.

___

He had been trying to fancy them causeless,

but could not.

He had been saying to himself —

*"It is nothing but the wind in the chimney —*

*it is only a mouse crossing the floor,"*

or *"It is merely a cricket which has made a single chirp."*

___

Yes, he had been trying to comfort himself with these suppositions.

But he had found all in ==vain==.

ALL IN VAIN.

Because ==Death==, in approaching him,

had stalked with his black shadow before him,

and enveloped the victim.

___

When I had waited a long time,

very patiently,

without hearing him lie down,

I resolved to open a little —

a very, very little crevice in the lantern.

___

So I opened it —

you cannot imagine how stealthily, stealthily —

until, at length,

a single dim ray, like the thread of the spider,

shot from out the crevice

and fell full upon the ==vulture eye==.

___

It was **open** —

wide, wide open —

and I grew furious as I gazed upon it.

I saw it with perfect distinctness —

all a dull blue, with a hideous veil over it

that chilled the very marrow in my bones.

___

And now have I not told you

that what you mistake for madness

is but over-acuteness of the senses?

___

Now, I say, there came to my ears

a low, dull, quick sound —

such a sound as a watch makes

when enveloped in cotton.

I knew that sound well, too.

It was the **beating of the old man's heart**.

___

The old man's terror must have been extreme!

It grew louder, I say, ^^louder^^ every moment!

And now a new anxiety seized me —

the sound would be heard by a neighbour!

___

The old man's hour had ==come==.

With a loud yell, I threw open the lantern

and leaped into the room.

He shrieked once —

once only.

___

In an instant I dragged him to the floor,

and pulled the heavy bed over him.

I then smiled to find the deed so far done.

___

But, for many minutes,

the heart beat on with a muffled sound.

This, however, did not vex me.

It would not be heard through the wall.

At length it ^^ceased.^^

The old man was **dead**.

___

I removed the bed and examined the corpse.

Yes, he was ==stone==, ==stone== dead.

I placed my hand upon the heart and held it there many minutes.

There was no pulsation.

He was stone dead.

His eye would trouble me no more.

___

If still you think me mad,

you will think so no longer

when I describe the wise precautions I took for concealment.

The night waned, and I worked hastily, but in silence.

___

First of all I ==dismembered== the corpse.

I cut off the head and the arms and the legs.

___

I then took up three planks from the flooring of the chamber,

and deposited all between the scantlings.

I then replaced the boards so cleverly, so cunningly,

that no human eye —

not even ==his== —

could have detected any thing wrong.

___

There was nothing to wash out —

no stain of any kind —

no blood-spot whatever.

I had been too wary for that.

A tub had caught all.

{if: !quiz_mode}
<<chapter-4>>
{/if}
{choices}
[A question about the concealment]<<q3-prompt>>
{/choices}


%% ── QUESTION 3 ────────────────────────────── %%

###q3-prompt###
{speed: 320}

Where did the narrator **hide** the body?

{choices}
[Beneath the floorboards]<<q3-correct>>
[In the garden, under the roses]<<q3-wrong>>
[Weighted and cast in the river]<<q3-wrong>>
{/choices}

###q3-correct###
{if: !q3_done}
{set: score += 1}
{set: asked += 1}
{set: q3_done = true}
{/if}
<<q3-feedback>>

###q3-wrong###
{if: !q3_done}
{set: asked += 1}
{set: q3_done = true}
{/if}
<<q3-feedback>>

###q3-feedback###
{speed: 300}

He lifted three planks from the ==chamber floor==,

deposited the body between the scantlings,

and replaced the boards so cunningly

that no human eye could detect

anything **wrong**.

<<chapter-4>>


%% ── CHAPTER 4: THE POLICE ─────────────────── %%

###chapter-4###
{speed: 320, anchor: yes, chapter: The Police}

When I had made an end of these labours,

it was **four o'clock** —

still dark as midnight.

As the bell sounded the hour,

there came a knocking at the street door.

___

I went down to open it with a ==light heart== —

for what had I now to fear?

___

There entered three men,

who introduced themselves, with perfect suavity,

as **officers of the police**.

A shriek had been heard by a neighbour during the night.

Suspicion of foul play had been aroused.

Information had been lodged at the police office,

and they had been deputed to **search the premises**.

___

I smiled —

for what had I to fear?

I bade the gentlemen ==welcome==.

The shriek, I said, was my own in a dream.

The old man, I mentioned, was absent in the country.

I took my visitors all over the house.

I bade them search — search well.

___

I led them, at length, to ==his== chamber.

I showed them his treasures,

secure, undisturbed.

In the enthusiasm of my confidence,

I brought chairs into the room,

and desired them here to rest from their fatigues,

while I myself,

in the wild audacity of my perfect triumph,

placed my own seat upon the very spot

beneath which reposed the **corpse of the victim**.

___

The officers were satisfied.

My manner had convinced them.

I was singularly at ease.

They sat, and while I answered cheerily,

they chatted of ==familiar things==.

{if: !quiz_mode}
<<chapter-5>>
{/if}
{choices}
[A question about the police]<<q4-prompt>>
{/choices}


%% ── QUESTION 4 ────────────────────────────── %%

###q4-prompt###
{speed: 320}

Why did the **police** come to the house?

{choices}
[A neighbour had reported hearing a shriek]<<q4-correct>>
[The old man had been reported missing]<<q4-wrong>>
[They had seen the narrator acting strangely]<<q4-wrong>>
{/choices}

###q4-correct###
{if: !q4_done}
{set: score += 1}
{set: asked += 1}
{set: q4_done = true}
{/if}
<<q4-feedback>>

###q4-wrong###
{if: !q4_done}
{set: asked += 1}
{set: q4_done = true}
{/if}
<<q4-feedback>>

###q4-feedback###
{speed: 300}

A neighbour had heard a ==shriek== in the night.

Suspicion of foul play was aroused.

Three officers came

to **search the premises**.

<<chapter-5>>


%% ── CHAPTER 5: THE CONFESSION ─────────────── %%

###chapter-5###
{speed: 300, anchor: yes, chapter: The Confession}

But, ere long, I felt myself getting **pale**

and wished them gone.

My head ached,

and I fancied a ringing in my ears:

but still they sat and still chatted.

___

The ringing became more ==distinct==.

It continued and became more distinct.

I talked more freely to get rid of the feeling.

But it continued and gained definiteness —

until, at length, I found that the noise was ==not== within my ears.

___

No doubt I now grew very **pale**.

But I talked more fluently,

and with a heightened voice.

Yet the sound increased —

and what could I do?

___

It was ==a low, dull, quick sound== —

much such a sound as a watch makes

when enveloped in cotton.

___

I gasped for breath —

and yet the officers heard it not.

I talked more quickly —

more vehemently —

but the noise ^^steadily^^ ^^increased.^^

___

I arose and argued about trifles,

in a high key and with violent gesticulations;

but the noise ^^^^steadily^^^^ ^^^^increased.^^^^

Why would they not be gone?

___

I paced the floor to and fro with heavy strides,

as if excited to fury by the observations of the men —

but the noise steadily increased.

Oh God! what could I do?

___

I foamed —

I raved —

I **swore!**

I swung the chair upon which I had been sitting,

and grated it upon the boards,

but the noise arose over all

and **continually** increased.

___

It grew ==louder== —

louder —

**louder!**

___

And still the men chatted pleasantly, and smiled.

Was it possible they heard **not**?

Almighty God! —

no, no!

___

They ==heard!==

They ==suspected!==

They ==knew!==

They were making a mockery of my horror!

___

I could bear those hypocritical smiles no longer!

I felt that I must scream or ==die!==

And now —

again! —

hark! ^^louder!^^ ^^^^louder!^^^^ ^^^^louder!^^^^

**==LOUDER!==**

___

**"Villains!"** I shrieked,

*"dissemble no more!*

I admit the deed! —

tear up the planks!

here, here! —*

*It is the ==beating of his hideous heart!=="*

{if: !quiz_mode}
<<ending>>
{/if}
{choices}
[One final question]<<q5-prompt>>
{/choices}


%% ── QUESTION 5 ────────────────────────────── %%

###q5-prompt###
{speed: 320}

What sound drove the narrator

to **confess**?

{choices}
[The beating of the dead man's heart]<<q5-correct>>
[The tread of police boots on the floor]<<q5-wrong>>
[The voice of the old man calling out]<<q5-wrong>>
{/choices}

###q5-correct###
{if: !q5_done}
{set: score += 1}
{set: asked += 1}
{set: q5_done = true}
{/if}
<<q5-feedback>>

###q5-wrong###
{if: !q5_done}
{set: asked += 1}
{set: q5_done = true}
{/if}
<<q5-feedback>>

###q5-feedback###
{speed: 280}

The narrator became convinced he could hear

the ==beating of the old man's heart==

growing louder beneath the boards.

Whether real or imagined,

the sound drove him to madness —

and to **confession**.

<<ending>>


%% ── ENDING ────────────────────────────────── %%

###ending###
{speed: 260, anchor: yes}

**THE END**

___

*By ==Edgar Allan Poe==, 1843.*

___

%% Only questions actually answered count: jumping ahead with the     %%
%% contents skips some, and a question answered twice counts the first %%
%% answer only.                                                        %%
{if: quiz_mode}
{if: asked == 5}
You scored {{score}} out of 5.

{if: score >= 4}
==Sharp reader.==

You followed the narrative closely.

The Tell-Tale Heart does not forgive inattention.
{/if}

{if: score >= 2}
{if: score < 4}
A reasonable read.

Some details slipped past.

Perhaps the narrator's ==anxiety== was contagious.
{/if}
{/if}

{if: score < 2}
The eye was watching.

You were **not**.
{/if}
{/if}
{if: asked < 5}
{if: asked > 0}
You answered {{asked}} of the 5 questions, and got {{score}} right.
{/if}
{/if}
{/if}

{stats}

{choices}
[Read again]<<intro>>
{/choices}
`;
