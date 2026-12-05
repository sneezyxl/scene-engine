# Motion: how people move and handle things

What people do is often the explanation. A person pours the kettle and the heat moves; a server writes the order and the order travels. When a hand misses the mug, or nobody holds anything, the viewer loses the thread, however good the style looks. The bench already says so: several of the vision judge's low scores are for frames with "no hands", a restaurant with no server taking the order, or a phone that nobody is holding.

This page is research for section C of the [design](DESIGN.md#c-motion). It compares our skeleton and motion code with how games do it, says which open designs to learn from, and proposes the order to build in. Nothing here is built yet.

## The rules still hold

- **No dependencies.** We learn from open-source designs and write our own small versions in plain JavaScript. We don't add a library, and we don't copy code without its licence.
- **No game's code or assets.** Facts about how a skeleton is laid out are fine to compare; a game's own files, animations and names for its moves are not ours to use. Closed middleware, such as NaturalMotion's morpheme and euphoria behind GTA V, is out entirely, including any copy posted online.
- **Frames stay steady.** Every frame must come out the same at the same `?t=`. Anything that carries state from one frame to the next (springs, smooth transitions) has to be worked out from the time alone, or stepped on a fixed clock from the start of the film.

## Our skeleton next to the games'

Our people come from Quaternius's Universal Base Characters (CC0). Each body (`people_data.js`, `m` and `f`) has **65 bones**.

| | Ours | GTA V (a community list of 98 named bones) | VRM 1.0 (open format for anime-style characters) |
|---|---|---|---|
| Spine | pelvis, spine_01–03, neck_01, Head | pelvis, spine root, Spine0–3, Neck_1, Head | hips, spine, chest, upperChest, neck, head |
| Arms | clavicle, upperarm, lowerarm, hand | the same | shoulder, upperArm, lowerArm, hand |
| Fingers | 5 per hand, 3 joints each, plus a tip marker | 5 per hand, 3 joints each | 5 per hand, 3 joints each (optional) |
| Legs | thigh, calf, foot, ball (toes), plus a tip marker | thigh, calf, foot, one toe | upperLeg, lowerLeg, foot, toes |
| Twist bones | none | 7 "roll" bones: upper arm, forearm, thigh, neck | none |
| Target points | none | 6 IK bones: head, both hands, both feet, root | none |
| Holding points | none | 4 prop bones: both hands, both feet | none |
| Bend helpers | none | 4: elbows and knees | none |
| Face | none | 22: brows, eyes, upper lids, cheeks, lips, jaw, tongue | eyes and jaw (optional) |

What this says:

1. **Our core skeleton is sound.** The spine, arms, legs and fingers match the games' layout joint for joint. Our names follow the same pattern game engines use (`pelvis`, `spine_01`, `clavicle_l`, `upperarm_l`, `lowerarm_l`, `thigh_l`, `calf_l`, `ball_l`). Nothing needs rebuilding.
2. **We map onto 52 of VRM's 55 humanoid bones.** Only its two eyes and the jaw are missing, and all three are optional. That makes the "one skeleton, every style" idea in the design concrete: a character in VRM's layout, such as a generic cel-anime body, could wear our animation, and a new look would need no new animation.
3. **What games add is mostly not bones at all.** GTA's extra bones are points the animation system aims at:
   - **Target points (IK_):** where a hand, foot or the head should end up. A reach solver bends the limb to get there. Unreal calls the same idea "virtual bones": a point that follows one bone while hanging from another, so a hand can stay on a steering wheel while the body moves.
   - **Holding points (PH_):** the spot on the palm where a held thing attaches. This is the other half of handling objects: the object has a grip, the hand has a holding point, and the two meet.
   - **We can add both as plain numbers in the pose,** worked out from the hand and finger bones. The mesh and the packed data don't change.
4. **Twist bones are the one real gap.** When a wrist turns (pouring, turning a key), a forearm with no twist bone can pinch like a sweet wrapper. Adding them means new skin weights on the mesh and a new bake. First check whether our forearms pinch in practice before paying for it.
5. **Faces are already on the design's list** (section B). VRM's eyes and jaw would be a natural first face rig.

## What we have now

- **15 clips** from Quaternius's Universal Animation Library (CC0): walk, formal walk, jog, idle, talking, interact, pick up from a table, sit down/sitting/talking while sitting/stand up, push, kneel and fix, crouch, dance. The library has **120+** clips, so we bake about an eighth of it.
- **Blending in layers** (`rig.js`): a pose can carry several clips with weights, and what's left over goes to a calculated pose. There is no mask yet, so a clip moves the whole body; the arms can't play one clip while the legs play another.
- **Leg reach** (`rig.js`): a two-bone solver places the ankles, used for walking.
- **Arm reach and grip** (`kit_core.js`, `kit_people3d.js`): an action can set an arm target and close the hand. The targets are fixed offsets from the body (for "give", "reach", "type"), not the place where the object actually is.
- **Sitting in three parts** (enter, loop, exit), which is how games build every action.

## How games do it, and what to take

### 1. Objects tell the person how to use them

The usual pattern in games ("smart objects"): each object carries its own instructions.

- where to stand to use it, and which way to face;
- where the hand goes (the mug's handle, the door's knob, the kettle's grip), and which hand;
- which clips to play: going in, using, coming out.

The person walks to the spot, turns, plays the clip, and the hand's reach eases in so the palm's holding point lands on the object's grip even when the clip was made for a different object. Once gripped, the object follows the hand until it's put down. Our objects (`kit_objects.js`) already know where they belong; they need grip points and stand points.

### 2. One clip into the next, smoothly

- **Cross-fades** mix the old and new clip over a short time. Simple, but both clips play during the fade and feet can slide. three.js (MIT) has these as `crossFadeTo`, `fadeIn`, `fadeOut` and `warp` (which matches the speed of two walks while they mix).
- **Inertialization** (Daniel Holden's write-ups; his Motion-Matching code is MIT): at the moment of the change, store the difference between where each joint was and where the new clip puts it, with its speed, and let that difference die away like a damped spring. Only the new clip plays, and nothing pops. The spring has an exact formula in time, so a frame at any `?t=` comes out the same. This is the best fit for us.
- **A map of states** (Godot's AnimationTree, MIT): standing, walking, sitting and using a laptop are states, with allowed moves between them. Asked to go from sitting to walking, it finds the path through "stand up" by itself. A form would say what a person does, and the map would insert the getting-up and sitting-down.

### 3. Different clips for different parts of the body

- **Masks** (ozz-animation, MIT, has these as "partial animation"): a clip can drive only some bones. Walking on the legs while the arms carry a tray, or talking while sitting.
- **Additive layers** (ozz-animation and three.js): a small motion added on top of whatever plays, such as breathing, a nod, or a shiver. One breathing clip then works on any pose.

### 4. Small corrections worked out live

ozz-animation's sample list is a good checklist: two-bone reach, aim (look-at), foot placement, and attaching things to joints.

- **Hands:** a two-bone reach for the arm, aimed at the object's grip. three.js's CCD solver (MIT) shows a longer chain with joint limits, for a back that bends to reach a low shelf.
- **Head and eyes:** an aim solver turns the head, and a little of the neck and chest, toward what matters: the object being explained, or the person speaking.
- **Feet:** planted while they carry weight, so nothing slides (we already have the leg solver).

### 5. Nobody stands frozen

Breathing, small shifts of weight and the odd fidget, as additive layers, chosen by the film's seed so every frame stays the same.

### 6. Things that swing

Hair, skirts, coats and a dangling cable settle after the body stops. three-vrm (MIT) has a "spring bone" package for exactly this. For us the springs have to be stepped on a fixed clock from the start of the shot, so a frozen frame matches a played one.

### 7. What we leave out

- **Physics-driven bodies** (what euphoria does in GTA: stumbling, catching balance, falling). Explainers don't need people being knocked over.
- **Motion matching** (picking, every frame, the clip frame that best continues the pose). It needs a large motion library and a search; the design keeps it as research.

## three.js and the 3D look

We draw people with our own small WebGL2 shader, so we take techniques from three.js rather than the library. Most of the look techniques people share (toon ramps, back-face outlines, rim light, soft contact shadows, bloom) are section D's style slots, and several already exist in `kit_style.js`. The ones that serve motion:

- **Contact shadows** under feet and held objects, so a hand visibly touches the mug and a foot visibly bears weight.
- **Spring bones** for hair and clothes, as above.
- **VRM's layout** for character looks (point 2 above), and its toon material (MToon) as a reference for a cel-anime skin.

## Proposed order

Each step lands as its own pull request, checked against the frames.

1. **Hands meet objects.** Grip points and stand points on a handful of objects (mug, kettle, door, phone, laptop), a holding point on each palm, a reach that eases in, and objects that follow the hand. A person can walk up, pick something up, carry it and put it down. A reach that misses looks worse than none, so this has to be solid on a few objects before it spreads to all 175.
2. **Smooth changes.** Inertialization between clips, worked out from time alone.
3. **Masks and layers.** Arms separate from legs, and additive breathing and fidgets.
4. **Looking.** Head and eyes aim at what the line is about.
5. **People with people.** Handing something over, a handshake, pointing at something: two people sharing one grip point, so it builds on step 1.
6. **More clips.** Bake more of the 120+ CC0 clips, chosen by what the bench's backlog asks for.
7. **A map of states** that inserts getting up, sitting down and turning around.
8. **Character looks.** A VRM-style skin (a generic cel-anime body) on the same skeleton, then faces.

Twist bones go in only if step 1 shows forearms pinching.

## Sources

- GTA V ped bone names: a community list at [docs.altv.mp](https://docs.altv.mp/gta/articles/ped/bones.html). Used only to count and compare the layout.
- [VRM 1.0 humanoid bones](https://github.com/vrm-c/vrm-specification/blob/master/specification/VRMC_vrm-1.0/humanoid.md): 55 bones, 15 required.
- [Unreal Engine virtual bones](https://dev.epicgames.com/documentation/unreal-engine/virtual-bones-in-unreal-engine).
- [ozz-animation features](https://guillaumeblanc.github.io/ozz-animation/documentation/features) (MIT): sampling, N-way and masked blending, additive animation, two-bone and aim IK.
- Daniel Holden: [spring roll call](https://theorangeduck.com/page/spring-roll-call) and [inertialization](https://theorangeduck.com/page/inertialization-transition-cost); [Motion-Matching code](https://github.com/orangeduck/Motion-Matching) (MIT; its dataset is CC BY-NC-ND, so not usable).
- [Godot AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html) (Godot is MIT).
- three.js (MIT): [AnimationAction](https://github.com/mrdoob/three.js/blob/dev/src/animation/AnimationAction.js) and [CCDIKSolver](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/animation/CCDIKSolver.js).
- [three-vrm](https://github.com/pixiv/three-vrm) (MIT): VRM loading, spring bones, the MToon material.
- [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) (CC0): 120+ clips on a humanoid rig made for retargeting.
