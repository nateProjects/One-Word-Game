// The Forest Path — example story demonstrating core engine features
// Compatible with engine v1.1.0+

const GAME_TEXT = `
# The Forest Path

###intro###
{speed: 300, anchor: yes}

You're walking through a ==dark== forest when the path splits in *two*.

___

To your **left**, you hear the sound of running !!water!!.

To your **right**, you see a faint ++glow++ between the trees.

___

What do you do?

Click to pick a choice:

{choices: rsvp}
[Follow the sound of water]<<waterpath>>
[Investigate the mysterious glow]<<glowpath>>
{/choices}


###waterpath###
{speed: 400}

You follow the sound of running water...

___

The sound grows **louder** ^^and^^ ^^louder^^.

___

You find a ==clear stream==.

As you drink, a friendly !!fox!! appears!

___

##countdown:321##

The fox leads you safely out of the forest.

___

**YOU WIN!**

{stats}

{choices}
[Play again]<<intro>>
{/choices}


###glowpath###
{speed: 400}

You move toward the mysterious light...

___

The glow grows ^^^^brighter^^^^ and ^^^^brighter^^^^.

___

The glow is from ==fireflies==!

They swirl !!around!! you in a magical dance.

___

They guide you to a hidden cottage where a kind **wizard** gives you shelter.

___

**YOU WIN!**

{stats}

{choices}
[Play again]<<intro>>
{/choices}
`;
