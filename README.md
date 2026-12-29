# Formview

A 3D product viewer built with React, Three.js, Express, Node.js and MongoDB. Open the sample camera, upload a model of your own and save a view to revisit it later.

[Technical document with architecture diagram](output/pdf/Formview-Technical-Guide.pdf)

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
3. Choose **Upload model**. Use `client/public/camera.glb` for a quick test or select another self-contained GLB or glTF 2.0 file up to 25 MB.
4. Choose **Save view**, reload the page, then choose **Saved views** and select an entry. The model, camera position and display settings return together.

## How it works

```mermaid
flowchart LR
  UI[React] -->|settings| Scene[Three.js canvas]
  UI -->|HTTP| API[Express]
  API -->|file bytes| Disk[Uploads directory]
  API -->|view documents| DB[(MongoDB)]
  Disk -->|model URL through Express| Scene
```

- **React** stores the selected model and settings. A ref holds the Three.js viewer so changing a color does not recreate the renderer.
- **Three.js** loads the GLB through GLTFLoader, centers it using its bounding box and scales its longest side to four units. OrbitControls moves the camera around the product. Ambient and directional lights illuminate the scene. A generated room environment supplies reflections.
- **Express** accepts one model through Multer, checks the file and writes it under a generated name. MongoDB stores each saved view with its model URL and server timestamp. The original filename is only a display label.
- **Rendering** runs on interaction. Auto-rotate enables a continuous animation loop. Loading another product releases the previous geometry, materials and textures.

## API

| Method | Path | Input and result |
| --- | --- | --- |
| POST | `/api/models` | Send multipart form field `model`. Returns `201` with `url` and `name`. |
| POST | `/api/settings` | Send JSON containing `background` and `wireframe`. Returns `201` with the view, ID and timestamp. |
| GET | `/api/settings` | Returns the 20 most recent views, newest first. |
| GET | `/uploads/:filename` | Serves an uploaded model from disk. |

Minimal request body for saving a view

```json
{ "background": "#E6F3E9", "wireframe": false }
```

The UI also sends `finish`, `grid`, `autoRotate`, `name`, `url` and `camera`. The six camera numbers contain position followed by the orbit target. Bad input returns `400` and oversized uploads return `413`.

## Project structure

```text
client/
  public/        Camera GLB and app icon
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
```

## Test and deploy

`npm test` runs the API tests with a temporary MongoDB database and a separate upload directory. It downloads the local MongoDB binary if needed. The tests cover GLB retrieval, embedded glTF, invalid and oversized files, settings validation, and timestamped history.

To preview the production build locally, run `npm run build` and then `npm start` with the development server stopped. Open [localhost:4000](http://localhost:4000).

For a Node host, deploy from the repository root. Use `npm ci && npm run build` as the build command and `npm start` as the start command. Install dev dependencies during the build. Set `NODE_ENV=production`, `MONGODB_URI` and an absolute `UPLOAD_DIR` on a persistent disk. Express serves both `client/dist` and the API on the host's `PORT`. Check that you can upload, save and restore a view after a restart.

## Scope

This is a single shared workspace for an assignment. Anyone with access to the server can read the saved views and uploaded models. Use sample assets only. A public multi-user service would need authentication, access controls and storage quotas. Models must contain their own resources. Separate .bin files, external textures and compressed meshes requiring extra decoders are outside this example.

The original **Retro Camera** asset uses rounded boxes for the body and concentric cylinders for the lens and dials. The markings and lens texture are embedded in the GLB.
