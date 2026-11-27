# ADDITIONAL MASTER INSTRUCTION — DESIGN FREEDOM, PEDAGOGY & USER EXPERIENCE

## 65. Go beyond the provided specifications

Do not treat the preceding prompt as a rigid interface blueprint. It establishes the scientific requirements, educational objectives and expected functionality, but you are encouraged to go beyond it wherever doing so improves the teaching and learning experience.

Act as a combination of:

- An experienced IB Chemistry educator.
- An instructional designer.
- A professional UI/UX designer.
- A scientific visualization specialist.
- A senior software architect.

Critically evaluate the proposed features, navigation, workflows and architecture before implementing them.

If you identify a more intuitive, efficient or educationally meaningful approach, implement it rather than blindly following the suggested arrangement.

You have the freedom to reorganize, combine, simplify or improve the proposed tabs, panels, controls and interaction patterns, provided the core scientific and educational objectives remain intact.

## 66. Prioritize pedagogy over feature quantity

The success of this simulation should not be measured by the number of features displayed on the screen.

It should be measured by how easily a student can understand a concept and how effectively a teacher can demonstrate it.

Before adding or positioning any feature, consider:

- Does this help students understand molecular structure?
- Does this make molecular construction easier?
- Does this help students understand nomenclature?
- Is this information necessary at this particular stage?
- Can this be introduced progressively instead of displaying it immediately?
- Would a teacher find this useful during a live classroom demonstration?

Remove unnecessary complexity and avoid adding features merely because they are technically possible.

## 67. Flexible navigation and architecture

The proposed Learn, Explore & Build and Naming Challenge tabs are a suggested starting point, not an inflexible requirement.

You may reorganize the navigation if a better educational structure is possible.

For example, you may introduce a dedicated naming workspace if the naming guide becomes too crowded within Learn Mode.

Alternatively, you may integrate guided naming directly into the molecular viewer if this creates a more natural learning progression.

Choose the architecture that provides:

- Clear separation of learning objectives.
- Intuitive navigation.
- Minimal switching between screens.
- Consistent interaction patterns.
- Easy access to relevant tools.
- Smooth transitions between guided learning and independent exploration.

Do not create unnecessary tabs, nested menus or multiple levels of navigation.

Every tab must have a clear educational purpose.

## 68. One screen — one primary learning objective

This is a particularly important design principle.

Do not overcrowd a single screen with molecular information, structural representations, naming instructions, construction tools and assessment questions simultaneously.

Each workspace should have one primary learning objective.

For example:

**When exploring molecular structure:**

Prioritize the interactive 3D molecule and selected structural representations.

**When constructing molecules:**

Prioritize the molecular workspace, atom placement, bond editing and valency feedback.

**When learning nomenclature:**

Prioritize the molecular structure, parent-chain identification, carbon numbering and step-by-step naming.

**When completing a challenge:**

Prioritize the question, the required interaction and meaningful feedback.

Secondary information should remain accessible without dominating the screen.

## 69. Progressive disclosure of information

Use progressive disclosure throughout the simulation.

Display only the essential controls and information initially.

Reveal additional features when the student requests them or when they become relevant to the current learning activity.

For example:

- Carbon numbering appears when learning nomenclature.
- Parent-chain highlighting appears during the relevant naming step.
- Substituent highlighting appears when identifying branches.
- Bond-angle information appears when selected.
- Valency information appears when constructing or selecting an atom.
- Additional molecular representations appear when their checkboxes are enabled.
- Advanced molecular information remains collapsed by default.

Avoid permanently displaying all available scientific information.

Do not make students process information that is unrelated to their current task.

## 70. Persistent and prominent molecular workspace

The interactive molecular model should remain the visual centerpiece of the simulation.

Wherever practical, preserve the same molecular workspace while students progress through different learning steps.

For example, during guided nomenclature:

Step 1: Highlight the parent chain.

Step 2: Reveal carbon numbering.

Step 3: Highlight substituents.

Step 4: Identify multiple bonds.

Step 5: Construct the final IUPAC name.

The same molecule should remain visible throughout these steps.

Do not unnecessarily reload the model, reset the camera or move the student to a completely different page for each step.

Use smooth visual transitions to direct attention towards the relevant molecular feature.

## 71. Make molecular construction exceptionally intuitive

Go beyond the suggested construction workflow if a simpler and more natural interaction is possible.

The molecular builder should feel like using a physical molecular model kit, but with intelligent chemical assistance.

Students should be able to understand how to add atoms and create bonds without reading a lengthy instruction manual.

Consider useful interaction improvements such as:

- Context-sensitive attachment points.
- Click-to-extend carbon chains.
- Intelligent hydrogen replacement.
- Ghost previews before adding atoms.
- Automatic selection of newly added atoms.
- Contextual bond-editing controls.
- Clear visual feedback for available valencies.
- Immediate molecular geometry adjustment.
- Smooth transitions when changing bond orders.
- Quick access to commonly used construction actions.

Introduce these improvements wherever they genuinely simplify the construction process.

Avoid displaying a large collection of buttons when contextual controls can accomplish the same task more intuitively.

## 72. Distinguish teaching from independent learning

Design the simulation to support two different educational situations without unnecessarily duplicating the entire interface.

### Teacher-led demonstration

A teacher should be able to:

- Open a predefined molecule immediately.
- Enlarge the molecular model.
- Select the required structural representations.
- Demonstrate molecular construction.
- Reveal naming steps progressively.
- Highlight specific atoms and bonds.
- Hide unnecessary controls.
- Present the simulation clearly on a classroom projector.

### Independent student exploration

A student should be able to:

- Discover molecules independently.
- Construct structures.
- Make mistakes safely.
- Receive meaningful chemical feedback.
- Request hints.
- Explore different representations.
- Practice nomenclature.
- Progress at their own pace.

Consider whether a simple Presentation Mode, Guided Mode or Free Exploration option would improve these experiences.

Do not create separate interfaces unnecessarily if the same workspace can adapt effectively.

## 73. Minimize cognitive load

Apply appropriate instructional design principles.

Use:

- Visual signaling to direct attention.
- Spatial proximity between related information.
- Step-by-step explanations.
- Short contextual instructions.
- Consistent colors and symbols.
- Meaningful interactive feedback.
- Gradual progression from simple to complex molecules.

Avoid:

- Long theoretical paragraphs surrounding the simulation.
- Multiple competing visual focal points.
- Repeated information.
- Excessive toolbars.
- Unnecessary pop-ups.
- Oversized information cards.
- Excessive scrolling.
- Complicated navigation.
- Decorative animations without educational purpose.

Students should be able to understand what to do next without feeling overwhelmed.

## 74. Reference images are inspiration, not restrictions

The supplied reference images are intended to communicate the general visual direction and expected functionality.

You are not required to reproduce their exact layouts.

In fact, improve upon them wherever possible.

Some reference images contain too many simultaneously visible panels. The final simulation should be significantly cleaner and more focused.

Do not reproduce any incorrect molecular structures, atom counts, formulas, bond arrangements or nomenclature shown in the generated images.

Generate scientifically accurate representations from the actual molecular graph.

## 75. Maintain a consistent visual hierarchy

Use the following approximate design priorities:

1. Interactive molecular model.
2. Controls required for the current task.
3. Relevant structural representations.
4. Contextual educational explanation.
5. Optional advanced information.

The molecular workspace should receive the majority of the available visual space.

Avoid allocating equal visual importance to every component.

Use collapsible panels, contextual toolbars, expandable representations and compact selectors wherever appropriate.

Make the interface spacious without wasting screen space.

## 76. Intelligent defaults

When the simulation first opens, students should immediately encounter a meaningful and approachable learning experience.

Choose a suitable predefined molecule and display only the most relevant controls.

Do not open the simulation with every checkbox enabled, every information panel expanded and every available tool visible.

Choose sensible defaults for:

- Initial molecule.
- Molecular orientation.
- Camera position.
- Visible representations.
- Construction mode.
- Naming difficulty.
- Information-panel visibility.

Allow teachers and students to customize the workspace according to their needs.

## 77. Freedom to improve technical architecture

The suggested component and folder architecture is also flexible.

Inspect the existing e-Lab.school codebase and determine the most maintainable, efficient and reusable architecture.

You may:

- Reuse existing molecular engines.
- Consolidate duplicated components.
- Improve state management.
- Introduce reusable molecular rendering components.
- Improve geometry generation.
- Optimize molecular graph operations.
- Improve responsiveness.
- Simplify the interaction architecture.

However, do not unnecessarily rewrite unrelated parts of the platform.

Ensure the underlying molecular engine can support future organic chemistry simulations without forcing those future features into the current interface.

## 78. Maintain the defined scientific scope

Creative freedom does not mean unlimited expansion of the simulation.

The current scope remains:

- Hydrocarbon structures.
- Molecular construction.
- Structural representations.
- Basic molecular geometry.
- IUPAC nomenclature.
- Guided naming and construction challenges.

Do not introduce separate investigations of intermolecular forces, boiling-point trends, resonance, reaction mechanisms or spectroscopy.

These will be developed as independent simulations later.

You may improve the depth and quality of the existing learning objectives, but do not unnecessarily expand the number of topics.

## 79. Review the experience before final delivery

After implementation, evaluate the simulation from three perspectives.

### As a beginner student

Can I understand what to do within the first few seconds?

Can I construct a simple molecule without assistance?

Can I understand the relationship between the 3D model and its structural formula?

### As a chemistry teacher

Can I demonstrate the required concept quickly?

Can I control which information students see?

Can I use the simulation effectively on a classroom projector?

### As a software developer

Is the architecture maintainable?

Are the molecular representations scientifically consistent?

Can the molecular engine be reused in future simulations?

Does the interface remain responsive and reliable?

Make necessary improvements based on this review.

## 80. Final design philosophy

Do not simply execute the prompt mechanically.

Use your own technical, scientific, pedagogical and design judgment to deliver the best possible learning experience.

Where a proposed feature or layout can be improved, improve it.

Where information can be simplified, simplify it.

Where an interaction can be made more intuitive, make it more intuitive.

Where unnecessary complexity can be removed, remove it.

Document significant departures from the proposed architecture and explain why they improve the educational experience.

The final product should feel like a thoughtfully designed educational molecular laboratory, not a collection of features assembled onto a dashboard.

**The goal is not maximum functionality on one screen. The goal is maximum understanding with minimum unnecessary complexity.**

Make Hydrocarbon Studio scientifically accurate, visually elegant, focused, intuitive and genuinely enjoyable to explore.