# Drawing — how the examples in README were made

Read this before you draw. `design-dna.md` helps you choose a layout; this page is about the idea, the light and the finish.

## 1. One idea: the object says the message

The strongest designs do not decorate the text, they **are** the message. Write down the offer, the things of that business, and what people
here say about it, and look for the one object that can carry it:

- the zero of «20%» is a cup of coffee · a price list is a comb, and every tooth leads to a price
- «لا توقّع على بياض»: the blank page lies on a mousetrap · «موقعك بطيء؟»: a snail with a loading circle as its shell
- the carpet of the diwaniya is the football pitch · the smoke of the incense writes «يا هلا»

Test it in one sentence: *a stranger sees the small picture for one second and understands what?* If the answer needs the text, look for a better
object. One idea is enough; a second one makes both weaker. Words that people really say («تكفى غسلني», «ومنها للأعلى») beat advertising language,
as long as the user's own text stays exactly as given.

People notice what is local. Get the real things right (the Kuwait Towers, a dallah, a boum, a dish), and leave out real logos, readable number plates, and verses or
the name of God as decoration.

## 2. Order of work

1. Say in one line what is seen in one second, where the light comes from, and what the surprising detail is.
2. Big shapes and the real texts first. Render, and look at phone size (about 270 px wide). Do not go on before the composition is right.
3. Form, light, material, detail. Look after every step.
4. When it seems finished, look at it as a stranger. Write down the five weakest things and fix them. Do this twice. Usual ones: a hero that looks like
   clip-art, flat light, an object nobody recognises, muddy colours, too many or too small words, a boring background, two shapes that touch by accident.
5. Read every word letter by letter: dots, hamza, joining, order of the lines, the number on the right side of «د.ك».

## 3. What makes it look real

- **Light:** one key light with a direction, and everything obeys it: lit side, core shadow, reflected light, a small dark contact shadow and a larger soft cast shadow.
  Shadows are coloured, never pure black. Keep the strongest contrast for the place where the eye should go.
- **Material:** decide what each thing is made of and draw that: grain, fibres, thickness of edges, reflections, wear. Real things are a little irregular: vary
  angle, size, spacing and tone, with a fixed random seed.
- **Depth:** foreground, subject, background. Overlap, crop something at the edge, keep the background softer.
- **Colour:** three or four, from the brand, each with a job. Check in greyscale: the headline and the hero must still stand out.
- **Calm for the words:** build it into the picture (sky, wall, shadow, paper), not as a grey box behind the text.

## 4. Techniques

**SVG and CSS:** several gradients per form, clipped shading layers, `multiply` shadows and `screen` lights, `feTurbulence` with `feDisplacementMap` for texture and torn
edges, `feDiffuseLighting` and `feSpecularLighting` for relief, blur for soft shadows and depth, a very fine grain at the end (opacity .03–.06).

**Thousands of parts** (hair, wool, rain, sand, sweets): draw them with a script on a canvas or in Python at double size, save a PNG and place it with `<img>`.

**3D, with `blender.py`** (its first lines explain the setup, about 1 GB once): for products, miniatures and letters that are solid, inflated, or made of something. Ask the user
before the first installation. Work with quick looks and render the full size once at the end. Big soft key light from the side, weak fill, a rim light from behind, round edges
everywhere, a long lens (60–90 mm). Leave the calm space for the words in the render itself.

**Letters that are part of the picture** (smoke, foil, wool) use the outline of the whole word, never single letters: `blender.py` prints it as an SVG path. Everything
that the user may want to change stays real text on top.
