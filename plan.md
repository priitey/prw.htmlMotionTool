# Animation System

## Main Loop

The Main Loop will be the loop within which HTML and CSS are animated. There will be four stages of CSS states that the elements will transition between. The components of the elements that can be animated are the border-top, border-right, border-bottom, border-left, opacity of inner span elements, position of inner span elements, font-size of inner span elements, and replacement of inner span elements. Each stage will have two properties that will dictate what animates and how: selection mode and animation target. This loop will be continual. Each stage represents a different CSS configuration of the cell-el elements. CSS animation paired with Javascript enables us to traverse smoothly between the stages and creating an unbroken loop. The duration of each stage will be an equal portion of the duration of the main loop i.e. stage duration = main loop duration / 4.

## Modes of Selection

Each stage will consist of a selection mode i.e. the pattern of element targeting for CSS changes. There will be a Noise (perlin-based) mode where elements are selected at random, a Wave mode where elements are chosen based on a sin wave pattern, a Ripple mode where a random element is chosen as a starting point and subsequent elements are selected based on 2D proximity and a Collapse mode where the element selection begins at the border elements and then collapses inward towards the 2D centre.

## Animation Targets

As mentioned before, different aspects of the CSS of cell-el elements will be targetable for animation. For example, a stage's configuration could be "mode: Wave, target: borders". The mode selection will be Noise, Wave, Ripple, and Collapse. The target selection will be borders, visibility (replacement), text (font-size), position (span position offset).

### Borders
Borders are animated by toggling their appearance from solid to none. If they are targeted, they will loop between their original and target states 3 - 8 times where the number of repetitions is randomly chosen for each border selector (top, right, bottom, left). Each cell-el also has a 70% chance to finish at the target state and a 30% chance to transition back to it's original state EXCEPT when looping back to Stage 1.

### Visibility
Visibilty targets the opacity of each span within the cell-el elements (cell-el > p > span) and changes them to have an opacity of 0. Before reaching an opacity of 0, each span flickers 3 - 8 times between an opacity of 1 and 0 before remaining at 0 much like the aforementioned Borders animation. This flickering will occur at half the speed of the final transition to opacity 0. After every span within a cell-el has reached opacity 0, a 1px wide div with background: var(--fg) that spans the entire height of the cell-el will appear for each span element. This will likely be an element that wraps around each of the rectangle elements. Each rectangle element will have a random delay so that they appear at slightly different intervals, within the cell-el element.

### Text Size
Each span within a cell-el is target and treated as a group. Then in accordance with the mode of selection of the stage, the font-size of each group is animated. There will be a max font size and a min font size and the original font size. As the distance between the selector and each cell-el modulates in accordance with the selection mode, the font size of the span groups is modulated. The closer a group is to the selector, the bigger it's font-size and vice versa. The max font size is 1.5x the original font size and the min font size is 0.5x the original font size. Font size do not revert to the original font size until the transition back to Stage 1 occurs.

### Position
Postion is where every span element with the cell-el elements are targeted. Then these options are chosen at random: plane of movement options {
horizontal: true or false, positive direction or negative direction;
vertical: true or false, positive direction or negative direction;=
}. All span elements will then offset their position in accordance with these options. There will be no flickering here. Span elements will each have a unique delay so that they do not all move at once. The distribution of the delay will be in accordance with the plane of movement options. For example, if the movement options are horizontal: true and positive i.e. moving left to right, elements with the longest delay will be on the left hand side and elements with the shortest will be on the right hand side (2D plane). Span elements will be transformed off the canvas but will wrap back around from the opposite end to assume their original positions.

### Loop Back

When the main loop is traversing from Stage 4 to Stage 1, all cell-el elements are forced to assume the CSS that they had at the beginning of Stage 1, no exceptions.

## Lit

I intend to take advantage of the LitJS library and utilise web component functionality. The app.js will look after the timing and loop logic. The cell.js will look after the CSS changes. They will link via the updating of custom data attributes of the cell-el components instantied with the cell.js file.

## Controls

Eventually, there will be a graphical UI implemented to enable the user to control the animation parameters. These parameters will include the background and text colours, the font family of the text, the string content of the text (this.cellContent), the main loop duration, the properties of each stage (selection mode and animation target).
