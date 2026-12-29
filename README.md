# Formview

A 3D product viewer built with React, Three.js, Express, Node.js and MongoDB. Open the sample chair, upload a model of your own and save a view to revisit it later.

[Live viewer](https://formview-3d.onrender.com/) · [Technical guide and architecture diagram](output/pdf/Formview-Technical-Guide.pdf)

The free Render service may need about a minute to wake up after inactivity.

## Run locally

Use Node.js 22.13 or later and a browser with WebGL 2. The project was tested with Node.js 24.

```sh
git clone https://github.com/Abhi5063/formview-3d.git
cd formview-3d
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite forwards API and upload requests to Express on port 4000. Wait for “Formview API ready” in the terminal before saving or uploading.

Without a database URI, the development server downloads a MongoDB binary on first use and runs it on localhost. The Windows download is about 592 MB and can take a few minutes. It keeps the database in `data/` across restarts. To use an existing local database or Atlas instead, copy `.env.example` to `.env` and set `MONGODB_URI` with a database name. Keep the API on port 4000 in development unless you also change the Vite proxy.

## Try it

1. Drag to orbit, scroll or pinch to zoom, and right-drag or use the hand tool to pan. Reset the camera from the floating toolbar.
2. Pick a background or type a hex color. Toggle wireframe to see the mesh. Try the material finishes, grid and auto-rotate.
3. Choose **Upload model**. Use `client/public/chair.glb` for a quick test or select another self-contained GLB or glTF 2.0 file up to 25 MB.
4. Choose **Save view**, reload the page, then choose **Saved views** and select an entry. The model, camera position and display settings return together.

## How it works

```mermaid
flowchart LR
  UI[React] -->|settings| Scene[Three.js canvas]
  UI -->|HTTP| API[Express]
  API -->|file bytes| Storage[Local disk or MongoDB GridFS]
  API -->|view documents| DB[(MongoDB)]
  Storage -->|model URL through Express| Scene
```

- **React** stores the selected model and settings. A ref holds the Three.js viewer so changing a color does not recreate the renderer.
- **Three.js** loads the GLB through GLTFLoader, centers it using its bounding box and scales its longest side to four units. OrbitControls moves the camera around the product. Ambient and directional lights illuminate the scene. A generated room environment supplies reflections.
- **Express** accepts one model through Multer, checks the file and writes it under a generated name. MongoDB stores each saved view with its model URL and server timestamp. The original filename is only a display label.
- **Storage** uses the local uploads folder in development. In production, GridFS divides uploads into chunks in MongoDB so they survive Render restarts. A 25 MB model can exceed the size limit of a single MongoDB document.
- **Rendering** runs on interaction. Auto-rotate enables a continuous animation loop. Loading another product releases the previous geometry, materials and textures.

## API

| Method | Path | Input and result |
| --- | --- | --- |
| POST | `/api/models` | Send multipart form field `model`. Returns `201` with `url` and `name`. |
| POST | `/api/settings` | Send JSON containing `background` and `wireframe`. Returns `201` with the view, ID and timestamp. |
| GET | `/api/settings` | Returns the 20 most recent views, newest first. Keep the viewer cookie between requests on Render. |
| GET | `/uploads/:filename` | Returns the uploaded file from disk or GridFS. |

Minimal request body for saving a view

```json
{ "background": "#E6F3E9", "wireframe": false }
```

The UI also sends `finish`, `grid`, `autoRotate`, `name`, `url` and `camera`. The six camera numbers contain position followed by the orbit target. Bad input returns `400` and oversized uploads return `413`.

## Project structure

```text
client/
  public/        Chair GLB and app icon
  src/
    App.jsx      State and user actions
    Viewport.jsx Camera toolbar and model information
    Settings.jsx Background, material and display options
    SavedViews.jsx  History dialog
    api.js       Fetch calls to Express
    viewer.js    Three.js scene, camera and controls
    model.js     Loading, scaling, materials and disposal
    studio.js    Lighting, reflections, shadow and grid
server/
  index.js       Database connection and server startup
  app.js         Express routes and error responses
  validation.js  File and settings checks
  app.test.js    API integration tests
output/pdf/      Technical guide
render.yaml      Render web service configuration
```

## Test and deploy

`npm test` runs six API tests with a temporary MongoDB database and a separate upload directory. It downloads the local MongoDB binary if needed. The tests cover GLB retrieval, embedded glTF, invalid and oversized files, settings validation, timestamped history, GridFS and separate visitor histories.

To preview the production build locally, run `npm run build` and then `npm start` with the development server stopped. Open [localhost:4000](http://localhost:4000).

### Render and MongoDB Atlas

1. Create a free Atlas cluster. Create a database user with the `readWrite` role on the `formview` database.
2. Connect the repository to a Render Node web service using `render.yaml` or set the build command to `npm ci --include=dev && npm run build` and the start command to `npm start`. Choose a region near the cluster.
3. Add the service’s [outbound IP ranges](https://render.com/docs/outbound-ip-addresses) to the Atlas project’s IP access list.
4. In Render’s environment settings, set `NODE_ENV=production`. Set `MONGODB_URI` to the Atlas driver connection string with `/formview` before the query string. Keep credentials out of Git.
5. Deploy. Express serves both `client/dist` and the API on Render’s `PORT`. Upload a model, save a view and reopen it from the same browser after a restart.

## Scope

The public demo separates saved views by browser with a 30-day HTTP-only cookie. Clearing the cookie disconnects the browser from that history. Local development uses a shared history. Anyone with an uploaded model’s URL can download it, so use sample assets only. A larger service would need authentication and storage quotas. Models must contain their own resources. Separate .bin files, external textures and compressed meshes requiring extra decoders are outside this example.

The single **Lounge Chair** sample combines rounded cushions, tapered legs and a wooden frame. Its fabric and wood textures are embedded in the GLB.
