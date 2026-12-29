#!/usr/bin/env bash
# Re-renders every icon of ui.blend with the current units, buildings and terrain, copies them into the
# game's assets and packs the atlases. Run after changing a model: art/blender/update-ui.sh
# RENDER_ONLY=1 stops after rendering to art/blender/renders/.
set -euo pipefail
cd "$(dirname "$0")/../.."
FOLDERS=(action-buttons skills tribe-icons 32 achievements weather)

printf '%s\n' "${FOLDERS[@]}" | xargs -P 6 -I{} blender -b -t 3 --python-exit-code 1 \
  art/blender/ui.blend -P art/blender/export.py -- {} > /dev/null
[ -n "${RENDER_ONLY:-}" ] && exit 0

for folder in "${FOLDERS[@]}"; do cp "art/blender/renders/$folder/"*.png "src/assets/$folder/"; done
for atlas in action-buttons skills tribe-icons icons-32 achievements weather-icons; do npm run --silent "pack:$atlas"; done
