// The Highwayman — fight mechanic demonstration
// Shows: random(), nested {if} resolution, HP tracking, timed choices, flash effect

const GAME_TEXT = `
# The Highwayman

###intro###
{speed: 280}
{set: php = 3}
{set: ehp = 3}

The old road is quiet at dusk.

A figure drops from the treeline —

blade drawn, eyes flat.

___

**"Your coin or your life,"** he says.

You have no coin worth speaking of.

You draw your own blade.

??FIGHT.??

___

**Sword** defeats Dodge.

**Shield** defeats Sword.

**Dodge** defeats Shield.

Three HP each.

Six seconds to choose each round.

___

{choices}
[Fight]<<fight-round>>
{/choices}


%% ── FIGHT LOOP ────────────────────────────── %%

###fight-round###
{speed: 500}
{set: enemy = random(1, 3)}

You: **{{php}}** HP · Foe: **{{ehp}}** HP

@@6@@
{choices}
[⚔ Sword]<<p-sword>>
[🛡 Shield]<<p-shield>>
[↩ Dodge]<<p-dodge>>
{/choices}

###p-sword###
{set: player = 1}
<<resolve>>

###p-shield###
{set: player = 2}
<<resolve>>

###p-dodge###
{set: player = 3}
<<resolve>>


%% ── RESOLVE ─────────────────────────────────── %%
%% 1=sword  2=shield  3=dodge                     %%
%% sword > dodge, shield > sword, dodge > shield  %%

###resolve###
{if: enemy == 1}
{if: player == 1}
<<stalemate>>
{/if}
{if: player == 2}
<<enemy-hit>>
{/if}
{if: player == 3}
<<player-hit>>
{/if}
{/if}
{if: enemy == 2}
{if: player == 1}
<<player-hit>>
{/if}
{if: player == 2}
<<stalemate>>
{/if}
{if: player == 3}
<<enemy-hit>>
{/if}
{/if}
{if: enemy == 3}
{if: player == 1}
<<enemy-hit>>
{/if}
{if: player == 2}
<<player-hit>>
{/if}
{if: player == 3}
<<stalemate>>
{/if}
{/if}


%% ── OUTCOMES ──────────────────────────────── %%

###stalemate###
{speed: 420}

??CLASH.??

Blades ^^lock^^ ^^—^^

neither gives ground.

___

<<fight-round>>


###enemy-hit###
{speed: 420}
{set: ehp -= 1}

??HIT!??

Your blade ^^finds^^ ^^its^^ ^^mark.^^

___

{if: ehp <= 0}
<<victory>>
{/if}
<<fight-round>>


###player-hit###
{speed: 420}
{set: php -= 1}

??STRUCK!??

His blade ^^gets^^ ^^through.^^

___

{if: php <= 0}
<<defeat>>
{/if}
<<fight-round>>


%% ── ENDINGS ───────────────────────────────── %%

###victory###
{speed: 260, anchor: yes}

The highwayman **staggers**.

His blade hits the dirt.

He turns —

and runs.

___

??VICTORY.??

You had **{{php}}** HP remaining.

{stats}

{choices}
[Fight again]<<intro>>
{/choices}


###defeat###
{speed: 260, anchor: yes}

His blade finds the gap.

The road rises up to meet you.

___

??DEFEAT.??

He had **{{ehp}}** HP remaining.

{stats}

{choices}
[Try again]<<intro>>
{/choices}
`;
