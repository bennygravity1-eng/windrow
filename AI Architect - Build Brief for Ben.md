# **AI Architect: Build Brief**

## **1\. What we are building**

AI Architect is a web app that turns house plans or photos of a home into a realistic, interactive view of that home with the user's chosen windows and doors. The user sees the products on their own house, as photoreal images, as a 3D model and from inside, and gets a price estimate range.

This doc lists what goes in, what comes out, and what we expect from the experience. How you build it, including the stack, models, hosting and architecture, is your call. We want your version built from scratch, not an update of our MVP. The goal is the best accuracy and the best result at the lowest cost, so weigh every choice of model, approach and infrastructure against those three.

### **How it works, step by step**

1. **Upload:** the user uploads architectural plans (PDF or image) or photos of an existing home.  
2. **Check and sort:** the system checks quality, finds the elevations and floor plans, straightens them and works out which side of the house each one shows.  
3. **Detect:** every window, door and sliding door is found, given a type and given a permanent ID.  
4. **Measure:** the AI estimates the width and height of every opening, from the plan or the photo.  
5. **Review:** the user reviews the detected openings and measurements and edits anything that is wrong.  
6. **Visualize:** the system generates the photoreal exterior of every side, the 3D model and the interior views.  
7. **Choose products:** the user clicks any window or door and picks a product from the catalog. Only that opening changes.  
8. **Estimate:** the user sees a price estimate range per opening and in total, and can save, compare and share the design.

## **2\. Scope for this build**

### **In scope**

> * A web app (desktop and mobile browser). A PWA or native wrapper can come later.  
> * Products: windows, doors and sliding doors (patio and sliding glass doors).  
> * Inputs: architectural plans (new builds) and photos of existing homes (renovations).  
> * Exterior views, a 3D model of the house, and interior views showing windows and doors from inside.  
> * Detection, measurement, product selection, visualization, price estimate range.

### **Not in this phase**

> * Ordering, payments, lead capture and booking. The build ends at the visual result and the price estimate range.  
> * Other products such as curtains, siding, roofing or landscaping. Design the data model so these can be added later.  
> * Other industries (landscaping, beauty before and after). This is the longer-term vision, so keep the core engine reusable where it is reasonable.

## 

## **3\. Inputs**

### **3.1 Architectural plans (new builds)**

> * File types: PDF (single and multi-page), PNG and JPG. Scanned and photographed plans should work as well as clean digital exports.  
> * Sheets can include elevations, floor plans, sections, site plans, title blocks and notes. One sheet can hold several elevations.  
> * Plans may or may not include dimensions, a scale, a scale bar or a window and door schedule.

### **3.2 Photos of existing homes (renovations)**

> * Phone photos of the outside of a house, one or several sides.  
> * Photos of a single window, door or opening, inside or outside.  
> * Photos of an area where the user wants a new window or door.

### **3.3 User-entered information**

> * Measurements typed in manually (width, height and any other needed fields), in inches or millimetres.  
> * Product choices and configuration options.

### **3.4 Product and pricing data**

Use realistic dummy data for the product catalog (window, door and sliding door types, styles, colours, finishes, glass, grids and hardware) and for pricing. Structure it so real data can be loaded later.

## **4\. Processing: what the system must do**

### **4.1 Check and sort the uploads**

> * Check each upload for quality (blur, darkness, angle, resolution, cropping) and tell the user exactly what to fix if it is not usable.  
> * For plans: identify which pages and areas are elevations, floor plans and other sheet types, reject or ignore what is not useful, and split sheets that contain several elevations.  
> * Fix orientation, so rotated or sideways drawings are straightened.  
> * Work out which side of the house each elevation shows (front, rear, left, right) and how the elevations relate to the floor plan.

### **4.2 Detect windows and doors**

> * Detect every window, door and sliding door on each elevation or photo, and tell them apart.  
> * Identify the type where possible: casement, awning, slider, single or double hung, fixed or picture, bay or bow, entry door, French door, sliding patio door and so on.  
> * No false positives (things that are not windows or doors) and no missed openings. Reliable detection is the top priority of the whole build.  
> * Give each opening a permanent ID that stays the same across the plan, the renders, the 3D model, the interior view and the estimate.  
> * When the same opening appears in more than one view (an elevation and the floor plan, or two photos), link them as one opening.  
> * Show a confidence level per opening, and flag low-confidence ones for the user to check instead of guessing.

>   
> 

### **4.3 Measurements**

> * The AI gives an estimated measurement (width and height) for every window and door, from any input: plans with dimensions, plans without dimensions, and photos of existing homes.  
> * When a plan has dimensions, a scale, a scale bar or a schedule, use them. When it has none, estimate from the drawing (for example from standard door heights or other reference points).  
> * For photos, estimate measurements from the image. Photo and LiDAR estimates can be off by around 5 cm, so these must be marked as approximate.  
> * Every measurement is an editable field. The user reviews the measurements and can change any value to match what they have, and the renders, 3D model and price estimate update to match.  
> * Each value shows where it came from: read from plan, estimated by AI, or entered by the user. A value the user enters replaces the AI estimate.  
> * Support both imperial and metric, with the option to switch.

### **4.4 Exterior visualization**

> * Generate a photorealistic exterior of the house from the plans, for every side.  
> * For photos of existing homes, keep the real house exactly as it is and change only the windows and doors.  
> * All sides must look like the same house: same materials, colours, lighting, season and surroundings.  
> * Optional controls: time of day, season and weather.

### **4.5 3D model**

> * Build a 3D model of the house from the elevations and floor plans.  
> * The user can rotate, zoom and move around the outside of the house in the browser.  
> * Windows and doors in the 3D model use the same IDs, sizes and positions as the plan, and update when a product is changed.  
> * Accuracy of the openings (position and size) matters more than fine architectural detail.  
> * If the model takes time to build, show a build-progress view so the user is never looking at a blank screen.

### **4.6 Interior views**

> * Use the floor plan to generate rooms inside the house.  
> * Show what each window and door looks like from inside: the frame, the grids, the hardware, the light coming in and the view out.  
> * The user can pick a window or door and jump to its interior view.  
> * Interior views must use the same product, colour and finish as the exterior. Interior and exterior frame colours can differ if the product allows it.

### **4.7 Swapping products**

> * The user clicks any window or door and picks a product and options from the product catalog.  
> * Only eligible products for that opening are shown, based on its size, type and the product rules.  
> * When a product is changed, only that opening changes. The rest of the house stays pixel-for-pixel the same, and the old frame must be fully removed (our MVP left the old frame behind in some cases).  
> * Options to apply a choice to one opening, to all openings of the same type, or to a whole side or the whole house.  
> * Undo and redo, and the ability to save several design versions and compare them side by side.  
> * The aim is the best accuracy with the fewest regenerations. Each regeneration costs money and time.

### **4.8 Manual editing workspace**

> * Select, add, delete, move and resize openings by hand, on the plan and on the photos.  
> * Change an opening's type (window, door, sliding door) and its location label.  
> * Edit measurements in place.  
> * Changes made by hand flow through to the renders, the 3D model, the interior views and the estimate.

### **4.9 Price estimate**

> * Calculate a price range (low to high) from the products, options, sizes and quantities, using the pricing data.  
> * Show a breakdown per opening and a total.  
> * Update live as the user changes products, options or measurements.  
> * Clearly state that the estimate is preliminary and not a binding offer.

## 

## 

## 

## 

## **5\. Outputs**

| Output | Details |
| :---- | :---- |
| Photoreal exterior renders | Every side, all matching, with the chosen products |
| 3D model | Interactive in the browser, updates with product choices |
| Interior views | Room views showing each window and door from inside |
| Opening list | Every window and door with its ID, type, location, measurements, source of the measurements and chosen product |
| Price estimate range | Per opening and total, clearly marked as preliminary |
| PDF and share link | Renders, product list, measurements and estimate |

## 

## **6\. Experience expectations**

> * Simple enough for a homeowner with no technical knowledge. Guide the user through each step with clear instructions, including what kind of photo or plan to upload.  
> * Works well on phones, since many users will take photos and use the app on mobile.  
> * Show live progress during processing, step by step, so long tasks feel fast. No blank loading screens.  
> * The user can leave and come back to a saved project.  
> * Clear, friendly error messages that say what to do next.  
> * The look and feel should be polished and professional.

## 

## **7\. Quality, accuracy and reliability**

> * **Detection:** no false positives and no missed openings on clean plans. Flag uncertainty instead of guessing.  
> * **Measurements:** accurate enough to quote a price range from, with confidence and source shown for every value.  
> * **Consistency:** the same opening keeps the same ID, size and product in every view.  
> * Edits only change what was edited.  
> * AI visuals are illustrative and may differ from the real product and installation. Show a short disclaimer in the app.  
> * Failed steps retry where safe, and the user is told clearly if something cannot be completed.  
> * Aim for the best accuracy and best result at the lowest possible cost per project. Track what each project costs to run and avoid unnecessary regenerations.  
> * Uploaded plans and photos are confidential. Store them securely and keep them private.

## 

## **8\. What we used in the MVP (reference only)**

This is for context, not a requirement. Keep anything you think is right and replace anything you would do better.

| Step | What it does | MVP model |
| :---- | :---- | :---- |
| Classify elevations | Rejects non-elevations, works out the sides, rotates images, splits multi-elevation sheets | Claude Haiku |
| Detect windows on drawing | Finds windows, removes doors, assigns IDs | SAM 3 on Roboflow |
| Analyze | Measures detected windows and labels their location | Claude Sonnet |
| Render first side | Generates the photoreal facade from the drawing | GPT image model via OpenRouter |
| Describe finish | Notes season, weather and materials so all sides match | Claude Haiku |
| Render other sides | Renders the remaining sides in parallel using those notes | GPT image model |
| Locate windows on renders | Detects windows on the render and matches them to the drawing IDs | SAM 3 plus Claude Sonnet |
| Workspace | Select, delete or draw windows and edit measurements | No AI |
| Edit window | Replaces the selected window and pastes back only its box | GPT image model |

Known problems: SAM 3 misses some windows and produces false positives, geometry shifts between the drawing and the render, regenerating a window sometimes left the old frame in place, there is no interior view, and image generation is slow and costly when it needs retries.

> 