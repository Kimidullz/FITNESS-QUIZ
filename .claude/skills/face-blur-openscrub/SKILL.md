---
name: face-blur-openscrub
description: Blur faces, whole people, or on-screen text (phone numbers, names) in a video with OpenScrub, a free local app run in Docker on Kimi's PC. Use for "blur faces", "hide client faces", "blur this person", "blur the phone number" in group shots, event footage or screen recordings.
---

# Face and people blur with OpenScrub

OpenScrub (github.com/austinmabry/OpenScrub, Apache-2.0, checked at v1.0.97, commit 3b730ec)
is a full app, not a script, so it runs on Kimi's Windows PC (NVIDIA GPU), never in the cloud.

## How to run it

1. Start a Remote Control session on Kimi's PC (folder `E:\Video`).
2. Check Docker Desktop is installed (`docker --version`). If not, tell Kimi to install
   Docker Desktop from docker.com and turn on WSL 2. Stop there until it is in.
3. Start OpenScrub, pinned to the checked version (GPU build):

   ```
   docker run -d --name openscrub --gpus all -p 127.0.0.1:8384:8384 -v openscrub_data:/root/.local/share/OpenScrub -v "E:\Video:/data" -e OPENSCRUB_MEDIA_ROOT=/data pharmhero/openscrub:1.0.97-cuda
   ```
   No NVIDIA GPU: use `pharmhero/openscrub:1.0.97` and drop `--gpus all`.
4. Open https://localhost:8384 in the browser on that PC (choose Advanced > Proceed once for the self-signed certificate).
5. In "process a file already on the server" give the path `/data/<file>` (or drag the file in), choose faces or whole people (and text like phone numbers if needed),
   check the preview, then render and download the result into `E:\Video`.
6. Stop it afterwards: `docker stop -t 120 openscrub`.

## Rules
- It is best-effort: always watch the whole output before posting; it can miss a face that turns away.
- Use it for clients who did not agree to be shown, and for phone numbers or names on screens.
- Never upload client footage anywhere else to blur it.
