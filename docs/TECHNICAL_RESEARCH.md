# AI Architect — Technical Research Register

- **Status:** Evidence supporting the proposed architecture
- **Version:** 0.1
- **Research reviewed through:** 2026-12-10
- **Architecture decisions:** `TAD.md`

## 1. Research question

Which pipeline can turn residential plans and photographs into accurate, editable exterior/interior visualizations while preserving opening identity, dimensions, product configuration, source imagery, and cost control?

## 2. Principal conclusion

Use a geometry-first hybrid:

> AI-assisted interpretation → evidence and dimension constraints → user-reviewed canonical scene → deterministic geometry and Cycles rendering → optional restricted appearance enhancement.

Do not use an image generator as the geometry authority, freely generated Blender scripts as the production scene compiler, or visually convincing outputs as proof of dimensional correctness.

## 3. Evidence register

### 3.1 Dimensions and reconstruction

#### Automated dimension-aware BIM reconstruction from annotated floorplans through optimization-based text–geometry matching — 2026

- **Sources:** [DOI](https://doi.org/10.1016/j.autcon.2026.107204), [open-access repository](https://hdl.handle.net/11094/107265)
- **Evidence:** The study associates OCR dimensions with geometry and generates rule-based BIM output. On its evaluated data, a globally scaled baseline reached 94.37% polygon IoU but only 9.77% overall dimension accuracy and 4.69% placement accuracy. Its dimension-aware approach improved results but did not make every opening exact.
- **Limitations:** Results are dataset- and method-specific. Partial dimensions remain necessary for the strongest path; OCR and segmentation can produce plausible wrong matches. Full heights, materials, inter-story alignment, elevations, and sections are not solved generally.
- **Applied decision:** Optimize physical dimensions and host relationships, not polygon similarity. Record scale residuals and expose conflicts.

#### Automatic Reconstruction of Semantic 3D Models from 2D Floor Plans — 2023

- **Source:** [paper](https://arxiv.org/html/2306.01642v1)
- **Evidence:** A segmentation/vectorization pipeline produces semantic 3D output from scanned plans.
- **Limitations:** The reconstruction explicitly assumes wall, door, and window heights. Evaluation emphasizes structural masks/vectorization rather than complete exterior accuracy.
- **Applied decision:** Missing heights and other absent fields must be labeled assumptions or requested from the user.

#### Plan2Scene: Converting Floorplans to 3D Scenes — CVPR 2021

- **Sources:** [paper](https://openaccess.thecvf.com/content/CVPR2021/html/Vidanapathirana_Plan2Scene_Converting_Floorplans_to_3D_Scenes_CVPR_2021_paper.html), [implementation](https://github.com/3dlg-hcvc/plan2scene)
- **Evidence:** The system assumes a vector floor plan and uses rule-based geometry/object placement while learning texture synthesis and propagation.
- **Limitations:** It focuses on interior texture quality and does not validate opening dimensions or complete exterior geometry. Inferred unobserved textures are hypotheses.
- **Applied decision:** Separate deterministic geometry from AI-assisted appearance.

#### HouseCrafter: Lifting Floorplans to 3D Scenes with 2D Diffusion Models — ICCV 2025

- **Source:** [paper](https://openaccess.thecvf.com/content/ICCV2025/html/Chen_HouseCrafter_Lifting_Floorplans_to_3D_Scenes_with_2D_Diffusion_Models_ICCV_2025_paper.html)
- **Evidence:** Generates multiview RGB-D imagery along floor-plan-derived camera locations and reconstructs house-scale indoor scenes.
- **Limitations:** It does not establish calibrated BIM, exact opening/sill geometry, cross-elevation identity, or authoritative roof/product relationships.
- **Applied decision:** Keep generative 3D in the research track, not the canonical geometry path.

### 3.2 Image generation and appearance control

#### Adding Conditional Control to Text-to-Image Diffusion Models / ControlNet — ICCV 2023

- **Source:** [paper](https://openaccess.thecvf.com/content/ICCV2023/html/Zhang_Adding_Conditional_Control_to_Text-to-Image_Diffusion_Models_ICCV_2023_paper.html)
- **Evidence:** Supports learned spatial guidance from edges, depth, normals, segmentation, and other conditions.
- **Limitations:** Conditioning is guidance followed by stochastic generation, not a hard equality constraint on projected architectural geometry.
- **Applied decision:** Use camera renders and control passes only for optional appearance enhancement. Geometry-locked finals use direct rendering.

#### Diffusers inpainting documentation

- **Source:** [official guide](https://huggingface.co/docs/diffusers/using-diffusers/inpaint)
- **Evidence:** The guide notes that inpaint models may change unmasked areas and provides an overlay operation to force those regions to remain unchanged.
- **Applied decision:** Pixel preservation comes from final deterministic compositing, not from prompting alone. Save a lossless master and avoid later global operations.

#### Multiview generation research

- **Sources:** [MVDiffusion](https://arxiv.org/abs/2307.01097), [SyncDreamer](https://arxiv.org/abs/2309.03453), [Zero-1-to-3](https://openaccess.thecvf.com/content/ICCV2023/html/Liu_Zero-1-to-3_Zero-shot_One_Image_to_3D_Object_ICCV_2023_paper.html)
- **Evidence:** Learned correspondence/attention improves multiview appearance; Zero-1-to-3 explicitly treats single-image novel-view generation as underconstrained.
- **Limitations:** Statistical multiview consistency is not a measured CAD constraint or proof of hidden real-world surfaces.
- **Applied decision:** Do not independently generate sides and claim they are the same measured house.

### 3.3 LLM-generated Blender scenes

#### SceneCraft — ICML 2024 and LL3M — 2025

- **Sources:** [SceneCraft](https://proceedings.mlr.press/v235/hu24g.html), [LL3M](https://arxiv.org/abs/2508.08228)
- **Evidence:** Demonstrates useful Blender scene/code generation and iterative visual refinement.
- **Limitations:** Evaluation is not millimetre-accurate architectural reconstruction. LL3M reports stochastic variation and initially flawed geometry or execution failures requiring correction.
- **Applied decision:** AI may help developers write a compiler once; production uses deterministic, reviewed modeling functions against validated scene data.

### 3.4 Rendering, identity, and delivery

#### Blender documentation

- **Sources:** [Cycles](https://docs.blender.org/manual/en/latest/render/cycles/index.html), [render passes](https://docs.blender.org/manual/en/latest/render/layers/passes.html), [cameras](https://docs.blender.org/manual/en/latest/render/cameras.html), [command-line rendering](https://docs.blender.org/manual/en/latest/advanced/command_line/render.html)
- **Evidence:** Cycles is a physically based path tracer. Blender supports headless rendering, depth/normal/position/ID/Cryptomatte passes, and perspective/orthographic cameras.
- **Limitations:** Cycles renders the supplied model; it does not validate plan interpretation or guarantee photorealism without adequate assets, lighting, and settings.
- **Applied decision:** Use direct Cycles for geometry-locked outputs and orthographic projections for source validation.

#### buildingSMART IFC and Khronos glTF

- **Sources:** [IFC introduction](https://technical.buildingsmart.org/standards/ifc/), [glTF](https://www.khronos.org/gltf/)
- **Evidence:** IFC standardizes built-environment identity, semantics, attributes, and relationships. glTF is an efficient runtime 3D delivery format and explicitly not an authoring format.
- **Applied decision:** Maintain a BIM-like canonical scene and UUID relationships; derive GLB for web delivery rather than treating GLB as the source model.

## 4. Existing-home capture research

| Source | What it supports | Applied limitation |
|---|---|---|
| [COLMAP](https://colmap.github.io/) | Structure-from-motion camera poses and multi-view stereo geometry from image collections | Needs suitable overlapping captures, scale control, cleanup, and semantic opening validation |
| [3D Gaussian Splatting](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) | High-quality real-time novel-view appearance from calibrated multi-view captures | Not inherently a measurable, editable wall/opening assembly; optional surroundings only |
| [OpenCV homography](https://docs.opencv.org/4.x/d9/dab/tutorial_homography.html) | Planar image correspondences and camera/scene relationships | A single planar photo does not establish absolute scale or hidden construction |
| [Single View Metrology](https://www.microsoft.com/en-us/research/publication/single-view-metrology/) | Geometric ratios/distances under scene constraints and scale assumptions | Does not make an unreferenced photograph an absolute measuring device |

**Applied pipeline:** original photo → assisted old-assembly masks → camera/plane fitting → clean plate → actual product render → final protected composite. Interactive full 3D and genuine interiors require adequate additional capture or model evidence.

## 5. Sculta/Forma repository evaluation

### 5.1 Repository and package state

- User-provided fork: [`Maathony/forma-rust-blender-`](https://github.com/Maathony/forma-rust-blender-), containing `forma-3d` 0.4.5.
- Current upstream: [`wrong-nebula/sculta`](https://github.com/wrong-nebula/sculta).
- Current package at review: `sculta-3d` 0.4.6; `forma-3d` was marked deprecated and renamed to `sculta-3d`.
- License: **GPL-3.0-or-later**.
- [Browser/WASM guide](https://github.com/wrong-nebula/sculta/blob/main/docs/how-to/embed-wasm-js.md) documents Node, edge, browser, and Web Worker use with GLB export.

### 5.2 What the workflows actually do

The fork’s [CI](https://github.com/Maathony/forma-rust-blender-/blob/main/.github/workflows/ci.yml), [npm publish](https://github.com/Maathony/forma-rust-blender-/blob/main/.github/workflows/npm-publish.yml), and [server release](https://github.com/Maathony/forma-rust-blender-/blob/main/.github/workflows/server-release.yml) workflows test and publish artifacts. They are not required in a webapp runtime path.

### 5.3 Local isolated smoke test

The current `sculta-3d` 0.4.6 package was installed in an isolated temporary directory with installation scripts disabled. Using the edge/WASM API, the test:

- Created a 4000 × 200 × 3000 mm wall.
- Cut an opening through it.
- Added a separate named window and materials.
- Reported a watertight wall with zero non-manifold edges.
- Exported valid glTF 2.0 GLB data with named `wall` and `window` nodes and materials.
- Used no GitHub Action.

This verifies the basic Sculta → GLB path only. It does not verify full-house geometry, browser performance, architectural semantics, or Cycles-quality rendering.

### 5.4 Limitations found in code/docs

- It executes Sculta/Forma-Pipe, not arbitrary Blender Python.
- The built-in renderer is a studio software rasterizer with SSAO/silhouettes, not Cycles photorealistic path tracing.
- The [roadmap](https://github.com/wrong-nebula/sculta/blob/main/ROADMAP.md) lists a separate headless PBR renderer as future companion scope.
- The fork’s [Blender bridge](https://github.com/Maathony/forma-rust-blender-/blob/main/bin/blend-bridge.mjs) invokes a local Blender executable for `.blend` export.
- The published performance evidence primarily concerns mechanical parts/smaller assemblies, not complete houses.
- Browser WASM delivery distributes GPL-licensed object code and requires legal review of source and integration obligations.

### 5.5 Applied decision

Keep Sculta behind an experimental `GeometryEngine` adapter. Consider it for fast parametric geometry and GLB previews only after full-house validation and GPL approval. Retain the canonical scene, Three.js viewer, and Cycles final-render architecture regardless of adapter choice.

## 6. Decision matrix

| Approach | Geometry authority | Multiview/product consistency | Production role |
|---|---|---|---|
| Image-only generation | Not guaranteed | Not guaranteed | Concepts only |
| Free-form LLM Blender code + image generator | Unvalidated code plus generative drift | Not guaranteed | Reject as canonical pipeline |
| End-to-end neural plan-to-3D | Dataset/model dependent | No measured architectural guarantees | Research only |
| Validated canonical scene + deterministic Blender/Cycles | Exact to approved model | Shared by construction | **Default** |
| Canonical scene + optional AI appearance | Base exact; generated output needs separate checks | Requires masks/output validation | **Optional labeled mode** |
| Sculta geometry adapter | Promising for polyhedral geometry; full-house evidence missing | GLB nodes possible; architecture remains external | **Experimental pending gates** |

## 7. Remaining research gates

- Physical accuracy and correction time on the project’s own plan/photo corpus.
- Full-house geometry and mobile delivery for any geometry engine.
- Cycles asset quality and cost versus accepted AI-enhanced output.
- Photo clean-plate and transparent-product quality at full resolution.
- AI-provider confidentiality/data-use terms.
- Sculta GPL/commercial approval.
- Objective thresholds for release and cost per approved project.
